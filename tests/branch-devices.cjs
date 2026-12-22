const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
// The file entry point uses separate classic scripts. A concatenated
// engine can otherwise hide a dependency loaded after course construction.
const vm=require('node:vm');
const browser=vm.createContext({TideData:catalog()});
for(const name of manifest.engine)vm.runInContext(read(name),browser,{filename:name});
assert.equal(vm.runInContext('courses.filter(c=>c.relaySite).length',browser),12);
const engine=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'].map(read).join('\n');
const e=new Function('TideData',engine+';return {courses,FORMATS,STEP,makeMeet,tickMeet,freshBoat,refreshSurface,lookAhead,wrap,flowDrive,relayAim,relayReady,passRelay,branchRelay,valveDirection,devicePower,deviceCycle,Mesh,drawCourseDevices,valveMist,RaceFilmWriter,RaceFilmReader,recordedCourse}')(catalog());
function place(a,r,s,speed=32,side=0,line='main'){
 const q=r.at(s,line),b=e.freshBoat(r,s,a.seaTime,line,a.vehicle);
 a.line=a.safeLine=line;
 a.progress=a.safeDistance=a.lapDistance=a.safe=s;
 Object.assign(b,{x:q.x-q.fz*side,z:q.z+q.fx*side,y:Math.max(q.h+q.bank*side,0)+.40,vx:q.fx*speed,vz:q.fz*speed,speed});
 a.b=b;a.local=e.refreshSurface(a);a.prev={...b};
}
// Drive in from the approach, with no station override between beams.
// On ice the second beam is beyond a boost pad, so brake before turning.
function chase(g,m){
 const {r,b}=g,relay=r.relaySite;
 const lead=relay.b.surface==='ice'?9+b.speed*.61:relay.b.surface==='water'?6+b.speed*.46:5+b.speed*.31;
 const q=e.lookAhead(r,g.progress,lead,relay.b.id);
 const lane=q.line===relay.b.id?e.relayAim(relay,q,0):0;
 const err=e.wrap(Math.atan2(q.x-q.fz*lane-b.x,b.z-q.z-q.fx*lane)-b.yaw);
 return {gas:1,brake:relay.b.surface==='ice'&&b.speed>40?.88:0,steer:Math.max(-1,Math.min(1,err*2.75-b.omega*.18)),drift:Math.abs(err)>.35};
}
let banks=0,beams=0,weaves=0;
for(const r of e.courses){
 assert.ok(r.topology.branches.length>=2,r.name+' needs two separate route choices');
 const old=e.recordedCourse(r.id,r.summit?10:9);
 assert.equal(old.length,r.length);assert.ok(!old.relaySite);
 assert.deepEqual(old.topology.branches.map(b=>b.id),r.topology.branches.filter(b=>!b.since).map(b=>b.id));
 assert.ok(old.tour.devices.every(d=>!d.side));
 const relay=r.relaySite,{b,gates}=relay;
 const m=e.makeMeet(r,1,e.FORMATS[2]),a=m.racers[0];
 place(a,r,b.start-36);
 const film=new e.RaceFilmWriter(m);let visited=false;
 while(a.progress<b.end+4&&m.time<29){
  e.tickMeet(m,chase(a,m));film.capture(m);
  if(a.line===b.id)visited=true;
 }
 assert.ok(visited&&a.progress>b.end&&a.penalty===0,b.id);
 const first=m.signals.get('beam0'),second=m.signals.get('exit');
 assert.ok(first&&second&&second.start-first.start<relay.window,b.id+' must be driveable with both beams');
 const tape=film.finish(m),play=new e.RaceFilmReader(tape);
 for(const moment of [second.start+.12,first.start-.1,first.start+.15,second.start+.15]){
  const scene=play.at(moment,true,true);
  assert.equal(scene.signals.has('exit'),moment>second.start);
  assert.equal(e.relayReady(scene,relay,scene.racers[0]),moment>first.start&&moment-first.start<relay.window);
 }
 // Reversing, excessive delay, air and a rescue must never fake a chain.
 const race=e.makeMeet(r,1,e.FORMATS[0]),[lead,chaser]=race.racers;
 function beam(car,which,overrides={}){
  const {q,lane}=gates[which];
  place(car,r,q.s,26,lane,b.id);
  const boat=car.b;
  car.prev={...boat,x:boat.x-q.fx*.35,z:boat.z-q.fz*.35};
  Object.assign(boat,{x:boat.x+q.fx*.05,z:boat.z+q.fz*.05,contact:1},overrides);
  e.passRelay(race,car,relay);
 }
 beam(lead,1);beam(lead,0,{reverse:true});beam(lead,0,{flight:true});
 assert.equal(race.signals.size,0);
 beam(lead,0);
 race.time=lead.seaTime=relay.window+.02;beam(lead,1);
 assert.ok(!race.signals.has('exit'));
 beam(lead,0);lead.respawnUntil=race.time+.7;
 race.time=lead.seaTime=race.time+1;beam(lead,1);
 assert.ok(!race.signals.has('exit'));
 beam(lead,0);race.time=lead.seaTime=race.time+2;
 beam(lead,1);beam(chaser,1);
 assert.ok(race.signals.has('exit')&&lead.miniTimer>chaser.miniTimer&&chaser.miniTimer>0,b.id);
 beams++;
 for(const d of r.tour.devices.filter(d=>d.side)){
  banks++;
  const pump=d.kind==='tide';
  const scene=e.makeMeet(r,0,e.FORMATS[0]),[owner,other]=scene.racers;
  const s=d.at+15,q=r.at(s);
  assert.equal(q.kind==='water',pump);
  function through(car,side,time){
   scene.time=car.seaTime=time;
   place(car,r,s,33,side*q.w*.51);
   car.fog=0;
   const limit=e.flowDrive(car,.15),v=car.b.vx*q.fx+car.b.vz*q.fz;
   return {v,limit,fog:car.fog};
  }
  const blocked=through(owner,d.side,0);
  assert.ok(blocked.v<32,d.s+' must have counterflow or drag');
  if(!pump)assert.ok(blocked.fog>.2);
  scene.signals.set(d.s,{s:d.s,owner:owner.slot,start:0});
  for(const racer of [owner,other]){
   const dry=through(racer,d.side,2),wet=through(racer,-d.side,2);
   assert.ok(dry.v-wet.v>1.6&&dry.fog===0,d.kind+' must switch for the whole field');
   assert.ok(pump?dry.limit>8&&dry.v>34:wet.fog>.2);
   assert.ok(through(racer,d.side,e.deviceCycle+.2).v<32);
  }
  if(d.weave){
   assert.equal(e.valveDirection(d,d.at+45,1),-e.valveDirection(d,d.at+15,1));weaves++;
  }
  const mesh=new e.Mesh(),sprites=[];
  e.drawCourseDevices(mesh,owner,q,2,false);
  e.valveMist(sprites,owner,[q.x,q.h+2,q.z],2);
  assert.ok(mesh.data.length>0&&mesh.data.every(Number.isFinite));
  if(!pump)assert.ok(sprites.length>0&&sprites.flat(2).every(Number.isFinite));
 }
}
assert.equal(banks,26);assert.equal(beams,12);assert.ok(weaves>5);
console.log(banks+' reversible banks, '+weaves+' chicanes and '+beams+' real fork runs. Shared flow, misses, recoveries, previous alignments and replay seeks checked.');
