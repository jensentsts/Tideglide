// World distances are metres, rates are per second. The terrain plane is
// y = floor + floorX * dx + floorZ * dz. Its normal, rather than the car's
// pitch, determines the weight supported by the tyres.
const gravityMS=9.81;
function tyreFriction(b){
 switch(b.surface){
  case 'snow':return .49;
  case 'ice':return .24;
  case 'basalt':return .72;
  case 'grass':return .65;
  case 'sand':case 'gravel':return .60;
  default:return 1.12;
 }
}
// Wheel torque takes time to build. External impulses never pass through
// this rate limiter, and the independent jet has its own pressure ramp.
function axleForce(b,request,jet,mass,dt){
 const last=b.axleAccel||0;
 const powered=!b.tumbling&&!b.flight;
 const bypass=clamp(jet,0,Math.max(0,request));
 const target=powered?request-bypass:0;
 const rate=(Math.abs(target)>Math.abs(last)?395:620)/Math.sqrt(mass);
 const force=powered&&target*last>=0&&target!==0?last+clamp(target-last,-rate*dt,rate*dt):0;
 b.axleJerk=(force-last)/dt;b.axleAccel=force;
 return force+bypass;
}
function contactLoad(b,model){
 const slope=Math.hypot(b.floorX,b.floorZ),cos=1/Math.sqrt(1+slope*slope);
 const steep=smooth01((slope-.44)/.45);
 const friction=tyreFriction(b)*model.grip;
 // Racing compounds supply high grip on designed roads. Loose ground
 // and steep rock are limited by the actual normal load, even at rest.
 const normal=gravityMS*cos,limit=normal*friction;
 return {cos,slope,steep,normal,limit};
}
function wheelThrust(b,load,request,fx,fz){
 if(!load||!load.steep)return request;
 const uphill=b.floorX*fx+b.floorZ*fz;
 const along=1/Math.sqrt(1+uphill*uphill);
 return lerp(request,clamp(request,-load.limit,load.limit)*along,load.steep);
}
// Resolve gravity on the tangent plane as a vector. A speed magnitude
// clamped to zero cannot roll backwards or slide down a side slope.
function slopeVelocity(b,load,gx,gz,brake,force,dt){
 const s=load.slope;
 if(s<1e-6)return;
 const n=load.cos,ux=b.floorX/s,uz=b.floorZ/s;
 const grade=b.floorX*gx+b.floorZ*gz;
 const normalG=gravityMS*n*n;
 const demand=normalG*s,staticLimit=load.limit*n;
 const hold=Math.min(demand,staticLimit);
 const forward=ux*gx+uz*gz;
 // Transverse grip and brakes share the friction budget. Sliding and
 // spinning the drive wheels leave less grip to arrest a sideways fall.
 const side=uz*gx-ux*gz;
 const spent=Math.min(1,Math.abs(force)/Math.max(.01,staticLimit));
 const grip=hold*Math.sqrt(Math.max(0,1-spent*spent))*(1-.7*b.slide);
 const resist=clamp(demand*side,-grip,grip);
 const brakeHold=brake*Math.min(hold,Math.abs(demand*forward))*Math.sign(forward);
 const simple=grade*normalG*b.land;
 b.vx-=lerp(simple*gx,demand*ux+resist*gz-brakeHold*gx,load.steep)*dt;
 b.vz-=lerp(simple*gz,demand*uz-resist*gx-brakeHold*gz,load.steep)*dt;
}
function syncVelocity(b){
 b.speed=Math.hypot(b.vx,b.vz);
 b.travel=b.speed>.025?Math.atan2(b.vx,-b.vz):motionHeading(b);
 b.slip=wrap(motionHeading(b)-b.travel);
}
// Reject a discontinuous step at the leading tyre. A downward change
// is never corrected here: it removes the support and starts a fall.
function terrainStep(g,fromX,fromZ,oldFloor,oldX,oldZ,oldSurface,dt){
 const b=g.b;
 if(oldSurface==='water'||b.surface==='water'||b.surface==='ramp'||b.onShoe||b.highLane||b.tumbling||
    b.supportHeight===null||oldFloor<-.1)return false;
 const dx=b.x-fromX,dz=b.z-fromZ,motion=Math.hypot(dx,dz);
 const rise=b.floor-oldFloor,above=b.floor+.40-b.y;
 if(above<.06||motion<1e-7||rise<.01||b.flight&&b.y>oldFloor+1.6)return false;
 const climb=dx*b.floorX+dz*b.floorZ,grade=Math.hypot(b.floorX,b.floorZ);
 const rough=b.surface==='basalt'||b.surface==='snow'||b.surface==='grass'||b.surface==='gravel';
 const abrupt=rise>Math.max(rough?.56:1.18,Math.max(0,climb)*1.4+.22);
 if(!abrupt&&(grade<1.48||climb<=0||b.vy*dt>=climb*.88))return false;
 // A wall at the side of a road removes only the component into the
 // face. Preserve the kinetic energy of a glancing pass along the wall.
 const nx=climb>.001?-b.floorX/grade:-dx/motion,nz=climb>.001?-b.floorZ/grade:-dz/motion;
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 const front=-(fx*nx+fz*nz),side=nx*fz-nz*fx;
 const reach=front*(front>0?g.model.nose:g.model.length*2.12);
 const offset=side*g.model.halfWidth;
 const x=b.x+fx*reach-fz*offset,z=b.z+fz*reach+fx*offset;
 const y=b.y+Math.min(.45,rise*.31)-.18;
 const strike=roadImpact(g,{x,y,z,nx,nz},'stone');
 b.x=fromX;b.z=fromZ;b.floor=oldFloor;b.floorX=oldX;b.floorZ=oldZ;b.surface=oldSurface;
 if(strike.normal>0){
  const dv=strike.normal/g.model.mass;
  rollImpact(g,x,y,z,nx*dv,0,nz*dv);
  contactFeedback(g,x,z,nx,nz,dv,y);
 }
 syncVelocity(b);
 return strike.closing>1.8;
}
// A change of plane turns part of the incident velocity into a normal
// impulse. Do not let the suspension lift a car over a bank for free.
function compressSlope(g,vertical,ground){
 const b=g.b,closing=vertical-b.vy;
 if(ground<.88||b.surface==='ramp'||b.onShoe||b.highLane||b.tumbling||closing<.68)return vertical;
 const steep=smooth01((Math.hypot(b.floorX,b.floorZ)-.44)/.45);
 if(steep===0)return vertical;
 const impulse=closing*steep/(1+b.floorX*b.floorX+b.floorZ*b.floorZ);
 b.vx-=b.floorX*impulse;b.vz-=b.floorZ*impulse;b.vy+=impulse;
 syncVelocity(b);
 return b.floorX*b.vx+b.floorZ*b.vz;
}
function pitchInertia(a){
 const length=5.5*a.model.length,height=roofHeight[a.vehicle]+.4;
 return (length*length+height*height)/12;
}
// In free flight the three angular rates carry over from the last
// contact. Only aerodynamic drag (and the directed jet in hullMotion)
// can change them. No hidden spring tracks the road beneath the car.
function coastAttitude(g,dt){
 const b=g.b,drag=.065+.0018*b.speed;
 b.pitchRate*=Math.exp(-drag*dt);b.pitch=wrap(b.pitch+b.pitchRate*dt);
 if(!b.tumbling){
  b.rollRate*=Math.exp(-drag*dt);b.roll=wrap(b.roll+b.rollRate*dt);
  if(Math.abs(b.roll)>1.12)b.tumbling=true;
 }
}
// Resolve a pitched landing at the axle which reaches the road first.
// The denominator includes the contact arm and transverse inertia. The
// second axle takes the rest of the load as the suspension settles.
function touchdownTorque(g,grade,closing){
 const b=g.b;
 if(b.tumbling||closing<1)return;
 const delta=wrap(b.pitch-Math.atan(grade)),lean=smooth01((Math.abs(delta)-.028)/.28);
 if(lean<=0)return;
 const arm=-Math.sign(delta)*g.model.length*1.75*lean;
 const inertia=pitchInertia(g);
 const impulse=Math.max(0,closing-arm*b.pitchRate)/(1+arm*arm/inertia);
 b.pitchRate=clamp(b.pitchRate+arm*impulse/inertia,-5.7,5.7);
 if(closing>14){
  const along=arm*Math.cos(b.pitch);
  contactFeedback(g,b.x+Math.sin(b.yaw)*along,b.z-Math.cos(b.yaw)*along,0,0,closing*.55,b.floor+.08,Math.cos(delta)<0);
 }
}
function accelerationSample(b,vx,vy,vz,dt){
 const ax=(b.vx-vx)/dt,ay=(b.vy-vy)/dt,az=(b.vz-vz)/dt;
 b.jerkX=(ax-b.ax)/dt;b.jerkY=(ay-b.ay)/dt;b.jerkZ=(az-b.az)/dt;
 b.ax=ax;b.ay=ay;b.az=az;
}
