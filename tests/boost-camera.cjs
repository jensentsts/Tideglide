const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const src=[...manifest.engine,...manifest.render].map(read).join('\n');
const e=new Function('TideData',src+'\nreturn {courses,advance,VEHICLES,STEP,wrap,refreshSurface,freshTrial,jetStage,shot,FORMATS,makeMeet,useItem,hullMotion};')(catalog());

// Open, flat test area. No racing line, banking, slope or collision to
// hide the difference between where the nose points and where we travel.
function run(surface='asphalt',id=0,speed=32){
 const road=surface!=='water';
 const n={...e.courses[0].at(0),x:0,z:0,fx:0,fz:-1,bank:0,grade:0,h:road?5:-1.05,kind:surface,w:500,dist:0,side:0,yaw:0,s:0,line:'main'};
 const track={...e.courses[0],world:null,at:()=>n,locate:()=>n,rejoin:()=>n};
 const g=e.freshTrial(track,0,id),b=g.b;
 Object.assign(b,{speed,vx:0,vz:-speed});g.mechanisms=false;g.energy=1;
 e.refreshSurface(g);
 function step(t,input={}){for(let j=0;j<t;j++)e.advance(g,input);return b}
 return {step,b,g};
}

const tick={gas:1,boost:true};
const low=run();low.g.energy=.69;low.step(1,tick);assert.ok(!low.g.boosting);
low.g.energy=.70;low.step(30,tick);assert.ok(low.g.boosting&&low.g.energy<.65);
low.step(1,{gas:1});low.step(1,tick);assert.ok(!low.g.boosting);
low.g.energy=.18;low.g.turbo=.02;low.step(1,tick);assert.equal(low.g.nitroOn,false);
low.g.turbo=0;low.step(1,tick);assert.equal(low.g.boosting,false);

function sprint(id,surface,source,reduced=false){
 const {b,g,step}=run(surface,id,28),z=b.z,state={};
 const m=e.makeMeet(e.courses[0],id,e.FORMATS[0]);
 if(source===3){g.item='turbo';assert.ok(e.useItem(m,g));}
 if(source===2)g.turbo=1.55;
 if(source===0)g.miniTimer=.56;
 g.reduced=reduced;let peak=0,jerk=0,previous=0,acc=[];
 for(let i=0;i<180;i++){
  step(1,{gas:1,boost:source===1});
  const cam=e.shot(g.r,b,'race',g.seaTime,e.STEP,1280,720,state,g).cam;
  assert.ok(cam.eye.every(Number.isFinite));
  const fov=Math.atan(cam.ty)*360/Math.PI;
  peak=Math.max(fov,peak);if(i>0)jerk=Math.max(jerk,Math.abs(fov-previous));previous=fov;
  if(i%5===0&&i<60)acc.push(Math.round(b.az));
 }
 assert.ok(new Set(acc).size>3,'continuous acceleration was expected');
 assert.ok(jerk<.61&&peak<74);
 return {m:z-b.z,v:b.speed*3.6,fov:peak};
}
for(const surface of ['water','asphalt'])for(const id of e.VEHICLES.keys()){
 const mini=sprint(id,surface,0),nitro=sprint(id,surface,1),turbo=sprint(id,surface,3),quiet=sprint(id,surface,3,true);
 assert.ok(turbo.m>nitro.m*1.08&&turbo.v>nitro.v+18,JSON.stringify({id,surface,nitro,turbo}));
 assert.ok(mini.fov<nitro.fov&&nitro.fov<turbo.fov&&quiet.fov<turbo.fov-5);
 assert.equal(quiet.m,turbo.m);
 if(id===1)console.log(surface,{mini,nitro,turbo,quiet});
}
const flight=steer=>{
 const {g,b,step}=run();g.energy=.16;b.y=60;b.flight=true;g.turbo=2;g.turboUntil=2;
 step(40,{gas:1,steer,boost:true});return [b.x,b.z,b.yaw];
};
assert.deepEqual(flight(-1),flight(1));
// Actual repeated left-right steering. Inspect movement relative to the
// chassis and the angular step, independently of its forward speed.
for(const hz of [30,60,120]){
 const {b,g,step}=run(),state={};let old,angle=0,movement=0;
 for(let j=0;j<hz*5;j++){
  step(120/hz,{gas:1,steer:j%2?1:-1});
  const v=e.shot(g.r,b,'race',g.seaTime,1/hz,1280,720,state,g).cam;
  const eye=[v.eye[0]-b.x,v.eye[2]-b.z],yaw=Math.atan2(v.f[0],-v.f[2]);
  if(old&&j>hz){
   angle=Math.max(angle,Math.abs(e.wrap(yaw-old.yaw)));
   movement=Math.max(movement,Math.hypot(eye[0]-old.eye[0],eye[1]-old.eye[1]));
  }
  old={eye,yaw};
 }
 console.log('steering',hz,'Hz',angle*180/Math.PI,'deg',movement,'m');
 assert.ok(angle<.018&&movement<.14);
}

