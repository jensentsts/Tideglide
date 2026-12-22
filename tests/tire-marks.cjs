const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',files.map(read).join('\n')+`
 return {courses,makeMeet,FORMATS,STEP,tickMeet,wheelLayouts,tireArchive,tireSample,stampTire,traceTires,markScale,
  markWords,visibleTireCount,visibleTireTiles,softTireMarks,tireView,cameraView,RaceFilmWriter,RaceFilmReader};`)(catalog());
function samples(changes={},slot=0,id=0){
 const b={x:30,y:22.4,z:30,speed:25,vx:-9,vz:-23,omega:0,slide:1,brake:0,sideAccel:32,forwardAccel:0,
  yaw:0,roll:0,flight:false,tumbling:false,surface:'asphalt',floor:22,floorX:.09,floorZ:-.11,land:1,contact:1,driveBlend:1,...changes};
 const row={b,wetness:0,relocations:0,penalty:0},store=e.tireArchive();
 const step=(jump=false)=>{
  store.time+=.08;
  e.tireSample(store,row,id,slot,store.time,jump);
  b.z-=1.9;b.floor+=.209;
 };
 step();step();return {row,b,store,step};
}
for(const [id,wheels] of e.wheelLayouts.entries()){
 const {store}=samples({},0,id);
 assert.equal(store.count,wheels.length);
 const tile=[...store.tiles.values()][0],data=tile.data;
 for(let i=0;i<tile.used*e.markWords;i+=6){
  const x=tile.x+data[i]/e.markScale,y=tile.y+data[i+1]/e.markScale,z=tile.z+data[i+2]/e.markScale;
  assert.ok(Math.abs(y-(22+.09*(x-30)-.11*(z-30)+.042))<.002,'banked contact');
 }
 if(id!==4)assert.ok(data[5]>data[(wheels.length/2)*e.markWords+5],'outside wheel takes more load');
}
assert.equal(samples({vx:0,slide:1}).store.count,0,'holding drift on a straight');
assert.ok(samples({vx:0,slide:0,brake:1}).store.count>0,'brake lock');
assert.ok(samples({},1).store.count>0,'rival marks');
{
 const {row,store}=samples(),m={time:store.time,racers:[row],tireMarks:store};
 row.slot=0;row.vehicle=0;store.next=m.time+.05;
 row.b.flight=true;m.time+=e.STEP;e.traceTires(m);
 row.b.flight=false;m.time+=.057;
 const count=store.count;e.traceTires(m);
 assert.equal(store.count,count,'air cut between samples');
}
for(const off of [{surface:'water'},{flight:true},{tumbling:true},{contact:0},{driveBlend:.2},{roll:Math.PI},{speed:1}]){
 const {store,b,step}=samples(),before=store.count,prior={...b};
 Object.assign(b,off);step();Object.assign(b,prior);step();
 assert.equal(store.count,before,'do not bridge a cut '+JSON.stringify(off));
 step();assert.ok(store.count>before);
}
for(const [kind,surface] of ['asphalt','ice','snow','sand','grass','gravel','basalt'].entries()){
 const {store,row,step}=samples({surface});
 assert.equal([...store.tiles.values()][0].data[5]>>11,kind);
 const count=store.count;
 row.relocations++;step();step(true);assert.equal(store.count,count,'recovery jumps');
}
{
 const store=e.tireArchive(),p={x:10,y:11,z:10,dx:.17,dy:0,dz:0,ink:.8},q={...p,z:8};
 for(let i=0;i<8000;i++){store.time=i;e.stampTire(store,p,q,0);}
 assert.ok(store.count>0&&store.count<600,'repeated passes saturate in place');
 assert.equal([...store.tiles.values()][0].times[0],0,'first pass survived');
}
const fresh=()=>e.makeMeet(e.courses[8],0,e.FORMATS[2]);
const m=fresh(),a=m.racers[0],writer=new e.RaceFilmWriter(m);
while(m.time<3.95){
 const drift=m.time>3;
 e.tickMeet(m,{gas:1,steer:drift?.5:0,drift});writer.capture(m);
}
const film=writer.finish(m),reader=new e.RaceFilmReader(film);
assert.ok(m.tireMarks.count>10);
const visible=state=>[...state.tiles.values()].reduce((sum,t)=>sum+e.visibleTireCount(t,state.time),0);
const end=reader.at(film.duration,true,true).tireMarks,count=visible(end);
assert.ok(count>10);
assert.equal(visible(reader.at(.4,true,true).tireMarks),0,'scrub hides future marks');
const middle=reader.at(3.6,true,true).tireMarks;
assert.ok(visible(middle)>0&&visible(middle)<count);
assert.equal(visible(reader.at(film.duration,true).tireMarks),count,'seek does not double stamp');
const original=m.tireMarks.count;
a.wake.length=0;m.time+=720;a.seaTime+=720;e.traceTires(m);
assert.equal(m.tireMarks.count,original);
const {x,y,z}=a.b,v=e.cameraView([x-10,y+9,z+11],[x,y,z],62,960,540),faces=[];
e.softTireMarks(faces,v,e.tireView(a));
assert.ok(faces.length>0&&faces.every(f=>f[1].flat().every(Number.isFinite)),'software draws archived tracks');
let distant=0;
e.visibleTireTiles(m.tireMarks,{...v,eye:[x+700,y,z]},96,()=>distant++);
assert.equal(distant,0);
const next=fresh();e.tickMeet(next,{});
assert.equal(next.tireMarks.count,0,'another meeting starts clean');
console.log('Tyre prints passed: 6 chassis, 7 grounds, discontinuities, saturation, 12-minute retention, software and film seeking.');
