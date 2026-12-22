// The solid hardware sits outside the verge. Only spray and moving
// water cross a racing line. All effects use the same two valve positions.
function valveHead(q,side,t,snow){
 const v=side*(drivingWidth(q)+.75),base=featurePoint(q,0,v,0);
 const aim=Math.sin(2.6*t+q.s)*2.6;
 const p=(u,l,h)=>[base[0]+q.fx*u+q.fz*l*side,base[1]+h,base[2]+q.fz*u-q.fx*l*side];
 function stream(f,fan,lift=0){
  const travel=1.3+f*(Math.abs(v)-q.w*.11-1.3);
  const u=f*(aim+fan*(snow?6.9:6.5));
  return p(u,travel,2.58+f*((snow?5.6:2.6)*(1-f)+lift-2.42+q.grade*u+q.bank*v));
 }
 return {p,stream};
}
function valveMist(out,g,eye,t){
 if(!g.mechanisms)return;
 for(const d of g.r.tour?.devices||[]){
  if(!d.side||d.kind==='tide')continue;
  const snow=d.kind==='snow',power=devicePower(g.meet,d,g.meet.time);
  for(const s of [d.at+15,d.at+45]){
   const q=g.r.at(s);
   if((q.x-eye[0])**2+(q.z-eye[2])**2>116**2)continue;
   for(const side of [-1,1]){
    const on=(1-side*valveDirection(d,s,power))/2;
    if(on<.01)continue;
    const {stream}=valveHead(q,side,t,snow);
    for(let i=0;i<66;i++){
     const a=i*2.4+s,f=mod(i*.619+t*(snow?.91:1.37),1),fog=i<26;
     const p=stream(f,Math.sin(a)*(.65+.46*f),Math.cos(a*1.36)*(snow?1.55:.88));
     const alpha=Math.sin(PI*f)*on;
     out.push([...p,(fog?(snow?1.7:1.17):.085)*(.38+f),alpha*(fog?(snow?.30:.19):.96),
      snow?[.91,.965,1]:[.62,.82,.95],fog?3:1]);
    }
   }
  }
 }
}
function drawValveBanks(mesh,r,d,t,power,lite){
 const snow=d.kind==='snow',water=d.kind==='tide',paint=col(snow?0xf69c35:0x1593a8);
 const white=col(0xf3ffff),copper=col(0xd75d37),aqua=col(0x77fbea);
 const pipe=(a,b,r,c,n=6)=>tube(mesh,a,b,r,r,c,n);
 function cannon(q,side,on){
  const {p,stream}=valveHead(q,side,t,snow),ink=blend(MINT,RED,on);
  tube(mesh,p(0,0,-1.56),p(0,0,.46),.78,.64,NAVY,6);
  pipe(p(0,0,.46),p(0,0,2.55),.34,paint);
  for(const k of [.61,1.01,1.41])pipe(p(0,0,k),p(0,0,k+.17),.36,k===1.01?NAVY:CHALK);
  const nozzle=l=>p(Math.sin(2.6*t+q.s)*l*.135,l,2.58+.14*l);
  tube(mesh,nozzle(-.82),nozzle(.83),.74,.57,paint,8);
  pipe(nozzle(-.82),nozzle(-.64),.76,NAVY,8);
  tube(mesh,nozzle(.83),nozzle(1.28),.61,.69,NAVY,8);
  pipe(nozzle(1.04),nozzle(1.24),.70,ink,8);
  pipe(nozzle(1.26),nozzle(1.29),.50,col(0x102436),8);
  pipe(p(0,0,3.17),p(0,0,3.34),.22,NAVY);
  pipe(p(0,0,3.34),p(0,0,3.64),.17,ink);
  if(on<.02)return;
  // Droplets leave the nozzles in diverging ballistic arcs. Let the
  // sprite layer take over at the ends so there is no opaque curtain.
  const jets=lite?6:12;
  for(let i=0;i<jets;i++){
   const u=2*i/(jets-1)-1,phase=i*2.4+q.s;
   for(let k=0;k<5;k++){
    const x=mod(k/5+t*1.94+i*.61,1),y=Math.min(1,x+.08*(1.9-x));
    const point=f=>stream(f*on,u+.06*Math.sin(t*8+phase),.57*Math.cos(phase));
    const a=point(x),b=point(y),v=(snow?.105:.062)*(1-.79*x)*on;
    const h=[v*q.fx,0,v*q.fz],c=i%3&&!snow?col(0x9de6f5):white;
    mesh.quad(sub(a,h),add(a,h),add(b,h),sub(b,h),c);
    mesh.tri(add(a,[0,v,0]),sub(a,[0,v,0]),b,c);
   }
  }
 }
 function paddle(q,side,sign){
  const v=side*(q.w+2.23),base=featurePoint(q,0,v,.18*Math.sin(q.s+t*2.2));
  const p=(u,l,h)=>[base[0]+q.fx*u-q.fz*l,base[1]+h,base[2]+q.fz*u+q.fx*l];
  const light=sign>0?aqua:RED;
  for(const hand of [-1,1]){
   const j=hand*1.31;
   pipe(p(-3.1,j,.21),p(3.1,j,.21),.53,NAVY,7);
   for(const end of [-1,1]){
    pipe(p(end*2.35,j,.74),p(0,j,1.39),.15,paint);
    pipe(p(2.57*end,j,.21),p(2.96*end,j,.21),.56,light,7);
   }
   for(let i=0;i<8;i++){
    const a=i*PI*.25+t*3.4*sign;
    const blade=(l,r)=>p(Math.sin(a)*r,l,1.36-Math.cos(a)*r);
    pipe(p(0,j,1.36),blade(j,1.78),.064,CHALK,4);
    if(hand===1)mesh.quad(blade(-1.34,1.17),blade(1.34,1.17),blade(1.34,2.02),blade(-1.34,2.02),i%2?paint:light);
   }
  }
  pipe(p(0,-1.69,1.36),p(0,1.69,1.36),.27,copper);
  for(const j of [-1,1]){
   pipe(p(-2.4,1.3*j,.32),p(-2.4,1.3*j,3.85),.092,NAVY);
   pipe(p(-2.4,1.3*j,3.4),p(-2.4,1.3*j,3.9),.107,light);
  }
  const panel=(x,y,h=0)=>p(-2.4-h,1.37*x,2.42+y);
  mesh.quad(panel(-1,-.95),panel(1,-.95),panel(1,.95),panel(-1,.95),NAVY);
  for(let i=0;i<2;i++)for(const j of [-1,1]){
   const y=(.53-i*.66)*(sign>0?1:-1),dy=sign>0?-.36:.36;
   mesh.quad(panel(0,y,.03),panel(.64*j,y+dy,.03),panel(.64*j,y+1.9*dy,.03),panel(0,y+.9*dy,.03),light);
  }
 }
 for(const s of [d.at+15,d.at+45]){
  const q=r.at(s),sign=valveDirection(d,s,power);
  for(const side of [-1,1]){
   if(water)paddle(q,side,sign*side);
   else cannon(q,side,(1-sign*side)/2);
  }
 }
 for(let j=0;j<16;j++){
  const s=d.at+j*3.75,q=r.at(s),dir=valveDirection(d,s,power);
  for(const side of [-1,1]){
   const good=dir*side>0,lit=mod(j*(good?1:-1)-t*6,4)<1,ink=good?aqua:RED;
   const pt=(a,b,y)=>signalPoint(r,s+a,side*(q.w*.9+b),t,water,y);
   mesh.quad(pt(0,0,.14),pt(3.3,0,.14),pt(3.3,.31,.14),pt(0,.31,.14),lit?white:ink);
   if(!water)continue;
   const pos=side*q.w*.52;
   const arrow=(a,b)=>signalPoint(r,s+a*(good?1:-1),pos+b,t,true,.27);
   if(j%4===1)for(const k of [-1,1])
    mesh.quad(arrow(1.3,0),arrow(-.65,2*k),arrow(-1.32,2*k),arrow(.51,0),ink);
   for(let i=0;i<(lite?2:5);i++){
    const u=mod(j*1.35+(good?1:-1)*t*7+i*1.6,4.3);
    const lane=pos+q.w*.29*Math.sin(j*15+i*4.4+t*1.35);
    const a=signalPoint(r,s+u,lane,t,true,.12),b=signalPoint(r,s+u+.95,lane,t,true,.12);
    mesh.tri(a,b,add(a,[-q.fz*.24,.085,q.fx*.24]),(i+j)%3?white:ink);
   }
  }
 }
}
function drawRelay(mesh,g,focus,t){
 const r=g.r,m=g.meet,relay=r.relaySite;
 if(!relay||!m)return;
 const armed=relayReady(m,relay,g),age=m.time-(m.signals.get('exit')?.start??-Infinity);
 for(const [i,gate] of relay.gates.entries()){
  const {q,lane,half}=gate;
  if((q.x-focus.x)**2+(q.z-focus.z)**2>150**2)continue;
  const open=i&&age>=0&&age<1.65,water=q.kind==='water';
  const ink=open||armed?col(0x5cffe3):i?col(0xffb842):col(0xcfabff);
  const remaining=armed?1-(m.time-m.signals.get('beam'+g.slot).start)/relay.window:1;
  const p=(u,v,h)=>{
   const a=relay.b.at(relay.b.stationAtMetres(gate.u+u)),l=lane+v;
   const x=a.x-a.fz*l,z=a.z+a.fx*l;
   return [x,(water?waterHeight(x,z,t,r.id):a.h+a.bank*l)+h,z];
  };
  for(const side of [-1,1]){
   const w=half*side;
   // Thin light curtains never occupy a solid part of a narrow road.
   const top=2.9+.21*Math.sin(t*4);
   for(let k=0;k<4;k++){
    const h=top*k/4;
    tube(mesh,p(0,w,h+.15),p(0,w,h+.64),.069,.069,remaining>k/4?ink:NAVY,4);
   }
   for(let k=0;k<6;k++){
    const u=-k*3.4;
    mesh.quad(p(u,w,.15),p(u-2.35,w,.15),p(u-2.35,w-side*.27,.15),p(u,w-side*.27,.15),mod(k+t*7,6)<2?CHALK:ink);
   }
   const v=side*(half+.14);
   mesh.quad(p(0,0,.16),p(-1.7,v,.16),p(-2.6,v,.16),p(-.9,0,.16),ink);
  }
  // One or two lightning diamonds identify the linked pair at a glance.
  for(let j=0;j<=i;j++){
   const x=(j-i*.5)*1.68,y=4.37+.14*Math.sin(t*4);
   const jewel=(v,h,k=0)=>p(k,x+v,y+h);
   const diamond=(w,k,c)=>mesh.quad(jewel(-w,0,k),jewel(0,w,k),jewel(w,0,k),jewel(0,-w,k),c);
   diamond(.91,0,NAVY);diamond(.78,-.03,ink);
   mesh.tri(jewel(.31,.50,-.062),jewel(-.37,-.06,-.062),jewel(.08,-.06,-.062),NAVY);
   mesh.tri(jewel(-.27,-.50,-.062),jewel(.35,.07,-.062),jewel(-.13,.07,-.062),NAVY);
  }
 }
}
