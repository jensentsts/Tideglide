const assert=require('node:assert/strict');
const {manifest,catalog,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js','client/replay/cameras.js'];
const e=new Function('TideData',files.map(read).join('\n')+`
const reduceMotion=true;
return {makeMeet,FORMATS,courses,focusPose,directorFilmCamera,project,STEP,wrap,filmCurve,RaceFilmReader,RaceFilmWriter,wheelRadius};
`)(catalog());
const m=e.makeMeet(e.courses[0],0,{...e.FORMATS[2],grid:1}),a=m.racers[0],b=a.b;
function pose(t){return {...b,x:5,y:4,z:-t*48,travel:0,yaw:0,speed:48,vx:0,vz:-48,roll:0,spin:e.wrap(-48*t/e.wheelRadius(0)),driveBlend:1};}
// A subject moving at constant speed should remain centred at fractional
// physics steps. The orbit moves, but cannot introduce a sawtooth.
for(const hz of [60,90,144]){
 const w={cs:{},time:0};let last,peak=0;
 for(let i=0;i<hz;i++){
  const t=6+i/hz,u=t/e.STEP,step=Math.floor(u);
  Object.assign(b,pose((step+1)*e.STEP));a.prev=pose(step*e.STEP);
  const p=e.focusPose(a,u-step);w.time=t;
  const cam=e.directorFilmCamera(w,a,1600,900,1/hz,p,t);
  assert.ok(Math.abs(p.z+48*t)<1e-7);
  const x=e.project(cam,[p.x,p.y+1.35,p.z]).x;
  if(last!==undefined)peak=Math.max(peak,Math.abs(last-x));last=x;
 }
 assert.ok(peak<.3,'lateral judder '+peak+'px at '+hz+'Hz');
}
// A 15 Hz recording still has the tangents for subframe acceleration.
// Clamp in a collision and cut cleanly through recoveries.
for(let i=0;i<=60;i++){
 const u=i/60;
 assert.ok(Math.abs(e.filmCurve(0,.1,0,2,.1,u)-.1*u*u)<1e-7);
 const x=e.filmCurve(3,3.1,50,-17,.1,u);assert.ok(x>=3&&x<=3.1);
}
Object.assign(b,pose(0));
const writer=new e.RaceFilmWriter(m);
for(let i=1;i<=24;i++){
 m.time=i*e.STEP;Object.assign(b,pose(m.time));writer.capture(m);
}
a.relocations=1;m.time+=e.STEP;b.x=400;writer.capture(m);
const reader=new e.RaceFilmReader(writer.finish(m));
for(let i=0;i<24;i++){
 const t=i/120,p=reader.at(t,false,true).racers[0].b;
 assert.ok(Math.abs(p.z+t*48)<.001);
 assert.ok(Math.abs(e.wrap(p.spin-pose(t).spin))<.002);
}
assert.ok(reader.at(.202,false,true).racers[0].b.x===5);
assert.ok(reader.at(m.time,false,true).racers[0].b.x===400);
console.log('60/90/144 Hz camera tracking, replay acceleration, wheel rotation and recovery cuts passed.');
