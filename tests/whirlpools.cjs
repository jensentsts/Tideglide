const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',files.map(read).join('\n')+
 '\nreturn {courses,recordedCourse,makeMeet,FORMATS,STEP,freshBoat,refreshSurface,tickMeet,trackActions,wrap,'+
 'whirlAt,nearbyWhirl,waterHeight,seaAt,wavePhase,featureCoords,guideLane,aimForFeatures,vortexMist,RaceFilmWriter,RaceFilmReader}')(catalog());
const solo=(r,t=0)=>e.makeMeet(r,1,e.FORMATS[2],t);
const near=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b);
let count=0;
for(const r of e.courses){
 const m=solo(r),a=m.racers[0],sites=r.world.whirls;
 assert.equal(sites.length,[2,2,3,2,2,2,2,2,0,0,0,0][r.id],r.name);
 for(const f of sites){
  count++;
  assert.equal(f.terrain,'water',r.name+' submerged deck');
  assert.ok(!r.topology.branches.some(b=>b.start-25<f.s&&b.end+25>f.s));
  assert.ok(!r.flights.some(b=>b.start-25<f.s&&b.end+25>f.s));
  assert.ok(!r.tour.devices?.some(d=>d.s-25<f.s&&d.end+25>f.s));
  // Only one whirl can be within the visible simulation range.
  for(const b of sites)if(b!==f)assert.ok(Math.hypot(f.x-b.x,f.z-b.z)>326,r.name);
  const powers=[],lanes=[];
  for(let i=0;i<17;i++){
   const t=2.4+i*.62,v=e.whirlAt(f,t);
   powers.push(v.power);lanes.push(v.lane);
   assert.equal(e.nearbyWhirl(v.x,v.z,t,r.id),v);
   const at=e.featureCoords(f,v.x,v.z);
   near(at.side+f.lane,v.lane);near(at.along,v.along);
   assert.ok(Math.abs(v.lane)<f.w-1.5&&v.spin*v.lane>0);
   const h=e.waterHeight(v.x,v.z,t,r.id);
   assert.ok(h> -1.96&&h< -1,'pit cannot hit the road contact plane');
   const x=v.x+.23*v.radius,z=v.z-1.2,s=e.seaAt(x,z,t,r.id),d=.0002;
   const sample=(dx,dy,dt)=>e.waterHeight(x+dx,z+dy,t+dt,r.id);
   near(s.h,sample(0,0,0));
   near(s.dx,(sample(d,0,0)-sample(-d,0,0))/(2*d));
   near(s.dz,(sample(0,d,0)-sample(0,-d,0))/(2*d));
   near(s.vertical,(sample(0,0,d)-sample(0,0,-d))/(2*d));
   // The race timer deliberately differs from the sea clock.
   const q=r.at(f.s);a.progress=f.s-28;a.b.speed=28;a.seaTime=t-1;
   const guide=e.guideLane(a,q,28),bot=e.aimForFeatures(a,m,q,0,28);
   for(const lane of [guide,bot])assert.ok((v.lane-lane)*v.spin>v.radius*.56,r.name+' safe side');
  }
  assert.ok(Math.max(...powers)-Math.min(...powers)>.93);
  assert.ok(Math.max(...lanes)-Math.min(...lanes)>2);
 }
}

