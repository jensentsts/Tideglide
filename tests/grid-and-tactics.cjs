const assert = require('node:assert/strict');
const {manifest,read,catalog} = require('../server/assets.cjs');
const files = [...manifest.engine,'client/minimap.js','client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData', files.map(read).join('\n')+';return {courses,VEHICLES,FORMATS,makeMeet,tickMeet,vehicleContact,forwardTarget,useItem,updateFields,STEP,radarLabels,RaceFilmWriter,RaceFilmReader,filmHeader,filmBoatFields,legacyBoatFields,filmRow,unstickDriver,driverTiming};')(catalog());
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' / '+b);
function start(){
 for(const r of e.courses)for(const mixed of [false,true]){
  const grid=Array.from({length:5},(_,i)=>({vehicle:mixed?(i+1)%6:2,driver:'volta'}));
  const m=e.makeMeet(r,mixed?0:2,e.FORMATS[0],0,grid,'volta'),q=r.at(0),lateral=[];
  for(const a of m.racers){
   const dx=a.b.x-q.x,dz=a.b.z-q.z;near(dx*q.fx+dz*q.fz+a.model.nose,0);assert.equal(a.lapDistance,0);
   const side=-dx*q.fz+dz*q.fx;lateral.push([side-a.model.halfWidth,side+a.model.halfWidth]);assert.ok(Math.abs(side)+a.model.halfWidth<=q.w-1);
  }
  lateral.sort((a,b)=>a[0]-b[0]);for(let i=1;i<lateral.length;i++)assert.ok(lateral[i][0]-lateral[i-1][1]>.99);
  for(let n=0;n<72;n++){for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)assert.equal(e.vehicleContact(m.racers[i],m.racers[j]),null);e.tickMeet(m,{});}
  for(const a of m.racers){assert.equal(a.laps,0);assert.ok(a.b.speed>0);assert.equal(a.penalty,0);}
 }
 const at=[35,24],previous=new Map(),dots=e.radarLabels(Array.from({length:5},(_,slot)=>({slot,at})),at,128,100,previous);
 dots.forEach((p,i)=>{assert.ok(Math.hypot(p.x-at[0],p.y-at[1])>15);for(const q of dots.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>14);});
}
function field(kind,guarded){
 const m=e.makeMeet(e.courses[0],1,{...e.FORMATS[0],grid:2},7);const [a,b]=m.racers;
 function place(car,s){
  const q=m.r.at(s);Object.assign(car.b,{x:q.x,z:q.z,y:q.h+.34,yaw:q.yaw,travel:q.yaw,vx:q.fx*24,vz:q.fz*24,speed:24});
  car.local=m.r.nearest(car.b.x,car.b.z,s);car.progress=s;car.line='main';
 }
 place(a,40);place(b,25);a.item=kind;a.reserveItem='turbo';
 assert.ok(e.useItem(m,a));assert.equal(a.item,'turbo');assert.equal(a.reserveItem,null);
 assert.equal(m.fields.length,0);assert.equal(e.useItem(m,a),false);
 m.time=a.nextItemAt=0;a.item=kind;a.reserveItem='turbo';
 place(b,kind==='arc'?57:94);assert.equal(e.forwardTarget(m,a,kind),b);assert.ok(e.useItem(m,a));
 assert.equal(a.item,'turbo');assert.equal(e.useItem(m,a),false);const item=m.fields[0],tape=new e.RaceFilmWriter(m);
 tape.capture(m,true);if(guarded)b.shield=3;const initialEnergy=b.energy;let hitAt;
 for(let n=0;n<3/e.STEP;n++){m.time+=e.STEP;a.seaTime+=e.STEP;b.seaTime+=e.STEP;e.updateFields(m,e.STEP);tape.capture(m);
  if(item.hitAt!==null&&hitAt==null)hitAt=item.hitAt;}
 assert.ok(hitAt>.25&&hitAt<2.8&&m.fields.length===0);assert.equal(item.blocked,guarded);assert.ok(e.useItem(m,a));
 if(guarded){assert.equal(b.shield,0);near(b.b.speed,24);near(b.energy,initialEnergy);}
 else{assert.ok(b.b.speed<20&&b.dragUntil>7);if(kind==='arc'){assert.ok(initialEnergy-b.energy>.11);assert.ok(b.nitroCutUntil>7);}}
 const film=tape.finish(m),reader=new e.RaceFilmReader(structuredClone(film)),middle=hitAt*.5;
 const flight=reader.at(middle,true).fields[0];assert.equal(flight.kind,kind);assert.equal(flight.target,b.slot);
 if(kind==='ray'){assert.ok(item.path.length>3);const [x,z]=[flight.x,flight.z];assert.ok(Math.hypot(x-a.b.x,z-a.b.z)>3);
  reader.at(hitAt+.1,true);const back=reader.at(middle,true).fields[0];near(back.x,x);near(back.z,z);}
}
function recordings(){
 const m=e.makeMeet(e.courses[0],3,e.FORMATS[2]),a=m.racers[0];Object.assign(a.b,{driveBlend:.38,propSpin:1.4,reverse:true});
 const w=new e.RaceFilmWriter(m);w.capture(m,true);m.time=.1;a.seaTime=.1;const film=w.finish(m);
 const replay=new e.RaceFilmReader(film).at(0,true).racers[0].b;near(replay.driveBlend,.38,.0002);near(replay.propSpin,1.4,.0003);assert.equal(replay.reverse,true);
 // Strip only the optional mechanical channels, preserving the exact old byte layout.
 const legacy={...film},extra=2*(e.filmBoatFields.length-e.legacyBoatFields.length),split=12+2*e.legacyBoatFields.length,oldRow=e.filmRow-extra;
 delete legacy.drivetrain;
 legacy.blocks=film.blocks.map((block,ix)=>{
  const count=Math.min(128,film.count-ix*128),src=new Uint8Array(block),out=new Uint8Array(count*(e.filmHeader+oldRow));
  for(let i=0;i<count;i++){const a=i*(e.filmHeader+e.filmRow),b=i*(e.filmHeader+oldRow),cut=e.filmHeader+split;
   out.set(src.subarray(a,a+cut),b);out.set(src.subarray(a+cut+extra,a+e.filmHeader+e.filmRow),b+cut);}
  return out.buffer;});
 const saved=new e.RaceFilmReader(legacy).at(0,true).racers[0].b;near(saved.driveBlend,saved.land);near(saved.x,replay.x);
}
function racecraft(){
 for(const driver of ['paper-kite','sea-lark','polaris','volta']){
  const m=e.makeMeet(e.courses[0],1,e.FORMATS[2],0,[],driver),a=m.racers[0];let commits=0,paid=false,priorBank=0;
  while(!m.over&&m.time<m.r.medals[2]){
   priorBank=a.bank;const carve=a.ai.chargeRun||a.ai.swing;
   e.tickMeet(m,{});if(carve&&priorBank>=.065&&a.bank===0)commits++;if(commits&&a.boosting)paid=true;
  }
  assert.ok(a.finishTime&&a.penalty===0&&commits>0&&paid,driver+' purposeful drift and boost '+commits);
  const box=e.makeMeet(e.courses[8],1,e.FORMATS[2],0,[],driver),stuck=box.racers[0];box.time=3;
  let cmd;for(let i=0;i<12;i++){stuck.ai.input={gas:1};box.time+=.38;
   cmd=e.unstickDriver(stuck,box,e.driverTiming[stuck.ai.level]);if(cmd?.reverse)break;}
  assert.equal(cmd.reverse,1);assert.equal(stuck.penalty,0);
 }
}
start();for(const kind of ['arc','ray'])for(const shield of [false,true])field(kind,shield);
recordings();racecraft();console.log(e.courses.length+' grids, minimap clustering, forward attacks and shields, legacy recordings and four AI charge/recovery strategies passed.');
