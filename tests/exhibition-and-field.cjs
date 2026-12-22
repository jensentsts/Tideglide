const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const ids='courses,FORMATS,VEHICLES,makeMeet,tickMeet,roomRule,fieldRange,STEP,recover,vehicleContact,drivingWidth,updateRaceDistance,deployField,updateFields,RaceFilmWriter,RaceFilmReader,filmJump,DrivingInteractions,standings,sat,clock';
const pickerSource=read('client/interactions.js').split('const drivingActions=')[0];
const e=new Function('TideData',manifest.engine.map(read).join('\n')+'\n'+read('client/replay/recording.js')+'\n'+read('client/replay/playback.js')+'\n'+pickerSource+'\nreturn {'+ids+'}')(catalog());
const exhibition=e.FORMATS.find(r=>r.freeRoam),solo=e.roomRule(exhibition,1);
const near=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
function roaming(){
 const r=e.courses[0],m=e.makeMeet(r,1,solo),a=m.racers[0];
 assert.equal(m.deadline,Infinity);assert.equal(a.goalLaps,Infinity);
 const safe=r.at(a.safe,a.safeLine),away=r.bounds[2]+120;
 Object.assign(a.b,{x:away,z:r.bounds[3]+120,yaw:Math.PI/2});
 for(let i=0;i<120*8;i++)e.tickMeet(m,{gas:1});
 assert.equal(a.offKind,'edge');assert.equal(a.offTime,0);assert.equal(a.alertHeat,0);assert.equal(a.penalty,0);
 assert.ok(a.b.x>away+30);assert.ok(!e.recover(a,true));
 Object.assign(a.b,{x:safe.x,z:safe.z,vx:0,vz:0,speed:0});e.tickMeet(m,{});
 assert.equal(a.offKind,'');assert.equal(e.recover(a),false);
 a.b.x=away;a.b.z=r.bounds[3]+120;e.tickMeet(m,{});const time=a.t;
 assert.ok(e.recover(a));near(a.t,time);assert.equal(a.penalty,0);assert.equal(a.b.speed,0);assert.equal(a.offKind,'');assert.equal(a.relocations,1);
 near(a.b.x,r.at(a.safe,a.safeLine).x);near(a.b.z,r.at(a.safe,a.safeLine).z);
 a.laps=300;const stripe=r.at(0),past=r.at(1);
 for(const time of [75051,75104,75172]){
  a.t=m.time=time;a.lapDistance=r.length;a.progress=r.length-1;
  Object.assign(a.prev,{x:stripe.x-stripe.fx,z:stripe.z-stripe.fz});Object.assign(a.b,{x:stripe.x+stripe.fx,z:stripe.z+stripe.fz,y:Math.max(stripe.h,0)+.4});
  assert.equal(e.updateRaceDistance(a,{...past,dist:0}),'lap');
 }
 assert.equal(a.laps,303);assert.deepEqual(a.split,[75104,75172]);e.tickMeet(m,{});assert.equal(m.over,false);
 const ui=hudFor(m);ui.updateRacePosition();ui.announceLap();
 assert.equal(ui.h.place.hidden,false);assert.equal(ui.h.rankValue.textContent,'1');assert.equal(ui.h.rankField.textContent,'/ 1');
 assert.equal(ui.h.lapcount.textContent,'第 304 圈');assert.equal(ui.h.lapDigit.textContent,'303');assert.equal(ui.h.lapDetail.textContent,'1:08.00');
 const race=e.makeMeet(r,1,e.FORMATS[0]);Object.assign(race.racers[0].b,{x:away,z:r.bounds[3]+120});for(let i=0;i<120*5-1;i++)e.tickMeet(race,{});
 assert.equal(race.racers[0].penalty,0);e.tickMeet(race,{});
 assert.equal(race.racers[0].penalty,2);
}
function hudFor(meet){
 const run=new Function('meet','standings','sat','clock',
  "const g=meet.racers[0],r=meet.r,rankChip={dataset:{}},reduceMotion=true;let lastRank=0,rankAt=-10,lapAt=-10;"+
  "const node=()=>({dataset:{},style:{setProperty(){}},setAttribute(k,v){this[k]=v},querySelectorAll(){return []}});"+
  "const h=Object.fromEntries('place rankValue rankField rankChange lapcount ticks lapBanner lapContent lapDigit lapTitle lapDetail lapSpoken'.split(' ').map(k=>[k,node()]));"+
  read('client/hud.js')+';return {h,updateRacePosition,announceLap}');
 return run(meet,e.standings,e.sat,e.clock);
}
function positions(){
 const m=e.makeMeet(e.courses[0],0,e.roomRule(exhibition,3)),[home,challenger]=m.racers,ui=hudFor(m);
 ui.updateRacePosition();assert.equal(ui.h.rankField.textContent,'/ 3');assert.equal(ui.h.lapcount.textContent,'第 1 圈');
 challenger.lapDistance=20;ui.updateRacePosition();assert.equal(ui.h.rankValue.textContent,'2');
 home.laps=1;home.lapDistance=2;ui.updateRacePosition();assert.equal(ui.h.rankValue.textContent,'1');assert.equal(ui.h.lapcount.textContent,'第 2 圈');
 assert.equal(ui.h.place['aria-label'],'第 1 名，共 3 名');
 const timed=hudFor(e.makeMeet(e.courses[0],0,e.FORMATS[2]));timed.updateRacePosition();
 assert.equal(timed.h.place.hidden,true);assert.equal(timed.h.lapcount.textContent,'1 / 1 圈');
}
function grids(){
 assert.deepEqual(e.fieldRange(e.FORMATS[2]),[1,1]);assert.equal(e.roomRule(e.FORMATS[4],1).grid,2);
 assert.equal(e.roomRule(e.FORMATS[5],null).grid,1);assert.equal(e.roomRule(e.FORMATS[5],99).grid,99);
 assert.equal(e.roomRule(exhibition,100).grid,99);assert.equal(e.roomRule(exhibition,0).grid,1);
 for(const count of [1,6,7,8,32,64,99])assert.equal(e.makeMeet(e.courses[0],1,e.roomRule(exhibition,count)).racers.length,count);
 const wide=e.VEHICLES.reduce((best,v,i,arr)=>v.halfWidth>arr[best].halfWidth?i:best,0);
 for(const r of e.courses)for(const same of [true,false]){
  const rivals=same?Array.from({length:98},()=>({vehicle:wide,driver:'volta'})):undefined;
  const m=e.makeMeet(r,wide,e.roomRule(exhibition,99),0,rivals);
  assert.equal(new Set(m.racers.map(a=>a.displayName)).size,99);
  for(let i=0;i<m.racers.length;i++){
   const a=m.racers[i];assert.ok(a.local.dist<=e.drivingWidth(a.local),r.name+' seat '+i);
   for(let j=0;j<i;j++)assert.equal(e.vehicleContact(a,m.racers[j]),null,r.name+' seats '+i+','+j);
  }
 }
}
function replayAndItems(){
 const m=e.makeMeet(e.courses[0],1,e.roomRule(exhibition,99));
 const w=new e.RaceFilmWriter(m);m.time=1;
 for(const a of m.racers)Object.assign(a.b,{x:1000+a.slot*6,z:0,y:1});
 w.capture(m);const old=m.racers[98].b.x;
 m.time=1.1;m.racers[98].b.x=42;m.racers[98].relocations=1;w.capture(m,true);
 m.racers[33].relocations=1;w.capture(m,true);
 m.time=1.2;const tape=w.finish(m),reader=new e.RaceFilmReader(tape),row=reader.frame(reader.index(1.1));
 for(const a of m.racers)assert.equal(e.filmJump(row,a.slot),a.slot===98||a.slot===33);
 near(reader.at(1.099,true,true).racers[98].b.x,old);near(reader.at(1.11,true,true).racers[98].b.x,42);
 const origin=m.racers[0];Object.assign(origin.b,{x:0,z:0,y:1,floor:0});e.deployField(m,origin,'pulse');m.time+=.20;
 for(const i of [2,34,66,98])Object.assign(m.racers[i].b,{x:7,z:0,y:1,vx:0,vz:0});
 e.updateFields(m);
 for(const i of [2,34,66,98])assert.ok(m.racers[i].b.vx>5,'pulse missed '+i);
 const small=e.makeMeet(e.courses[0],0,solo,50),bounded=new e.RaceFilmWriter(small);
 for(let i=1;i<=6200;i++){small.time=i/15;small.racers[0].seaTime=50+small.time;small.racers[0].b.x=i;small.racers[0].laps=65530+Math.floor(i/160);bounded.capture(small);}
 const clip=bounded.finish(small),play=new e.RaceFilmReader(clip);
 assert.ok(clip.start>120&&clip.duration>=180&&clip.duration<198);near(play.time(0),0);near(play.time(clip.count-1),clip.duration);
 near(play.at(0,true,true).racers[0].seaTime,50+clip.start);
 near(play.at(clip.duration,true,true).racers[0].b.x,6200);
 assert.equal(play.m.racers[0].laps,65568);assert.equal(play.milestone(clip.count-1).laps,65568);
}
function interactions(){
 const rack=new e.DrivingInteractions(),ran=[];
 const action=id=>({id,label:id,run:()=>ran.push(id)});
 rack.register((driver,list)=>list.push(...driver.near.map(action)));
 const field={near:['return','mill:1','mill:2']};rack.update(field);assert.equal(rack.selected,'return');
 rack.wheel(13,0,0);rack.wheel(14,0,10);assert.equal(rack.selected,'return');
 rack.wheel(13,0,20);assert.equal(rack.selected,'mill:1');
 field.near.reverse();rack.update(field);assert.equal(rack.selected,'mill:1');
 assert.ok(rack.activate(field));assert.deepEqual(ran,['mill:1']);
 assert.ok(rack.activate(field,'return'));assert.equal(rack.selected,'return');
 field.near=['mill:2'];assert.equal(rack.activate(field),false);assert.deepEqual(ran,['mill:1','return']);
 assert.equal(rack.wheel(100,0,100),false);assert.equal(rack.activate(null),false);
}
roaming();positions();grids();replayAndItems();interactions();
console.log('Free driving, voluntary return, '+e.courses.length+' tracks × 2 full 99-seat grids, 99-seat replay, rolling film, high-slot item hits and contextual controls passed.');
