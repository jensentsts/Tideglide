const assert = require('node:assert/strict');
const {catalog, manifest, read} = require('../server/assets.cjs');
const source = [...manifest.engine, 'client/replay/recording.js', 'client/replay/playback.js'].map(read).join('\n');
const e = new Function('TideData',source+'\nreturn {course,ROUTES,courses,makeMeet,FORMATS,STEP,tickMeet,standings,recordedCourse,rivalSetup,RaceFilmWriter,RaceFilmReader};')(catalog());
const options = [{vehicle:0,level:'rookie'},{vehicle:5,level:'ace'},{vehicle:2,level:'ace'}];
const m = e.makeMeet(e.courses[10],1,e.FORMATS[0],11,options);
assert.deepEqual(m.racers.slice(1,4).map(a=>[a.vehicle,a.ai.level]),[[0,'rookie'],[5,'ace'],[2,'ace']]);
assert.deepEqual(e.rivalSetup([{vehicle:-1,level:'typo'}],1),{vehicle:null,driver:'polaris',level:'ace'});
assert.equal(e.makeMeet(e.courses[0],1,e.FORMATS[2],0,options).racers.length,1);
const selected=e.makeMeet(e.courses[10],1,e.FORMATS[0],0,[{driver:'paper-kite',level:'ace',vehicle:4},{driver:'night-tide'},{driver:'paper-kite'}]);
assert.deepEqual(selected.racers.slice(1,3).map(a=>[a.name,a.driver,a.ai.level]),[['纸鸢','paper-kite','rookie'],['夜潮','night-tide','ace']]);
assert.equal(selected.spectating,false);
assert.equal(selected.racers[0].bot,false);
assert.deepEqual(selected.racers.filter(a=>a.driver==='paper-kite').map(a=>a.displayName),['纸鸢 #02','纸鸢 #04']);
assert.equal(selected.racers[2].displayName,'夜潮');
const selectedTape=new e.RaceFilmWriter(selected).finish(selected);
assert.deepEqual(new e.RaceFilmReader(selectedTape).m.racers.map(a=>[a.name,a.driver]),selected.racers.map(a=>[a.name,a.driver]));
const oldGrid=selectedTape.grid.map(({driver,...entry})=>entry);
const restored=new e.RaceFilmReader({...selectedTape,grid:oldGrid});
assert.deepEqual(restored.m.racers.map(a=>a.name),oldGrid.map(entry=>entry.name));
const matching=Array.from({length:5},()=>({vehicle:1,driver:'polaris'}));
const replicas=e.makeMeet(e.courses[0],1,e.FORMATS[4],0,matching,'polaris');
assert.equal(replicas.spectating,true);
assert.ok(replicas.racers.every(a=>a.bot&&a.driver==='polaris'&&a.ai.level==='ace'&&a.vehicle===1));
assert.deepEqual(replicas.racers.map(a=>a.displayName),Array.from({length:6},(_,i)=>'北辰 #0'+(i+1)));
const castWriter=new e.RaceFilmWriter(replicas);
while(replicas.time<5){e.tickMeet(replicas,{});castWriter.capture(replicas);}
assert.ok(replicas.racers.every(a=>a.b.speed>10));
assert.equal(new Set(replicas.racers.map(a=>a.b.x)).size,6);
const castTape=castWriter.finish(replicas),castReader=new e.RaceFilmReader(castTape);
assert.equal(castReader.m.spectating,true);
assert.deepEqual(castReader.at(castTape.duration,true).racers.map(a=>[a.displayName,a.driver,a.bot,a.vehicle]),replicas.racers.map(a=>[a.displayName,a.driver,a.bot,a.vehicle]));
// Put the first grid slot last for the first cut. The remaining five must race on.
replicas.racers[0].lapDistance=0;
for(const a of replicas.racers.slice(1))a.lapDistance=500;
replicas.nextCut=replicas.time+e.STEP;
assert.notEqual(e.tickMeet(replicas,{}),'finish');
assert.ok(replicas.racers[0].done&&!replicas.over);
for(let i=0;i<4;i++){replicas.nextCut=replicas.time+e.STEP;e.tickMeet(replicas,{});}
assert.ok(replicas.over);assert.equal(replicas.racers.filter(a=>a.outAt===null).length,1);
const sprint=e.makeMeet(e.courses[0],1,e.FORMATS[0],0,matching,'polaris');
const [first,...others]=sprint.racers;
first.done=true;first.finishTime=1;
assert.notEqual(e.tickMeet(sprint,{}),'finish');
for(const a of others){a.done=true;a.finishTime=2;}
assert.equal(e.tickMeet(sprint,{}),'finish');
const writer = new e.RaceFilmWriter(m);
m.racers[2].item='shield';m.racers[2].reserveItem='flash';m.racers[2].energy=.47;
for(let i=0;i<18;i++){e.tickMeet(m,{gas:1});writer.capture(m);}
const tape=writer.finish(m),reader=new e.RaceFilmReader(tape);
const car=reader.at(tape.duration,true).racers[2];
assert.equal(car.vehicle,5);assert.equal(car.model.name,m.racers[2].model.name);
assert.equal(car.item,'shield');assert.equal(car.reserveItem,'flash');
assert.ok(Math.abs(car.b.speed-m.racers[2].b.speed)<.009);
assert.ok(Math.abs(car.energy-m.racers[2].energy)<.0004);
assert.equal(reader.m.r,e.courses[10]);
const legacy={...tape};delete legacy.courseRevision;
assert.equal(new e.RaceFilmReader(legacy).m.r.chicanes.length,0);
const town=m.r.world;
assert.ok(town.streets.length>=40&&town.residents.length>=80&&town.signals.length>=8);
for(const kind of ['bus','depot','market','post'])assert.ok(town.facilities.some(f=>f.kind===kind));
for(const person of town.residents)for(const step of [-person.length,0,person.length]){
 const q=m.r.nearestCorridor(person.x+step*person.fx,person.z+step*person.fz);
 assert.ok(q.dist>q.w,'resident inside a race lane');
}
for(const r of e.courses.filter(c=>c.chicanes.length)){
 // Compare to the same alignment without the offsets. Earlier editions use different streets.
 const spec=e.ROUTES[r.id];
 const straight=e.course({...spec,design:{...spec.design,chicanes:[]}},r.id);
 assert.ok(r.length>straight.length,r.name+' chicanes should extend the same base route');
 for(const b of r.topology.branches)for(const z of r.chicanes)
  assert.ok(b.end<=z.start||b.start>=z.end,r.name+' shared slalom must be mandatory');
 for(const z of r.chicanes){const turns=z.apex.map(s=>{const a=r.at(s-9).yaw,b=r.at(s+9).yaw;return Math.atan2(Math.sin(b-a),Math.cos(b-a));});
  assert.ok(turns.some(k=>k>.16)&&turns.some(k=>k<-.16),r.name+' needs opposing steering inputs');
  assert.ok(z.apex.every(s=>r.at(s).kind!=='water'));
 }
}
function timedLap(id,level){
 const trial=e.makeMeet(e.courses[id],1,e.FORMATS[2]),a=trial.racers[0];
 a.slot=1;a.bot=true;a.ai.ace=level==='ace';a.ai.level=level;
 while(!trial.over&&trial.time<trial.r.medals[2])e.tickMeet(trial,{});
 assert.ok(a.finishTime);return a;
}
for(const id of [5,8,9,10]){const regular=timedLap(id,'pro'),ace=timedLap(id,'ace');assert.equal(ace.penalty,0);assert.ok(ace.finishTime<regular.finishTime,e.courses[id].name);}
console.log('Rival lineups and pace, dated replay geometry, spectator telemetry and district streets passed.');
