const assert=require('node:assert/strict');
const {manifest,catalog,read}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+`
 return {courses,VEHICLES,FORMATS,STEP,makeMeet,tickMeet,refreshSurface,freshBoat,pineGate,pineGateId,strikeRail};`)(catalog());
const solo=(r,id=0)=>e.makeMeet(r,id,{...e.FORMATS[2],grid:1},0);

// Integrate measured displacements, independent of the speedometer.
// Compare only free motion: contact correction is not engine motion.
for(const id of [0,8,11])for(const start of [100,200]){
 const m=solo(e.courses[id]),a=m.racers[0],b=a.b,s=start/3.6;
 Object.assign(b,{vx:s*Math.sin(b.yaw),vz:-s*Math.cos(b.yaw),speed:s,throttle:1});
 a.energy=1;a.prev={...b};
 let path=0,display=0;
 for(let i=0;i<120;i++){
  const {x,z}=b;
  e.tickMeet(m,{gas:1,boost:start===200});
  const d=Math.hypot(b.x-x,b.z-z);
  assert.ok(Math.abs(d/e.STEP-b.speed)<1e-7);
  path+=d;display+=Math.round(b.speed*3.6)*e.STEP;
 }
 assert.ok(Math.abs(m.time-1)<1e-10);
 assert.ok(Math.abs(display-path*3.6)<=.5);
}

// Use the inside face of each actual surveyed obstacle. For stones choose
// the polygon edge whose outward normal points back towards the lane.
function pose(r,o,speed,id){
 const m=solo(r,id),g=m.racers[0],n=r.nearestCorridor(o.x,o.z),s=n.s;
 let nx,nz,x,z,y;
 if(o.kind==='rail'){
  const norm=Math.sqrt(o.invLength2);
  nx=o.dz*norm;nz=-o.dx*norm;x=o.x;z=o.z;y=(o.a[1]+o.b[1])*.5;
  if((n.x-x)*nx+(n.z-z)*nz<0){nx*=-1;nz*=-1;}
 }else{
  let best=-Infinity;
  for(let i=0;i<o.outline.length;i++){
   const a=o.outline[i],d=o.outline[(i+1)%o.outline.length],dx=d[0]-a[0],dz=d[1]-a[1],w=Math.hypot(dx,dz);
   const px=(d[0]+a[0])/2,pz=(d[1]+a[1])/2,k=Math.sign((px-o.x)*dz-(pz-o.z)*dx)/w;
   const dist=(n.x-o.x)*dz*k-(n.z-o.z)*dx*k;
   if(dist>best){best=dist;x=px;z=pz;nx=dz*k;nz=-dx*k;}
  }
  y=o.ground;
 }
 const b=g.b=e.freshBoat(r,s,0,n.line,id),reach=g.model.nose+.08,yaw=Math.atan2(-nx,nz);
 Object.assign(b,{x:x+nx*reach,z:z+nz*reach,y:y+.42,yaw,travel:yaw,vx:-nx*speed,vz:-nz*speed,speed,omega:0});
 Object.assign(g,{line:n.line,progress:s,lapDistance:s,safe:s,safeDistance:s,prev:{...b}});g.local=e.refreshSurface(g);
 return m;
}
function drive(r,o,id,kmh,gas=1){
 const m=pose(r,o,kmh/3.6,id);
 const key=o.railKey,load=m.roadState,limit=kmh ? .12 : 4;
 while(m.time<limit&&!load.changed.get(key)?.broken)e.tickMeet(m,{gas});
 return {time:m.time,event:load.changed.get(key),strain:load.strain.get(key)||0};
}
const r=e.courses[0],w=solo(r).r.world,bridge=w.rails[0];
const verge=w.cornerRails.find(o=>o.railStyle==='verge'),boundary=w.cornerRails.find(o=>o.railStyle==='float');
const dry=w.roadProps.find(o=>o.prop==='stone'&&!o.wet),wet=w.roadProps.find(o=>o.prop==='stone'&&o.wet);
for(const o of [bridge,verge,boundary,dry,wet]){
 assert.ok(o);
 assert.equal(drive(r,o,0,0,0).strain,0);
 for(const [id] of e.VEHICLES.entries()){
  const first=drive(r,o,id,100),fast=drive(r,o,id,200),push=drive(r,o,id,0);
  if(o===bridge){
   assert.ok(first.strain>0&&first.event.bend>0&&!first.event.broken);
   assert.ok(drive(r,o,id,165).event?.broken);
  }else assert.ok(first.event?.broken);
  assert.ok(fast.event?.broken&&fast.event.up>0);
  if(o.prop)assert.ok(fast.event.split);
  assert.ok(push.event?.broken&&!push.strain&&push.time>.25&&push.time<3.8);
 }
}
// The speed along the panel does not do fracture work.
for(const o of [bridge,verge,boundary]){
 const m=solo(r),g=m.racers[0];
 Object.assign(g.b,{x:o.x,z:o.z+2.8,yaw:0,omega:0,speed:56,vx:56,vz:-.8});
 const c={x:o.x,z:o.z,nx:0,nz:1};
 assert.ok(e.strikeRail(g,o,c).scrape);
 assert.equal(m.roadState.changed.size,0);
 assert.equal(m.roadState.strain.size,0);
}
const hill=e.courses[8],guard=solo(hill).r.world;
for(const o of guard.cornerRails)for(const j of guard.rails){
 const t=((o.x-j.a[0])*j.dx+(o.z-j.a[2])*j.dz)*j.invLength2;
 if(t<0||t>1)continue;
 assert.ok(Math.hypot(o.x-j.a[0]-j.dx*t,o.z-j.a[2]-j.dz*t)>.8,'duplicate guard over a bridge');
}
for(const id of [8,11]){
 const road=e.courses[id],m=solo(road),g=m.racers[0],p=e.pineGate(road),dir=id===8?1:-1;
 const s=id===8?3626:175,yaw=p.yaw+(dir<0?Math.PI:0),b=g.b=e.freshBoat(road,s,0,'main',0);
 Object.assign(b,{x:p.x-dir*p.fx*3,z:p.z-dir*p.fz*3,y:p.h+.4,yaw,travel:yaw});
 Object.assign(g,{progress:s,lapDistance:s,safe:s,safeDistance:s,prev:{...b}});
 e.refreshSurface(g);
 while(m.time<4&&!m.signals.has(e.pineGateId))e.tickMeet(m,{gas:1});
 assert.ok(m.signals.has(e.pineGateId));
}
console.log('Measured speeds, six chassis, impact angles, sustained loads, bridge guards and Pine gates passed.');
