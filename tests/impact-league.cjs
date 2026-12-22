const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',files.map(read).join('\n')+`
 return {courses,FORMATS,makeMeet,tickMeet,STEP,freshBoat,refreshSurface,standings,resolveContacts,botInput,
 timingLines,crossedTiming,updateRaceDistance,stepRoadParts,guardrailMeshes,barrierIndex,syncBarriers,railContact,
 vehicleMesh,dentedBody,Mesh,drawCrashScene,RaceFilmWriter,RaceFilmReader}`)(catalog());
let count=0;
for(const r of e.courses){
 e.makeMeet(r,0,e.FORMATS[2]);
 const gates=e.timingLines(r);
 assert.ok(gates.length>=4&&gates.length<=8);
 assert.equal(r.world.posts.length,2*gates.length);
 for(const q of gates){
  for(const f of r.topology.branches)assert.ok(q.s<f.start||q.s>f.end);
  const side=(t,h)=>({x:q.x+t*q.fx,z:q.z+t*q.fz,y:Math.max(q.h,0)+h});
  assert.ok(e.crossedTiming(side(-1,12),side(1,12),q));
  assert.ok(!e.crossedTiming(side(1,0),side(-1,0),q));
  assert.ok(!e.crossedTiming(side(-1,-15),side(1,-15),q));
  count++;
 }
}
const r=e.courses[4];
function place(a,s,yaw,speed){
 const b=a.b=e.freshBoat(a.r,s,0,'main',a.vehicle);
 a.progress=a.safe=a.safeDistance=a.lapDistance=s;
 Object.assign(b,{vx:speed*Math.sin(yaw),vz:-speed*Math.cos(yaw),yaw,travel:yaw,speed});
 a.local=e.refreshSurface(a);a.prev={...b};return b;
}
// Reproduce the inlet cut under live physics. Only the launch position,
// heading and speed are staged. The remaining 3.5 seconds are all throttle.
{
 const m=e.makeMeet(r,0,e.FORMATS[0]),a=m.racers[0],q=r.at(5160),to=r.at(6395);
 a.energy=1;place(a,5160,Math.atan2(to.x-q.x,q.z-to.z),42);
 let outside=0;
 for(let i=0;i<421;i++){e.tickMeet(m,{gas:1,boost:true});outside=Math.max(outside,a.offTime);}
 assert.ok(outside>2&&outside<5&&a.offTime===0);
 assert.ok(a.progress>6300&&Math.abs(a.lapDistance-a.progress)<1e-4);
 for(const rival of m.racers.slice(1))rival.lapDistance=6100;
 assert.equal(e.standings(m)[0],a);
 a.bot=true;
 for(let i=0;i<4500&&!a.done;i++)e.tickMeet(m,{});
 assert.equal(a.laps,1);assert.equal(a.penalty,0);assert.equal(e.standings(m)[0],a);
}
// No loop farming by skipping two sectors or hopping to the start stripe.
for(const [from,to] of [[500,2020],[r.length-250,85]]){
 const a=e.makeMeet(r,0,e.FORMATS[0]).racers[0];
 place(a,from,r.at(from).yaw,20);
 a.outsideRun={s:from,metres:42};
 assert.equal(e.updateRaceDistance(a,{...r.at(to),dist:0}),'rescue');
 assert.equal(a.laps,0);assert.equal(a.lapDistance,from);assert.equal(a.penalty,2);
}
const o=r.world.cornerRails.find(o=>o.railStyle==='verge'&&o.s>1500);
const nx=o.dz*Math.sqrt(o.invLength2)*o.side,nz=-o.dx*Math.sqrt(o.invLength2)*o.side;
function approach(a,speed,offset=0){
 const b=place(a,o.s,Math.atan2(-nx,nz),speed),reach=a.model.nose-.32;
 Object.assign(b,{x:o.x+nx*reach+nz*offset,z:o.z+nz*reach-nx*offset,y:(o.a[1]+o.b[1])*.5+.43});
 a.local=e.refreshSurface(a);a.prev={...b};
}
function crash(speed,offset=0){
 const m=e.makeMeet(r,0,e.FORMATS[0]),a=m.racers[0],w=new e.RaceFilmWriter(m);
 m.time=.25;approach(a,speed,offset);a.seaTime=.25;
 assert.ok(e.resolveContacts(a));
 w.capture(m,true);
 return {m,a,w,part:m.roadState.changed.get(o.railKey)};
}
const nudge=crash(3),hit=crash(16),hard=crash(45),end=crash(45,1);
assert.ok(!nudge.part.bend&&!nudge.a.b.dent);
assert.ok(hit.part.bend>.05&&hit.a.b.dent[0]>.15&&!hit.part.broken);
assert.ok(hard.part.broken&&hard.part.up>3&&hard.a.b.dent[0]>.10);
assert.ok(!hard.a.b.flight&&Math.abs(hard.a.b.vy)<.5,'a vertical rail must not act as a launch ramp');
assert.ok(Math.abs(end.part.omega)>Math.abs(hard.part.omega)+.1);
for(const {m} of [nudge,hit,hard]){m.time=1.5;e.stepRoadParts(m);}
assert.ok(!nudge.m.roadState.changed.size&&hit.m.roadState.changed.size&&hard.m.roadState.changed.size);
const {a,m,w}=hard,follower=m.racers[1];
approach(follower,20);assert.equal(e.railContact(follower,o),null);
const next=e.makeMeet(r,0,e.FORMATS[0]).racers[0];approach(next,20);assert.ok(e.railContact(next,o));
const body=e.vehicleMesh(0,false).body,car=e.dentedBody(body,a.b);
assert.notDeepEqual(car.data,body.data);assert.equal(e.dentedBody(body,{}),body);
const span=e.guardrailMeshes([o])[0],index=e.barrierIndex([span]);
e.syncBarriers(index,m.roadState);assert.ok(index.copies.get(span).data.every(v=>v===0));
e.syncBarriers(index,null);assert.equal(index.copies.size,0);assert.ok(span.data.some(v=>v!==0));
w.capture(m,true);m.time=2;a.b.dent=null;
const replay=new e.RaceFilmReader(w.finish(m));
for(const [t,damage,gap] of [[.35,true,true],[2,false,true],[0,false,false],[1,true,true]]){
 const scene=replay.at(t,true,true),mesh=new e.Mesh();
 assert.equal(!!scene.racers[0].b.dent,damage);
 assert.equal(!!scene.roadState.changed.get(o.railKey)?.broken,gap);
 e.drawCrashScene(mesh,scene,o,false);assert.ok(mesh.data.every(Number.isFinite));
}
for(const level of ['easy','standard','hard','master']){
 const m=e.makeMeet(r,0,e.FORMATS[0],0,undefined,null,level),ai=m.racers[1];
 place(ai,320,r.at(320).yaw,42);ai.fog=.88;m.time=12;ai.seaTime=12;
 const cmd=e.botInput(ai,m);
 assert.ok(!cmd.boost&&cmd.gas===0&&cmd.brake>.5);
}
console.log(count+' timing pairs, live salt-flat shortcut, guardrail strikes, repairs in playback and four driver tiers passed.');
