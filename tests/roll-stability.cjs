const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+`
 return {courses,VEHICLES,STEP,rollBalance,rollInertia,rollImpact,supportDepth,spatialChassis,wrap,
 freshTrial,refreshSurface,hullMotion};`)(catalog());
const truck=e.VEHICLES.findIndex(v=>v.platform==='raid');
const dart=e.VEHICLES.findIndex(v=>v.platform==='dart');
assert.ok(truck>=0&&dart>=0);

// A very wide flat road prevents guardrails, bots or recovery triggers
// from influencing the two vehicles differently during the same strike.
function rig(id){
 const q={...e.courses[0].at(0),x:0,z:0,fx:0,fz:-1,yaw:0,grade:0,bank:0,h:90,kind:'asphalt',w:500,dist:0,side:0};
 const locate=(x,z)=>({...q,x,z});
 const r={...e.courses[0],world:null,at:()=>q,locate,rejoin:locate};
 const g=e.freshTrial(r,0,id);
 g.mechanisms=false;
 Object.assign(g.b,{land:1,y:90.4,vy:0,vx:0,vz:-16,speed:16});
 g.local=e.refreshSurface(g);
 return g;
}
function run(g,duration,input={}){
 const b=g.b;let total=0,max=0,path=0,air=0;
 for(let i=0;i<Math.round(duration/e.STEP);i++){
  const prior=b.roll;Object.assign(g.prev,b);g.t+=e.STEP;g.seaTime=g.t;
  e.hullMotion(g,input,e.STEP,0);
  const delta=e.wrap(b.roll-prior);
  assert.ok(Number.isFinite(delta)&&Math.abs(delta)<.15);
  path+=Math.abs(delta);total+=delta;max=Math.max(max,Math.abs(total));
  if(b.flight)air+=e.STEP;
 }
 return {max,path,air};
}
function crossLanding(id,lateral,tilt=0){
 const g=rig(id),b=g.b;
 Object.assign(b,{flight:true,vy:-12,y:90.42,vx:lateral,speed:Math.hypot(lateral,16),travel:Math.atan2(lateral,16),
  roll:tilt,tumbling:!!tilt,rollRate:tilt?-5*Math.sign(tilt):0});
 return {g,...run(g,5)};
}
const heavy=rig(truck),light=rig(dart);
assert.ok(e.rollBalance(heavy).ballast>e.rollBalance(light).ballast);
assert.ok(e.spatialChassis(heavy).centre[1]<e.spatialChassis(heavy).box[1]);
for(const g of [heavy,light]){
 const body=e.spatialChassis(g);
 assert.ok(Math.abs(body.spin[2]*e.rollInertia(g)*g.model.mass-1)<1e-8);
 // Equal impulse at the lower sill. The mass division happens once.
 e.rollImpact(g,-g.model.halfWidth,g.b.y-.22,0,19/g.model.mass,0,0);
}
assert.ok(Math.abs(heavy.b.rollRate)<.52*Math.abs(light.b.rollRate));
for(const sign of [-1,1]){
 const steady=crossLanding(truck,sign*14),loose=crossLanding(dart,sign*14);
 assert.ok(steady.max<.3&&!steady.g.b.tumbling);
 assert.ok(loose.max>Math.PI*.7);
 const hard=crossLanding(truck,sign*48);
 assert.ok(hard.max>1.6&&hard.path<2*Math.PI&&hard.air<1);
 const tilted=crossLanding(truck,sign*26,sign*1.3);
 assert.ok(tilted.path<2*Math.PI&&tilted.air<1);
 // A high side impact can still overturn the heavy chassis. It stays
 // inverted until the player applies drive torque.
 const g=rig(truck),b=g.b;
 Object.assign(b,{vx:sign*13.44,speed:Math.hypot(13.44,16),travel:Math.atan2(sign*13.44,16)});
 e.rollImpact(g,-sign*g.model.halfWidth,b.y+1.5,0,sign*42,0,0);
 assert.ok(run(g,5).max>2.8&&Math.cos(b.roll)<-.9);
 run(g,4,{gas:.8});
 assert.ok(!b.tumbling&&Math.cos(b.roll)>.97&&b.speed>6);
}
// Free spin retains angular momentum subject to drag. The contact
// dissipation above must not act as a rotation counter or an air brake.
const flying=rig(truck);
Object.assign(flying.b,{flight:true,tumbling:true,y:160,rollRate:8});
const spin=run(flying,2);
assert.ok(spin.max>Math.PI*3.5&&flying.b.flight);
console.log('Heavy/light sill impacts, symmetric cross-landings, recovery torque and unrestricted free spin OK');

