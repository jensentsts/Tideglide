const assert=require('node:assert/strict');
const {read,manifest,catalog}=require('../server/assets.cjs');
const source=[...manifest.engine,'client/replay/recording.js','client/replay/playback.js'].map(read).join('\n');
const e=new Function('TideData',source+
 ';return {courses,makeMeet,FORMATS,tickMeet,freshBoat,refreshSurface,VEHICLES,STEP,recover,wrap,pineLane,'+
 'terrainHeight,hullMotion,devicePower,deviceCycle,yardRows,yardLayout,passYard,branchShoulder,drivingWidth,'+
 'RaceFilmWriter,RaceFilmReader,tunnelRows}')(catalog());

function position(m,s,lane,speed,sign=1,line='main'){
 const a=m.racers[0],r=m.r,q=r.at(s,line),b=a.b=e.freshBoat(r,s,0,line,a.vehicle);
 const x=q.x-q.fz*lane,z=q.z+q.fx*lane,yaw=q.yaw+(sign<0?Math.PI:0);
 Object.assign(b,{x,z,y:b.y+lane*q.bank,yaw,travel:yaw,vx:q.fx*speed*sign,vz:q.fz*speed*sign,speed});
 Object.assign(a,{safe:s,progress:s,lapDistance:s,safeDistance:s,prev:{...b},line});
 e.refreshSurface(a);
 return a;
}
const upper=e.courses[11];
assert.equal(upper.name,'松岭云巅');
assert.ok(upper.length>8000&&upper.corners.filter(c=>Math.abs(c.angle)>2).length>=3);
let min=Infinity,max=0,steep=0;
for(let s=0;s<upper.length;s+=2){
 const q=upper.at(s);
 min=Math.min(min,q.h);max=Math.max(max,q.h);steep=Math.max(steep,Math.abs(q.grade));
 const derivative=(upper.at(s+.1).h-upper.at(s-.1).h)/.2;
 assert.ok(Math.abs(derivative-q.grade)<.001);
 assert.ok(e.terrainHeight(upper,q.x,q.z)<q.h,'ground through pavement at '+s);
}
assert.ok(max-min>300&&steep>.15&&steep<.3);
for(const [a,b] of upper.tour.bridges){
 const q=upper.at((a+b)/2);
 assert.equal(q.kind,'bridge');assert.ok(q.h-e.terrainHeight(upper,q.x,q.z)>40);
}
for(const [start,end] of upper.tunnels){
 for(const row of e.tunnelRows(upper,start,end)){
  assert.ok(row[4].y-Math.max(row[0].y,row[8].y)>8);
  for(let i=1;i<row.length;i++)assert.ok(row[i].d>=row[i-1].d-.01);
 }
}
// Start on the original road and follow a succession of steering targets
// via the trail. Only controls advance the car. No reposition at the pass.

function cross(id,vehicle,free=false){
 const sign=id===8?1:-1,r=e.courses[id],to=e.courses[id===8?11:8],m=e.makeMeet(r,vehicle,free?{...e.FORMATS.find(f=>f.freeRoam),grid:1}:e.FORMATS[2]);
 const {points,a:p,b:q}=e.pineLane(),entry=sign>0?p:q,exit=sign>0?q:p;
 const way=[...points];if(sign<0)way.reverse();
 for(let j=1;j<=80;j++)way.push(to.at(exit.s+sign*2*j));
 const a=position(m,entry.s-25*sign,0,23,sign);
 const tape=!vehicle&&!free?new e.RaceFilmWriter(m):null;
 let i=0,off=0,first=null,last=null,maxdiff=0;
 while(m.time<18&&i<way.length-16){
  const b=a.b,dist=j=>Math.hypot(way[j].x-b.x,way[j].z-b.z);
  while(i<way.length-12&&dist(i+1)<dist(i))i++;
  const goal=way[i+6],err=e.wrap(Math.atan2(goal.x-b.x,b.z-goal.z)-b.yaw);
  e.tickMeet(m,{gas:b.speed<25?.86:0,steer:Math.max(-1,Math.min(1,2.6*err-b.omega*.23))});
  off=Math.max(off,a.offTime);
  if(a.local.remote===-1)first??=a.lapDistance;
  if(a.local.remote===to.id){last=a.lapDistance;maxdiff=Math.max(maxdiff,Math.abs(b.y-b.floor-.4))}
  if(tape)tape.capture(m);
 }

 assert.ok(m.time>5&&m.time<18&&first!==null&&last!==null);
 assert.equal(first,last);assert.equal(off,0);assert.equal(a.local.remote,to.id);
 assert.ok(maxdiff<.25);assert.equal(a.penalty,0);assert.equal(a.laps,0);
 const clock=a.t;
 if(tape){
  const play=new e.RaceFilmReader(tape.finish(m));
  assert.ok(play.at(m.time-.6,true,true).racers[0].excursion);
  assert.ok(!play.at(0,true,true).racers[0].excursion);
 }
 assert.ok(e.recover(a));assert.equal(a.penalty,free?0:2);assert.equal(a.t,clock+a.penalty);
 assert.ok(!a.excursion&&a.local.remote===undefined&&Math.abs(a.progress-entry.s)<48);
}
for(const id of [8,11])for(let v=0;v<6;v++){
 cross(id,v);cross(id,v,true);
}
console.log('Two-way transfer, free drive, race clock, distance, rescue and film seeks checked with six cars.');

