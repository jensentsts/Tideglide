const forwardItems={arc:{range:29,life:.66},ray:{range:92,life:3.05}};
const fieldLife=kind=>forwardItems[kind]?.life??(kind==='snare'?7.5:.53);
function railScreensArc(rail,from,to){
 const length=1/Math.sqrt(rail.invLength2),fx=rail.dx/length,fz=rail.dz/length;
 const x=from.x-rail.a[0],z=from.z-rail.a[2],dx=to.x-from.x,dz=to.z-from.z;
 const along=x*fx+z*fz,across=z*fx-x*fz,dAlong=dx*fx+dz*fz,dAcross=dz*fx-dx*fz;
 const y=from.y+.85-rail.a[1],dy=to.y-from.y,rise=rail.b[1]-rail.a[1],grade=rise/length;
 let enter=0,leave=1;
 function clip(value,delta,min,max){
  if(Math.abs(delta)<1e-8)return value>=min&&value<=max;
  const a=(min-value)/delta,b=(max-value)/delta;
  enter=Math.max(enter,Math.min(a,b));leave=Math.min(leave,Math.max(a,b));return enter<=leave;
 }
 if(clip(along,dAlong,0,length)&&clip(across,dAcross,-.055,.055)&&clip(y-grade*along,dy-grade*dAlong,.63,.86))return true;
 if(!rail.post)return false;
 enter=0;leave=1;
 return clip(along,dAlong,length-.08,length+.08)&&clip(across,dAcross,-.08,.08)&&clip(y,dy,rise,rise+.86);
}
function arcClear(m,a,o){
 const b=a.b,c=o.b,dx=c.x-b.x,dz=c.z-b.z,dy=c.y-b.y;
 const count=Math.ceil(Math.hypot(dx,dz)/2);
 for(let i=1;i<count;i++){
  const u=i/count,x=b.x+dx*u,z=b.z+dz*u,y=b.y+dy*u+.85;
  const cells=m.r.world.cells.get(Math.floor(x/24)+','+Math.floor(z/24))||[];
  for(const solid of cells){
   if(solid.kind==='rail'){if(!m.roadState?.changed.get(solid.railKey)?.broken&&railScreensArc(solid,b,c))return false;continue;}
   if(solid.kind==='buoy'||y<(solid.base??0)||y>(solid.base??0)+(solid.top??4)||
      (x-solid.x)**2+(z-solid.z)**2>solid.radius**2)continue;
   if(!solid.outline)return false;
   let inside=false;const poly=solid.outline;
   for(let j=0,k=poly.length-1;j<poly.length;k=j++){
    const p=poly[j],q=poly[k];
    if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])inside=!inside;
   }
   if(inside)return false;
  }
  const station=a.progress+trackDelta(o.progress,a.progress,m.r)*u,q=m.r.at(station,a.line);
  if(Math.hypot(x-q.x,z-q.z)>q.w+1.1||q.h>y+.28)return false;
 }
 return true;
}
function forwardTarget(m,a,kind,avoidShields=false,locked=null){
 const b=a.b,fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),branch=m.r.topology.lines.get(a.line);
 const road=a.local??m.r.at(a.progress,a.line);
 if(b.reverse||fx*road.fx+fz*road.fz<.38)return null;
 let best=null,nearest=Infinity;
 for(const o of m.racers){
  if(o===a||locked&&o!==locked||o.done||o.line!==a.line||o.seaTime<o.respawnUntil||avoidShields&&o.shield>.18)continue;
  const ahead=branch?branch.metresAt(o.progress)-branch.metresAt(a.progress):trackDelta(o.progress,a.progress,m.r);
  if(ahead<=1.4||ahead>forwardItems[kind].range||ahead>=nearest)continue;
  const c=o.b,dx=c.x-b.x,dz=c.z-b.z,along=dx*fx+dz*fz,across=Math.abs(-dx*fz+dz*fx);
  const targetRoad=o.local??m.r.at(o.progress,o.line);
  const deck=q=>Math.max(0,q.h+q.bank*(q.side??0));
  if(Math.abs((c.y-deck(targetRoad))-(b.y-deck(road)))>3.5)continue;
  if(kind==='arc'&&(along<1||across>2.25+along*.43||Math.hypot(dx,dz)>forwardItems.arc.range||!arcClear(m,a,o)))continue;
  if(kind==='ray'&&(road.dist>drivingWidth(road)+1||targetRoad.dist>drivingWidth(targetRoad)+1))continue;
  nearest=ahead;best=o;
 }
 return best;
}
function castForward(m,a,kind,target){
 const b=a.b,q=a.local??m.r.at(a.progress,a.line),side=q.side??0;
 const f={kind,owner:a.slot,target:target.slot,born:m.time,line:a.line,start:a.progress,side,
  x:b.x,y:b.y+.78,z:b.z,yaw:b.yaw,hitAt:null,blocked:false};
 if(kind==='ray'){
  f.speed=clamp(Math.max(48,b.speed+24,target.b.speed+17),48,82);
  f.distance=2.8;f.path=[[0,f.x,f.y,f.z,f.yaw]];
 }
 m.fields.push(f);
}
function finishAttack(m,f,target){
 f.hitAt=m.time;
 if(!target)return;
 const b=target.b;f.hitX=b.x;f.hitY=b.y+.60;f.hitZ=b.z;
 if(target.shield>0){shieldImpact(target,f.x,f.z,true);f.blocked=true;return;}
 const drag=f.kind==='arc'?.46:.92,loss=f.kind==='arc'?.70:.58;
 const factor=1-(1-loss)/Math.sqrt(target.model.mass);
 b.vx*=factor;b.vz*=factor;b.speed=Math.hypot(b.vx,b.vz);
 if(f.kind==='arc'){
  target.energy=Math.max(0,target.energy-.12);
  target.nitroCutUntil=Math.max(target.nitroCutUntil,target.seaTime+.65);target.miniTimer=0;
 }
 target.dragUntil=Math.max(target.dragUntil,target.seaTime+drag);
 itemEffect(m,target,f.kind,f.kind==='arc'?target.nitroCutUntil-target.seaTime:drag);
 contactFeedback(target,b.x,b.z,Math.cos(b.yaw),Math.sin(b.yaw),f.kind==='arc'?5.2:7.9);
}
function advanceAttack(m,f,dt){
 const age=m.time-f.born,a=m.racers[f.owner],target=m.racers[f.target];
 if(f.hitAt!==null)return m.time-f.hitAt>.28;
 if(!target||target.done||target.seaTime<target.respawnUntil)return true;
 if(f.kind==='arc'){
  if(age>=.34){
   const hit=target.line===a.line&&forwardTarget(m,a,'arc',false,target)===target;
   f.x=a.b.x;f.y=a.b.y+.8;f.z=a.b.z;
   finishAttack(m,f,hit?target:null);
  }
  return false;
 }
 if(age>=forwardItems.ray.life-.28)return true;
 f.distance+=f.speed*dt;
 const q=lookAhead(m.r,f.start,f.distance,f.line);
 const side=q.line===target.line?(target.local?.side??0):f.side;
 f.side+=clamp(side-f.side,-9.8*dt,9.8*dt);
 const lane=clamp(f.side,-q.w+.8,q.w-.8);
 f.x=q.x-q.fz*lane;f.z=q.z+q.fx*lane;f.yaw=q.yaw;
 f.y=Math.max(q.h+q.bank*lane,waterHeight(f.x,f.z,a.seaTime,m.r.id))+.91+.11*Math.sin(age*8);
 const c=target.b;
 if(q.line===target.line&&Math.abs(f.y-c.y-.40)<2.2&&Math.hypot(f.x-c.x,f.z-c.z)<2.85)finishAttack(m,f,target);
 if(f.hitAt!==null||age-f.path.at(-1)[0]>=.095)f.path.push([age,f.x,f.y,f.z,f.yaw]);
 return false;
}
function attackInFlight(f,t){return f.target!=null&&(f.hitAt==null||t<f.hitAt);}
