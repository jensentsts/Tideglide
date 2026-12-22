// Independent of the renderer and the simulation clock. Only the running race writes these frames.
const filmHz=15, filmBlockFrames=128, filmHeader=9;
const filmAngles=new Set(['yaw','travel','spin','propSpin','roll']);
const legacyBoatFields=Object.entries({
 yaw:4096,travel:4096,spin:4096,pitch:4096,roll:4096,vx:128,vy:128,vz:128,speed:128,
 omega:2048,slip:4096,steer:4096,slide:4096,jet:4096,nitroLoad:4096,contact:4096,brake:4096,throttle:4096,
 bowLoad:2048,portLoad:2048,starboardLoad:2048,slam:2048,forwardAccel:64,sideAccel:64,
 land:4096,floor:64,floorX:2048,floorZ:2048
});
const filmBoatFields=[...legacyBoatFields,['driveBlend',8192],['propSpin',4096]];
const filmTimes=['t','progress','lapDistance','penalty','boostAt','respawnUntil','landAt','shoreAt','lastImpact','shieldOn','shieldHit','dragUntil','powderUntil','gravelUntil','finishTime','outAt'];
const filmLevels=['energy','shield','flash','fog','alertHeat','alertPhase','impact','impactSide','wetness','offTime','kickScale','landStrength'];
const filmRow=12+filmBoatFields.length*2+filmTimes.length*4+(filmLevels.length+3)*2+11;
const filmEffects=['clouds','pulses','fields','pickups','itemEffects'];