function throttle(id,grade,boost,air){
 const r=e.courses[8],m=e.makeMeet(r,id,e.FORMATS[2]),a=position(m,20,0,boost?26:34),b=a.b;
 for(let i=0;i<(boost?36:180);i++){
  b.floorX=grade*Math.sin(b.yaw);b.floorZ=-grade*Math.cos(b.yaw);
  b.surface='asphalt';b.flight=air;b.land=1;b.y=air?55:r.at(a.progress).h+.4;b.vy=0;
  a.boosting=boost;a.boostAt=0;a.seaTime+=e.STEP;
  e.hullMotion(a,{gas:1,boost},e.STEP,boost?1:0);
  a.progress=a.local.s;
 }
 return b.speed*3.6;
}

for(let id=0;id<6;id++){
 const [down,flat,up]=[-.15,0,.15].map(s=>throttle(id,s,false,false));
 assert.ok(down>flat+8&&flat>up+8);
 assert.ok(throttle(id,0,true,true)>throttle(id,0,true,false)+18);
 const m=e.makeMeet(e.courses[0],id,e.FORMATS[2]),a=position(m,2,-7,31);
 let stage=0,burst=0;
 for(const steer of [1,-1,1]){
  for(let t=0;t<44;t++)e.tickMeet(m,{gas:1,steer,drift:true});
  for(let t=0;t<15;t++)e.tickMeet(m,{gas:1,steer:0,drift:false});
  assert.equal(a.chain,++stage);assert.ok(a.miniTimer>burst);burst=a.miniTimer;
 }
}
console.log('Uphill, flat, downhill, airborne boost and linked drifts passed.');

let devices=0,kickers=0,forks=0;
for(const r of e.courses){
 for(const d of r.tour.devices){
  const m=e.makeMeet(r,4,e.FORMATS[2]),a=position(m,d.s-3,d.lane,30);
  const film=d.kind==='yard'?new e.RaceFilmWriter(m):null;
  let flight=0,onShoe=0;
  const finish=d.kind==='kicker'?d.end+10:d.kind==='yard'?d.end:d.s+9;
  while(m.time<10&&a.progress<finish){
   const b=a.b,q=r.at(a.progress+9),lane=d.kind==='yard'&&a.progress>d.s+2?0:d.lane;
   const err=e.wrap(Math.atan2(q.x-q.fz*lane-b.x,b.z-q.z-q.fx*lane)-b.yaw);
   e.tickMeet(m,{gas:.85,steer:Math.max(-1,Math.min(1,err*2.65-b.omega*.19))});
   if(b.flight)flight++;
   if(b.onShoe)onShoe++;
   if(film)film.capture(m);
  }
  assert.equal(m.signals.get(d.s)?.owner,0,r.name+' '+d.kind);
  assert.equal(a.penalty,0);assert.ok(a.progress>=finish);
  const start=m.signals.get(d.s).start;
  assert.equal(e.devicePower(m,d,start+1),1);
  assert.equal(e.devicePower(m,d,start+e.deviceCycle+.01),0);
  if(d.kind==='kicker'){
   assert.ok(onShoe>22&&flight>99,r.name+' launch');assert.equal(a.b.flight,false);kickers++;
  }
  if(film){
   assert.ok(a.lastImpact<=0);
   const play=new e.RaceFilmReader(film.finish(m));
   assert.equal(e.devicePower(play.at(2,true,true),d,2),1);
   assert.equal(play.at(0,true,true).signals.size,0);
   assert.equal(e.devicePower(play.at(2,true,true),d,2),1);
  }
  // A clean miss and a crossing in reverse must leave the switch alone.
  for(const sign of [1,-1]){
   const trial=e.makeMeet(r,4,e.FORMATS[2]);
   position(trial,d.s-3*sign,sign===1?0:d.lane,26,sign);
   for(let i=0;i<27;i++)e.tickMeet(trial,{gas:1});
   assert.ok(!trial.signals.has(d.s),r.name+' false switch');
  }
  devices++;
 }
 for(const f of r.topology.branches){
  const m=e.makeMeet(r,1,e.FORMATS[2]),s=f.stationAtMetres(Math.min(110,f.length*.285));
  const a=position(m,s,0,32,1,f.id),q=f.at(s);
  assert.equal(a.line,f.id);
  e.branchShoulder(a,.1);assert.equal(a.b.speed,32,f.name+' centre');
  a.local.side=q.w-.7;
  e.branchShoulder(a,.1);assert.ok(a.b.speed<31.8,f.name+' margin');
  forks++;
 }
}
assert.equal(forks,27);assert.equal(devices,51);assert.equal(kickers,8);
const m=e.makeMeet(e.courses[5],4,e.FORMATS[0]),d=m.r.tour.devices.find(d=>d.kind==='yard');
assert.equal(e.yardRows.length,8);
const row=e.yardRows[1],layout=e.yardLayout(m,d,row,0);
const a=position(m,layout.s-1,3,28);
e.passYard(m,a,d);
assert.ok(a.b.speed<20);
assert.ok(e.yardLayout(m,d,row,.5).height<.38);
assert.ok(e.yardLayout(m,d,row,2.2).height>1);
assert.equal(e.yardLayout(m,d,e.yardRows[3],.5).height,layout.height);
console.log(devices+' forward-only switches, '+kickers+' launches, '+forks+' branch margins and shared yard bollards passed.');

