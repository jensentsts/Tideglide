const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = require('../server/assets.cjs').bundledSource();
new vm.Script(source);
const storage = new Map();
const context = {window:{localStorage:{get length(){return storage.size;},key:i=>[...storage.keys()][i],getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}}};
const api = [
 'courses,VEHICLES,FORMATS,makeMeet,tickMeet,useItem,standings,trackActions,featurePoint,lockCenter,recover',
 'vehicleMesh,drawVehicleParts,transformBoat,shot,project,STEP,loadRecord,saveRecord,validRecord,ghostAt',
 'refreshSurface,freshTrial,rideWaves,advance,waterEffects,vehicleContact,traffic,updateBoundary',
 'drawCrateBursts,touchesCrate,Mesh,routePlate,tideMark,posterDefs,formatPlate,sampleStart,launchAssist',
 'itemSwapDuration,shieldCells,drawShield,shieldImpact,floeLane,ventPower,drawTerrainFeature',
 'vortexDepth,seaAt,waterHeight,boostJets,updateFields,flyway,forkStrategy,contactInk,iceCavern',
 'lookAhead,readLine,garageModel,garageFrameFor,garageDrawing,shiftDrive,startingGrid,updateRaceDistance,recoveryOpacity,junctionRow,driftWake,exhaustPort'
].join(',');
new Function('window','globalThis',source.slice(0,source.indexOf("const root=document.getElementById"))+'globalThis.engine={'+api+'};})();')(context.window,context);
const e = context.engine;
function pilot(a){
 const b=a.b,r=a.r,s=a.progress,lead=9+b.speed*.64,q=r.at(s+lead);
 const err=Math.atan2(Math.sin(Math.atan2(q.x-b.x,b.z-q.z)-b.yaw),Math.cos(Math.atan2(q.x-b.x,b.z-q.z)-b.yaw));
 return {gas:1,steer:Math.max(-1,Math.min(1,err*2.4-b.omega*.22)),drift:Math.abs(err)>.36,boost:Math.abs(err)<.17&&a.energy>.2};
}
function run(r,rule,vehicle=1){
 const m=e.makeMeet(r,vehicle,rule,2.4),a=m.racers[0];let land=0,water=0,high=0,ticks=0;
 while(!m.over&&ticks++<120*Math.max(480,r.medals[2]*(rule.laps||1))){
  e.tickMeet(m,pilot(a));if(a.b.land>.7)land++;if(a.b.land<.2)water++;high=Math.max(high,a.b.y);
  if(ticks%120===0)for(const o of m.racers){assert.ok([o.b.x,o.b.y,o.b.z,o.b.speed,o.progress].every(Number.isFinite));}
 }
 assert.ok(m.over,r.name+' '+rule.name+' failed to end');
 return {m,a,land,water,high};
}
function checkCrossing(){
 const r=e.courses[3],x=62*r.scale,z=-140*r.scale;
 const branches=r.pts.map((point,i)=>({distance:Math.hypot(point[0]-x,point[1]-z),s:i*r.length/r.pts.length})).filter(sample=>sample.distance<4);
 const bridge=r.nearest(x,z,branches[0].s),channel=r.nearest(x,z,branches.at(-1).s);
 assert.equal(bridge.kind,'bridge');assert.equal(channel.kind,'water');assert.ok(bridge.h-channel.h>16);
 const m=e.makeMeet(r,0,e.FORMATS[0]);
 for(const [racer,path] of [[m.racers[0],bridge],[m.racers[1],channel]]){
  racer.progress=path.s;Object.assign(racer.b,{x,z,y:Math.max(0,path.h)+.4});e.refreshSurface(racer);
 }
 assert.ok(m.racers[0].b.floor-m.racers[1].b.floor>16);
 assert.ok(e.recover(m.racers[0]));assert.equal(m.racers[0].b.speed,0);assert.equal(e.recover(m.racers[0]),false);
 e.advance(m.racers[0],{gas:1,steer:1});assert.ok(m.racers[0].b.speed>0&&m.racers[0].b.steer>0);
}
function checkMechanisms(){
 const m=e.makeMeet(e.courses[3],1,e.FORMATS[0]),racer=m.racers[0],b=racer.b;
 assert.ok(m.racers.every(a=>a.item===null));
 function place(kind,along=0,side=0){
  const f=m.r.world.features.find(x=>x.kind===kind),p=e.featurePoint(f,along,side,.35);
  Object.assign(b,{x:p[0],y:p[1],z:p[2],speed:25,vx:25*f.fx,vz:25*f.fz,vy:0});
  racer.progress=f.s+along;racer.prev={...b};return f;
 }
 const apply=()=>e.trackActions(m,racer,e.STEP);
 place('pad');apply();assert.ok(racer.turbo>1);
 const ramp=place('ramp',8.36),before=e.featurePoint(ramp,7.9,0,0);
 Object.assign(racer.prev,{x:before[0],z:before[2]});apply();assert.equal(b.flight,false,'passing a ramp lip from the side must not launch a vehicle');
 racer.prev.rampId=ramp.id;apply();assert.ok(b.vy>5);assert.equal(b.flight,true);b.flight=false;
 const lock=place('lock'),gap=e.lockCenter(lock,m.time);
 place('lock',0,gap);apply();assert.equal(b.speed,25);
 place('lock',0,gap+(gap<=0?8:-8));apply();assert.ok(b.speed<22);
 place('boom');apply();assert.ok(b.speed<22);
 place('vortex',3,2);const dx=b.vx,dz=b.vz;apply();assert.ok(Math.hypot(b.vx-dx,b.vz-dz)>.01);
 const box=place('box');racer.item=null;apply();assert.ok(racer.item);assert.ok(m.crates.has(box.id));
 assert.equal(m.pickups.length,1);assert.equal(racer.pickFx.item,racer.item);assert.equal(racer.pickFx.pieces.length,12);
 const shards=new e.Mesh();e.drawCrateBursts(shards,m,b,racer.seaTime+.14);assert.ok(shards.data.length>8*27);
 const expired=new e.Mesh();e.drawCrateBursts(expired,m,b,racer.seaTime+.9);assert.equal(expired.data.length,0);
 racer.item=null;apply();assert.equal(racer.item,null);assert.equal(m.pickups.length,1);
 m.time+=3.3;e.tickMeet(m,{});assert.ok(racer.item,'box must refill');
 const bot=m.racers[1],other=m.r.world.features.find(f=>f.kind==='box'&&f.id!==box.id);
 bot.item=null;bot.progress=other.s;
 const nose=2.94*bot.model.length+1.05;
 Object.assign(bot.b,{x:other.x-other.fx*nose,y:other.h+.4,z:other.z-other.fz*nose,yaw:other.yaw});
 assert.ok(e.touchesCrate(bot,other));const grantCount=m.pickups.length;e.trackActions(m,bot,e.STEP);
 assert.ok(bot.item&&bot.pickFx.owner===bot.slot);assert.equal(m.pickups.length,grantCount+1);
 e.trackActions(m,bot,e.STEP);assert.equal(m.pickups.length,grantCount+1);
 const slow=m.racers[1],fast=m.racers[2];slow.lapDistance=30;fast.lapDistance=50;
 m.rule=e.FORMATS[3];let order=e.standings(m);assert.ok(order.indexOf(fast)<order.indexOf(slow));
 slow.driftPoints=200;fast.driftPoints=150;m.rule=e.FORMATS[6];
 order=e.standings(m);assert.ok(order.indexOf(slow)<order.indexOf(fast));
}
function checkRackAndShield(){
 const m=e.makeMeet(e.courses[3],1,e.FORMATS[0]),a=m.racers[0],boxes=m.r.world.features.filter(f=>f.kind==='box');
 const take=f=>{a.progress=f.s;a.line=f.line;Object.assign(a.b,{x:f.x,z:f.z,y:f.h+.5,yaw:f.yaw});e.trackActions(m,a,e.STEP);};
 take(boxes[0]);const first=a.item;take(boxes[1]);const reserve=a.reserveItem;
 assert.ok(first&&reserve);assert.equal(a.item,first);assert.equal(a.pickFx.slotIndex,1);assert.equal(a.pickFx.item,reserve);
 take(boxes[2]);assert.equal(m.crates.has(boxes[2].id),false,'full inventories leave a crate for the next racer');
 // The contents depend on the course layout. Give targeted items a
 // valid opponent ahead, without bypassing aiming or inventory rules.
 const target=m.racers[2],point=m.r.at(a.progress+10);
 Object.assign(target,{line:a.line,progress:point.s});
 Object.assign(target.b,{x:a.b.x+10*Math.sin(a.b.yaw),z:a.b.z-10*Math.cos(a.b.yaw),y:a.b.y});
 e.refreshSurface(a);e.refreshSurface(target);
 assert.ok(e.useItem(m,a));assert.equal(a.item,reserve);assert.equal(a.reserveItem,null);
 take(boxes[2]);assert.ok(a.reserveItem,'a pickup during transfer may fill the newly freed socket');
 assert.equal(e.useItem(m,a),false);m.time+=e.itemSwapDuration-.001;assert.equal(e.useItem(m,a),false);
 m.time+=.002;assert.ok(e.useItem(m,a));assert.notEqual(a.item,null);
 const b=m.racers[1];b.item='shield';assert.ok(e.useItem(m,b));b.seaTime+=.60;
 assert.equal(e.shieldCells.length,42);assert.equal(e.shieldCells.filter(c=>c.corners.length===6).length,30);
 const view=[b.b.x+3,b.b.y+3,b.b.z+6],skin=new e.Mesh();
 e.drawShield(skin,b,b.b,b.seaTime,view,false);
 assert.ok(skin.data.length>10*27&&skin.bounds[4]-skin.bounds[1]>1.4&&skin.data.every(Number.isFinite));
 e.shieldImpact(b,b.b.x+4,b.b.z,true);assert.equal(b.shield,0);assert.equal(b.shieldHit,b.seaTime);
 const impact=new e.Mesh(),off=new e.Mesh();e.drawShield(impact,b,b.b,b.seaTime+.10,view,false);e.drawShield(off,b,b.b,b.seaTime+.50,view,false);
 assert.ok(impact.data.length>0);assert.equal(off.data.length,0);
}
function checkRegionalFeatures(){
 const sea=e.courses[6];e.makeMeet(sea,0,e.FORMATS[0]);
 const whirl=sea.world.features.find(f=>f.kind==='vortex'),t=2.5,delta=.002;
 assert.ok(e.vortexDepth(whirl,whirl.x,whirl.z)<-2);
 assert.equal(e.vortexDepth(whirl,whirl.x+12,whirl.z),0);
 const x=whirl.x+3,z=whirl.z+1.5,w=e.seaAt(x,z,t,sea.id);
 const sample=(x,z)=>e.waterHeight(x,z,t,sea.id);
 assert.ok(Math.abs(w.h-sample(x,z))<.00001);
 assert.ok(Math.abs(w.dx-(sample(x+delta,z)-sample(x-delta,z))/(2*delta))<.0001);
 assert.ok(Math.abs(w.dz-(sample(x,z+delta)-sample(x,z-delta))/(2*delta))<.0001);
 for(const [id,kinds] of [[0,['current']],[4,['sandbed']],[6,['blueIce','powder','floe']],[7,['vent']]]){
  const m=e.makeMeet(e.courses[id],1,e.FORMATS[0]),a=m.racers[0],b=a.b;
  for(const kind of kinds){
   const f=m.r.world.features.find(v=>v.kind===kind);assert.ok(f,kind);m.time=kind==='vent'?((3.75-f.phase)%5.8+5.8)%5.8:1;
   const side=kind==='floe'?e.floeLane(f,m.time):0,p=e.featurePoint(f,0,side,.45);
   Object.assign(b,{x:p[0],y:p[1],z:p[2],surface:f.terrain,flight:false,vx:f.fx*20,vz:f.fz*20,speed:20});
   a.progress=f.s;a.line=f.line;a.shield=0;e.trackActions(m,a,e.STEP);
   if(kind==='floe')assert.ok(b.speed<18);
   if(kind==='current')assert.ok(Math.hypot(b.vx,b.vz)>20);
   if(kind==='powder'||kind==='sandbed')assert.ok(Math.hypot(b.vx,b.vz)<20);
   if(kind==='blueIce')assert.ok(a.iceUntil>a.seaTime);
   if(kind==='vent')assert.ok(a.fog>.35);
   const mesh=new e.Mesh();e.drawTerrainFeature(mesh,f,a.seaTime,m.time,id);assert.ok(mesh.data.length>27&&mesh.data.every(Number.isFinite));
  }
 }
}
function checkDryCircuit(r){
 const surface=r.frozen?'ice':'asphalt',m=e.makeMeet(r,0,e.FORMATS[0]);assert.equal(m.racers.length,6);
 for(const a of m.racers){
  assert.equal(a.b.surface,surface);assert.equal(a.wetness,0);assert.equal(a.b.land,1);
  assert.ok(Math.abs(a.b.y-a.b.floor-.4)<.001);
 }
 const material=s=>r.summit&&r.tour.bridges.some(([a,b])=>s>=a&&s<=b)?'bridge':surface;
 for(let s=0;s<r.length;s+=4){const q=r.at(s);assert.equal(q.kind,material(s));assert.ok(q.h>0);}
 for(const b of r.topology.branches)for(let s=b.start;s<=b.end;s+=4){const q=b.at(s);assert.equal(q.kind,surface);assert.ok(q.h>0);}
 const a=m.racers[0],q=r.at(r.length*.04),side=q.w+9;
 Object.assign(a.b,{x:q.x-q.fz*side,z:q.z+q.fx*side});a.progress=q.s;e.refreshSurface(a);
 assert.equal(a.b.surface,r.frozen?'snow':'grass');assert.ok(a.b.floor>0);
 assert.ok(r.world.trees.length>70);assert.equal(r.world.floats.length,0);
 assert.ok(r.world.features.every(f=>f.terrain===material(f.s)));
}
function rivalRules(){
 const m=e.makeMeet(e.courses[8],1,e.FORMATS[0]),[a,b,c,d]=m.racers;
 for(const rival of m.racers)Object.assign(rival.b,{x:100+rival.slot*20,y:10,z:100,vx:0,vz:0,floor:9.6,land:1,floorX:0,floorZ:0});
 Object.assign(a.b,{x:0,z:0,yaw:0});Object.assign(b.b,{x:5,z:0});Object.assign(c.b,{x:-5,z:0});Object.assign(d.b,{x:0,z:5,y:19});
 c.shield=3;a.item='pulse';assert.ok(e.useItem(m,a));m.time=.16;e.updateFields(m);
 assert.ok(b.b.vx>4);assert.equal(a.b.vx,0);assert.equal(c.b.vx,0);assert.equal(c.shield,0);assert.equal(d.b.vz,0);
 const first=b.b.vx;e.updateFields(m);assert.equal(b.b.vx,first);
 a.item='snare';assert.ok(e.useItem(m,a));const trap=m.fields.at(-1);b.b.x=trap.x;b.b.z=trap.z;b.b.y=trap.y;
 m.time+=.2;e.updateFields(m);assert.ok(b.dragUntil<0);m.time+=.26;e.updateFields(m);
 assert.ok(b.dragUntil>b.seaTime);assert.ok(!m.fields.includes(trap));
 const bump=shield=>{
  const race=e.makeMeet(e.courses[8],1,e.FORMATS[0]),[hit,other]=race.racers;
  race.racers.length=2;race.time=2;
  Object.assign(hit.b,{x:.75,z:4.6,y:10,yaw:0,speed:36,vx:0,vz:-36});
  Object.assign(other.b,{x:0,z:0,y:10,yaw:0,speed:20,vx:0,vz:-20});
  other.shield=shield;hit.boosting=true;e.traffic(race);assert.ok(other.bumpUntil>race.time);return other;
 };
 const open=bump(0),guarded=bump(2);assert.equal(guarded.shield,0);assert.ok(open.b.speed>guarded.b.speed+.3);
}
function iceAndFlyway(){
 const slip=id=>{const a=e.freshTrial(e.courses[id]),b=a.b;a.mechanisms=false;b.speed=29;b.vx=0;b.vz=-29;
  for(let i=0;i<72;i++)e.advance(a,{gas:.76,steer:.80});return Math.abs(b.slip);};
 const tar=slip(8),ice=slip(9);assert.ok(ice>tar+.12);
 for(const r of e.courses.filter(r=>r.caves))for(const [from,to] of r.caves){
  assert.ok(to-from>130);for(let s=from;s<=to;s+=4)assert.equal(r.at(s).kind,'ice');
  const mesh=e.iceCavern(r,from,to);assert.ok(mesh.data.length>1000&&mesh.data.every(Number.isFinite));
 }
 const r=e.courses[8],f=e.flyway;
 for(const [id] of e.VEHICLES.entries())for(const boost of [false,true]){
  const m=e.makeMeet(r,id,e.FORMATS[2]),a=m.racers[0],b=a.b,s=f.start-55,q=r.at(s),side=q.w*f.lane;
  Object.assign(b,{x:q.x-q.fz*side,z:q.z+q.fx*side,y:q.h+q.bank*side+.4,speed:a.model.land,vx:q.fx*a.model.land,vz:q.fz*a.model.land,yaw:q.yaw,travel:q.yaw,supportHeight:null});
  a.progress=a.safe=a.lapDistance=s;a.energy=1;let landed=false,flew=false;
  for(let t=0;t<1400&&a.progress<f.end+1;t++){
   const p=r.at(a.progress+8+b.speed*.32),d=p.w*f.lane,turn=Math.atan2(p.x-p.fz*d-b.x,b.z-p.z-p.fx*d)-b.yaw;
   e.tickMeet(m,{gas:1,steer:Math.max(-1,Math.min(1,Math.atan2(Math.sin(turn),Math.cos(turn))*3.2-b.omega*.18)),boost:boost&&a.progress>f.start-30&&a.progress<f.landing+2});
   flew||=b.flight;landed||=b.highLane===2&&!b.flight&&a.progress<f.descent;
  }
  assert.ok(flew);assert.equal(landed,boost,'vehicle '+id+' boost '+boost);assert.equal(a.penalty,0);
 }
 console.log('All six vehicles landed on the upper deck with nitro and safely took the lower road on throttle. Ice slip',ice.toFixed(3),'vs asphalt',tar.toFixed(3),'radians.');
}
function checkVehicles(track=e.courses[3]){
 for(const [id,vehicle] of e.VEHICLES.entries()){
  const model=e.vehicleMesh(id),racer=e.makeMeet(track,id,e.FORMATS[2]).racers[0];
  assert.equal(model.wheels.length,id===3?6:id===4?3:4);
  for(const [width,height] of [[390,844],[812,375],[1120,700]]){
   const {cam,boat}=e.shot(track,racer.b,'menu',0,0,width,height,{},racer);
   const pose=e.transformBoat(boat,0,true,track.id);let vertices=0;
   const bounds=[width,height,0,0];
   e.drawVehicleParts(model,pose,boat,true,(part,tr)=>{
    const m=tr.m,o=tr.o;vertices+=part.data.length/9;
    for(let i=0;i<part.data.length;i+=9){
     const x=part.data[i],y=part.data[i+1],z=part.data[i+2];
     const p=e.project(cam,[o[0]+x*m[0]+y*m[3]+z*m[6],o[1]+x*m[1]+y*m[4]+z*m[7],o[2]+x*m[2]+y*m[5]+z*m[8]]);
     bounds[0]=Math.min(bounds[0],p.x);bounds[1]=Math.min(bounds[1],p.y);bounds[2]=Math.max(bounds[2],p.x);bounds[3]=Math.max(bounds[3],p.y);
    }
   });
   assert.equal(vertices,model.data.length/9);
   assert.ok(bounds[0]>0&&bounds[1]>0&&bounds[2]<width&&bounds[3]<height,vehicle.name+' '+width+' '+bounds.join(','));
  }
 }
}
function surfaceContact(){
 let airborne=0,maxGap=0,maxCompression=0,maxWheelGap=0,frames=0;
 for(const [id] of e.VEHICLES.entries()){
  const model=e.vehicleMesh(id,true);
  for(const r of e.courses){
   const a=e.freshTrial(r,2,id),b=a.b,speed=34+id*2.3;a.mechanisms=false;
   for(let j=0,dist=0;dist<r.length;dist+=speed*e.STEP,j++){
    const q=r.at(dist);Object.assign(b,{x:q.x,z:q.z,yaw:q.yaw,travel:q.yaw,vx:q.fx*speed,vz:q.fz*speed,speed,steer:.15*Math.sin(j*.021)});
    a.progress=dist;a.t+=e.STEP;a.seaTime+=e.STEP;e.refreshSurface(a);e.rideWaves(a,e.STEP,q.fx,q.fz);e.shiftDrive(b,a.model,e.STEP);
    frames++;airborne+=Number(b.flight);
    if(q.h>1&&b.land>.98){
     const gap=b.y-b.floor-.4;maxGap=Math.max(maxGap,gap);maxCompression=Math.max(maxCompression,-gap);
     if(j%103===0&&b.driveBlend===1){
      const tr=e.transformBoat(b,a.seaTime,false,r.id);
      e.drawVehicleParts(model,tr,b,true,(part,pose,first)=>{
       if(!model.wheels.some(w=>w.first===first))return;const m=pose.m,o=pose.o;let wheelGap=Infinity;
       for(let v=0;v<part.data.length;v+=9){
        const [x,y,z]=part.data.subarray(v,v+3),dx=o[0]+x*m[0]+y*m[3]+z*m[6]-b.x,dz=o[2]+x*m[2]+y*m[5]+z*m[8]-b.z;
        const road=b.floor+b.floorX*dx+b.floorZ*dz,wy=o[1]+x*m[1]+y*m[4]+z*m[7];wheelGap=Math.min(wheelGap,wy-road);
       }
       maxWheelGap=Math.max(maxWheelGap,Math.abs(wheelGap));
      });
     }
    }
   }
  }
 }
 assert.equal(airborne,0,'ordinary course surfaces launched the vehicle');
 assert.ok(maxGap<=.056&&maxCompression<=.036&&maxWheelGap<.09,[maxGap,maxCompression,maxWheelGap]);
 console.log('Ground and water contact:',frames,'steps,',airborne,'unsolicited launches. Max dry chassis rise',maxGap.toFixed(3),'m; rendered wheel gap',maxWheelGap.toFixed(3),'m.');
}
function motionTrial(id=0){
 const course={...e.courses[0],world:null},a=e.freshTrial(course,1,id),b=a.b,q=course.at(0);
 a.mechanisms=false;Object.assign(b,{speed:22,vx:q.fx*22,vz:q.fz*22});return a;
}
function handlingAndFlight(){
 const grid={held:false,armed:false};
 e.sampleStart(grid,.85,true);e.sampleStart(grid,.22,true);assert.equal(grid.armed,false);
 e.sampleStart(grid,.19,false);e.sampleStart(grid,.14,true);assert.ok(grid.armed);
 e.sampleStart(grid,.06,false);assert.equal(grid.armed,false);
 const launcher=motionTrial();const stored=launcher.energy;e.launchAssist(launcher);
 assert.equal(launcher.miniTimer,.43);assert.equal(launcher.energy,stored);
 const straight=motionTrial(),boosted=motionTrial(),steered=motionTrial();
 for(let i=0;i<24;i++){
  e.advance(straight,{gas:1});e.advance(boosted,{gas:1,boost:true});e.advance(steered,{gas:1,steer:1});
  if(i===6)assert.ok(steered.b.steer>.85&&steered.b.omega>.42);
 }
 assert.ok(boosted.b.speed-straight.b.speed>4);assert.ok(boosted.energy<straight.energy);
 assert.ok(boosted.b.nitroLoad>.4&&!boosted.b.flight);
 const pose=(b)=>e.transformBoat(b,boosted.seaTime,false,boosted.r.id);
 const neutral=pose({...boosted.b,nitroLoad:0}),wet=pose(boosted.b),dry=pose({...boosted.b,land:1});
 assert.ok(wet.o[1]<neutral.o[1]&&wet.m[7]<neutral.m[7]);
 assert.ok(dry.wheelBase&&dry.wheelBase.o[1]>dry.o[1]);
 for(const land of [0,1]){const jets=new e.Mesh();e.boostJets(jets,{...boosted.b,land},boosted,boosted.seaTime);assert.ok(jets.data.length&&jets.data.every(Number.isFinite));}
 for(let i=0;i<18;i++)e.advance(steered,{gas:1,steer:-1});assert.ok(steered.b.omega<-.70);
 for(let i=0;i<25;i++)e.advance(steered,{gas:1,steer:0});assert.ok(Math.abs(steered.b.omega)<.07);
 const drift=motionTrial();for(let i=0;i<95;i++)e.advance(drift,{gas:1,drift:true,steer:1});assert.ok(drift.bank>.065);
 e.advance(drift,{gas:1,steer:0});assert.ok(drift.miniTimer>.24);assert.equal(drift.bank,0);const charge=drift.energy;
 for(let i=0;i<21;i++)e.advance(drift,{gas:1});assert.ok(drift.b.jet>.55&&drift.energy>=charge);
 const jump=(steer,boost=false)=>{
  const a=motionTrial(),b=a.b,start=[b.x,b.z],right=[Math.cos(b.yaw),Math.sin(b.yaw)];
  b.flight=true;b.y+=4;b.vy=2.5;let ticks=0;
  while(b.flight&&ticks<270){e.advance(a,{steer,gas:.32,boost});ticks++;}
  assert.ok(ticks>75&&ticks<240&&!b.flight);assert.ok(a.landStrength>.5);
  return {x:(b.x-start[0])*right[0]+(b.z-start[1])*right[1],time:ticks*e.STEP,yaw:b.yaw};
 };
 const unpowered=jump(0);
 for(const s of [-1,1])assert.deepEqual(jump(s),unpowered,'rudder cannot turn a free-flying car');
 const L=jump(-1,true),N=jump(0,true),R=jump(1,true);assert.ok(N.x-L.x>2&&R.x-N.x>2&&Math.abs(R.time-L.time)<.20);
 console.log('Boost gained',(boosted.b.speed-straight.b.speed).toFixed(2),'m/s over normal throttle in 0.20 s. Directed airborne nitro moved the landing point',(N.x-L.x).toFixed(2),'m left /',(R.x-N.x).toFixed(2),'m right.');
}
function rampAccess(){
 const m=e.makeMeet(e.courses[3],1,e.FORMATS[0]),a=m.racers[0],f=m.r.world.ramps[0],b=a.b;
 const place=(along,side,height)=>{
  const x=e.featurePoint(f,along,side,height);b.x=x[0];b.y=x[1];b.z=x[2];a.progress=f.s+along;
  Object.assign(b,{vx:f.fx*24,vz:f.fz*24,speed:24,flight:false});
 };
 place(4.5,0,.40);b.rampId=-1;e.refreshSurface(a);assert.notEqual(b.surface,'ramp');
 place(-7.9,0,.40);e.refreshSurface(a);assert.equal(b.rampId,f.id);
 place(7.9,0,3.4);e.refreshSurface(a);assert.equal(b.rampId,f.id);
 a.prev={...b};place(8.1,0,3.4);e.refreshSurface(a);e.trackActions(m,a,e.STEP);assert.equal(b.flight,true);
 const speed=b.vy;assert.ok(speed>4.7&&speed<6.3);
}
function trafficAndBoundaries(){
 const m=e.makeMeet(e.courses[3],0,e.FORMATS[0]);m.racers=m.racers.slice(0,2);const [a,d]=m.racers;
 const pose=(r,x,z,vx,vz)=>Object.assign(r.b,{x,z,y:.1,yaw:0,omega:0,vx,vz,speed:Math.hypot(vx,vz)});
 pose(a,0,0,0,-31);pose(d,0,-4.6,0,-17);
 assert.ok(e.vehicleContact(a,d),'nose and stern must overlap before the vehicle centres meet');
 const mom=a.model.mass*a.b.vz+d.model.mass*d.b.vz;e.traffic(m);assert.ok(!e.vehicleContact(a,d));assert.ok(a.b.vz>-30&&d.b.vz< -18);
 assert.ok(Math.abs(a.model.mass*a.b.vz+d.model.mass*d.b.vz-mom)<1e-7);assert.ok(a.hitSpot&&d.hitSpot&&a.spray.length);
 pose(a,0,0,4,-24);pose(d,2.10,-1,0,-24);e.traffic(m);assert.ok(d.b.vx>0&&a.b.vx<4);
 pose(a,0,0,0,-20);pose(d,0,0,0,-20);a.b.y+=4;assert.equal(e.vehicleContact(a,d),null);e.traffic(m);assert.equal(a.b.x,d.b.x);
 const r=a.r,inside={s:12,dist:10,w:13},far={s:12,dist:85,w:13};
 for(let j=0;j<260;j++)assert.equal(e.updateBoundary(a,far,e.STEP),false);
 assert.equal(a.offKind,'edge');e.updateBoundary(a,inside,e.STEP);assert.equal(a.offTime,0);
 for(let j=0;j<599;j++)assert.equal(e.updateBoundary(a,far,e.STEP),false);
 assert.equal(e.updateBoundary(a,far,e.STEP),true);e.updateBoundary(a,inside,e.STEP);
 for(let step=0;step<520;step++)assert.equal(e.updateBoundary(a,{s:r.length*.88,dist:12,w:13},e.STEP),false);
 assert.equal(a.offKind,'');assert.equal(a.offTime,0);
 for(let j=0;j<599;j++)e.updateBoundary(a,far,e.STEP);
 const phase=a.alertPhase;assert.ok(a.alertHeat>.98);assert.ok(e.recover(a));assert.equal(a.alertPhase,phase);assert.equal(a.b.speed,0);
 e.updateBoundary(a,inside,.20);assert.equal(a.offTime,0);assert.ok(a.alertHeat>.82&&a.alertHeat<.94);
 e.updateBoundary(a,far,e.STEP);assert.equal(a.offTime,e.STEP);
 for(let i=0;i<240;i++)e.updateBoundary(a,inside,e.STEP);assert.equal(a.alertHeat,0);assert.equal(e.recoveryOpacity(a,a.seaTime),1);
 e.updateBoundary(a,far,e.STEP);e.updateBoundary(a,{s:2,kind:'bridge',dist:14,w:13},e.STEP);assert.equal(a.offTime,0);
}
function effects(){
 const generate=(jet,land=0)=>{
  const a=motionTrial(),b=a.b;Object.assign(b,{x:0,z:0,y:.4,yaw:0,vx:0,vz:-27,speed:27,land,driveBlend:land,driveTarget:land,jet,contact:1,floor:0,surface:land?'sand':'water',forwardAccel:jet*15});a.wetness=0;
  for(let i=0;i<36;i++){a.seaTime+=e.STEP;e.waterEffects(a,e.STEP);}return a;
 };
 const calm=generate(0),push=generate(1),land=generate(0,1);
 assert.ok(push.spray.length>calm.spray.length*1.45);
 const stern=push.spray.filter(p=>p.z>1.8);assert.ok(stern.length>=8&&stern.every(p=>p.vz>0));
 assert.ok(push.spray.some(p=>p.x>1.2&&p.vx>3)&&push.spray.some(p=>p.x< -1.2&&p.vx< -3));
 assert.equal(land.spray.length,0);assert.ok(land.grit.some(p=>p.kind==='sand')&&land.grit.every(p=>p.kind==='sand'||p.kind==='stone'));
 const m=e.makeMeet(e.courses[3],0,e.FORMATS[0]),bot=m.racers[1];Object.assign(bot.b,{speed:30,contact:1,jet:1,land:0});
 for(let i=0;i<50;i++){bot.seaTime+=e.STEP;e.waterEffects(bot,e.STEP);}assert.ok(bot.spray.length>5);
 assert.ok(!e.tideMark().includes('<text'));assert.equal((e.posterDefs().match(/<symbol /g)||[]).length,e.courses.length);
 for(const r of e.courses)assert.ok(e.routePlate(r).includes((r.length/1000).toFixed(2)+' km'));
 for(let i=0;i<e.FORMATS.length;i++)assert.ok(e.formatPlate(i,true).includes('animateMotion')&&!e.formatPlate(i,false).includes('animateMotion'));
}