// Run the actual stepper through the strongest phase, starting at 108 km/h.
const r=e.courses[0],f=r.world.whirls[0];
const peak=(Math.PI*.5-f.phase+Math.PI*24)/1.24;
function cross({counter=0,boost=false,rim=0,speed=30,back=12,age=.95,delay=0}={}){
 const t=peak+delay,at=e.whirlAt(f,t),epoch=t-back/Math.max(1,speed);
 const m=solo(r,epoch),a=m.racers[0],s=f.s+at.along-back,b=a.b=e.freshBoat(r,s,epoch,'main',1);
 const lane=-rim*at.spin*at.radius,x=at.x-back*f.fx-lane*f.fz,z=at.z-back*f.fz+lane*f.fx;
 Object.assign(b,{x,z,y:e.waterHeight(x,z,epoch,r.id)+.36,yaw:f.yaw,travel:f.yaw,speed,vx:speed*f.fx,vz:speed*f.fz});
 a.progress=a.safe=a.lapDistance=s;a.prev={...b};e.refreshSurface(a);
 let min=speed,yaw=0;
 for(let i=0;i<age/e.STEP;i++){
  const w=e.whirlAt(f,a.seaTime),d=Math.hypot(b.x-w.x,b.z-w.z);
  e.tickMeet(m,{gas:1,boost,steer:d<w.radius*.60?-counter*w.spin:0});
  min=Math.min(min,b.speed);yaw=Math.max(yaw,Math.abs(e.wrap(f.yaw-b.yaw)));
  assert.ok(b.land<.1&&Math.abs(a.local.side)<a.local.w);
 }
 return {min,yaw,speed:b.speed,distance:e.featureCoords(f,b.x,b.z).along+back-at.along};
}
const core=cross(),counter=cross({counter:.7}),jet=cross({boost:true}),rim=cross({rim:.76});
assert.ok(core.min>6&&core.min<21&&core.yaw>.15&&core.distance>15);
assert.ok(cross({delay:Math.PI/1.24}).min>core.min+3);
assert.ok(counter.min>core.min+4&&jet.speed>34&&jet.yaw<core.yaw*.5);
assert.ok(rim.speed>33&&rim.distance>29);
assert.ok(cross({speed:0,back:0,age:2.4}).distance>12);
// At the same entry speed the favourable tangent should earn a visible
// lead over the core. A counter-steer must save a substantial part of it.
assert.ok(rim.distance-core.distance>12&&counter.min-core.min>6);
const spray=[],strong=e.whirlAt(f,peak);
e.vortexMist(spray,r.id,peak,[strong.x+95,4,strong.z],false);
assert.ok(spray.some(p=>p.mist)&&spray.some(p=>!p.mist&&p.y>2.5));
assert.ok(spray.every(p=>p.r>0&&Number.isFinite(p.x+p.y+p.z+p.vx+p.vy+p.vz)));
for(const protection of [{shield:1},{respawnUntil:peak+1},{flight:true}]){
 const m=solo(r,peak),a=m.racers[0],v=e.whirlAt(f,peak);
 a.progress=f.s;Object.assign(a,protection);
 Object.assign(a.b,{x:v.x,z:v.z,speed:24,vx:24,vz:0,flight:!!protection.flight});
 e.trackActions(m,a,e.STEP);assert.equal(a.b.vx,24);assert.equal(a.b.omega,0);
}

// Scrub a recording backwards and switch between revisions of a cached map.
const meet=solo(r,3.25),writer=new e.RaceFilmWriter(meet);
for(let i=0;i<120;i++){e.tickMeet(meet,{gas:1});writer.capture(meet);}
const reader=new e.RaceFilmReader(writer.finish(meet));
function capture(time){
 const a=reader.at(time,true).racers[0],v=e.whirlAt(f,a.seaTime),drops=[];
 e.vortexMist(drops,r.id,a.seaTime,[v.x,4,v.z],false);
 assert.ok(drops.length&&drops.every(p=>Number.isFinite(p.x+p.y+p.z)));
 return {v,drops};
}
const first=capture(.25);assert.notDeepEqual(capture(.85),first);assert.deepEqual(capture(.25),first);
const phases=e.wavePhase.slice();
e.wavePhase[0]+=1.5;assert.notEqual(capture(.25).v.depth,first.v.depth);
e.wavePhase.set(phases);assert.deepEqual(capture(.25),first);
for(const id of [0,3,6]){
 const old=e.recordedCourse(id,7);solo(old);assert.equal(old.world.whirls.length,id?1:0);
 for(const site of old.world.whirls)assert.equal(e.whirlAt(site,42),site);
 const current=e.courses[id];solo(current);
 for(const site of current.world.whirls)assert.ok(e.nearbyWhirl(site.x,site.z,3,id)?.spin);
}
console.log(count+' moving whirlpools, water gradients, steering, nitro, outer flow, racing lines and replay seeks passed.');
