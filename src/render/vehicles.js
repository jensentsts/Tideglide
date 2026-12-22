const IDENTITY=[1,0,0,0,1,0,0,0,1],ZERO=[0,0,0],WHITE=[1,1,1];

// Loft a panel in the existing vertex format. Normals are shared only
// inside this panel, so a rolled edge can end in a sharp shut line.
function carPanel(m,rows,ink,closed=false){
 const n=rows[0].length,end=rows.length-1;
 const tangent=(a,b,c)=>add(unit(sub(b,a)),unit(sub(c,b)));
 const normals=rows.map((row,j)=>row.map((p,i)=>{
  const prev=closed?(i+n-1)%n:Math.max(0,i-1),next=closed?(i+1)%n:Math.min(i+1,n-1);
  return unit(cross(tangent(row[prev],p,row[next]),tangent(rows[Math.max(0,j-1)][i],p,rows[Math.min(end,j+1)][i])));
 }));
 function vertex(p,v,c){
  m.data.push(p[0],p[1],p[2],c[0],c[1],c[2],v[0],v[1],v[2]);
 }
 for(let j=0;j<end;j++)for(let i=0;i<(closed?n:n-1);i++){
  const k=(i+1)%n,a=rows[j],b=rows[j+1],u=normals[j],v=normals[j+1];
  const c=typeof ink==='function'?ink(j,i):ink;
  vertex(a[i],u[i],c);vertex(a[k],u[k],c);vertex(b[i],v[i],c);
  vertex(a[k],u[k],c);vertex(b[k],v[k],c);vertex(b[i],v[i],c);
 }
 for(const row of rows)for(const p of row)for(let i=0;i<3;i++){
  m.bounds[i]=Math.min(m.bounds[i],p[i]);m.bounds[i+3]=Math.max(m.bounds[i+3],p[i]);
 }
}
function carHull(m,id,side,c,lite){
 const v=VEHICLES[id],profile=hullProfiles[id],hydro=v.platform==='hydro',cat=v.platform==='cat',dart=v.platform==='dart';
 const stations=side?profile.float:profile.centre,off=side*profile.offset;
 const n=lite?8:side?12:16;
 const ring=([z,r,y,h])=>{
  const curve=(x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);
  return Array.from({length:n},(_,i)=>{
   const a=TAU*i/n,x=curve(Math.sin(a),side?.80:.68),height=curve(Math.cos(a),hydro?.85:.64);
   return [(off+x*r)*v.width,lerp(y,h,.5+.5*height),z*v.length];
  });
 };
 const rows=[];
 for(let j=0;j<stations.length-1;j++){
  const a=stations[j],b=stations[j+1],lo=stations[j-1]||a,hi=stations[j+2]||b;
  rows.push(ring(a));
  if(!lite){
   // Keep the actual displacement stations and curve only between them.
   const span=b[0]-a[0],mid=a.map((x,i)=>(x+b[i])*.5+
    .125*span*((b[i]-lo[i])/(b[0]-lo[0])-(hi[i]-x)/(hi[0]-a[0])));
   rows.push(ring(mid));
  }
 }
 rows.push(ring(stations.at(-1)));
 for(const [i,dir] of [[0,-1],[-1,1]]){
  const [z,r,y,h]=stations.at(i),rounded=ring([z+dir*Math.min(.056,r*.22),r*.88,y+(h-y)*.10,h-(h-y)*.10]);
  if(i)rows.push(rounded);else rows.unshift(rounded);
  for(let k=1;k<n-1;k++)m.tri(rounded[0],rounded[k],rounded[k+1],i?c.carbon:c.black);
 }
 carPanel(m,rows,(j,i)=>{
  const angle=(Math.min(i,n-1-i)+.5)/n;
  if(angle>.38)return c.carbon;
  if(angle>.265)return hydro?col(0x226c79):c.shade;
  if(side&&(cat||dart||hydro)&&angle<.09)return hydro?c.accent:c.pearl;
  if(hydro&&!side&&angle<.15)return c.accent;
  return angle<.15?c.pearl:c.paint;
 },true);
}
function raceNozzle(m,id,side,d,lite){
 const {jet,c}=d,[x,y,z]=exhaustPort(id,side),n=lite?10:20,r=jet==='box'?.226:jet==='pulse'?.239:.255;
 const edge=x=>jet==='box'?Math.sign(x)*Math.abs(x)**.43:x;
 const at=(f,k,a)=>[x+edge(Math.cos(a))*f*(jet==='box'?1.164:1),y+edge(Math.sin(a))*f*(jet==='box'?.873:1),z+k];
 const rows=[[-.57,1.1],[-.172,1.145],[-.119,1.05],[-.047,1.041],[.006,.99],[.009,.838],[-.055,.743],[-.06,.586],[-.085,.43]];
 const hot=jet==='box'?[1.41,.55,.13]:jet==='pulse'?[.83,.45,1.38]:[.18,1.21,1.45];
 const rings=rows.map(([k,f])=>Array.from({length:n},(_,i)=>at(f*r,k,i*TAU/n)));
 carPanel(m,rings,(j,i)=>[c.black,c.metal,jet==='pulse'?hot:c.carbon,c.metal,c.silver,c.black,hot,c.carbon][j],true);
 for(let i=0;i<n;i++)m.tri(at(0,-.082,0),rings.at(-1)[i],rings.at(-1)[(i+1)%n],c.black);
 if(!lite&&jet==='turbine')for(let i=0;i<12;i++){
  const a=i*PI/6;
  m.tri(at(.11,-.056,a),at(.034,-.037,a+.69),at(.074,-.05,a+.82),c.metal);
 }
}
function carFender(m,id,sx,sz,c,lite){
 if(!sx)return;
 const v=VEHICLES[id],x=sx*v.width,z=sz*v.length,r=wheelRadius(id),side=Math.sign(sx);
 const n=lite?9:19,reach=v.halfWidth-Math.abs(x);
 const arch=(d,reach)=>Array.from({length:n+1},(_,i)=>{
  const a=-.21+(PI+.42)*i/n,rad=r+d;
  return [x+side*reach,r-.40+Math.sin(a)*rad,z+Math.cos(a)*rad];
 });
 const lip=arch(.051,reach+.017);
 carPanel(m,[arch(.055,-.228),lip],c.black);
 const rows=[lip,arch(.082,reach+.023),arch(.127,reach-.032),arch(.142,reach-.21),arch(.099,-.24)];
 carPanel(m,rows,j=>j===0?c.carbon:j===1?c.shade:c.paint);
}
function carWheel(m,id,sx,sz,d,lite){
 const {c,rim:design}=d;
 const v=VEHICLES[id],x=sx*v.width,z=sz*v.length,r=wheelRadius(id),side=sx<0?-1:1;
 const first=m.data.length/STRIDE,n=lite?12:24,y=r-.40;
 const pt=(d,f,a)=>[x+side*d,y+Math.sin(a)*f*r,z+Math.cos(a)*f*r];
 const rim=(d,f)=>Array.from({length:n},(_,i)=>pt(d,f,i*TAU/n));
 const rubber=col(0x242b35),mid=col(0x171d28),inner=rim(-.21,.77),lip=rim(.211,.68);
 const tire=lite?[inner,rim(-.12,1),rim(.13,1),lip]:
  [inner,rim(-.192,.923),rim(-.128,1),rim(.128,1),rim(.19,.93),rim(.219,.806),lip];
 carPanel(m,tire,j=>j===(lite?1:2)?mid:rubber,true);
 const recess=rim(.20,.54),rimFace=rim(.238,.629);
 carPanel(m,[lip,rimFace,recess],j=>j===0?c.silver:c.metal,true);
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  m.tri([x+.172*side,y,z],recess[i],recess[j],c.black);
  if(!lite)m.tri([x-.205*side,y,z],inner[i],inner[j],mid);
 }
 const count=design==='disc'?7:design==='mesh'?12:5,finish=design==='mesh'?c.white:c.silver;
 if(design==='disc')carPanel(m,[rim(.247,.596),rim(.258,.32)],c.carbon,true);
 if(!lite){
  for(let i=0;i<n;i+=2){
   const a=i*TAU/n;
   m.quad(pt(.212,.49,a),pt(.212,.49,a+.265),pt(.212,.34,a+.265),pt(.212,.34,a),c.metal);
   m.quad(pt(.244,.73,a),pt(.244,.716,a+.48),pt(.244,.68,a+.48),pt(.244,.68,a),i<6?c.accent:c.black);
  }
 }
 for(let i=0;i<count;i++){
  const a=i*TAU/count,b=a+TAU/count,drift=sx>0?.22:-.22;
  const root=pt(.252,.156,a-.31),tip=pt(.233,.586,a+drift-(count>6?.07:.17)),knee=pt(.264,.42,a+drift);
  m.quad(root,tip,pt(.234,.59,a+drift+(count>6?.07:.17)),pt(.265,.16,a+.43),finish);
  if(!lite)m.tri(root,tip,knee,c.metal);
  m.tri([x+.278*side,y,z],pt(.266,.192,a),pt(.266,.192,b),c.accent);
 }
 m.wheels.push({first,end:m.data.length/STRIDE,center:[x,y,z],radius:r,front:sz<0});
}
// The foil moves about a real hinge. No input is added to the flight model.
function airfoil(m,d,lite){
 const {body,c,kit,v,style}=d,lip=kit.wing==='lip',split=kit.wing==='split',swan=kit.wing==='swan';
 const [span,y,root,sweep,rake]=body.wing,wide=style==='rally'||style==='raid';
 const half=lip?span*.86:span,height=lip?body.shell.at(-2)[2]+.125:swan?Math.max(y+.22,1.28):y;
 const z=lip?1.996:swan?1.864:root,cut=split||kit.wing==='stock'&&style==='dart';
 const p=(side,u,f,dy=0)=>[side*v.width*half*u,height+(lip?.028:cut?.236:rake)*u*u+f*.055+dy,v.length*(z+u*u*(lip?.046:swan?.06:sweep)+f*(lip?.272:.432-.084*u))];
 for(const side of [-1,1]){
  const x=side*half*v.width*(cut?.53:.55),y0=wide?body.shell.at(-2)[2]-.112:.45;
  const tip=p(side,cut?.53:.55,.40,-.043),dz=swan?-.3:.10;
  const a=[[x*.84,y0,z*v.length-.21],[x*.87,y0,z*v.length+.17],[x,tip[1],tip[2]+.115],[x,tip[1]+(swan?.096:0),tip[2]+dz-.063]];
  const b=a.map(q=>add(q,[side*.066,0,0]));
  carPanel(m,[a,b],(j,i)=>i===1?c.metal:c.carbon,true);m.quad(...a,c.black);m.quad(...b,c.carbon);
 }
 const first=m.data.length/STRIDE;
 for(const side of [-1,1]){
  const us=lite?[cut?.235:0,.62,.87,1]:[cut?.235:0,.39,.68,.85,.944,1];
  const panel=us.map(u=>[[0,-.04],[.12,.014],[.31,.026],[1,0],[1,-.066],[.28,-.092]].map(([f,y])=>p(side,u,f,y)));
  carPanel(m,panel,(i,j)=>j>2?c.black:i===us.length-2?c.accent:i===us.length-3||lip?c.paint:c.carbon,true);
  for(const cap of [panel[0],panel.at(-1)])for(let j=1;j<cap.length-1;j++)m.tri(cap[0],cap[j],cap[j+1],c.carbon);
  if(!lip){
   const plate=[[-.34,-.107],[.28,-.14],[1.14,-.101],[1.22,.127],[.43,.09],[-.24,.027]];
   const a=plate.map(([f,y])=>p(side,.976,f,y)),b=plate.map(([f,y])=>p(side,1,f,y));
   carPanel(m,[a,b],c.carbon,true);
   for(let j=1;j<5;j++){m.tri(a[0],a[j],a[j+1],c.black);m.tri(b[0],b[j],b[j+1],c.paint);}
  }
  if(cut||swan)for(let j=1;j<us.length;j++){
   const led=(u,y)=>p(side,u,1.014,y);
   m.quad(led(us[j-1],-.008),led(us[j],-.008),led(us[j],-.042),led(us[j-1],-.042),c.red);
  }
 }
 return {first,pivot:[0,height,z*v.length+.16],gain:lip?.38:cut?.86:1};
}
function vehicleMesh(id,lite=false,kit){
 const m=new Mesh(),d=carDesign(id,kit),{c}=d;
 for(const side of [0,-1,1])carHull(m,id,side,c,lite);
 raceSkin(m,d,lite);raceFace(m,d,lite);shoulderPods(m,d,lite);racingCab(m,d,lite);tailPanel(m,d,lite);
 for(const side of [-1,1])raceNozzle(m,id,side,d,lite);
 const wheels=wheelLayouts[id];
 wheelWells(m,id,lite);
 for(const [sx,sz] of wheels)carFender(m,id,sx,sz,c,lite);
 m.wing=airfoil(m,d,lite);
 const bodyEnd=m.data.length;m.wheels=[];
 for(const [sx,sz] of wheels)carWheel(m,id,sx,sz,d,lite);
 m.prop=propellerMesh(m,id,lite);m.retract=vehicleSpecs[id].retract;m.seal();
 m.body={data:m.data.subarray(0,m.wing.first*STRIDE)};
 m.wing.mesh={data:m.data.subarray(m.wing.first*STRIDE,bodyEnd)};m.rolling={data:m.data.subarray(0,m.prop.start*STRIDE)};
 m.prop.leg={data:m.data.subarray(m.prop.start*STRIDE,m.prop.split*STRIDE)};
 m.prop.blades={data:m.data.subarray(m.prop.split*STRIDE,m.prop.end*STRIDE)};
 for(const wheel of m.wheels)wheel.mesh={data:m.data.subarray(wheel.first*STRIDE,wheel.end*STRIDE)};
 return m;
}
function drawVehicleParts(model,tr,pose,detail,draw){
 const wet=1-smooth01(pose.driveBlend??pose.land??1),spin=pose.propSpin||0;
 if(!detail&&wet<.01){draw(model,tr,0);return;}
 draw(detail&&pose.dent?dentedBody(model.body,pose):detail?model.body:model.rolling,tr,0);
 if(detail){
  const {first,pivot,mesh,gain}=model.wing;
  const theta=gain*((pose.brake||0)*.32+(pose.jet||0)*(pose.flight?-.22:-.087)+wet*.074);
  const c=Math.cos(theta),s=Math.sin(theta);
  draw(mesh,pivotTransform(tr,[1,0,0,0,c,-s,0,s,c],pivot),first);
 }
 drawPropeller(model.prop,tr,wet,spin,draw);
 if(!detail)return;
 tr=tr.wheelBase||tr;
 const rotate=(m,x,y,z)=>[m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
 const cs=Math.cos(pose.spin),sn=Math.sin(pose.spin),steering=pose.steer*(.14+.31*pose.land);
 for(const wheel of model.wheels){
  const [x,y,z]=wheel.center,c=wheel.front?Math.cos(steering):1,s=wheel.front?Math.sin(steering):0;
  const local=[c,0,s,-s*sn,cs,c*sn,-s*cs,-sn,c*cs],pivot=rotate(local,x,y,z);
  const origin=add(tr.o,rotate(tr.m,x-pivot[0]-Math.sign(x)*model.retract*.91*wet,y-pivot[1]+model.retract*wet,z-pivot[2]));
  const basis=[...rotate(tr.m,local[0],local[1],local[2]),...rotate(tr.m,local[3],local[4],local[5]),...rotate(tr.m,local[6],local[7],local[8])];
  if(pose.land>.55&&!pose.flight&&Number.isFinite(pose.floor)){
   const centre=add(tr.o,rotate(tr.m,x,y,z)),floor=pose.floor+pose.floorX*(centre[0]-pose.x)+pose.floorZ*(centre[2]-pose.z);
   const normal=[-pose.floorX,1,-pose.floorZ],yn=dot3(normal,basis.slice(3,6)),zn=dot3(normal,basis.slice(6,9));
   origin[1]+=clamp(floor+wheel.radius*Math.hypot(yn,zn)-centre[1],-.22,.22)*smooth01((pose.land-.55)/.4);
  }
  draw(wheel.mesh,{m:basis,o:origin},wheel.first);
 }
}
function recoveryOpacity(a,t,reduced=false){
 const heat=a.alertHeat||0;if(!heat)return 1;
 const phase=(a.alertPhase+(t-a.seaTime)*(.72+1.96*heat))*TAU;
 return 1-(reduced?.29*heat:Math.sqrt(heat)*(.34-.31*Math.cos(phase)));
}
function exhaustPort(id,side){
 const v=VEHICLES[id],[x,y,z]=vehicleSpecs[id].port;return [side*x*v.width,y,z*v.length];
}
function boostJets(mesh,car,a,t){
 const shield=a.shield>0,boosted=car.jet>=.035;
 const cells=shield||boosted?5:Math.min(5,Math.floor(5*(a.bank||0)/driftReady));
 if(!cells)return;
 // Only the nozzle face is opaque. The hot core and cooler sheath are
 // translucent, so that their colours can taper right down to the tips.
 const tr=transformBoat(car,t,false,a.r.id),p=tr.m;
 const [led,z0]=rearDisplay(VEHICLES[a.vehicle]);
 const status=col(shield?0x68ffe6:a.boostSource===3?0xff9a2a:boosted?0x5cdcfe:0xffd049);
 const pixel=(x,y)=>[0,1,2].map(i=>tr.o[i]+x*p[i]+(led+y)*p[i+3]+(z0+.008)*p[i+6]);
 for(let i=0;i<cells;i++){
  const x=(i-2)*.128;
  mesh.quad(pixel(x-.054,-.038),pixel(x+.054,-.038),pixel(x+.054,.038),pixel(x-.054,.038),tone(status,1.4));
 }
 if(!boosted)return;
 const color=blend(col(0x286477),col(0xfff5d6),sat(car.jet*1.45));
 for(const sign of [-1,1]){
  const [x,y,z]=exhaustPort(a.vehicle,sign),radius=.137+.018*car.jet;
  const lip=(u,r)=>[0,1,2].map(i=>tr.o[i]+(x+Math.cos(u)*r)*p[i]+(y+Math.sin(u)*r)*p[i+3]+(z+.018)*p[i+6]);
  const centre=lip(0,0);
  for(let i=0;i<8;i++)mesh.tri(centre,lip(i*TAU/8,radius),lip((i+1)*TAU/8,radius),color);
 }
}
function trackSpeedLines(mesh,g,b,t){
 if(b.jet<.22||b.speed<10||g.reduced||b.flight)return;
 const r=g.r,step=8,origin=Math.floor(g.progress/step)*step;
 for(const sign of [-1,1])for(let j=-1;j<=6;j++){
  const s=origin+j*step,phase=Math.sin(s*.72+sign*1.9),q=r.at(s,g.line),side=sign*(q.w*(.76+.13*phase)),q1=r.at(s+1.2+3*b.jet,g.line);
  const pt=(a,offset)=>{const x=a.x-a.fz*offset,z=a.z+a.fx*offset;return [x,Math.max(a.h+a.bank*offset,waterHeight(x,z,t,r.id))+.065,z];};
  const width=(.025+.086*b.jet)*smooth01(b.speed/32);
  mesh.tri(pt(q,side-width),pt(q,side+width),pt(q1,side),j%3?blend(PALETTES[r.id][9],MINT,.56):GOLD);
 }
}
// The camera and its subject must see the same sample, even on monitors
// whose refresh rate does not divide the physics clock.
function focusPose(g,alpha){
 const b={...g.b};
 for(const field of ['x','y','z','vx','vz','vy','speed','omega','slip','jet','nitroLoad','steer','slide','contact','bowLoad','portLoad','starboardLoad','slam','forwardAccel','sideAccel','land','driveBlend','floor'])b[field]=lerp(g.prev[field],g.b[field],alpha);
 b.pitch=turn(g.prev.pitch,g.b.pitch,alpha);b.roll=turn(g.prev.roll,g.b.roll,alpha);b.yaw=turn(g.prev.yaw,g.b.yaw,alpha);b.travel=turn(g.prev.travel,g.b.travel,alpha);b.spin=turn(g.prev.spin,g.b.spin,alpha);b.propSpin=turn(g.prev.propSpin,g.b.propSpin,alpha);
 return b;
}
function competitorPose(a,u){
 const b=a.b,p=a.prev;return {...b,x:lerp(p.x,b.x,u),y:lerp(p.y,b.y,u),z:lerp(p.z,b.z,u),yaw:turn(p.yaw,b.yaw,u),roll:turn(p.roll,b.roll,u),pitch:lerp(p.pitch,b.pitch,u),
  spin:turn(p.spin,b.spin,u),propSpin:turn(p.propSpin,b.propSpin,u),driveBlend:lerp(p.driveBlend,b.driveBlend,u),steer:lerp(p.steer,b.steer,u),nitroLoad:lerp(p.nitroLoad,b.nitroLoad,u),land:lerp(p.land,b.land,u),floor:lerp(p.floor,b.floor,u)};
}
function renderSlot(fleet,id,slot){return !slot&&fleet.owner===id?fleet.length-1:id;}
function otherVehicles(g,t,view=null){
 if(!g.meet)return [];
 const u=sat(1-(g.seaTime-t)/STEP);
 const crowded=view&&g.meet.racers.length>12;
 return g.meet.racers.filter(a=>{
  if(a===g||!visibleRacer(a))return false;
  if(!crowded)return true;
  const x=a.b.x-view.eye[0],y=a.b.y-view.eye[1],z=a.b.z-view.eye[2];
  const depth=x*view.f[0]+y*view.f[1]+z*view.f[2],side=x*view.rt[0]+y*view.rt[1]+z*view.rt[2];
  // Padding covers the entire hull and its reflection at the edge of the camera.
  const pad=8+Math.abs(view.f[1])*(2+2*Math.abs(a.b.y));
  return depth>-pad&&Math.abs(side)<(Math.max(0,depth)+pad)*view.tx+pad;
 }).map(a=>{
  const pose=competitorPose(a,u);return {id:a.vehicle,slot:a.slot,tr:transformBoat(pose,t,false,g.r.id),pose,blink:recoveryOpacity(a,t,g.reduced),cover:passLighting(g.r,a,pose)};
 });
}
function rivalOpacity(v,b,tr){
 const to=sub([b.x,b.y+.64,b.z],v.eye),offset=sub(add(tr.o,[0,.66,0]),v.eye),along=dot3(to,offset)/(dot3(to,to)||1);
 if(along>1||along<-.16)return 1;
 const gap=sub(offset,mul(to,clamp(along,0,1))),side=Math.hypot(gap[0],gap[2],gap[1]*1.45);
 return .06+.94*smooth01((side-.7)/2.35+smooth01((along-.83)/.17));
}
function transformBoat(b,t,menu=false,id=0,sprung=true){
 const w=b.y===undefined?seaAt(b.x,b.z,t,id):null;
 const yaw=b.yaw,cy=Math.cos(yaw),sy=Math.sin(yaw),roll=b.roll||0;
 const load=sprung&&!menu?(b.nitroLoad||0):0,land=b.land||0;
 const pitch=(b.pitch??(Math.atan(w.dx*sy-w.dz*cy)*.72+.025))+load*(b.flight?.030:lerp(.125,.075,land)),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const right=[cy,0,sy],up=[-sy*sp,cp,cy*sp],back=[-sy*cp,-sp,cy*cp],cr=Math.cos(roll),sr=Math.sin(roll);
 const a=add(mul(right,cr),mul(up,sr)),n=add(mul(right,-sr),mul(up,cr));
 const squat=b.flight?0:load*lerp(.095,.067,land);
 const tr={o:[b.x,(b.y??w.h+(b.ride??.29))-squat,b.z],m:[...a,...n,...back]};
 if(load>.001&&land>.55&&!b.flight)tr.wheelBase=transformBoat(b,t,menu,id,false);
 return tr;
}
