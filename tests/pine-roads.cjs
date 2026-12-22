const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const source=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',source.map(read).join('\n')+`
 return {courses,recordedCourse,pineGate,pineGateId,pineRailGap,pineJunctionMesh,pineLoopBridge,
  drawPineRoads,loggingRoad,drivingWidth,Mesh,pavedRuns,roadMesh,STRIDE,
  freshBoat,makeMeet,FORMATS,tickMeet,refreshSurface,RaceFilmWriter,RaceFilmReader};
`)(catalog());
const r=e.courses[11],v=r.viaduct,upper=r.at(v.upper),lower=r.at(v.lower);
assert.ok(Math.hypot(upper.x-lower.x,upper.z-lower.z)<.01);
assert.ok(upper.h-lower.h>45);
assert.ok(Math.abs(upper.fx*lower.fx+upper.fz*lower.fz)<.01);
for(const rev of [8,9]){
 const old=e.recordedCourse(11,rev);
 assert.equal(old.revision,rev);
 assert.ok(!old.viaduct&&old.tour.bridges.length===2);
 assert.ok(Math.abs(r.length-old.length)<.001);
 assert.ok(Math.hypot(old.at(v.lower).x-lower.x,old.at(v.lower).z-lower.z)>50);
 assert.equal(old.tour.devices[0].bed,'gravel');
}
for(const lite of [true,false]){
 const gap=e.pavedRuns(r).find(row=>row.gap===v),strip=e.roadMesh(r,gap,lite).data;
 let right=-Infinity,left=Infinity;
 for(let i=0;i<strip.length;i+=e.STRIDE){
  const side=(strip[i+2]-upper.z)*upper.fx-(strip[i]-upper.x)*upper.fz;
  right=Math.max(right,side);left=Math.min(left,side);
 }
 assert.ok(right<=v.edge+.001&&right>v.edge-.01&&left< -8);
}
for(const mesh of [e.pineJunctionMesh(),e.pineLoopBridge(r)])assert.ok(mesh.data.length&&mesh.data.every(Number.isFinite));

function approach(vehicle,speed,gas,side,boost=false,energy=.1){
 const m=e.makeMeet(r,vehicle,e.FORMATS[2]),a=m.racers[0],s=r.tour.devices[0].s-3,q=r.at(s);
 const b=a.b=e.freshBoat(r,s,0,'main',vehicle);
 Object.assign(b,{x:q.x-q.fz*side,z:q.z+q.fx*side,y:b.y+side*q.bank,vx:q.fx*speed,vz:q.fz*speed,speed});
 Object.assign(a,{energy,progress:s,lapDistance:s,safe:s,safeDistance:s,prev:{...b}});
 e.refreshSurface(a);
 let air=false,leap=false,miss=false;
 while(m.time<15&&a.progress<1740&&!a.penalty){
  e.tickMeet(m,{gas,boost:boost&&b.flight});
  leap||=!!b.jump;miss||=!!b.missedDeck;
  if(air&&!b.flight)break;
  air||=b.flight;
 }
 assert.equal(a.penalty,0);
 return {air,leap,miss,s:a.progress,feet:b.floor,credited:a.lapDistance};
}
for(let vehicle=0;vehicle<6;vehicle++){
 const lane=approach(vehicle,34,.85,-2.8);
 assert.ok(!lane.air&&!lane.miss&&lane.s>=1740);
 const flying=approach(vehicle,34,.85,v.lane);
 assert.ok(flying.leap&&!flying.miss&&flying.s>v.end&&flying.s<v.end+57);
 const below=approach(vehicle,34,.85,v.lane,true);
 assert.ok(Math.abs(below.s-flying.s)<.01,'An uncharged tank cannot vector in flight');
 const jet=approach(vehicle,34,.85,v.lane,true,.70);
 assert.ok(jet.leap&&!jet.miss&&jet.s>flying.s+10);
}
// Carry too little speed over the lip and drop onto the lower carriageway.
// The actual lap distance must follow the landing, even across a 430 m jump.
const miss=approach(0,24,.12,v.lane);
assert.ok(miss.air&&miss.miss&&Math.abs(miss.s-v.lower)<9);
assert.ok(Math.abs(miss.feet-lower.h)<1&&Math.abs(miss.credited-miss.s)<.3);
console.log('Pine loop: archived roads, six cars, through lanes, boosted jumps and a fall to the lower road passed.');

for(const id of [8,11])for(const [free,speed] of [[true,24],[false,24],[false,6]]){
 const road=e.courses[id],p=e.pineGate(road),dir=id===8?1:-1;
 const m=e.makeMeet(road,0,free?{...e.FORMATS.find(f=>f.freeRoam),grid:1}:e.FORMATS[2]),a=m.racers[0];
 const s=id===8?3626:175,lane=e.loggingRoad(p.x,p.z);
 assert.equal(lane.kind,'asphalt');assert.equal(lane.lanes,2);assert.equal(e.drivingWidth(lane),p.w);
 assert.ok(e.pineRailGap(road,s,-dir)&&!e.pineRailGap(road,s,dir));
 const b=a.b=e.freshBoat(road,s,0,'main',0),yaw=p.yaw+(dir<0?Math.PI:0),opens=!free&&speed===24;
 Object.assign(b,{x:p.x-dir*p.fx*5,z:p.z-dir*p.fz*5,y:p.h+.4,yaw,travel:yaw,
  speed,vx:p.fx*dir*speed,vz:p.fz*dir*speed});
 Object.assign(a,{progress:s,lapDistance:s,safe:s,safeDistance:s,prev:{...b}});
 e.refreshSurface(a);
 const film=new e.RaceFilmWriter(m);
 let loss=0;
 while(m.time<.85){
  const before=b.speed;
  e.tickMeet(m,{gas:speed===24?.8:.24});
  loss=Math.max(loss,before-b.speed);film.capture(m);
 }
 assert.equal(a.lapDistance,s);
 assert.equal(m.signals.has(e.pineGateId),opens);
 if(speed<10)assert.ok((a.local.s-p.d)*dir<0);
 assert.ok(free?loss<1:loss>1.3);
 const play=new e.RaceFilmReader(film.finish(m));
 assert.equal(play.at(.48,true,true).signals.has(e.pineGateId),opens);
 assert.ok(!play.at(0,true,true).signals.has(e.pineGateId));
 const mesh=new e.Mesh();e.drawPineRoads(mesh,a,p,m.time,false);
 assert.ok(mesh.data.length&&mesh.data.every(Number.isFinite));
}
console.log('Pine junction: both gates, impact, roaming, frozen scoring and rewound gate state passed.');
