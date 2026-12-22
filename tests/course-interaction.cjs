const assert = require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',files.map(read).join('\n')+
 '\nreturn {courses,makeMeet,FORMATS,STEP,trackActions,updateRaceDistance,callLock,lockCenter,lockVelocity,lockHold,lockRelease,passBuoy,stepBuoys,Mesh,contactSpray,drawRouteGuide,raceFurniture,RaceFilmWriter,RaceFilmReader}')(catalog());
const solo=r=>e.makeMeet(r,1,e.FORMATS[2]);
let gates=0;
function position(a,f){
 Object.assign(a.b,{x:f.x,y:f.h+.4,z:f.z,yaw:f.yaw,travel:f.yaw,speed:24,vx:f.fx*24,vz:f.fz*24});
 a.progress=f.s;a.line=f.line;a.local=f;a.prev={...a.b};
}
for(const r of e.courses){
 const m=solo(r),a=m.racers[0];
 const markers=r.world.features.filter(f=>f.kind==='apex');
 assert.ok(markers.length>=3);
 for(const f of markers){
  assert.ok(f.line==='main'&&f.w-Math.abs(f.lane)>3.2,r.name+' charge lane must be on the road');
  gates++;
  position(a,f);a.energy=.2;a.b.reverse=true;
  e.trackActions(m,a,e.STEP);assert.equal(a.energy,.2);
  a.b.reverse=false;e.trackActions(m,a,e.STEP);
  assert.equal(a.energy,.4);assert.equal(a.apexFx.id,f.id);
  e.trackActions(m,a,e.STEP);assert.equal(a.energy,.4);
  a.laps++;e.trackActions(m,a,e.STEP);assert.ok(a.energy>.59);
 }
 const samples=[...markers.map(f=>r.at(f.s-48)),...r.topology.branches.flatMap(f=>[r.at(f.start-35),f.at(f.start+30),f.at(f.end-45)])];
 for(const q of samples){
  position(a,q);
  const guide=new e.Mesh();e.drawRouteGuide(guide,a,2.5);
  assert.ok(guide.data.length>0&&guide.data.every(Number.isFinite),r.name+' guide '+q.line);
  const mesh=new e.Mesh();e.raceFurniture(mesh,a,a.b,2.5,false,[q.x,10,q.z],true);
  assert.ok(mesh.data.every(Number.isFinite),r.name+' dynamic surfaces');
 }
}
// An operator holds the actual aperture, including the collision surface, and
// releases it on the same clock during playback. A fresh race gets a fresh gate.
const r=e.courses[5],m=solo(r),a=m.racers[0],gate=r.world.features.find(f=>f.kind==='lock');
const writer=new e.RaceFilmWriter(m);
assert.equal(e.callLock(a),false);
position(a,r.at(gate.s-53));m.time=a.seaTime=.75;
assert.equal(e.callLock(a),true);assert.equal(e.callLock(a),false);writer.capture(m,true);
const side=e.lockCenter(gate,.75,m),end=.75+e.lockHold+e.lockRelease;
assert.equal(e.lockCenter(gate,2,m),side);assert.equal(e.lockVelocity(gate,2,m),0);
assert.notEqual(e.lockCenter(gate,2,solo(r)),side);
assert.equal(e.lockCenter(gate,end,m),e.lockCenter(gate,end));
const mark=r.world.features.find(f=>f.kind==='apex');
m.time=a.seaTime=1.25;position(a,mark);e.trackActions(m,a,e.STEP);writer.capture(m,true);
m.time=a.seaTime=end+.1;writer.capture(m,true);
const reader=new e.RaceFilmReader(writer.finish(m));
assert.equal(reader.at(1.4,true).racers[0].apexFx.id,mark.id);
assert.equal(e.lockCenter(gate,1.4,reader.m),side);
assert.equal(reader.at(.3,true).lockSignal,null);
assert.equal(reader.m.racers[0].apexLaps.size,0);
assert.equal(reader.at(end+.05,true).lockSignal,null);
assert.equal(reader.m.racers[0].apexLaps.get(mark.id),0);
// A near pass moves a floating marker, not the racer. Posts on land stay still.
const water=solo(e.courses[0]).racers[0],buoy=water.r.world.floats.find(f=>f.base<.1);
Object.assign(water.b,{x:buoy.x-4,z:buoy.z,speed:30,vx:0,vz:-30});
e.passBuoy(water,{...buoy,base:1});assert.equal(water.buoyMotion.size,0);
e.passBuoy(water,buoy);e.passBuoy(water,buoy);
assert.equal(water.ripples.length,1);assert.equal(water.b.vx,0);
e.stepBuoys(water,e.STEP);assert.ok(water.buoyMotion.get(buoy.id).x>0);
for(let i=0;i<5/e.STEP;i++)e.stepBuoys(water,e.STEP);
assert.equal(water.buoyMotion.size,0);
// A water landing throws two translucent sheets, an impact only one.
function splash(landing,t,coarse=false){
 const points=[],spot={x:0,z:0,t:0,yaw:0,power:.9,nx:1,nz:0,strength:.9,wet:true};
 e.contactSpray({r:water.r,[landing?'touchdown':'hitSpot']:spot},t,(...p)=>points.push(...p),coarse);
 assert.ok(points.every(p=>p.every(Number.isFinite)&&p[5]===5));
 return points;
}
const foam=splash(true,.14);
assert.ok(foam.some(p=>p[0]<-1.7)&&foam.some(p=>p[0]>1.7));
assert.ok(foam.length>splash(true,.14,true).length);
assert.equal(foam.length,2*splash(false,.14).length);
assert.equal(splash(true,.61).length,0);
assert.equal(splash(false,-.1).length,0);
// Distinguish skimming the outside of a road from jumping to a later section.
function skip(rule,metres,advanced){
 const r=e.courses[0],a=e.makeMeet(r,1,rule).racers[0];
 position(a,r.at(340));a.safe=340;a.outsideRun={s:340,metres};
 a.progress=340+advanced-.3;
 return e.updateRaceDistance(a,{...r.at(340+advanced),dist:0});
}
assert.equal(skip(e.FORMATS[2],75,80),'');
assert.equal(skip(e.FORMATS[2],31,95),'');
assert.equal(skip(e.FORMATS.find(f=>f.freeRoam),31,95),'');
console.log(gates+' inside markers, fork guides, lock holds, replay seeks, buoy wake and route cuts passed.');
