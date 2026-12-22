// Cross-section of the tyres, body sides and roof, in the same axle frame as transformBoat.
const roofHeight=vehicleSpecs.map(s=>s.roof);
// The cabin is mostly air. Model mass above the reference chassis as
// lower side rails, drivetrain and running gear, near the wheel hubs.
// Inertias here are per unit mass. Collision impulses have already been
// divided by vehicle mass when converted into a change in velocity.
function rollGeometry(model,roof){
 const width=model.halfWidth,body=.38*roof,hub=.04;
 const ballast=sat(1-1/model.mass),height=lerp(body,hub,ballast);
 const shell=((width*1.7)**2+(roof+.40)**2)/12;
 const spread=ballast*(1-ballast)*(body-hub)**2;
 const inertia=lerp(shell,(width*.94)**2,ballast)+spread;
 const transfer=(height+.4)/(body+.4)*shell/inertia;
 // The suspended body rocks independently over a light axle. As more
 // mass moves to the hubs, the tyre contact supplies the entire torque.
 const sprung=smooth01(1-ballast/.40);
 return {ballast,height,inertia,transfer,sprung};
}
const chassisBalance=VEHICLES.map((model,id)=>rollGeometry(model,roofHeight[id]));
function rollBalance(a){
 return a.model===VEHICLES[a.vehicle]?chassisBalance[a.vehicle]:rollGeometry(a.model,roofHeight[a.vehicle]);
}
function supportDepth(a,angle){
 const s=Math.abs(Math.sin(angle)),c=Math.cos(angle),w=a.model.halfWidth;
 return Math.max(.40*c+.84*w*s,-.22*c+w*s,-roofHeight[a.vehicle]*c+.56*w*s);
}
function chassisBounds(a){
 const b=a.b;
 const sin=Math.sin(b.pitch||0),cos=Math.cos(b.pitch||0),nose=a.model.nose,tail=2.18*a.model.length;
 const front=nose*sin,rear=-tail*sin;
 const angle=cos<0?b.roll+Math.PI:b.roll;
 return [b.y+Math.min(front,rear)-Math.abs(cos)*supportDepth(a,angle),
         b.y+Math.max(front,rear)+Math.abs(cos)*supportDepth(a,angle+Math.PI)];
}
function rollInertia(a){
 return rollBalance(a).inertia;
}
function rollImpact(a,x,y,z,dvx,dvy,dvz){
 const b=a.b,cy=Math.cos(b.yaw),sy=Math.sin(b.yaw),centre=rollBalance(a).height;
 const across=(x-b.x)*cy+(z-b.z)*sy+centre*Math.sin(b.roll);
 const side=dvx*cy+dvz*sy,arm=b.y+centre*Math.cos(b.roll)-y;
 const track=a.model.halfWidth*.84,cg=.40+centre;
 // With both wheel tracks loaded, the initial pivot is the outside tyre, not the free body's centre.
 const bearing=b.flight||b.tumbling?0:1-Math.abs(b.edgeBias);
 const inertia=rollInertia(a)+bearing*(track*track+cg*cg);
 const kick=clamp((side*arm+dvy*across)/inertia,-9,9);
 if(b.flight||b.tumbling){
  const forward=(x-b.x)*sy-(z-b.z)*cy;
  b.pitchRate=clamp(b.pitchRate+((dvx*sy-dvz*cy)*arm+dvy*forward)/pitchInertia(a),-4.8,4.8);
 }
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
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 const sp=b.tumbling||b.flight?Math.sin(b.pitch):0,cp=b.tumbling||b.flight?Math.cos(b.pitch):1;
 let hit=null;
 for(const [station,r] of contactSections[a.vehicle]){
  const x=b.x+fx*station*cp,z=b.z+fz*station*cp;
  const h=b.y+sp*station;
  const low=sp?h-supportDepth(a,b.roll)*Math.abs(cp)-Math.abs(sp)*r:bottom;
  const high=sp?h+supportDepth(a,b.roll+Math.PI)*Math.abs(cp)+Math.abs(sp)*r:top;
  const along=sat(((x-rail.a[0])*rail.dx+(z-rail.a[2])*rail.dz)*rail.invLength2);
  const px=rail.a[0]+along*rail.dx,pz=rail.a[2]+along*rail.dz,y=lerp(rail.a[1],rail.b[1],along);
  let dx=x-px,dz=z-pz,depth=r+.055-Math.hypot(dx,dz),height=clamp(b.y+.18,y+.63,y+.86);
  if(low>y+.86||high<y+.63)depth=0;
  if(rail.post&&high>=rail.b[1]&&low<rail.b[1]+.86){
   const tx=x-rail.b[0],tz=z-rail.b[2],postDepth=r+.055-Math.hypot(tx,tz);
   if(postDepth>depth){dx=tx;dz=tz;depth=postDepth;height=clamp(b.y+.18,rail.b[1],rail.b[1]+.86);}
  }
  if(depth<=0||hit&&depth<=hit.depth)continue;
  const d=Math.hypot(dx,dz);
  if(d<.0001){
   const sign=(b.vx*rail.dz-b.vz*rail.dx)>0?-1:1,length=1/Math.sqrt(rail.invLength2);
   dx=sign*rail.dz/length;dz=-sign*rail.dx/length;
  }else{dx/=d;dz/=d;}
  hit={depth,nx:dx,nz:dz,x:x-dx*r,z:z-dz*r,y:height};
 }
 return hit;
}
// A sideways departure removes one wheel track's support first. A symmetric ramp launch carries no roll impulse.
function exposedWheels(g,n){
 const b=g.b;
 let side=n.side,width=drivingWidth(n),drop=0;
 if(b.onShoe){
  const d=g.r.tour.devices.find(d=>d.s===b.onShoe);
  side-=d.lane;width=shoeHalf;drop=shoeRise*devicePower(g.meet,d,g.meet.time)*sat(1+(n.s-d.at)/shoeRun);
 }else if(b.highLane){const p=flywayProfile(n.s);if(!p)return 0;side-=n.w*flyway.lane;width=flyway.half;drop=p.h;}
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
function landingRoll(g,ground,bank,closing){
 const b=g.b;
 if(b.tumbling||closing<3.6)return;
 const lateral=b.vx*Math.cos(b.yaw)+b.vz*Math.sin(b.yaw);
 const lean=Math.sin(b.roll-Math.atan(bank));
 // A sideways landing catches the downhill wheels. Field width, roof
 // height and the incident velocity determine whether the body trips.
 const load=ground*sat((closing-3.6)/4.8),balance=rollBalance(g);
 const kick=load*(.19*lateral-2.5*lean)*(.52+roofHeight[g.vehicle]*.34)/g.model.halfWidth*balance.transfer;
 if(Math.abs(kick)>1.32&&Math.abs(lateral)>9){
  b.tumbling=true;b.rollRate=clamp(b.rollRate+kick*1.48*balance.sprung,-8,8);
 }else{
  b.rollRate+=clamp(kick,-.72,.72);
  // A crosswise touchdown scrubs lateral velocity as the tyres catch.
  const loss=load*smooth01((Math.abs(lateral)-2)/10)*.45*lateral;
  b.vx-=loss*Math.cos(b.yaw);b.vz-=loss*Math.sin(b.yaw);
  if(loss){b.speed=Math.hypot(b.vx,b.vz);b.travel=Math.atan2(b.vx,-b.vz);b.slip=wrap(motionHeading(b)-b.travel);}
 }
}
function tumbleStep(g,dt,ground,bank,closing){
 const b=g.b,angle=wrap(b.roll-Math.atan(bank)),{height:cg,ballast,inertia:I}=rollBalance(g);
 if(b.flight){
  // Free rotation between contacts. No steering wheels in the air.
  b.rollRate*=Math.exp(-(.085+.024*Math.abs(b.rollRate))*dt);
 }
 else{
  const derivative=(supportDepth(g,angle+.006)-supportDepth(g,angle-.006))/.012;
  const height=supportDepth(g,angle)+cg*Math.cos(angle),arm=cg*Math.sin(angle)-derivative;
  const gravity=9.81*arm/(I+height*height+arm*arm);
  // Velocity of the lowest tyre, sill, or roof corner relative to the road.
  // When the support point changes, its lever can reverse the roll, or
  // convert some of the side-slip into a second bounce.
  // Rolling on the same corner already moves the support height. Only a
  // touchdown or a change of pivot delivers a new collision impulse.
  const old=angle-b.rollRate*dt;
  const previousArm=cg*Math.sin(old)-(supportDepth(g,old+.006)-supportDepth(g,old-.006))/.012;
  const strike=closing>0||Math.abs(previousArm-arm)>.35?Math.max(0,closing-arm*b.rollRate):0;
  if(strike>.04&&ground>.08&&!b.righting){
   const tyre=Math.cos(angle)>.64;
   const restitution=(tyre?.27:.16)*(1-ballast)*sat(strike/5);
   const normal=ground*(1+restitution)*strike/(1+arm*arm/I);
   const cx=Math.cos(b.yaw),cz=Math.sin(b.yaw);
   b.rollRate+=normal*arm/I;
   const slip=b.vx*cx+b.vz*cz+height*b.rollRate;
   const limit=normal*(b.surface==='ice'?.11:tyre?.69:.39);
   const tangent=clamp(-slip/(1+height*height/I),-limit,limit);
   b.rollRate+=height*tangent/I;
   // Loaded suspension and sill deformation dissipate energy only when
   // the running gear or body strikes the ground. Integrate by impulse,
   // so a sustained scrape cannot accrue a fresh impact every step.
   b.rollRate*=Math.exp(-ballast*normal*(tyre?.021:.046));
   b.vx+=cx*tangent;b.vz+=cz*tangent;b.speed=Math.hypot(b.vx,b.vz);
   if(b.speed>.05)b.travel=Math.atan2(b.vx,-b.vz);
   b.slip=wrap(motionHeading(b)-b.travel);
   // Absorb the first part of a rebound in the tyres and suspension.
   // Only energy left after unloading the axle can lift the whole chassis.
   const rebound=Math.max(0,normal-closing)*(1-ballast)*.68;
   const freeEnergy=rebound*rebound-2*gravityMS*(tyre?.22:.13);
   if(freeEnergy>0&&strike>3&&g.seaTime>(b.lastBounce??-1)+.08){
    b.vy=b.floorX*b.vx+b.floorZ*b.vz+Math.sqrt(freeEnergy);
    b.flight=true;b.lastBounce=g.seaTime;
    b.pitchRate+=clamp(-.14*b.omega*tangent,-1.4,1.4);
   }
   if(strike>3.8){
    const x=b.x+arm*cx,z=b.z+arm*cz;
    contactFeedback(g,x,z,0,0,strike*.65,b.floor+.05,Math.cos(angle)<-.3);
    b.slam=Math.max(b.slam,sat(strike/9));
   }
  }
  const buoyancy=-7.8*Math.sin(angle);
  // At rest on its roof the drivetrain can rock the body back over the contact corner.
  if(Math.cos(angle)<.45&&Math.abs(b.rollRate)<1.7&&(b.throttle>.12||ground<.35||g.bot))b.rightingTime+=dt;
  else if(Math.cos(angle)>.75||b.throttle<.08)b.rightingTime=0;
  const direction=Math.abs(b.steer)>.18?-Math.sign(b.steer):Math.abs(angle)>.05?-Math.sign(angle):1;
  const early=Math.abs(b.steer)>.35&&b.throttle>.12;
  if(b.rightingTime>(early?.16:ground<.35?.38:.55)&&!b.righting)b.righting=direction;
  const assist=!!b.righting&&Math.cos(angle)<.80?b.righting*9.5:0;
  const torque=lerp(buoyancy,gravity,ground)+assist;
  // Drag grows as the sill and roof replace the rolling contact patch.
  const damping=b.surface==='ice'?.39:.79+.92*(1-Math.max(0,Math.cos(angle)));
  b.rollRate+=(torque-lerp(2.35,damping,ground)*b.rollRate)*dt;
  if(!ground&&Math.cos(angle)<-.96&&Math.abs(b.rollRate)<.3)b.rollRate+=.75*direction*dt;
 }
 b.rollRate=clamp(b.rollRate,-11,11);b.roll=wrap(b.roll+b.rollRate*dt);
 if(!b.flight&&(Math.abs(angle)<.18&&Math.abs(b.rollRate)<1.8||b.righting&&Math.cos(angle)>.78)){
  if(b.righting)b.rollRate=clamp(b.rollRate,-1.4,1.4);
  b.tumbling=false;b.rightingTime=0;b.righting=0;b.edgeBias=0;
 }
}