function distanceAndWake() {
 const r=e.courses[7],a=e.freshTrial(r);a.goalLaps=2;
 function drive(station,line='main',outside=false){
  Object.assign(a.prev,a.b);const q=r.at(station,line);a.line=q.line;Object.assign(a.b,{x:q.x,z:q.z,y:Math.max(0,q.h)+.42});
  a.t+=e.STEP;return e.updateRaceDistance(a,{...q,dist:outside?100:0});
 }
 // A reverse crossing, a short loop back across the stripe and a distant rejoin each earn zero.
 for(const s of [-1,-2,-1,1,-1,1])drive(s);assert.equal(a.laps,0);
 drive(r.length*.68,'main',true);drive(r.length-2);drive(1);assert.equal(a.laps,0);
 for(let i=1;i<=Math.ceil(r.length);i++){const s=1+i,branch=r.topology.branches.find(b=>s>=b.start&&s<=b.end);drive(s,branch?.id||'main');}
 assert.equal(a.laps,1);assert.equal(a.split.length,1);
 // A complete drift raises one connected outside crest with a trailing white lip.
 const history=Array.from({length:28},(_,i)=>({x:0,z:-i*.81,t:i/30,slip:.94,slide:1,wet:1,speed:28,yaw:0}));
 const verts=[];e.driftWake(history,e.VEHICLES[0],.9,(x,z,strength,side,kind,h)=>({x,z,kind,h}),(...v)=>verts.push(...v));
 assert.ok(verts.some(v=>v.kind===4&&v.h>2.6));assert.ok(verts.filter(v=>v.kind===4).every(v=>v.x<0));
 const dry=[];e.driftWake(history.map(s=>({...s,wet:0})),e.VEHICLES[0],.9,()=>0,(...v)=>dry.push(...v));assert.equal(dry.length,0);
 const refill=e.freshTrial(e.courses[0]);refill.energy=0;for(let i=0;i<120*12;i++)e.advance(refill,{});assert.ok(refill.energy>.9999);
}
if(require.main===module){
 distanceAndWake();surfaceContact();handlingAndFlight();rampAccess();trafficAndBoundaries();effects();rivalRules();iceAndFlyway();
 require('./room-and-routes.cjs')(e);
 for(const r of e.courses){
  const {m,a,land,water,high}=run(r,e.FORMATS[2],r.id%6);
  assert.equal(a.laps,1);assert.equal(a.split.length,1);
  if(r.landOnly){assert.equal(water,0);assert.ok(land>180&&high>2,r.name);checkDryCircuit(r);}
  else if(r.district){
   assert.ok(land>180&&water===0&&high>5,'town high street stays above water');
   const creek=r.topology.lines.get('millstream'),pilot=e.freshTrial(r,0,1);
   for(const {upper,lower} of r.topology.crossings){
    assert.equal(upper.line,'main');assert.equal(lower.line,creek.id);
    Object.assign(pilot,{progress:lower.s,line:creek.id});Object.assign(pilot.b,{x:lower.x,y:.1,z:lower.z,supportHeight:null});
    e.refreshSurface(pilot);assert.equal(pilot.b.surface,'water');assert.equal(pilot.line,creek.id);
   }assert.equal(r.topology.crossings.length,2);
  }else if(r.roads.length)assert.ok(land>180&&water>180&&high>2,r.name);
  console.log(r.name, m.time.toFixed(2),'s',a.penalty,'s penalty', 'peak',high.toFixed(1));
 }
 for(const rule of e.FORMATS.filter(rule=>!rule.freeRoam)){
  const {m,a}=run(e.courses[3],rule);
  assert.equal(m.racers.length,rule.grid);
  if(rule.laps&&rule.id!=='relay')assert.equal(a.laps,rule.laps);
  if(rule.id==='endurance'||rule.id==='drift')assert.ok(Math.abs(m.time-rule.seconds)<.01);
  if(rule.id==='knockout')assert.ok(m.racers.some(o=>o.outAt!==null));
  if(rule.grid>1)assert.ok(m.racers.slice(1).every(o=>o.laps>0||o.lapDistance>30));
  if(rule.id==='ghost'){
   const rec={ver:3,course:m.r.id,vehicle:a.vehicle,time:a.t,split:a.split,frames:a.replay};
   assert.ok(e.validRecord(rec,m.r));assert.ok(e.saveRecord(rec,m.r));assert.ok(e.loadRecord(m.r,a.vehicle));
   assert.equal(e.loadRecord(m.r,5),null);
   for(const version of [1,2]){
    const old={ver:version,course:rec.course,time:rec.time,split:[rec.time*.32,rec.time*.61,rec.time],frames:version===1?rec.frames.map(x=>x.slice(0,5)):rec.frames};
    const stamp=Math.round(old.time*1e6);
    storage.set('tideglide.v1.race.'+m.r.id+'.'+stamp,JSON.stringify(old));
    if(version===1)assert.equal(e.loadRecord(m.r,0),null,'retired course ghosts must stay off the new layout');
    storage.set('tideglide.v1.race.'+m.r.id+'.coast'+(m.r.revision||3)+'.'+stamp,JSON.stringify(old));
    assert.equal(e.loadRecord(m.r,0).ver,version);
    assert.ok(e.ghostAt(e.loadRecord(m.r,0),.1));assert.equal(e.loadRecord(m.r,a.vehicle).vehicle,a.vehicle);
   }
  }
  console.log(rule.name,m.reason,m.time.toFixed(2),a.laps,'laps',e.standings(m).map(o=>Math.round(o.laps*o.r.length+o.lapDistance)).join('/'));
 }
 const m=e.makeMeet(e.courses[4],2,e.FORMATS[0]),[a,b]=m.racers;
 Object.assign(b.b,{x:a.b.x+7,y:a.b.y,z:a.b.z});
 a.item='flash';assert.ok(e.useItem(m,a));assert.ok(b.flash>0);assert.equal(a.item,null);
 b.item='shield';e.useItem(m,b);a.item='flash';e.useItem(m,a);assert.equal(b.flash,0);
 a.item='smoke';e.useItem(m,a);assert.equal(m.clouds.length,1);
 b.shield=0;Object.assign(b.b,{x:m.clouds[0].x,z:m.clouds[0].z});e.tickMeet(m,{});assert.ok(b.fog>0);
 a.item='turbo';e.useItem(m,a);assert.ok(a.turbo>2);
 checkCrossing();checkMechanisms();checkRackAndShield();checkRegionalFeatures();checkVehicles();
 console.log('Items, mechanisms, split-level crossing, scoring, ghost records and all six vehicle previews passed.');
}
module.exports={e,run,pilot,source,checkVehicles};
