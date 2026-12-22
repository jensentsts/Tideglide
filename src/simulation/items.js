// Field graphics belong to the ground or projectile. These short events
// travel with a car, even after the projectile has disappeared.
function itemEffect(m,a,kind,life,mode='hit'){
 const effects=m.itemEffects;
 const previous=effects.findIndex(e=>e.slot===a.slot&&e.kind===kind&&e.mode===mode);
 if(previous!==-1)effects.splice(previous,1);
 effects.push({slot:a.slot,kind,mode,born:m.time,life});
}
function clearItemEffects(m,a,mode){
 if(!m?.itemEffects)return;
 for(let i=m.itemEffects.length-1;i>=0;i--){
  const fx=m.itemEffects[i];
  if(fx.slot===a.slot&&(!mode||fx.mode===mode))m.itemEffects.splice(i,1);
 }
}
function laySmoke(m,a){
 const b=a.b;
 m.clouds.push({x:b.x-Math.sin(b.yaw)*3.5,y:b.y+1,z:b.z+Math.cos(b.yaw)*3.5,age:0,owner:a.slot});
 a.nextSmoke=m.time+.24;
}
function useItem(m,a){
 if(!a.item||a.done||m.over||m.time<a.nextItemAt)return false;
 const item=a.item,b=a.b;
 if(forwardItems[item]){
  const target=forwardTarget(m,a,item,a.bot);
  // A manual shot spends the slot even when there is nothing to lock on.
  // Never invent a target behind the car or reuse a stale target.
  if(target)castForward(m,a,item,target);
  else if(a.bot)return false;
  else itemEffect(m,a,item,.27,'miss');
 }
 a.item=a.reserveItem;a.reserveItem=null;
 if(a.item){a.shiftedAt=m.time;a.nextItemAt=m.time+itemSwapDuration;}
 if(item==='turbo'){
  const life=3.1;a.turboUntil=a.seaTime+life;a.turbo=Math.max(a.turbo,life);a.energy=sat(a.energy+.13);
  itemEffect(m,a,item,life,'use');
 }
 if(item==='shield'){
  a.shield=shieldDuration;a.dragUntil=a.nitroCutUntil=-1;a.shieldOn=a.seaTime;a.shieldHit=-Infinity;a.flash=a.fog=0;
  clearItemEffects(m,a,'hit');
 }
 if(item==='pulse'||item==='snare')deployField(m,a,item);
 if(item==='smoke'){laySmoke(m,a);a.smokeUntil=m.time+.77;itemEffect(m,a,item,a.smokeUntil-m.time,'use');}
 if(item==='flash'){
  tripPass(m,a);
  m.pulses.push({x:b.x,y:b.y+1.5,z:b.z,age:0,owner:a.slot});
  for(const o of m.racers){if(o===a||o.done||o.seaTime<o.respawnUntil)continue;
   const d=Math.hypot(b.x-o.b.x,b.z-o.b.z),height=Math.abs(b.y-o.b.y);
   if(d<47&&height<7){if(o.shield>0)shieldImpact(o,b.x,b.z);else o.flash=Math.max(o.flash,1.75*(1-d/61));}
  }
 }
 a.lastEvent=ITEMS[item];a.eventAt=a.t;return true;
}
// Driven gates, booms and floes transfer momentum through their moving contact surface.
function strikeMechanism(a,f,t,along,side,pointAlong,pointSide,velAlong,velSide){
 if(a.seaTime<a.respawnUntil||(a.cool.get(f.id)??0)>t)return;
 const b=a.b,rx=-f.fz,rz=f.fx,wall={vx:f.fx*velAlong+rx*velSide,vz:f.fz*velAlong+rz*velSide};
 let nx=f.fx*(along-pointAlong)+rx*(side-pointSide),nz=f.fz*(along-pointAlong)+rz*(side-pointSide),length=Math.hypot(nx,nz);
 if(length<.01){nx=wall.vx-b.vx;nz=wall.vz-b.vz;length=Math.hypot(nx,nz);if(length<.01)return;}
 nx/=length;nz/=length;
 const x=b.x-nx*1.05*a.model.width,z=b.z-nz*1.05*a.model.width;
 if(a.shield>0){shieldImpact(a,x,z,true);a.cool.set(f.id,t+1.05);return;}
 const inv=1/a.model.mass,hit=solveContact(b,wall,{x,z,nx,nz},inv,0,yawInverse(a.model),0,.16,contactFriction(b));
 if(!hit.normal)return;
 a.cool.set(f.id,t+.38);b.speed=Math.hypot(b.vx,b.vz);
 if(b.speed>.10)b.travel=Math.atan2(b.vx,-b.vz);b.slip=wrap(motionHeading(b)-b.travel);
 const previous=a.hitSpot;
 contactFeedback(a,x,z,nx,nz,Math.hypot(hit.normal,hit.tangent)*inv);
 if(a.hitSpot!==previous)a.hitSpot.kind=f.kind;
 a.lastEvent=f.kind==='floe'?'浮冰':f.kind==='lock'?'碰到闸门':'碰到转臂';a.eventAt=a.t;
}
const crateDyes=[0x69cfb2,0x45ae9e,0x338d88,0x489b92,0xc3eed6,0x265e63];
function crateShape(f,t){
 const y=1.52+Math.sin(t*2.6+f.phase)*.18,a=t*1.55+f.phase+PI/4,ring=(radius,h)=>Array.from({length:4},(_,i)=>{
  const angle=a+i*PI*.5;return featurePoint(f,Math.sin(angle)*radius,Math.cos(angle)*radius,y+h);
 });
 const upper=ring(1.36,.80),lower=ring(1.28,-.83),lid=ring(1.21,.95),faces=[];
 for(let i=0;i<4;i++){const j=(i+1)%4;faces.push([lower[i],lower[j],upper[j],upper[i]]);}
 faces.push(lid,[...lower].reverse());return {centre:featurePoint(f,0,0,y),upper,lower,lid,faces};
}
const cratePrint=['01110','10001','00001','00010','00100','00000','00100'];
let crateModel=null;
function crateMesh(){
 const mesh=new Mesh(),box=crateShape({x:0,z:0,fx:0,fz:-1,h:.05,grade:0,bank:0,phase:0},0);
 mesh.quad(...box.faces[4],col(crateDyes[4]));mesh.quad(...box.faces[5],col(crateDyes[5]));
 for(let i=0;i<4;i++){
  const j=(i+1)%4,face=box.faces[i],base=col(crateDyes[i]);
  mesh.quad(box.upper[i],box.upper[j],box.lid[j],box.lid[i],i%2?MINT:CHALK);
  const at=(u,v)=>face[0].map((n,k)=>lerp(lerp(n,face[1][k],u),lerp(face[3][k],face[2][k],u),v));
  const fill=(left,bottom,right,top,c)=>mesh.quad(at(left,bottom),at(right,bottom),at(right,top),at(left,top),c);
  fill(0,0,1,.074,NAVY);fill(0,.074,1,.19,base);fill(0,.80,1,1,base);
  fill(0,.19,.31,.80,base);fill(.69,.19,1,.80,base);
  for(let row=0;row<cratePrint.length;row++){
   const stripe=cratePrint[row],top=.80-row*.61/7;let first=0;
   for(let col=1;col<=5;col++)if(col===5||stripe[col]!==stripe[first]){
    fill(.31+first*.38/5,top-.61/7,.31+col*.38/5,top,stripe[first]==='1'?CHALK:base);first=col;
   }
  }
 }
 return mesh.seal();
}
function drawCrate(mesh,f,t){
 crateModel??=crateMesh();
 const data=crateModel.data,a=t*1.55+f.phase,c=Math.cos(a),s=Math.sin(a),bob=.18*Math.sin(t*2.6+f.phase);
 const xx=f.fx*s-f.fz*c,xz=f.fz*s+f.fx*c,zx=-f.fx*c-f.fz*s,zz=-f.fz*c+f.fx*s;
 const gx=f.grade*s+f.bank*c,gz=-f.grade*c+f.bank*s;
 for(let j=0;j<data.length;j+=STRIDE){
  const x=data[j],z=data[j+2],h=f.h+gx*x+gz*z,nx=data[j+6]-(h>.05?gx*data[j+7]:0),nz=data[j+8]-(h>.05?gz*data[j+7]:0);
  mesh.data.push(f.x+xx*x+zx*z,Math.max(.05,h)+data[j+1]-.05+bob,f.z+xz*x+zz*z,data[j+3],data[j+4],data[j+5],xx*nx+zx*nz,data[j+7],xz*nx+zz*nz);
 }
 const box=mesh.bounds;box[0]=Math.min(box[0],f.x-1.5);box[1]=Math.min(box[1],f.h-.5);box[2]=Math.min(box[2],f.z-1.5);
 box[3]=Math.max(box[3],f.x+1.5);box[4]=Math.max(box[4],f.h+3.4);box[5]=Math.max(box[5],f.z+1.5);
}
function touchesCrate(a,f){
 const b=a.b,dx=f.x-b.x,dz=f.z-b.z;if(dx*dx+dz*dz>25||b.y>f.h+2.9||b.y<f.h-1.1)return false;
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),side=(-fz*dx+fx*dz)/a.model.width,along=(fx*dx+fz*dz)/a.model.length;
 // Fit the pickup volume to the bow, the broad sponsons and the tail.
 const width=along>1.45?lerp(1.23,.56,sat((along-1.45)/1.49)):along<-.9?1.10:1.28;
 const x=Math.max(0,Math.abs(side)-width)*a.model.width,z=Math.max(0,along-2.94,-2.26-along)*a.model.length;
 return x*x+z*z<1.31*1.31;
}
function burstCrate(m,a,f,reward,slotIndex){
 const shape=crateShape(f,a.seaTime),pieces=[];
 for(let j=0;j<12;j++){
  const k=j>>1,face=shape.faces[k],tri=j%2?[face[0],face[2],face[3]]:[face[0],face[1],face[2]],centre=mul(add(add(tri[0],tri[1]),tri[2]),1/3);
  const n=unit(sub(centre,shape.centre)),v=[n[0]*(3.7+k*.39)+a.b.vx*.16,2.5+(j%2?.6:2.3),n[2]*(3.7+k*.39)+a.b.vz*.16];
  pieces.push({centre,v,points:tri.map(q=>sub(q,centre)),color:col(crateDyes[k]),spin:(j%2?-1:1)*(3.2+k*.86)});
 }
 const pulse={t:a.seaTime,at:m.time,crate:f.id,p:shape.centre,base:f.h+.12,owner:a.slot,item:reward,slotIndex,pieces,phase:f.phase};
 m.pickups.push(pulse);a.pickFx=pulse;
}
function drawCrateBursts(mesh,m,b,t,eye){
 for(const event of m.pickups){const age=t-event.t;if(age<-.025||age>.80||Math.hypot(event.p[0]-b.x,event.p[2]-b.z)>88)continue;
  const u=Math.max(0,age),life=sat(1-(u-.10)/.64);
  for(const j of event.pieces){const a=j.spin*u,c=Math.cos(a),s=Math.sin(a),roll=Math.sin(1.2*a),tilt=Math.cos(1.2*a),center=add(j.centre,mul(j.v,u));
   center[1]-=4.90*u*u;
   const near=eye?smooth01((Math.hypot(center[0]-eye[0],center[1]-eye[1],center[2]-eye[2])-.85)/3.8):1;
   const scale=(.28+.32*Math.exp(-8*u))*life*near;if(scale<.028)continue;
   const verts=j.points.map(([x,y,z])=>{const px=x*c-z*s,pz=x*s+z*c;return [center[0]+scale*px,center[1]+scale*(y*tilt-pz*roll),center[2]+scale*(y*roll+pz*tilt)];});
   mesh.tri(verts[0],verts[1],verts[2],j.color);if(u<.31)tube(mesh,verts[0],verts[1],.042*scale,.025*scale,CHALK,4);
  }
  if(u<.39){const rad=.52+u*10,wide=.14*(1-u/.39),y=event.base+.12+u*.65;
   for(let k=0;k<16;k++){if(k%4===3)continue;const pos=(j,r)=>[event.p[0]+Math.cos(j*TAU/16)*r,y,event.p[2]+Math.sin(j*TAU/16)*r];
    mesh.quad(pos(k,rad),pos(k+1,rad),pos(k+1,rad+wide),pos(k,rad+wide),k%3?MINT:GOLD);}
  }
 }
}
function showSurface(a,label,duration=.52){
  a.surfaceLabel=label;a.surfaceUntil=a.seaTime+duration;
}
function branchShoulder(a,dt){
 const b=a.b,n=a.local,f=a.r.topology.lines.get(a.line);
 if(!n||!f||b.flight||b.tumbling||a.offTime)return;
 const metre=f.metresAt(n.s);
 if(Math.min(metre,f.length-metre)<34)return;
 // Keep the vehicle footprint on the polished strip. Entering broadside
 // catches a wheel or sponson even if the centre is still in the lane.
 const angle=b.yaw-n.yaw;
 const edge=Math.abs(n.side)+a.model.halfWidth*Math.abs(Math.cos(angle))+a.model.nose*Math.abs(Math.sin(angle));
 const ice=n.kind==='ice',wet=n.kind==='water',alley=n.kind==='alley'||n.kind==='cobbles';
 const weight=smooth01((edge-cleanLineWidth(n))/Math.max(1.2,.30*n.w));
 if(weight<=0)return;
 const drag=wet?(f.id==='inlet'?.75:.40):ice?.29:alley?.24:.30;
 const grip=Math.exp(-dt*weight*drag);
 b.vx*=grip;b.vz*=grip;b.speed*=grip;
 if(weight>.25){
  if(ice)a.powderUntil=a.seaTime+.2;
  if(!wet)a.gravelUntil=a.seaTime+.22;
  showSurface(a,wet?'浅滩':ice?'积雪':alley?'路沿':'碎石',.20);
 }
}
// On a long branch, a second pad rewards carrying speed through the bend.
// Keep a supply pad valuable for its stored nitro as well as its short kick.
function padDuration(f){
 if(f.line==='terrace')return 1.38;
 if(f.line==='frostRidge')return .90;
 return f.express?3.2:f.supply?2.3:f.upper?2:1.25;
}
function trackActions(m,a,dt){
 if(!a.mechanisms||a.local?.remote!==undefined)return;
 if(m.r.tour?.devices)deviceContacts(m,a,dt);
 if(a.b.tumbling)return;
 if(a.line!==MAIN_LINE&&a.r.revision>=8)branchShoulder(a,dt);
 const b=a.b,t=m.time;
 for(const f of featuresNear(m.r,a.progress)){
  if(f.line!==a.line||Math.abs(trackDelta(a.progress,f.s,m.r))>20||Math.abs(b.y-f.h)>8)continue;
  const p=featureCoords(f,b.x,b.z),side=p.side,along=p.along;
  if(f.kind==='apex'){
   // Cross the inner marker once per lap, moving forward on the surface.
   if(a.apexLaps.get(f.id)===a.laps||b.flight||b.reverse||a.offTime||b.vx*f.fx+b.vz*f.fz<12||
      Math.abs(side)>3.2||Math.abs(along)>2.1||Math.abs(b.y-f.h)>2.1||a.seaTime-a.lastImpact<.38)continue;
   a.apexLaps.set(f.id,a.laps);
   a.energy=sat(a.energy+.2);a.apexFx={id:f.id,t:a.seaTime};
   a.lastEvent='弯心补能';a.eventAt=a.t;
   if(!a.boosting&&a.seaTime>=a.nitroCutUntil&&b.brake<.12){
    a.miniTimer=Math.max(a.miniTimer,.35);a.kickScale=.53;a.boostAt=a.seaTime;
   }
  }else if(f.kind==='box'){
   if(m.rule.grid===1||a.reserveItem||m.crates.has(f.id)||!touchesCrate(a,f))continue;
   const pool=['turbo','ray','shield','arc','snare','flash','pulse','smoke'],reward=pool[(m.draw++ + f.id + a.slot)%pool.length],slotIndex=a.item?1:0;
   if(slotIndex)a.reserveItem=reward;else a.item=reward;
   m.crates.set(f.id,t+3.25);burstCrate(m,a,f,reward,slotIndex);a.lastEvent='';a.eventAt=a.t;
  }else if(f.kind==='pad'&&Math.abs(side)<(f.express?.79*f.w:4.5)&&Math.abs(along)<4.6&&Math.abs(b.y-f.h)<2.2&&(a.cool.get(f.id)??0)<=t){
   // The upper pad can recharge a passing hull in the air. Its thrust
   // engages only on contact, or a shallow jump overshoots the landing bend.
   if(!f.upper||b.highLane===2&&!b.flight)a.turbo=Math.max(a.turbo,padDuration(f));
   a.cool.set(f.id,t+2);
   showSurface(a,f.supply||f.upper?'补给':'加速',.8);
   if(f.express)a.expressUntil=a.seaTime+padDuration(f);
   if(f.supply||f.upper)a.energy=sat(a.energy+(f.upper?.38:.54));
  }else if(f.kind==='ramp'&&along>=rampRun*.5&&along<rampRun*.5+1.7&&Math.abs(side)<4.7&&b.speed>10&&(a.cool.get(f.id)??0)<=t){
   const approach=b.vx*f.fx+b.vz*f.fz,entry=featureCoords(f,a.prev.x,a.prev.z);
   if(a.prev.rampId===f.id&&!a.prev.flight&&entry.along<rampRun*.5&&Math.abs(entry.side)<4.35&&approach>11){
    if(f.jump)b.jump=f.jump;
    b.flight=true;b.vy=Math.max(b.vy,clamp(approach*(rampRise/rampRun+clamp(f.grade,-.015,.060))+.78,1.3,6.25));b.pitchRate+=.14;a.cool.set(f.id,t+2.2);
   }
  }else if(f.kind==='lock'&&Math.abs(along)<1.7&&Math.abs(side)<f.w+a.model.halfWidth&&Math.abs(b.y-f.h)<2.6){
   const centre=lockCenter(f,t,m),half=lockGap(f),yaw=b.yaw-f.yaw;
   const width=Math.abs(Math.cos(yaw))*a.model.halfWidth+Math.abs(Math.sin(yaw))*a.model.nose;
   if(Math.abs(side-centre)+width<=half)continue;
   const edge=centre+(side>centre?half:-half);
   const at=side>centre?Math.max(side,edge):Math.min(side,edge),slide=lockVelocity(f,t,m);
   strikeMechanism(a,f,t,along,side,0,at,0,slide);
  }else if(f.kind==='boom'&&Math.abs(b.y-f.h)<2.25){
   const angle=t*1.37+f.phase,c=Math.cos(angle),s=Math.sin(angle),u=clamp(along*c+side*s,-7.0,7.0);
   if(Math.hypot(along-u*c,side-u*s)<1.7)strikeMechanism(a,f,t,along,side,u*c,u*s,-1.37*u*s,1.37*u*c);
  }else if(f.kind==='current'&&!b.flight&&b.surface==='water'&&Math.abs(along)<(f.tailwater?22:10)&&Math.abs(side)<(f.tailwater?f.w*.83:3.75)){
   showSurface(a,'顺流');
   if(f.tailwater)a.currentUntil=a.seaTime+3.4;
   else if(f.creek&&b.vx*f.fx+b.vz*f.fz>Math.max(8,b.speed*.93))
    a.currentUntil=Math.max(a.currentUntil,a.seaTime+.14);
   const push=Math.max(0,1-Math.max(0,b.speed-a.model.water)/(f.tailwater?11:7))*dt*(f.tailwater?18:8.6);b.vx+=f.fx*push;b.vz+=f.fz*push;
  }else if(f.kind==='floe'&&Math.abs(b.y-f.h)<2.2&&Math.hypot(along/4.0,(side-floeLane(f,t))/4.65)<1){
   strikeMechanism(a,f,t,along,side,0,floeLane(f,t),0,.36*Math.min(6.8,f.w*.35)*Math.cos(t*.36+f.phase));
  }else if((f.kind==='blueIce'||f.kind==='powder'||f.kind==='sandbed'||f.kind==='vent')&&!b.flight&&Math.abs(along)<10&&Math.abs(side)<4.1&&Math.abs(b.y-f.h)<2){
   if(f.kind==='blueIce'){a.iceUntil=a.seaTime+.14;showSurface(a,'薄冰');}
   if(f.kind==='sandbed')showSurface(a,m.r.id===8?'碎石':'沙地');
   if(f.kind==='powder')showSurface(a,'积雪');
   if(f.kind==='sandbed'&&m.r.id===8)a.gravelUntil=a.seaTime+.33;
   if(f.kind==='powder')a.powderUntil=a.seaTime+.18;
   if(f.kind==='powder'||f.kind==='sandbed'){const factor=Math.exp(-(f.kind==='powder'?.24:.19)*dt);b.vx*=factor;b.vz*=factor;}
   if(f.kind==='vent'&&Math.hypot(along,side)<4.1&&ventPower(f,t)>.46&&a.shield<=0){a.fog=Math.max(a.fog,.60*ventPower(f,t));showSurface(a,'蒸汽');}
  }else if(f.kind==='vortex'&&a.shield<=0&&a.seaTime>=a.respawnUntil){
   if(f.orbit){pullWhirl(a,f,dt);continue;}
   const d=Math.hypot(along,side);if(d<whirlRadius&&d>.12){showSurface(a,'涡流');const k=(1-d/whirlRadius)*dt/d*16,dx=b.x-f.x,dz=b.z-f.z;b.vx+=(-dz-dx*.55)*k;b.vz+=(dx-dz*.55)*k;}
  }
 }
}
const contactHull=[[-.56,2.94],[.56,2.94],[1.23,1.48],[1.32,-.91],[1.10,-2.26],[-1.10,-2.26],[-1.32,-.91],[-1.23,1.48]];

function shieldImpact(racer,x,z,breaks=false){
 if(racer.shield<=0)return;
 if(!breaks&&racer.seaTime-racer.shieldHit<.38)return;
 const b=racer.b,dx=x-b.x,dz=z-b.z,sy=Math.sin(b.yaw),cy=Math.cos(b.yaw);
 racer.shieldHit=racer.seaTime;racer.shieldNormal=unit([dx*cy+dz*sy,.45,-dx*sy+dz*cy]);
 if(breaks)racer.shield=0;
}
