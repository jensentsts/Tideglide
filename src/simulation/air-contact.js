// For an airborne pair the flat, tapered racing footprint is no longer
// a reliable separating shape. Transform the cabin, sill and wheel volume
// in exactly the same local axes as the sprung car (right, up, back).
function spatialChassis(a){
 const {b,model:m}=a,cy=Math.cos(b.yaw),sy=Math.sin(b.yaw),cp=Math.cos(b.pitch),sp=Math.sin(b.pitch);
 const cr=Math.cos(b.roll),sr=Math.sin(b.roll),right=[cy,0,sy],up=[-sy*sp,cp,cy*sp];
 const axes=[add(mul(right,cr),mul(up,sr)),add(mul(up,cr),mul(right,-sr)),[-sy*cp,-sp,cy*cp]];
 const cabin=roofHeight[a.vehicle],tail=2.22*m.length;
 const half=[.91*m.halfWidth,(cabin+.40)/2,(m.nose+tail)/2];
 const box=add(add([b.x,b.y,b.z],mul(axes[1],half[1]-.4)),mul(axes[2],half[2]-m.nose));
 // Keep the swept cabin in place. A lower mass centre changes the
 // torque arms, never the overlapping volumes used for separation.
 const balance=rollBalance(a),centre=add(box,mul(axes[1],balance.height-(half[1]-.4)));
 const inv=1/m.mass;
 // Use the same longitudinal roll axis as roadside and landing impacts.
 const spin=half.map((_,i)=>3*inv/(half[(i+1)%3]**2+half[(i+2)%3]**2));
 spin[2]=inv/balance.inertia;
 return {b,axes,half,box,centre,spin,inv};
}
function volumeContact(a,d){
 const one=spatialChassis(a),two=spatialChassis(d),offset=sub(one.box,two.box);
 const axes=[...one.axes,...two.axes];
 for(const u of one.axes)for(const v of two.axes){
  const axis=cross(u,v),sq=dot3(axis,axis);
  if(sq>1e-7)axes.push(mul(axis,1/Math.sqrt(sq)));
 }
 const extent=(body,n)=>body.axes.reduce((s,u,i)=>s+body.half[i]*Math.abs(dot3(u,n)),0);
 let overlap=Infinity,normal;
 for(const axis of axes){
  const side=dot3(offset,axis),depth=extent(one,axis)+extent(two,axis)-Math.abs(side);
  if(depth<=0)return null;
  if(depth<overlap){overlap=depth;normal=side<0?mul(axis,-1):axis;}
 }
 // Choose the closest point in the overlapping faces rather than an
 // arbitrary far corner when two edges happen to be almost parallel.
 const face=(body,to)=>{
  let p=body.box;
  for(let i=0;i<3;i++){
   const axis=body.axes[i],half=body.half[i];
   p=add(p,mul(axis,clamp(dot3(axis,to),-half,half)));
  }
  return p;
 };
 const p=mul(add(face(one,mul(offset,-1)),face(two,offset)),.5);
 return {one,two,normal,overlap,x:p[0],y:p[1],z:p[2],nx:normal[0],ny:normal[1],nz:normal[2]};
}
function angularResponse(body,torque){
 let value=[0,0,0];
 for(let i=0;i<3;i++){
  const axis=body.axes[i];value=add(value,mul(axis,dot3(torque,axis)*body.spin[i]));
 }
 return value;
}
function pairImpulse(h){
 const {one,two,normal:n}=h,p=[h.x,h.y,h.z];
 const velocity=body=>{
  const {b,axes}=body;
  const w=add(add(mul(axes[0],b.pitchRate),mul(axes[1],-b.omega)),mul(axes[2],b.rollRate));
  return add([b.vx,b.vy,b.vz],cross(w,sub(p,body.centre)));
 };
 const delta=()=>sub(velocity(one),velocity(two));
 const mass=(body,axis)=>{
  const torque=cross(sub(p,body.centre),axis);
  return body.inv+dot3(torque,angularResponse(body,torque));
 };
 const kick=(body,j)=>{
  const {b,axes,inv}=body,turn=angularResponse(body,cross(sub(p,body.centre),j));
  b.vx+=j[0]*inv;b.vy+=j[1]*inv;b.vz+=j[2]*inv;
  b.pitchRate+=dot3(turn,axes[0]);b.omega-=dot3(turn,axes[1]);b.rollRate+=dot3(turn,axes[2]);
 };
 const exchange=(axis,magnitude)=>{
  kick(one,mul(axis,magnitude));kick(two,mul(axis,-magnitude));
 };
 const closing=-dot3(delta(),n);
 if(closing<=0)return 0;
 const hit=1.16*closing/(mass(one,n)+mass(two,n));
 exchange(n,hit);
 const after=delta(),along=sub(after,mul(n,dot3(after,n))),speed=Math.sqrt(dot3(along,along));
 if(speed>.001){
  const t=mul(along,1/speed),drag=Math.min(contactFriction(one.b),contactFriction(two.b))*hit;
  exchange(t,-Math.min(drag,speed/(mass(one,t)+mass(two,t))));
 }
 for(const {b} of [one,two]){
  if(Math.abs(b.rollRate)>2.6)b.tumbling=true;
  if(!b.flight&&b.land>.7){
   // Measure separation along the supporting plane. A downward impulse
   // still loads the axle until the next suspension step.
   const slope=b.floorX*b.vx+b.floorZ*b.vz;
   const length=Math.hypot(1,b.floorX,b.floorZ),up=(b.vy-slope)/length;
   const lift=up>0?Math.sqrt(Math.max(0,up*up-2*gravityMS*.28)):up;
   const correction=(lift-up)/length;
   b.vx-=b.floorX*correction;b.vz-=b.floorZ*correction;b.vy+=correction;
   b.flight=lift>0;
  }else if(b.vy>2.4)b.flight=true;
  syncVelocity(b);
 }
 return hit;
}
function resolveVolumeContact(a,d,h){
 const {one,two,x,y,z,nx,ny,nz}=h;
 const impulse=pairImpulse(h);
 // Exclude the planted axle's vertical degree of freedom when sharing
 // penetration correction. The free body clears the roof in a single pass.
 const movable=(one.b.flight?one.inv:0)+(two.b.flight?two.inv:0);
 const total=one.inv+two.inv;
 const separate=(h.overlap+.001)/Math.max(total*.2,total*(nx*nx+nz*nz)+movable*ny*ny);
 for(const [car,scale] of [[a,one.inv],[d,-two.inv]]){
  const b=car.b;
  b.x+=nx*scale*separate;b.z+=nz*scale*separate;
  // A planted axle cannot be pushed below its support.
  if(b.flight)b.y+=ny*scale*separate;
  contactFeedback(car,x,z,nx*Math.sign(scale),nz*Math.sign(scale),impulse*Math.abs(scale),y,Math.cos(b.roll)<-.4);
 }
}
