function filmJump(frame,slot){return !!(frame.jumpBits[slot>>3]&(1<<(slot&7)));}
// Recorded speeds provide the tangent at each sample. Bound both tangents
// to the span: a wall hit cannot pull a car through a wall and back.
function filmCurve(start,end,v0,v1,span,u){
 const d=end-start;
 if(Math.abs(d)<1e-6||span>.2)return lerp(start,end,u);
 const a=clamp(v0*span/d,0,2),b=clamp(v1*span/d,0,2);
 return start+d*(u+u*(1-u)*((1-u)*(a-1)-u*(b-1)));
}
function wheelTravel(b){return -(b.vx*Math.sin(b.yaw)-b.vz*Math.cos(b.yaw))*b.driveBlend;}
class RaceFilmReader{
 constructor(tape){
  const course=recordedCourse(tape.course,tape.courseRevision);
  if(tape.version!==1||!course||!Number.isSafeInteger(tape.count)||tape.count<1||
     !Number.isFinite(tape.duration)||tape.duration<0||!tape.grid?.length||
     tape.grid.length>roomLimits.maxPlayers||tape.rule?.grid!==tape.grid.length||tape.grid.some(entry=>!VEHICLES[entry.vehicle]))throw Error('录像格式不匹配');
  this.start=tape.start??0;this.header=8+(tape.jumpBytes??1);
  if(!Number.isFinite(this.start)||this.start<0||this.header!==8+Math.ceil(tape.grid.length/8))throw Error('录像席位不匹配');
  this.apexEvents=tape.events.filter(e=>e.group==='apex');
  this.tape=tape;this.views=tape.blocks.map(b=>new DataView(b));
  this.boatFields=tape.drivetrain===1?filmBoatFields:legacyBoatFields;
  this.lapBytes=tape.lapBytes??2;
  if(this.lapBytes!==2&&this.lapBytes!==4)throw Error('录像圈数格式不匹配');
  this.rowSize=filmRow+this.lapBytes-2-(filmBoatFields.length-this.boatFields.length)*2;this.stride=this.header+this.rowSize*tape.grid.length;
  if(this.views.length!==Math.ceil(tape.count/filmBlockFrames)||this.views.some((v,i)=>
   v.byteLength!==Math.min(filmBlockFrames,tape.count-i*filmBlockFrames)*this.stride)||
   this.time(tape.count-1)!==tape.duration)throw Error('录像数据不完整');
  const first=tape.grid[0],home=first.bot?(first.driver??rivalDrivers.find(d=>d.name===first.name)?.id):null;
  this.m=makeMeet(course,first.vehicle,tape.rule,tape.epoch,tape.grid.slice(1),home);
  if(tape.kit)this.m.kit={...tape.kit};
  this.m.racers.forEach((a,i)=>{const entry=tape.grid[i];a.name=entry.name;a.bot=entry.bot;a.driver=entry.driver??rivalDrivers.find(d=>d.name===entry.name)?.id??null;});
  labelGrid(this.m.racers);
  this.cache=[null,null];this.fxFrame=-1;
 }
 time(i){return this.views[Math.floor(i/filmBlockFrames)].getFloat64(i%filmBlockFrames*this.stride,true)-this.start;}
 lapsAt(view,offset){return this.lapBytes===4?view.getUint32(offset,true):view.getUint16(offset,true);}
 milestone(i){
  const view=this.views[Math.floor(i/filmBlockFrames)],p=i%filmBlockFrames*this.stride+this.header+12+this.boatFields.length*2;
  return {time:this.time(i),laps:this.lapsAt(view,p+filmTimes.length*4+(filmLevels.length+3)*2),penalty:view.getFloat32(p+filmTimes.indexOf('penalty')*4,true)};
 }
 index(t){
  let lo=0,hi=this.tape.count;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(this.time(mid)<=t)lo=mid;else hi=mid;}
  return lo;
 }
 frame(i){
  let entry=this.cache[i%2];if(entry?.index===i)return entry;
  const v=this.views[Math.floor(i/filmBlockFrames)],at=i%filmBlockFrames*this.stride;
  if(!entry){entry={rows:this.tape.grid.map(()=>({b:{},shieldNormal:[0,0,0]}))};this.cache[i%2]=entry;}
  entry.index=i;entry.time=this.time(i);entry.jumpBits=new Uint8Array(v.buffer,v.byteOffset+at+8,this.header-8);entry.jumps=entry.jumpBits[0];
  const words=this.tape.words;
  for(let slot=0;slot<entry.rows.length;slot++){
   let p=at+this.header+slot*this.rowSize;
   const a=entry.rows[slot],b=a.b;
   for(const k of ['x','y','z']){b[k]=v.getFloat32(p,true);p+=4;}
   for(const [k,scale] of this.boatFields){b[k]=v.getInt16(p,true)/scale;p+=2;}
   for(const k of filmTimes){a[k]=v.getFloat32(p,true);p+=4;}
   for(const k of filmLevels){a[k]=v.getInt16(p,true)/3072;p+=2;}
   for(let j=0;j<3;j++){a.shieldNormal[j]=v.getInt16(p,true)/16384;p+=2;}
   a.laps=this.lapsAt(v,p);p+=this.lapBytes;a.driftPoints=v.getUint32(p,true);p+=4;
   const flags=v.getUint8(p++);
   a.chain=(flags>>5)&3;b.tumbling=!!(flags&128);
   b.reverse=!!(flags&16);b.flight=!!(flags&1);a.done=!!(flags&2);a.boosting=!!(flags&4);a.landWet=!!(flags&8);
   b.surface=words[v.getUint8(p++)];a.line=words[v.getUint8(p++)];
   a.item=words[v.getUint8(p++)]||null;a.reserveItem=words[v.getUint8(p++)]||null;
   if(a.finishTime<0)a.finishTime=null;if(a.outAt<0)a.outAt=null;
  }
  return entry;
 }
 poses(i,t,interpolate){
  const m=this.m,left=this.frame(i),right=interpolate&&i+1<this.tape.count?this.frame(i+1):left;
  const u=right===left?0:sat((t-left.time)/(right.time-left.time));m.time=this.start+t;
  for(const a of m.racers){
   const slot=a.slot,p=left.rows[slot],q=right.rows[slot],blend=filmJump(right,slot)?0:u,b=a.b;
   Object.assign(b,p.b);
   a.chain=p.chain;
   for(const k of filmTimes)a[k]=p[k];
   for(const k of filmLevels)a[k]=p[k];
   for(const k of ['laps','driftPoints','done','boosting','landWet','line','item','reserveItem'])a[k]=p[k];
   for(let axis=0;axis<3;axis++)a.shieldNormal[axis]=p.shieldNormal[axis];a.seaTime=this.tape.epoch+m.time;
   if(blend>0){
    const span=right.time-left.time,l=p.b,r=q.b;
    b.x=filmCurve(l.x,r.x,l.vx,r.vx,span,blend);
    b.y=filmCurve(l.y,r.y,l.vy,r.vy,span,blend);
    b.z=filmCurve(l.z,r.z,l.vz,r.vz,span,blend);
    for(const [k] of this.boatFields)b[k]=filmAngles.has(k)?turn(b[k],r[k],blend):lerp(b[k],r[k],blend);
    b.yaw=wrap(filmCurve(l.yaw,l.yaw+wrap(r.yaw-l.yaw),l.omega,r.omega,span,blend));
    if(this.tape.drivetrain===1){
     // A fast wheel often completes more than half a turn per film frame.
     const rotation=(wheelTravel(l)+wheelTravel(r))*.5*span/wheelRadius(a.vehicle);
     b.spin=wrap(l.spin+blend*(rotation+wrap(r.spin-l.spin-rotation)));
    }
    a.progress=mod(p.progress+trackDelta(q.progress,p.progress,a.r)*blend,a.r.length);
    if(p.laps===q.laps)a.lapDistance=lerp(p.lapDistance,q.lapDistance,blend);
    if(p.penalty===q.penalty)a.t=lerp(p.t,q.t,blend);
    const phaseDelta=mod(q.alertPhase-p.alertPhase+.5,1)-.5;
    a.alertPhase=mod(p.alertPhase+phaseDelta*blend,1);
    for(const k of ['energy','wetness','impact','alertHeat'])a[k]=lerp(p[k],q[k],blend);
   }
   if(this.tape.drivetrain!==1){b.driveBlend=b.land;b.propSpin=wrap(t*(3+25*b.throttle));}
   b.shaftRate=b.flight||b.driveBlend>.015?0:(b.reverse?-1:1)*(38*b.throttle+Math.min(3.6,b.speed*.12));
   // A detour from the foothills keeps the original lap distance in
   // the film. Resolve the upper road for its lights at the shown pose.
   if(interpolate&&!a.bot&&a.r.id===8&&(b.z< -1020||a.local?.remote!==undefined)){
    a.local=pinePavement(a,a.r.locate(b.x,b.z,a.progress,a.line));
   }
   Object.assign(a.prev,b);
  }
  return left;
 }
 clearTrail(a){
  a.wake.length=a.spray.length=a.ripples.length=a.grit.length=0;
  a.propWashDebt=a.sprayDebt=a.gritDebt=a.foam=0;
 }
 events(t){
  t+=this.start;
  const m=this.m,list=this.tape.events;
  if(!(t>=this.partsAt)){
   this.railCursor=this.wearCursor=0;m.roadState=newRoadState();
   for(const a of m.racers){a.b.dent=null;a.repairing=false;}
  }
  this.partsAt=t;
  const {parts,panels}=this.tape;
  while(parts?.[this.railCursor]?.t<=t)setRoadPart(m.roadState,parts[this.railCursor++].event);
  stepRoadParts(m);
  while(panels?.[this.wearCursor]?.t<=t){
   const e=panels[this.wearCursor++],a=m.racers[e.slot];
   if(a){a.b.dent=e.dent;a.repairing=e.repairing;}
  }
  m.racers[0].excursion=this.tape.excursions?.find(e=>t>=e.start&&t<=e.end)??null;
  m.signals.clear();m.outages.clear();
  for(const group of filmEffects)m[group].length=0;
  m.lockSignal=null;m.crates.clear();for(const a of m.racers){a.boostSource=0;a.hitSpot=a.pickFx=a.apexFx=a.touchdown=null;a.apexLaps.clear();}
  for(const e of this.apexEvents){
   if(e.from>t)break;
   m.racers[e.slot].apexLaps.set(e.value.id,e.value.lap);
  }
  let lo=0,hi=list.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].from<t-7.6)lo=mid+1;else hi=mid;}
  for(let i=lo;i<list.length&&list[i].from<=t+1e-8;i++){
   const e=list[i],v=e.value;
   if(e.group==='pickups'&&t<e.from+3.25)m.crates.set(v.crate,e.from+3.25);
   if(t>=e.to)continue;
   if(e.group==='lock'){m.lockSignal=v;continue;}
   if(e.group==='outage'){m.outages.set(v.key,v);continue;}
   if(e.group==='device'){m.signals.set(v.s,v);continue;}
   if(e.group==='apex'){m.racers[e.slot].apexFx=v;continue;}
   if(e.group==='touchdown'){m.racers[e.slot].touchdown=v;continue;}
   if(e.group==='hit'){m.racers[e.slot].hitSpot=v;continue;}
   if(e.group==='pickups')m.racers[v.owner].pickFx=v;
   if(e.group==='itemEffects'&&v.kind==='turbo'&&m.racers[v.slot]?.boosting)m.racers[v.slot].boostSource=3;
   if(e.group==='fields'&&v.kind==='ray'&&v.path?.length){
    const age=t-e.from,path=v.path;let hi=path.findIndex(p=>p[0]>=age);if(hi<0)hi=path.length-1;
    const left=path[Math.max(0,hi-1)],right=path[hi],u=sat((age-left[0])/(right[0]-left[0]||1));
    m.fields.push({...v,x:lerp(left[1],right[1],u),y:lerp(left[2],right[2],u),z:lerp(left[3],right[3],u),yaw:turn(left[4],right[4],u)});
    continue;
   }
   m[e.group].push(e.group==='clouds'||e.group==='pulses'?{...v,age:t-e.from}:v);
  }
 }
 at(time,reset=false,scrubbing=false){
  const t=clamp(time,0,this.tape.duration),i=this.index(t);
  seekTireMarks(this,i,t);
  if(scrubbing){
   if(this.fxFrame>=0)this.m.racers.forEach(a=>this.clearTrail(a));
   this.fxFrame=-1;this.poses(i,t,true);this.events(t);return this.m;
  }
  if(reset||this.fxFrame>i||this.fxFrame<i-filmHz*3){
   this.m.racers.forEach(a=>this.clearTrail(a));this.fxFrame=this.index(Math.max(0,t-2.6))-1;
  }
  for(let j=this.fxFrame+1;j<=i;j++){
   const stamp=this.time(j),f=this.poses(j,stamp,false),dt=j?stamp-this.time(j-1):0;
   for(const a of this.m.racers){
    if(filmJump(f,a.slot))this.clearTrail(a);
    if(dt<=0||!visibleRacer(a))continue;
    a.sprayRandom=rng(101+j*397+a.slot*104729);
    waterEffects(a,dt);
   }
  }
  this.fxFrame=i;this.poses(i,t,true);this.events(t);return this.m;
 }
}
