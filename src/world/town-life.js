const citizenCoats=[0xd97b53,0x467b86,0xe6b25d,0x8f778b,0x789669,0xca7b72].map(col);
function townLife(mesh,r,focus,t,lite){
 const world=r.world,mill=world.mill;
 if((focus.x-mill.x)**2+(focus.z-mill.z)**2<95**2){
  const {hub,fx,fz}=mill,pt=(ang,d)=>[hub[0]+fx*3.4*Math.cos(ang)-fz*d,hub[1]+3.4*Math.sin(ang),hub[2]+fz*3.4*Math.cos(ang)+fx*d];
  for(let i=0;i<12;i++){const a=i*TAU/12+t*.30,b=a+TAU/12;for(const d of [-.42,.42]){tube(mesh,pt(a,d),pt(b,d),.16,.16,townWood,4);if(i%2===0)tube(mesh,hub,pt(a,d),.10,.10,townWood,4);}
   mesh.quad(pt(a,-.62),pt(a,.62),pt(a+.17,.62),pt(a+.17,-.62),col(0x9d714e));}
 }
 const lights=[col(0xff5147),col(0xffc851),col(0x71f2ac)],dark=col(0x364751);
 for(const s of world.signals){
  if((s.x-focus.x)**2+(s.z-focus.z)**2>125**2)continue;
  const clock=mod(t+s.phase,24);
  for(const face of [0,1]){
   const active=face?(clock<12||clock>=23?0:clock<21?2:1):(clock<9?2:clock<11?1:0);
   const fx=face?-s.fz*s.side:-s.fx,fz=face?s.fx*s.side:-s.fz;
   for(let j=0;j<3;j++){const c=signalLamp(s,face,j),p=[c[0]+fx*.33,c[1],c[2]+fz*.33],tip=[p[0]+fx*.055,p[1],p[2]+fz*.055];
    tube(mesh,p,tip,.19,.19,active===j?lights[j]:dark,6);}
  }
 }
 for(const [j,b] of world.streets.entries()){
  if(b.len<24||b.w<2.6)continue;
  const n=Math.max(1,Math.floor(b.len/38));
  for(let i=0;i<n;i++){
   const dir=(i+j)%2?1:-1,d=mod(dir*t*(6.5+(j%4))+i*b.len/n+j*11,b.len);
   if(d<3||d>b.len-3)continue;
   const lane=-dir*b.w*.42,x=b.x+b.fx*d-b.fz*lane,z=b.z+b.fz*d+b.fx*lane;
   if((x-focus.x)**2+(z-focus.z)**2>(lite?70:120)**2)continue;
   const near=r.nearestCorridor(x,z);if(near.dist<near.w+2)continue;
   townCar(mesh,x,townSurface(x,z).h,z,b.fx*dir,b.fz*dir,townCarPaints[(i*3+j)%townCarPaints.length]);
  }
 }
 for(const a of world.residents){
  const dd=(focus.x-a.x)**2+(focus.z-a.z)**2;if(dd>(lite?55:83)**2)continue;
  const phase=a.phase+t*.47,pos=a.length*Math.sin(phase),x=a.x+a.fx*pos,z=a.z+a.fz*pos;
  const walk=!!a.length,sign=Math.cos(phase)>=0?1:-1,fx=walk?a.fx*sign:a.fz*a.sign,fz=walk?a.fz*sign:-a.fx*a.sign;
  const swing=walk?Math.sin(a.phase+t*5.1)*Math.abs(Math.cos(phase)):0,y=a.y+.038*Math.abs(swing);
  const p=(side,up,step)=>[x-fz*side+fx*step,y+up,z+fx*side+fz*step];
  const skin=col(a.color%2?0xce9a77:0xe7b88c),coat=citizenCoats[a.color],trousers=col(0x3a5262);
  for(const k of [-1,1])tube(mesh,p(k*.115,.82,0),p(k*.15,.09,k*swing*.34),.107,.083,trousers,4);
  tube(mesh,p(0,.77,0),p(0,1.41,0),.21,.27,coat,5);
  tube(mesh,p(0,1.43,0),p(0,1.77,.012),.17,.18,skin,6);tube(mesh,p(0,1.71,0),p(0,1.84,0),.194,.159,NAVY,6);
  for(const k of [-1,1]){const wave=!walk&&k===1&&Math.sin(a.phase+t*.86)>.02;
   const elbow=p(k*(wave?.41:.30),wave?1.50:1.11,-k*swing*.14);
   tube(mesh,p(k*.20,1.36,0),elbow,.09,.075,coat,4);
   tube(mesh,elbow,p(k*(wave?.45+.09*Math.sin(t*8):.30),wave?1.83:.96,-k*swing*.24+.10),.066,.052,skin,4);}
 }
}
