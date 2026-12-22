const citizenCoats=[0xf06442,0x236f8a,0xf5bc41,0xa3567b,0x63a456,0x45c1b7,0xffedd5,0x4375cd].map(col);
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
   const lane=-dir*1.035,x=b.x+b.fx*d-b.fz*lane,z=b.z+b.fz*d+b.fx*lane;
   if((x-focus.x)**2+(z-focus.z)**2>(lite?70:120)**2)continue;
   const near=r.nearestCorridor(x,z);if(near.dist<drivingWidth(near)+3.1)continue;
   townCar(mesh,x,townSurface(x,z).h-.16,z,b.fx*dir,b.fz*dir,townCarPaints[(i*3+j)%townCarPaints.length]);
  }
 }
 for(const a of world.residents){
  const dd=(focus.x-a.x)**2+(focus.z-a.z)**2;
  if(dd>(a.sidewalk?(lite?33:61):lite?53:95)**2)continue;
  drawResident(mesh,a,t,dd,focus.speed||0,lite);
 }
 for(const b of world.houses){
  if(!b.balcony||(b.x-focus.x)**2+(b.z-focus.z)**2>(lite?49:92)**2)continue;
  balconyCloth(mesh,b,t);
 }
}

// A waving spectator, a photographer, a shopkeeper and a walker have separate
// poses. Motion derives from race time, so a paused replay never drifts.
const citizenSkin=[0xe6ae7f,0xc98255,0xffcb95,0xab6648].map(col),citizenPants=[0x293943,0x435d71,0x62483f].map(col);
const citizenHair=[0x433128,0x845039,0xd28b44,0x28333b].map(col);
function drawResident(mesh,a,t,dd,speed,lite){
 const close=dd<(lite?18:36)**2,far=dd>(lite?26:51)**2;
 const walk=a.role==='walk',photo=a.role==='photo',flag=a.role==='flag',shop=a.role==='vendor';
 const clock=t*(.47+.024*(a.color%3))+a.phase,phase=Math.sin(clock),dir=Math.cos(clock);
 const step=walk?phase*a.length:0,end=phase<0?a.a:a.b;
 const x=end?lerp(a.x,end.x,Math.abs(phase)):a.x+a.fx*step,z=end?lerp(a.z,end.z,Math.abs(phase)):a.z+a.fz*step;
 const y=end?lerp(a.y,end.y,Math.abs(phase)):a.sidewalk?townSurface(x,z).h-.06:a.y;
 const k=walk?(dir>=0?1:-1):a.sign;
 const fx=walk?a.fx*k:a.fz*k,fz=walk?a.fz*k:-a.fx*k;
 const sway=Math.sin(t*2.1+a.phase),pace=Math.abs(dir);
 const swing=walk?Math.sin(step*PI/.72)*pace:0;
 const pupil=a.role==='pupil',officer=a.role==='officer';
 const cheer=flag||a.role==='fan'?smooth01((48-Math.sqrt(dd))/22)*sat((speed-4)/17):0;
 const jump=!walk&&!shop&&!photo&&a.color%3===1?Math.max(0,Math.sin(t*6.1+a.phase))*.126*cheer:0;
 const size=(pupil?.79:1)+.09*Math.sin(a.phase*3.78);
 const base=jump+.016*Math.abs(swing),hand=.5+.5*Math.sin(t*(4.2+cheer*3)+a.phase);
 const p=(side,up,fore=0)=>[x+size*(-fz*side+fx*fore),y+base+size*up,z+size*(fx*side+fz*fore)];
 const skin=citizenSkin[a.color%4],coat=officer?NAVY:a.role==='medic'?CHALK:pupil?citizenCoats[1]:citizenCoats[a.color],pants=citizenPants[a.color%3];
 const cap=officer||pupil||a.color%3===2||flag||shop,top=officer?NAVY:pupil?GOLD:shop?CHALK:cap?citizenCoats[(a.color+4)%8]:citizenHair[a.color%4];
 const panel=(u,w,low,high,v,c)=>mesh.quad(p(u,low,v),p(w,low,v),p(w,high,v),p(u,high,v),c);
 if(!far){
  const shade=col(0x877b6c);
  const at=(side,fwd)=>[x-fz*side+fx*fwd,y+.016,z+fx*side+fz*fwd];
  mesh.quad(at(-.27,-.14),at(.21,-.18),at(.34,.08),at(-.17,.21),shade);
 }
 const limb=(A,B,r,c)=>{
  const dx=A[0]-B[0],dy=A[1]-B[1],dz=A[2]-B[2],span=-fz*dx+fx*dz;
  const scale=r/(Math.hypot(span,dy)||1),nx=-fz*dy*scale,ny=-span*scale,nz=fx*dy*scale;
  const at=(q,sign)=>[q[0]+sign*nx,q[1]+sign*ny,q[2]+sign*nz];
  mesh.quad(at(A,1),at(A,-1),at(B,-1),at(B,1),c);
  if(!far){
   const cross=(q,sign)=>[q[0]+sign*fx*r,q[1],q[2]+sign*fz*r];
   mesh.quad(cross(A,1),cross(A,-1),cross(B,-1),cross(B,1),c);
  }
 };
 const tapered=(low,high,wa,wb,depth,c)=>{
  const corners=(y,w)=>[p(-w,y,-depth),p(w,y,-depth),p(w,y,depth),p(-w,y,depth)],A=corners(low,wa),B=corners(high,wb);
  for(let j=0;j<4;j++)mesh.quad(A[j],A[(j+1)%4],B[(j+1)%4],B[j],j%2?tone(c,.84):c);
  if(!far)mesh.quad(...B,tone(c,1.06));
 };
 if(far){
  limb(p(0,.8),p(0,.07),.162,pants);
  limb(p(0,.75),p(0,1.42),.26,coat);
  limb(p(0,1.42),p(0,1.78),.18,skin);
 }else{
  for(const s of [-1,1]){
   const ankle=p(s*.126,.08+Math.max(0,Math.cos(step*PI/.72)*s)*.13*Math.abs(swing),s*swing*.35);
   limb(p(s*.114,.83),ankle,.091,pants);
   if(close)mesh.quad([ankle[0]+fz*.09,ankle[1]-.065,ankle[2]-fx*.09],[ankle[0]-fz*.09,ankle[1]-.065,ankle[2]+fx*.09],
    [ankle[0]-fz*.09+fx*.19,ankle[1]-.05,ankle[2]+fx*.09+fz*.19],[ankle[0]+fz*.09+fx*.19,ankle[1]-.05,ankle[2]-fx*.09+fz*.19],NAVY);
  }
  tapered(.76,1.39,.195,.242,.132,coat);
  tapered(1.39,1.74,.131,.16,.145,skin);
  tapered(1.68,1.82,.18,.148,.164,top);
  if(close){
   if(cap)mesh.quad(p(-.17,1.71,.12),p(.17,1.71,.12),p(.14,1.68,.28),p(-.14,1.68,.28),top);
   for(const s of [-1,1])panel(s*.063-.016,s*.063+.016,1.54,1.60,.154,NAVY);
   if(shop){panel(-.155,.155,.69,1.25,.146,CHALK);panel(-.11,.11,.83,1.00,.153,townWood);}
   else panel(-.202,.202,1.07,1.155,.142,a.color===6?RED:CHALK);
  }
 }
 for(const s of [-1,1]){
  if(far&&!flag&&!cheer)continue;
  const raise=flag&&s===1?1:walk||shop?0:cheer*(s===1||a.color%2===0?1:.22);
  const wave=raise*(.5+hand*.5);
  const shoulder=p(s*.208,1.32);
  const elbow=photo?p(s*.27,1.21,.21):p(s*(.29+.14*raise),1.06+raise*.43,-s*swing*.16);
  const wrist=photo?p(s*.14,1.55,.30):shop?p(s*.19,1.02+.09*sway,.29):p(s*(.30+wave*.36),.90+.91*raise+.15*wave,.10-s*swing*.25);
  limb(shoulder,elbow,.090,coat);
  limb(elbow,wrist,.066,skin);
  if(flag&&s===1){
   const offset=.16*sway+.24*(hand-.5)*cheer;
   const at=(u,h)=>[wrist[0]-fz*(u+offset*h)+fx*u*sway*.18,wrist[1]+h+u*.08*Math.sin(t*9+a.phase),wrist[2]+fx*(u+offset*h)+fz*u*sway*.18];
   limb(at(0,-.10),at(0,.96),.027,townMetal);
   const f=[RED,GOLD,MINT,col(0x4599ff)][a.color%4];
   mesh.quad(at(0,.55),at(0,.94),at(.61,.91),at(.61,.55),f);
   mesh.tri(at(.61,.55),at(.61,.91),at(.91,.71),CHALK);
  }
 }
 if(photo&&!far){panel(-.19,.19,1.43,1.66,.31,NAVY);panel(-.08,.08,1.47,1.61,.34,MINT);}
}
function balconyCloth(mesh,b,t){
 const {x,z,fx,fz,style,side}=b,y=b.base+b.windows[0]-.06;
 const point=(along,u,phase)=>{
  const v=-side*(b.depth+1.235+u*(.18+.12*Math.sin(3.8*t+phase)));
  return [x+fx*along-fz*v,y-u*.86,z+fz*along+fx*v];
 };
 for(let i=0;i<(style%2?3:1);i++){
  const pos=b.front*.37-i*.93,color=citizenCoats[(style+i*3)%8];
  const cloth=(level,d)=>point(pos+d,level,style+d+i);
  const band=(a,c,dye)=>mesh.quad(cloth(a,-.38),cloth(a,.38),cloth(c,.38),cloth(c,-.38),dye);
  band(0,.73,color);band(.73,.86,CHALK);band(.86,1,color);
 }
}
