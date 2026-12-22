const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const src=[...manifest.engine,'src/render/jet-effects.js'].map(read).join('\n');
const e=new Function('TideData',src+'\nreturn {courses,advance,VEHICLES,STEP,wrap,refreshSurface,freshTrial,jetStage};')(catalog());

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

const throttle={gas:1},burn={gas:1,boost:true};
function corner(surface,id,start,side){
 const {b,g,step}=run(surface,id);
 for(let i=0;i<93;i++)step(1,{gas:1,steer:side,drift:true,boost:i>=start});
 const slip=side*b.slip,arc=side*b.travel,speed=b.speed;
 assert.ok(slip>.22&&slip<(surface==='ice'?.85:.55),surface+' slide '+slip);
 assert.ok(arc>.72, surface+' understeer '+arc);
 step(1,start===0?burn:throttle);
 assert.equal(g.chain,1);
 assert.ok(g.miniTimer>.4);
 assert.equal(e.jetStage(g,b),1);
 step(83,throttle);
 const extra=side*e.wrap(b.travel-side*arc);
 assert.ok(extra>0&&extra<(surface==='ice'?.76:.51),surface+' runout '+extra);
 assert.ok(Math.abs(b.slip)<.11);
 return {arc,speed};
}

for(const [id,model] of e.VEHICLES.entries()){
 for(const surface of ['asphalt','water','ice']){
  for(const sign of [-1,1]){
   const base=corner(surface,id,Infinity,sign);
   const mid=corner(surface,id,42,sign);
   const jet=corner(surface,id,0,sign);
   assert.ok(mid.speed>base.speed+8&&jet.speed>mid.speed,model.name+' acceleration');
   assert.ok(mid.arc>base.arc&&jet.arc>base.arc,model.name+' drift under power');
  }
  const {g,b,step}=run(surface,id);
  for(const [stage,steer] of [1,-1,1].entries()){
   step(85,{...burn,steer,drift:true});
   assert.equal(g.chain,stage);
   assert.ok(b.slip*steer>.18);
  }
  step(1,burn);
  assert.ok(g.boosting&&g.miniTimer>.8);
  assert.equal(g.chain,3);assert.equal(e.jetStage(g,b),3);
  // Replays quantize the kick, and don't have the live mini boost timer.
  const recorded={boosting:true,chain:3,seaTime:g.seaTime,boostAt:g.boostAt,kickScale:Math.round(g.kickScale*3072)/3072};
  assert.equal(e.jetStage(recorded,b),3);
  assert.equal(e.jetStage(recorded,{flight:true}),4);
  step(32,burn);
  assert.equal(e.jetStage(g,b),0);
  const remaining=g.miniTimer,energy=g.energy;
  step(10,throttle);
  assert.ok(!g.boosting&&g.energy>=energy&&b.jet>.7&&g.miniTimer<remaining);
  assert.equal(e.jetStage(g,b),3);
  step(1,{brake:1});
  assert.equal(g.miniTimer,0);
 }
}

// A qualified release gives an actual acceleration impulse during nitro.
// Disable just its bank for the control run. Keep the same speed and line.
function exitSpeed(bank){
 const {step,g,b}=run('asphalt',0,18);
 step(49,{...burn,steer:1,drift:true});
 if(!bank)g.bank=0;
 step(28,burn);
 return b.speed;
}
assert.ok(exitSpeed(true)>exitSpeed(false)+1);
{
 const {step,g}=run();
 for(let i=0;i<40;i++)step(3,{...throttle,steer:i%2?1:-1,drift:true});
 step(1,throttle);
 assert.equal(g.chain,0);assert.equal(g.miniTimer,0);
}
{
 const {step,b}=run('asphalt',0,0);
 step(195,throttle);
 assert.ok(b.speed*3.6>100);
 step(220,throttle);
 assert.ok(Math.abs(b.speed-e.VEHICLES[0].land)<.1);
}

const controls=read('client/input.js');
const {driveTimeline,steeringAxis}=new Function('sat',
 controls.slice(controls.indexOf('function steeringAxis('),controls.indexOf('const driveEvents='))+
 'return {driveTimeline,steeringAxis};')(x=>Math.min(1,Math.max(0,x)));
assert.equal(steeringAxis(.095),0);
assert.equal(steeringAxis(-1),-1);
assert.equal(steeringAxis(1),1);
assert.ok(steeringAxis(.5)>.25&&steeringAxis(.5)<.40);
assert.equal(steeringAxis(-.8),-steeringAxis(.8));

// Short tap and a drift transfer entirely between two slow video frames.
function driveAt(ticksPerFrame){
 const {step,b,g}=run();
 const history=driveTimeline(),changes=[
  [11,{...throttle,steer:1,drift:true}],[203,{...burn,steer:1,drift:true}],
  [421,{...burn,steer:-1,drift:true}],[810,burn],[848,throttle],
  [926,{...throttle,steer:1}],[989,throttle]
 ];
 let live=throttle;
 history.reset(live);
 const ms=n=>n*e.STEP*1000;
 for(let frame=0;frame<120;frame+=ticksPerFrame){
  while(changes.length&&changes[0][0]<=ms(frame+ticksPerFrame)){
   const [at,state]=changes.shift();live=state;history.record(at,state);
  }
  for(let tick=1;tick<=ticksPerFrame;tick++)step(1,history.at(ms(frame+tick),live));
 }
 history.record(1010,burn);history.reset(throttle);
 assert.equal(history.at(1020,throttle),throttle);
 return [b.x,b.z,b.yaw,b.speed,g.energy,g.chain];
}
const reference=driveAt(1);
assert.ok(reference[5]>0);
for(const n of [2,4,8,24,120])assert.deepEqual(driveAt(n),reference);
console.log('Six cars, three surfaces, both directions, nitro timing, chained exits and batched inputs passed.');

