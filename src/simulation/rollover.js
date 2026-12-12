// Cross-section of the tyres, body sides and roof, in the same axle frame as transformBoat.
const roofHeight=[1.28,1.76,1.38,2.20,1.20,1.38];
function supportDepth(a,angle){
 const s=Math.abs(Math.sin(angle)),c=Math.cos(angle),w=a.model.halfWidth;
 return Math.max(.40*c+.84*w*s,-.22*c+w*s,-roofHeight[a.vehicle]*c+.56*w*s);
}
function chassisBounds(a){
 const b=a.b;
 if(Math.abs(b.roll)<.055)return [b.y-.40,b.y+roofHeight[a.vehicle]];
 return [b.y-supportDepth(a,b.roll),b.y+supportDepth(a,b.roll+Math.PI)];
}
function rollInertia(a){
 const width=a.model.halfWidth*1.7,height=roofHeight[a.vehicle]+.40;
 return (width*width+height*height)/12;
}
function rollImpact(a,x,y,z,dvx,dvy,dvz){
 const b=a.b,cy=Math.cos(b.yaw),sy=Math.sin(b.yaw),across=(x-b.x)*cy+(z-b.z)*sy;
 const side=dvx*cy+dvz*sy,centre=.38*roofHeight[a.vehicle],arm=b.y+centre*Math.cos(b.roll)-y;
 const track=a.model.halfWidth*.84,cg=.40+centre;
 // With both wheel tracks loaded, the initial pivot is the outside tyre, not the free body's centre.
 const bearing=b.flight||b.tumbling?0:1-Math.abs(b.edgeBias);
 const inertia=rollInertia(a)+bearing*(track*track+cg*cg);
 const kick=clamp((side*arm+dvy*across)/inertia,-9,9);
 if(b.tumbling){b.rollRate=clamp(b.rollRate+kick,-11,11);return;}
 const threshold=b.flight?.75:Math.sqrt(2*9.81*(Math.hypot(cg,track)-cg)/inertia);
 if(Math.abs(kick+b.rollRate)>=threshold&&Math.abs(side)+Math.abs(dvy)>4){
  b.tumbling=true;b.rollRate=clamp(b.rollRate+kick,-11,11);
 }else b.rollRate+=clamp(kick,-.7,.7);
}
function guardrailContact(a,rail){
 const b=a.b;
 if((b.x-rail.x)**2+(b.z-rail.z)**2>(rail.radius+a.model.nose+1)**2)return null;
 const [bottom,top]=chassisBounds(a);
 if(top<rail.base||bottom>rail.base+rail.top+.04)return null;
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),width=a.model.width;
 let hit=null;
 for(const [station,r] of hullSections){
  const x=b.x+fx*station*a.model.length,z=b.z+fz*station*a.model.length;
  const along=sat(((x-rail.a[0])*rail.dx+(z-rail.a[2])*rail.dz)*rail.invLength2);
  const px=rail.a[0]+along*rail.dx,pz=rail.a[2]+along*rail.dz,y=lerp(rail.a[1],rail.b[1],along);
  let dx=x-px,dz=z-pz,depth=r*width+.055-Math.hypot(dx,dz),height=clamp(b.y+.18,y+.63,y+.86);
  if(bottom>y+.86||top<y+.63)depth=0;
  if(rail.post&&top>=rail.b[1]&&bottom<rail.b[1]+.86){
   const tx=x-rail.b[0],tz=z-rail.b[2],postDepth=r*width+.08-Math.hypot(tx,tz);
   if(postDepth>depth){dx=tx;dz=tz;depth=postDepth;height=clamp(b.y+.18,rail.b[1],rail.b[1]+.86);}
  }
  if(depth<=0||hit&&depth<=hit.depth)continue;
  const d=Math.hypot(dx,dz);
  if(d<.0001){
   const sign=(b.vx*rail.dz-b.vz*rail.dx)>0?-1:1,length=1/Math.sqrt(rail.invLength2);
   dx=sign*rail.dz/length;dz=-sign*rail.dx/length;
  }else{dx/=d;dz/=d;}
  hit={depth,nx:dx,nz:dz,x:x-dx*r*width,z:z-dz*r*width,y:height};
 }
 return hit;
}
// A sideways departure removes one wheel track's support first. A symmetric ramp launch carries no roll impulse.
function exposedWheels(g,n){
 const b=g.b;
 let side=n.side,width=drivingWidth(n),drop=0;
 if(b.highLane){const p=flywayProfile(n.s);if(!p)return 0;side-=n.w*flyway.lane;width=flyway.half;drop=p.h;}
 else if(b.rampId>=0){
  const ramp=g.r.world?.ramps.find(f=>f.id===b.rampId);if(!ramp)return 0;
  const pos=featureCoords(ramp,b.x,b.z);side=pos.side;width=4.3;drop=rampRise*(pos.along/rampRun+.5);
 }else if(n.kind==='bridge'||n.kind==='dock')drop=n.h;
 else if(g.r.topology.lines.get(n.line)?.lift)drop=n.h-g.r.at(n.s).h;
 if(drop<1.15||b.surface==='snow'||Math.abs(side)>width+g.model.halfWidth)return 0;
 const across=Math.cos(b.yaw-n.yaw)*Math.sign(side),track=g.model.halfWidth*.84*Math.abs(across);
 if(track<.25)return 0;
 return across*sat(1-(width-Math.abs(side))/track)*sat((drop-.8)/2);
}
function tumbleStep(g,dt,ground,bank,closing){
 const b=g.b,angle=wrap(b.roll-Math.atan(bank)),cg=.38*roofHeight[g.vehicle];
 if(b.flight){b.rollRate+=(-1.55*b.steer-.18*b.rollRate)*dt;}
 else{
  const derivative=(supportDepth(g,angle+.012)-supportDepth(g,angle-.012))/.024;
  if(closing>1)b.rollRate=(b.rollRate-clamp(derivative*closing*.34,-3.8,3.8))*lerp(.58,.79,ground);
  const height=supportDepth(g,angle)+cg*Math.cos(angle),arm=derivative-cg*Math.sin(angle);
  const gravity=-9.81*arm/(rollInertia(g)+height*height+arm*arm);
  const buoyancy=-5.7*Math.sin(angle);
  // At rest on its roof the drivetrain can rock the body back over the contact corner.
  if(Math.cos(angle)<.45&&Math.abs(b.rollRate)<1.7&&b.throttle>.12)b.rightingTime+=dt;
  else if(Math.cos(angle)>.75||b.throttle<.08)b.rightingTime=0;
  const direction=Math.abs(b.steer)>.18?-Math.sign(b.steer):Math.abs(angle)>.05?-Math.sign(angle):1;
  if(b.rightingTime>.52&&!b.righting)b.righting=direction;
  const assist=!!b.righting&&Math.cos(angle)<.80?b.righting*9.5:0;
  const torque=lerp(buoyancy,gravity,ground)+assist;
  b.rollRate+=(torque-lerp(2.35,1.37,ground)*b.rollRate)*dt;
  if(!ground&&Math.cos(angle)<-.96&&Math.abs(b.rollRate)<.3)b.rollRate+=.75*direction*dt;
 }
 b.rollRate=clamp(b.rollRate,-11,11);b.roll=wrap(b.roll+b.rollRate*dt);
 if(!b.flight&&(Math.abs(angle)<.18&&Math.abs(b.rollRate)<1.8||b.righting&&Math.cos(angle)>.78)){
  if(b.righting)b.rollRate=clamp(b.rollRate,-1.4,1.4);
  b.tumbling=false;b.rightingTime=0;b.righting=0;
 }
}
