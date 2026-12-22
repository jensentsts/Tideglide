const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js','client/hud.js'];
const e=new Function('TideData','h',files.map(read).join('\n')+ `
return {shieldDuration,STEP,courses,makeMeet,FORMATS,tickMeet,freshBoat,refreshSurface,useItem,activePrizes,drawItemEffects,itemMist,Mesh,
 RaceFilmWriter,RaceFilmReader,rideGroundFaces,passLighting,distantLandmarks};`)(catalog(),{lapBanner:{querySelectorAll:()=>[]}});

function place(g,s,speed=0){
 const q=g.r.at(s);
 g.progress=g.lapDistance=g.safe=g.safeDistance=s;
 g.b=e.freshBoat(g.r,s,0,'main',g.vehicle);
 Object.assign(g.b,{vx:q.fx*speed,vz:q.fz*speed,speed});
 g.local=e.refreshSurface(g);
 g.prev={...g.b};g.bot=false;
}

for(const [kind,ticks] of Object.entries({turbo:145,shield:70,arc:62,ray:107,snare:76,flash:41,pulse:46,smoke:86})){
 const m=e.makeMeet(e.courses[0],0,{...e.FORMATS[0],grid:2},0);
 const [g,op]=m.racers;
 place(g,55,20);
 place(op,55+({snare:17,smoke:17,flash:21,pulse:-5.4}[kind]??-16),20);
 const hit=!['turbo','shield'].includes(kind),caster=hit?op:g;
 const writer=kind==='snare'?new e.RaceFilmWriter(m):null;
 caster.item=kind;
 assert.ok(e.useItem(m,caster),kind);
 const tick=()=>{e.tickMeet(m,{gas:1});writer?.capture(m);};
 for(let i=0;i<ticks;i++)tick();
 const status=e.activePrizes(m,g).find(p=>p.kind===kind&&p.hit===hit);
 assert.ok(status&&status.left>0&&(kind==='smoke'?status.left===1:status.left<1),kind+' duration');
 for(const lite of [false,true]){
  const mesh=new e.Mesh(),mist=[];
  e.drawItemEffects(mesh,g,g.b,g.seaTime,g.b,lite);
  e.itemMist(mist,g,m,g.seaTime);
  if(kind==='flash'||kind==='smoke')assert.ok(mist.length,kind);
  else if(kind!=='shield')assert.ok(mesh.data.length,kind);
  assert.ok(mesh.data.every(Number.isFinite)&&mist.flat(2).every(Number.isFinite),kind);
 }
 if(writer){
  // Cancel an active snare with a shield. Scrubbing across that tick must
  // both remove the old ring and put it back when rewinding.
  g.item='shield';
  assert.ok(e.useItem(m,g));
  assert.ok(!e.activePrizes(m,g).some(p=>p.hit));
  for(let i=0;i<120;i++)tick();
  const reader=new e.RaceFilmReader(writer.finish(m));
  for(const [t,active] of [[.58,true],[.85,false],[.58,true]]){
   const r=reader.at(t,true);
   assert.equal(r.itemEffects.some(f=>f.slot===g.slot&&f.kind==='snare'),active);
  }
 }
 for(let i=0;i<Math.ceil(e.shieldDuration/e.STEP);i++)tick();
 assert.equal(m.itemEffects.length,0,kind+' expired');
 assert.ok(!e.activePrizes(m,g).some(p=>p.kind===kind),kind+' stale');
}

// Cover is part of the landscape, not part of the road. A vehicle below
// must follow the asphalt or ice, and one landing on top must stay there.
for(const id of [6,8,9,11]){
 const r=e.courses[id],m=e.makeMeet(r,0,e.FORMATS[2]),g=m.racers[0];
 const peak=Math.max(...e.distantLandmarks(r).map(x=>x.bounds[4]));
 assert.ok(peak>(id===8||id===11?1000:620),r.name);
 for(const [start,end,type] of r.caves||r.tunnels||[]){
  let deepest=0;
  for(let i=1;i<20;i++){
   const s=start+(end-start)*i/20,q=r.at(s),at=r.name+' '+s;
   place(g,s);
   assert.ok(Math.abs(g.b.floor-q.h)<.25,at+' road '+g.b.floor+' vs '+q.h);
   if(i===10)assert.ok(e.passLighting(r,g,g.b)?.shade>.25,at+' dark');
   const probe={x:q.x,y:Infinity,z:q.z,floor:q.h};
   e.rideGroundFaces(probe,r.world.snowCells||r.world.rockCells,'grass');
   const height=probe.floor-q.h;
   assert.ok(height>(type==='gallery'?9:17),at+' cover '+height);
   deepest=Math.max(deepest,height);
   g.b.y=probe.floor+.4;
   e.refreshSurface(g);
   assert.ok(Math.abs(g.b.floor-probe.floor)<.25,at+' top '+g.b.floor+' vs '+probe.floor);
   assert.equal(e.passLighting(r,g,g.b),null,at+' light');
  }
  if(type&&type!=='gallery')assert.ok(deepest>90,r.name+' '+start);
 }
}
// The fork descends next to the carving of the mountain. Its 0.6 m drop
// over 1.8 m must win over the varying normals of the low-poly rock.
{
 const r=e.courses[9],g=e.makeMeet(r,1,e.FORMATS[2]).racers[0];
 const branch=r.topology.lines.get('frostRidge');
 for(let s=661;s<=675;s+=.25){
  const q=branch.at(s),d=-7.1,b=g.b;
  Object.assign(g,{progress:s,line:branch.id});
  Object.assign(b,{x:q.x-q.fz*d,y:q.h+q.bank*d+.3,z:q.z+q.fx*d,yaw:q.yaw,supportHeight:null});
  const n=e.refreshSurface(g);
  assert.equal(n.line,branch.id);
  assert.equal(b.surface,'snow');
  assert.ok(Math.abs(b.floorZ*n.fx-b.floorX*n.fz-n.bank-1/3)<1e-6,'bevel at '+s);
 }
}
console.log('Eight timed item effects, shield cancellation, replay seeking, two-level tunnel contact and icy verges passed.');
