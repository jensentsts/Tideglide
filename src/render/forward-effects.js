function forwardEffect(mesh,m,f){
 const age=m.time-f.born,hit=f.hitAt!=null&&m.time>=f.hitAt,a=m.racers[f.owner],target=m.racers[f.target];
 if(!a||!target)return;
 const b=target.b,ray=f.kind==='ray',dye=ray?MINT:col(0xff9f54),ivory=CHALK;
 if(hit){
  if(f.hitX==null)return;
  const u=sat((m.time-f.hitAt)/.28),color=f.blocked?MINT:dye;
  for(let i=0;i<9;i++){
   const phi=i*TAU/9+.15,dx=Math.cos(phi),dz=Math.sin(phi);
   const p=(r,h,side)=>[f.hitX+dx*r-dz*side,f.hitY+h,f.hitZ+dz*r+dx*side];
   const r=.85+2.9*u,w=.21*(1-u);
   mesh.tri(p(r,.6*u,-w),p(r+1.4*(1-u),.28+.85*(i%3)*u,0),p(r,.6*u,w),i%3?color:ivory);
  }
  return;
 }
 const z=b.z,x=b.x,y=b.y+1.15,time=m.time;
 const radius=1.95+.20*Math.cos(9*age);
 for(let k=0;k<4;k++){
  const theta=k*Math.PI/2+time*.7,p=(angle,r,h)=>[x+Math.cos(angle)*r,y+h,z+Math.sin(angle)*r];
  mesh.quad(p(theta-.20,radius,.07),p(theta+.20,radius,.07),p(theta+.14,radius+.16,0),p(theta-.14,radius+.16,0),dye);
 }
 if(ray){
  const fx=Math.sin(f.yaw),fz=-Math.cos(f.yaw);
  const p=(s,d,h)=>[f.x+fx*s-fz*d,f.y+h,f.z+fz*s+fx*d];
  for(const sign of [-1,1]){
   const nose=p(1.32,0,.17),spine=p(-.10,0,.40),wing=p(-.37,sign*1.17,.08+.12*Math.sin(age*13)),tail=p(-1.05,sign*.22,0);
   mesh.tri(nose,wing,spine,dye);mesh.tri(spine,wing,tail,col(0x27636e));
   mesh.tri(wing,p(-.25,sign*.85,.14),p(.64,sign*.32,.17),ivory);
   mesh.tri(tail,p(-3.35-.48*Math.sin(age*21),sign*.20,-.12),p(-.81,sign*.43,0),dye);
  }
 }else{
  const car=a.b,start=[car.x+Math.sin(car.yaw)*2.2,car.y+.85,car.z-Math.cos(car.yaw)*2.2],end=[x,y,z];
  const dx=x-start[0],dz=z-start[2],len=Math.hypot(dx,dz)||1;
  const width=.048+.13*smooth01(age/.34),phase=Math.floor(age*17);
  let prev=start;
  for(let i=1;i<=7;i++){
   const u=i/7,wave=Math.sin(i*8.4+phase*3.2)*Math.sin(Math.PI*u),next=[lerp(start[0],x,u)-dz/len*wave*.62,lerp(start[1],end[1],u)+wave*.48,lerp(start[2],z,u)+dx/len*wave*.62];
   tube(mesh,prev,next,width,width*.74,i%3?dye:ivory,4);prev=next;
  }
 }
}
