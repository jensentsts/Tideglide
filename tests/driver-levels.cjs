const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+
 '\nreturn {courses,FORMATS,makeMeet,tickMeet,STEP,VEHICLES,rivalDrivers,botDifficulties,normalizeDifficulty};')(catalog());
const settings=['easy','standard','hard','master'];
assert.deepEqual(Object.keys(e.botDifficulties),settings);
for(const value of [null,'typo','toString','__proto__',1,{}])assert.equal(e.normalizeDifficulty(value),'standard');
function trial(id,driver,difficulty,vehicle=1){
 return e.makeMeet(e.courses[id],vehicle,e.FORMATS[2],0,[],driver,difficulty);
}
// Existing clients and films omit the extra argument. Both calls must have
// exactly the same trajectory and settings, including the initial launch.
const base=trial(0,'sea-lark'),explicit=trial(0,'sea-lark','standard');
assert.equal(base.difficulty,'standard');
for(let i=0;i<Math.ceil(12/e.STEP);i++){
 e.tickMeet(base,{});e.tickMeet(explicit,{});
 assert.deepEqual(base.racers[0].b,explicit.racers[0].b);
}
const lineup=['paper-kite','sea-lark','polaris','volta'];
const cadences=settings.map(difficulty=>{
 const rivals=lineup.map(driver=>({driver,vehicle:1}));
 const m=e.makeMeet(e.courses[0],1,{...e.FORMATS[0],grid:5},0,rivals,null,difficulty);
 const before=m.racers.map(a=>[a.b.x,a.b.y,a.b.z,a.energy,a.b.speed]);
 assert.equal(m.difficulty,difficulty);
 assert.deepEqual(m.racers.slice(1).map(a=>a.ai.level),['rookie','pro','ace','legend']);
 assert.deepEqual(m.racers.slice(1).map(a=>a.driver),lineup);
 e.tickMeet(m,{});
 assert.equal(m.racers[0].bot,false);
 assert.equal(m.racers[0].ai.next,0);
 for(const a of m.racers)assert.deepEqual(a.model,e.VEHICLES[1]);
 const times=m.racers.slice(1).map(a=>a.ai.next);
 for(let i=1;i<times.length;i++)assert.ok(times[i]<times[i-1]);
 return {times,before};
});
for(let i=1;i<settings.length;i++){
 assert.deepEqual(cadences[i].before,cadences[0].before);
 cadences[i].times.forEach((t,k)=>assert.ok(t<cadences[i-1].times[k]));
}
function lap(m){
 const a=m.racers[0],label=[m.r.name,m.difficulty,a.driver,a.model.name].join(' ');
 let boost=0,brake=0,mini=0;
 while(!m.over&&m.time<m.r.medals[2]){
  e.tickMeet(m,{});
  if(a.boosting)boost+=e.STEP;
  if(a.ai.input.brake)brake+=e.STEP;
  if(a.miniTimer>0)mini+=e.STEP;
 }
 assert.ok(a.finishTime>0,label+' did not finish');
 return {time:a.finishTime,penalty:a.penalty,boost,brake,mini};
}
// Compare real laps using one driver and one vehicle. Aggregate varied
// surfaces so a single lucky pass or a different fork cannot decide the test.
const times=settings.map(difficulty=>{
 const rows=[0,6,9].map(id=>lap(trial(id,'sea-lark',difficulty)));
 const sum=key=>rows.reduce((total,row)=>total+row[key],0);
 assert.equal(sum('penalty'),0,difficulty+' needed a rescue');
 return {time:sum('time'),boost:sum('boost'),brake:sum('brake'),mini:sum('mini')};
});
for(let i=1;i<times.length;i++)assert.ok(times[i].time<times[i-1].time,JSON.stringify(times));
assert.ok(times[0].brake>times[1].brake&&times[0].boost<times[1].boost);
assert.ok(times[3].mini>times[1].mini);
// The town has two optional ramps before bends and a narrow two-lane
// junction. All four ranks must finish it without calling for recovery.
const town=lineup.map(driver=>lap(trial(10,driver)));
for(const result of town)assert.equal(result.penalty,0);
for(let i=1;i<town.length;i++)assert.ok(town[i].time<town[i-1].time,JSON.stringify(town));
console.log('Driver levels passed, total seconds:',times.map(a=>a.time.toFixed(2)).join(' / '));
if(process.argv.includes('--full')){
 let total=0,rescues=0;
 for(const r of e.courses)for(const [index,driver] of e.rivalDrivers.entries()){
  const result=lap(trial(r.id,driver.id,undefined,index%e.VEHICLES.length));
  total++;if(result.penalty)rescues++;
 }
 console.log('Standard roster laps completed:',total,'with rescue:',rescues);
}
