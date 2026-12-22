// The attack itself lives in world space. After impact, draw the ongoing
// effect in the car's frame, including roll, bank and the suspension pose.
const itemColors={arc:col(0xff9c38),ray:col(0x45ffd4),pulse:col(0x55dafc),snare:col(0xc07afe),turbo:col(0xffbd39)};
function itemBody(mesh,a,b,t,fx,age,lite){
 const {o,m}=transformBoat(b,t,false,a.r.id),w=a.model.halfWidth+.20,l=a.model.length;
 const at=(x,y,z)=>[o[0]+m[0]*x+m[3]*y+m[6]*z,o[1]+m[1]*x+m[4]*y+m[7]*z,o[2]+m[2]*x+m[5]*y+m[8]*z];
 const kind=fx.kind,ink=itemColors[kind],u=sat(age/fx.life);
 const fade=smooth01((1-u)*5),motion=a.reduced?.45:1,clock=age*motion;
 if(fx.mode==='miss'){
  // A shot deliberately spent without a lock fizzles at the bow.
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const x=sign*(.5+i*.28+u),z=-a.model.nose-.6-u*3,h=.4+u*(.25+i*.5);
   mesh.tri(at(x,h,z),at(x+.11*fade,h+.06,z),at(x-sign*.20,h+.13,z+.95*fade),ink);
  }
 }else if(kind==='turbo'){
  // Forward-pointing gold vanes run down the shoulders. Ordinary nitro
  // and course pads keep their original blue exhaust.
  for(const sign of [-1,1])for(let i=0;i<(lite?2:4);i++){
   const v=mod(i*.25+clock*1.85,1),z=lerp(-1.8*l,4.2*l,v);
   const x=sign*(w+.13+v*.21),h=.38+.16*Math.sin(v*TAU);
   const span=(.25+.75*Math.sin(v*PI))*fade;
   const p=(cross,back)=>at(x+sign*cross*span,h+.21*cross,z+back*span);
   mesh.quad(p(0,-.62),p(.28,0),p(.28,.29),p(0,-.25),GOLD);
   mesh.quad(p(0,-.62),p(0,-.25),p(-.28,.29),p(-.28,0),CHALK);
   mesh.tri(p(0,-.25),p(.095,0),p(.04,1.42),ink);
  }
 }else if(kind==='arc'){
  // Orange arcs bridge the rear pods and flash over both wheel arches.
  const phase=Math.floor(clock*13);
  for(let k=0;k<3;k++){
   const bolt=i=>{
    const v=i/8,noise=Math.sin((phase+1)*4.17+i*3.7+k*1.8)*Math.sin(v*PI);
    const h=.62+.46*Math.sin(v*PI)+noise*.40;
    return k===2?at((v*2-1)*w,h,2.35*l+noise*.32):at((k?1:-1)*(w+noise*.36),h,(v*4.6-2.12)*l);
   };
   let prev=bolt(0);
   for(let j=1;j<=8;j++){
    const p=bolt(j);tube(mesh,prev,p,.073*fade,.043*fade,j%3?ink:CHALK,3);prev=p;
   }
  }
 }else if(kind==='snare'){
  // Two interrupted magnetic bands counter-rotate around the chassis.
  const n=lite?12:24;
  for(let band=0;band<2;band++){
   const p=(i,lift)=>{
    const angle=i*TAU/n+clock*(band?3.7:-4.3);
    return at(Math.cos(angle)*(w+.26),.48+lift+.33*Math.sin(angle*2+band*PI),Math.sin(angle)*2.93*l);
   };
   for(let j=0;j<n;j++)if(j%6!==5)
    mesh.quad(p(j,0),p(j+1,0),p(j+1,.14*fade),p(j,.14*fade),j%6===4?CHALK:ink);
  }
 }else if(kind==='ray'){
  // Pairs of swept fins peel off the stricken hull and wash backwards.
  for(const sign of [-1,1]){
   const n=lite?10:18;
   const ribbon=(v,lift)=>{
    const wave=v*TAU*1.4-clock*9;
    const x=sign*(w+.12+.64*v+.18*Math.sin(wave)),h=.64+.33*Math.cos(wave);
    return at(x,h+lift*fade*Math.sin(v*PI),v*6.2-2.1);
   };
   for(let j=1;j<=n;j++){
    const start=(j-1)/n,end=j/n;
    mesh.quad(ribbon(start,0),ribbon(end,0),ribbon(end,.13),ribbon(start,.13),ink);
    mesh.quad(ribbon(start,.13),ribbon(end,.13),ribbon(end,.17),ribbon(start,.17),CHALK);
   }
   for(let i=0;i<3;i++){
    const v=mod(clock*1.23+i/3,1),p=ribbon(v,.12);
    const size=fade*Math.sin(v*PI);
    const wing=ribbon(v+.06,.38),fin=add(wing,mul(m.slice(0,3),sign*.37*size));
    mesh.tri(p,fin,ribbon(v+.15*size,.03),ink);
    mesh.tri(p,wing,fin,CHALK);
   }
  }
 }else if(kind==='pulse'){
  const r=w+.65+3.7*u,h=.28+1.1*u;
  const p=(i,y)=>at(r*Math.cos(i*TAU/20),h+y,r*Math.sin(i*TAU/20));
  for(let i=0;i<20;i++)if(i%5)mesh.quad(p(i,0),p(i+1,0),p(i+1,.24*(1-u)),p(i,.24*(1-u)),ink);
 }
}
function drawItemEffects(mesh,g,b,t,focus,lite){
 const m=g.meet;if(!m)return;
 for(const fx of m.itemEffects){
  const a=m.racers[fx.slot],age=m.time-fx.born;
  if(!a||age<0||age>=fx.life||fx.kind==='smoke'||!visibleRacer(a))continue;
  const d=Math.hypot(a.b.x-focus.x,a.b.z-focus.z);
  if(d>72)continue;
  itemBody(mesh,a,a===g?b:competitorPose(a,sat(1-(g.seaTime-t)/STEP)),t,fx,age,lite||d>37);
 }
}
// Soft, camera-facing motes stay visible around targets in the pack.
// All phases are derived from the replay clock; no particle state to seek.
function itemMist(out,a,m,t){
 const b=a.b;
 if(a.flash>0){
  for(let j=0;j<5;j++){
   const angle=j*TAU/5+t*(a.reduced?.35:2.2);
   out.push([b.x+1.32*Math.sin(angle),b.y+1.88+.19*Math.sin(angle*2),b.z+1.32*Math.cos(angle),.27,sat(a.flash*2)*.78,[1,.82,.38]]);
  }
 }
 const smoking=m.itemEffects.some(v=>v.slot===a.slot&&v.kind==='smoke');
 if(smoking||a.fog>0){
  const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
  for(const side of [-1,1])for(let j=0;j<4;j++){
   const v=mod(t*1.7+j*.25+side*.14,1),cross=side*(a.model.halfWidth*.79+.58*v);
   const back=smoking?1.9+v*3.7:.72+v*2;
   out.push([b.x-cross*fz-back*fx,b.y+.52+v*1.07,b.z+cross*fx-back*fz,.37+.65*v,
    Math.sin(v*PI)*(smoking?.76:.60*sat(a.fog*2)),[.30,.38,.45]]);
  }
 }
}
function itemLights(out,m,eye){
 if(!m)return;
 for(const fx of m.itemEffects){
  const a=m.racers[fx.slot],dye=itemColors[fx.kind];
  if(!a||!dye||fx.mode==='miss'||!visibleRacer(a))continue;
  const b=a.b,age=m.time-fx.born;
  if((b.x-eye[0])**2+(b.z-eye[2])**2>62**2)continue;
  const fade=smooth01((fx.life-age)/.17);
  const x=Math.cos(b.yaw),z=Math.sin(b.yaw),turbo=fx.kind==='turbo';
  for(const sign of [-1,1]){
   const d=sign*(a.model.halfWidth+.25),p=turbo?1.7:1.9*Math.cos(age*7+sign);
   out.push([b.x+x*d-z*p,b.y+.57,b.z+z*d+x*p,1.53,.68*fade,dye]);
  }
 }
}
