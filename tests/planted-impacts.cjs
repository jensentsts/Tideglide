const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+`
 return {courses,VEHICLES,STEP,freshTrial,refreshSurface,hullMotion,traffic};`)(catalog());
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
function strike(id,other,speed,angle){
 const a=rig(id),d=rig(other),m={time:1,racers:[a,d]};
 Object.assign(a.b,{x:0,z:0,vz:0,speed:0,yaw:0,travel:0});
 Object.assign(d.b,{x:-Math.sin(angle)*6,z:Math.cos(angle)*6,yaw:angle,travel:angle,vx:speed*Math.sin(angle),vz:-speed*Math.cos(angle),speed});
 let high=0,flight=0,roll=0,vy=0,kick=0;
 for(let i=0;i<240;i++){
  for(const g of m.racers){
   Object.assign(g.prev,g.b);g.t+=e.STEP;g.seaTime=g.t;
   e.hullMotion(g,{},e.STEP,false);
  }
  m.time+=e.STEP;e.traffic(m);
  const b=a.b;
  high=Math.max(high,b.y-90.4);flight+=+b.flight;roll=Math.max(roll,Math.abs(b.roll));vy=Math.max(vy,b.vy);kick=Math.max(kick,b.speed);
 }
 return {high,flight,roll,vy,kick};
}

let hops=0;
for(let id=0;id<e.VEHICLES.length;id++){
 for(const other of [truck,dart])for(const angle of [0,1.14,Math.PI/2]){
  for(const speed of [16,24,32,45,60]){
   const h=strike(id,other,speed,angle),label=[id,other,speed,angle].join('/');
   assert.ok(h.kick>2,'no momentum transferred '+label);
   if(h.flight)hops++;
   if(speed<=45||angle===0)assert.ok(!h.flight,'unexpected jump '+label);
   assert.ok(h.high<.40&&h.vy<2.4&&h.flight<24,label);
  }
 }
}
console.log('180 level-road pairs, brief loss of support in '+hops+' extreme strikes.');
