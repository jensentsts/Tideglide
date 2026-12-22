const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const scripts=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',scripts.map(read).join('\n')+`
return {courses,makeMeet,FORMATS,freshBoat,refreshSurface,useItem,tickMeet,passLighting,circuitPower,roadLights,
 lightPlan,fixtureMeshes,faceLamps,pointLimit,outageLife,relightTime,RaceFilmWriter,RaceFilmReader,STEP,sunDirection};`)(catalog());
function meet(id,n=1){
 return e.makeMeet(e.courses[id],0,{...e.FORMATS[0],grid:n});
}
function place(a,s,r=a.r){
 a.progress=a.lapDistance=a.safe=a.safeDistance=s;
 a.b=e.freshBoat(r,s,0,'main',a.vehicle);
 a.prev={...a.b};a.local=e.refreshSurface(a);
}
function fire(m,a=m.racers[0]){
 a.item='flash';assert.ok(e.useItem(m,a));
}
function lights(a){
 const b=a.b,v={eye:[b.x,b.y+3,b.z],f:[Math.sin(b.yaw),0,-Math.cos(b.yaw)]};
 return e.roadLights(a.r,a,b,a.seaTime,v,false);
}
let checked=0;
for(const id of [6,9,11]){
 const r=e.courses[id],runs=r.tunnels||r.caves;
 for(const [i,[start,end]] of runs.entries()){
  const m=meet(id),g=m.racers[0],s=(start+end)/2;
  place(g,s);
  const before=lights(g);
  assert.equal(before.power[i],1);assert.ok(before.near.length>0);
  fire(m);
  const off=lights(g);
  assert.equal(m.outages.size,1);assert.equal(off.power[i],0);
  assert.equal(off.cover.light,0);assert.equal(off.near.length,0);
  assert.ok(off.profile[2]>0,'headlights keep working');
  assert.ok(off.power.every((power,j)=>i===j||power===1));
  assert.equal(lights(g).power[i],0,'rendering does not advance the clock');
  m.time=e.outageLife-e.relightTime*.5;
  assert.ok(Math.abs(lights(g).power[i]-.5)<1e-6);
  m.time=e.outageLife;e.tickMeet(m,{});
  assert.equal(m.outages.size,0);assert.equal(lights(g).power[i],1);
  for(const pos of [start-1.5,end+1.5,s]){
   place(g,pos);if(pos===s)g.b.y+=15;
   fire(m);assert.equal(m.outages.size,0,id+' outside '+pos);
  }
  checked++;
 }
}
assert.equal(checked,7);
// A shield blocks the personal blinding effect, not a circuit trip.
// A second driver can trip the same line during recovery.
{
 const m=meet(11,3),[a,b,c]=m.racers;
 place(a,2530);place(b,2544);place(c,2558);b.shield=4;
 const writer=new e.RaceFilmWriter(m);
 m.time=.4;fire(m);writer.capture(m,true);
 assert.equal(b.flash,0);assert.ok(c.flash>0);
 assert.equal(lights(b).cover.power,0);
 assert.equal(lights(c).cover.power,0);
 m.time=6;fire(m,b);writer.capture(m,true);
 assert.equal(m.outages.size,1);
 m.time=6.6;writer.capture(m,true);
 assert.equal(lights(b).cover.power,0);
 const fresh=meet(11);assert.equal(fresh.outages.size,0);
 m.time=13;writer.capture(m,true);
 const tape=writer.finish(m),reader=new e.RaceFilmReader(tape);
 assert.equal(tape.events.filter(v=>v.group==='outage').length,2);
 for(const [time,power] of [[.2,1],[2,0],[6.6,0],[12.1,1],[6.7,0],[.1,1],[4,0]]){
  const race=reader.at(time,true,true);
  assert.equal(lights(race.racers[0]).power[1],power,'seek '+time);
 }
}
// The upper ice road and the adjoining mountain map have their own coordinates.
{
 const m=meet(9),a=m.racers[0];
 place(a,370);a.line='shelf';fire(m);
 assert.equal(m.outages.size,0);
 const tour=meet(8),g=tour.racers[0];
 place(g,2522,e.courses[11]);
 assert.equal(g.local.remote,11);
 fire(tour);
 assert.equal(lights(g).power[1],0);
 assert.equal(tour.outages.size,1);
 const writer=new e.RaceFilmWriter(tour);
 tour.time=.5;writer.capture(tour,true);
 const replay=new e.RaceFilmReader(writer.finish(tour)).at(.25,true,true);
 assert.equal(lights(replay.racers[0]).cover.power,0);
}
for(const id of [2,7]){
 const m=meet(id),g=m.racers[0],r=m.r;
 const plan=e.lightPlan(r);
 assert.ok(plan.sites.length>50);
 assert.ok(e.fixtureMeshes(r).some(mesh=>e.faceLamps(mesh)?.includes(12)));
 assert.ok(e.sunDirection(id)[1]>.1);
 for(let s=0;s<r.length;s+=80){
  place(g,s);
  const l=lights(g);
  assert.equal(l.night,true);assert.equal(l.profile[2],1);
  assert.ok(l.near.length<=e.pointLimit);
  assert.ok(l.near.every(p=>Object.values(p).every(Number.isFinite)));
 }
}
const day=meet(0),a=day.racers[0];fire(day);
assert.equal(day.outages.size,0);assert.equal(lights(a).profile[2],0);
console.log('Two night maps, seven independent lighting circuits, shield, refresh, replay, ice deck and pine crossover OK');