class RaceFilmWriter{
 constructor(m,ghost=null){
  this.tape={version:1,drivetrain:1,course:m.r.id,courseRevision:m.r.revision||3,rule:{...m.rule},epoch:m.racers[0].seaTime,waves:[...wavePhase],
   grid:m.racers.map(a=>({name:a.name,vehicle:a.vehicle,bot:a.bot,level:a.ai.level,driver:a.driver})),words:[''],blocks:[],count:0,events:[],duration:0};
  if(m.kit)this.tape.kit={...m.kit};
  if(ghost?.frames)this.tape.ghost={frames:ghost.frames};
  this.words=new Map([['',0]]);this.penalties=m.racers.map(a=>a.penalty);
  this.hz=m.racers.length>48?8:m.racers.length>18?12:filmHz;
  this.tape.jumpBytes=Math.ceil(m.racers.length/8);this.jumpBits=new Uint8Array(this.tape.jumpBytes);this.locations=m.racers.map(a=>a.relocations||0);
  if(m.rule.freeRoam)this.tape.lapBytes=4;
  this.lapBytes=this.tape.lapBytes??2;this.rowSize=filmRow+this.lapBytes-2;
  this.header=8+this.jumpBits.length;this.framesize=this.header+this.rowSize*m.racers.length;this.active=new Map();this.lastHits=[];this.lastApex=[];this.lastTouch=[];this.next=0;
  this.wear=[];this.seenRail=new WeakSet();
  this.capture(m,true);
 }
 word(s){
  if(!s)return 0;
  let id=this.words.get(s);
  if(id===undefined){id=this.tape.words.length;this.tape.words.push(s);this.words.set(s,id);}
  return id;
 }
 effects(m){
  const driver=m.racers[0];
  if(m.roadState&&this.railVersion!==m.roadState.version){
   this.railVersion=m.roadState.version;
   for(const event of m.roadState.changed.values())if(!this.seenRail.has(event)){
    (this.tape.parts??=[]).push({t:m.time,event});
    this.seenRail.add(event);
   }
  }
  if(driver.excursion&&!this.trip){
   this.trip={start:m.time,end:m.time};
   (this.tape.excursions??=[]).push(this.trip);
  }
  if(this.trip)this.trip.end=m.time;
  if(!driver.excursion)this.trip=null;
  for(const v of m.outages.values()){
   if(this.active.has(v)||m.time>=v.to)continue;
   const event={group:'outage',from:v.from,to:v.to,value:{...v}};
   this.tape.events.push(event);this.active.set(v,event);
  }
  for(const v of m.signals.values()){
   if(this.active.has(v)||m.time>=v.start+deviceCycle)continue;
   this.tape.events.push({group:'device',from:v.start,to:v.start+deviceCycle,value:{...v}});
   this.active.set(v,{group:'device',to:v.start+deviceCycle});
  }
  if(m.lockSignal&&this.lastLock!==m.lockSignal){
   this.lastLock=m.lockSignal;
   const from=m.lockSignal.start;
   this.tape.events.push({group:'lock',from,to:from+lockHold+lockRelease,value:{...m.lockSignal}});
  }
  for(const a of m.racers){
   const hit=a.hitSpot,last=this.wear[a.slot];
   const dent=a.b.dent||null,repairing=!!a.repairing;
   if((last?.dent??null)!==dent||!!last?.repairing!==repairing){
    const entry={slot:a.slot,t:m.time,dent,repairing};
    (this.tape.panels??=[]).push(entry);this.wear[a.slot]=entry;
   }
   if(hit&&hit!==this.lastHits[a.slot]){
    const from=hit.t-this.tape.epoch;
    this.tape.events.push({group:'hit',from,to:from+.75,slot:a.slot,value:{...hit}});
   }
   this.lastHits[a.slot]=hit;
   if(a.apexFx&&a.apexFx!==this.lastApex[a.slot]){
    const from=a.apexFx.t-this.tape.epoch;
    this.tape.events.push({group:'apex',from,to:from+.48,slot:a.slot,value:{...a.apexFx,lap:a.laps}});
   }
   if(a.touchdown&&a.touchdown!==this.lastTouch[a.slot]){
    const from=a.touchdown.t-this.tape.epoch;
    this.tape.events.push({group:'touchdown',from,to:from+.66,slot:a.slot,value:{...a.touchdown}});
   }
   this.lastApex[a.slot]=a.apexFx;this.lastTouch[a.slot]=a.touchdown;
  }
  for(const group of filmEffects)for(const obj of m[group]){
   if(this.active.has(obj))continue;
   const from=group==='fields'||group==='itemEffects'?obj.born:group==='pickups'?obj.at:m.time-obj.age;
   const life=group==='itemEffects'?obj.life:group==='fields'?fieldLife(obj.kind):group==='pickups'?.85:group==='clouds'?5.2:.53;
   const effect={group,from:Math.max(0,from),to:from+life,value:{...obj}};
   this.active.set(obj,effect);this.tape.events.push(effect);
  }
  for(const [obj,effect] of this.active){
   if(effect.group==='device'||effect.group==='outage'){if(m.time>=effect.to)this.active.delete(obj);continue;}
   if(effect.group==='fields'&&forwardItems[obj.kind]&&obj.hitAt!=null&&effect.value.hitAt==null){
    Object.assign(effect.value,{hitAt:obj.hitAt,hitX:obj.hitX,hitY:obj.hitY,hitZ:obj.hitZ,blocked:obj.blocked});
    effect.to=Math.min(effect.to,obj.hitAt+.28);
   }
   if(!m[effect.group].includes(obj)){effect.to=Math.min(effect.to,m.time);this.active.delete(obj);}
  }
 }
 row(view,offset,a){
  const b=a.b;
  for(const key of ['x','y','z']){view.setFloat32(offset,b[key],true);offset+=4;}
  for(const [key,scale] of filmBoatFields){
   const value=filmAngles.has(key)?wrap(b[key]):b[key];
   view.setInt16(offset,clamp(Math.round(value*scale),-32767,32767),true);offset+=2;
  }
  for(const key of filmTimes){view.setFloat32(offset,a[key]??-1,true);offset+=4;}
  for(const key of filmLevels){view.setInt16(offset,clamp(Math.round(a[key]*3072),-32767,32767),true);offset+=2;}
  for(const axis of a.shieldNormal){view.setInt16(offset,Math.round(axis*16384),true);offset+=2;}
  if(this.lapBytes===4)view.setUint32(offset,a.laps,true);else view.setUint16(offset,a.laps,true);
  offset+=this.lapBytes;view.setUint32(offset,a.driftPoints,true);offset+=4;
  view.setUint8(offset++,Number(b.flight)|Number(a.done)<<1|Number(a.boosting)<<2|Number(a.landWet)<<3|Number(!!b.reverse)<<4|(a.chain&3)<<5|Number(!!b.tumbling)<<7);
  for(const s of [b.surface,a.line,a.item,a.reserveItem])view.setUint8(offset++,this.word(s));
 }
 capture(m,force=false){
  const tape=this.tape;
  let jumps=false;this.jumpBits.fill(0);
  for(const a of m.racers)if(a.penalty!==this.penalties[a.slot]||(a.relocations||0)!==this.locations[a.slot]){
   jumps=true;this.jumpBits[a.slot>>3]|=1<<(a.slot&7);this.penalties[a.slot]=a.penalty;this.locations[a.slot]=a.relocations||0;
  }
  if(!force&&!jumps&&m.time+1e-8<this.next)return;
  if(m.time+1e-8>=this.next)this.next=(Math.floor((m.time+1e-8)*this.hz)+1)/this.hz;
  // Manual rescue can coincide with the most recent sample.
  const same=tape.count>0&&m.time===tape.duration;
  if(m.rule.freeRoam&&!same&&tape.count%filmBlockFrames===0&&tape.blocks.length>1){
   const nextStart=new DataView(tape.blocks[1]).getFloat64(0,true);
   if(m.time-nextStart>=180){
    tape.blocks.shift();tape.count-=filmBlockFrames;tape.start=nextStart;
    tape.events=tape.events.filter(e=>e.to>=nextStart-8);
    // Retain the condition at the beginning of a rolling replay.
    for(const group of ['parts','panels'])if(tape[group]){
     const first=new Map();
     for(const e of tape[group])if(e.t<nextStart)first.set(e.slot??e.event.id,e);
     tape[group]=[...first.values(),...tape[group].filter(e=>e.t>=nextStart)];
    }
   }
  }
  const frame=same?tape.count-1:tape.count++,within=frame%filmBlockFrames;
  if(!within&&!same){this.block=new DataView(new ArrayBuffer(this.framesize*filmBlockFrames));tape.blocks.push(this.block.buffer);}
  const at=within*this.framesize;
  this.block.setFloat64(at,m.time,true);for(let i=0;i<this.jumpBits.length;i++)this.block.setUint8(at+8+i,this.jumpBits[i]|(same?this.block.getUint8(at+8+i):0));
  for(const a of m.racers)this.row(this.block,at+this.header+a.slot*this.rowSize,a);
  tape.duration=m.time;this.effects(m);
 }
 finish(m){
  this.capture(m,true);
  const tape=this.tape,last=tape.blocks.length-1,used=(tape.count-1)%filmBlockFrames+1;
  if(used<filmBlockFrames)tape.blocks[last]=tape.blocks[last].slice(0,used*this.framesize);
  tape.events.sort((a,b)=>a.from-b.from);tape.duration-=tape.start||0;
  return tape;
 }
}
