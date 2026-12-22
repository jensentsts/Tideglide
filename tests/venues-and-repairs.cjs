const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const source=manifest.engine.map(read).join('\n');
const e=new Function('TideData',source+`
return {courses,VEHICLES,FORMATS,STEP,wrap,Mesh,venueMeshes,venueMotion,
 makeMeet,tickMeet,freshBoat,refreshSurface,repairBay,servicePoint,serviceCar};`)(catalog());
// Add --fleet to exercise every model at two service speeds and one
// faster approach that needs braking before it reaches the gantry.
const fleet=process.argv.includes('--fleet');
let passes=0;
for(const r of e.courses){
 const bay=e.repairBay(r),solo={...e.FORMATS[2],grid:1};
 const first=e.makeMeet(r,0,solo),sites=r.world.venues;
 assert.deepEqual(sites.map(v=>v.role),['grid','judge','turn'],r.name);
 assert.equal(bay.water,r.id<8&&r.id!==6,r.name);
 for(const lite of [true,false]){
  const parts=e.venueMeshes(r,lite);
  assert.equal(parts.length,sites.length+1);
  for(const m of parts)assert.ok(m.data.length>0&&m.data.every(Number.isFinite),r.name);
  for(const b of [...sites,bay,r.world.airCrew].filter(Boolean)){
   const pose=t=>{
    const mesh=new e.Mesh();
    e.venueMotion(mesh,r,{b},t,lite);
    assert.ok(mesh.data.length>0&&mesh.data.every(Number.isFinite),r.name);
    return mesh.data;
   };
   assert.notDeepEqual(pose(1),pose(1.3),r.name+' frozen scenery');
  }
 }

 // Drive a damaged car from the racing line through both tapers. Commands
 // steer towards a point seven metres ahead, never snapping the car to it.
 for(const vehicle of fleet?e.VEHICLES.keys():[0])for(const speed of fleet?[9.4,12.1,19.6]:[10.6]){
  const m=fleet?e.makeMeet(r,vehicle,solo):first,g=m.racers[0],s=bay.start-18;
  const name=r.name+' #'+vehicle+' '+speed+' m/s',q=r.at(s);
  const target=u=>{
   const lane=Math.min(1,Math.max(0,(bay.run-Math.abs(u)-1)/(bay.run-17)));
   return e.servicePoint(r,bay,u,-5.4+lane*11.8,bay.water?0:.4);
  };
  const [x,y,z]=target(s-bay.s);
  g.progress=g.lapDistance=g.safe=g.safeDistance=s;
  g.b=e.freshBoat(r,s,0,'main',vehicle);
  Object.assign(g.b,{x,y,z,vx:q.fx*speed,vz:q.fz*speed,speed,dent:[1,.8,.6,.4,.1]});
  g.local=e.refreshSurface(g);g.prev={...g.b};g.bot=false;
  let entered=false,exited=false;
  for(let i=0;i<30/e.STEP;i++){
   const b=g.b,u=g.local.s-bay.s,[tx,,tz]=target(u+7);
   const steer=e.wrap(Math.atan2(tx-b.x,b.z-tz)-b.yaw)*2.72-.165*b.omega;
   const cruise=speed>14?Math.min(speed,10+Math.max(0,Math.abs(u)-18)*.38):speed;
   const gas=Math.max(0,Math.min(1,.16+(cruise-b.speed)*.13));
   const brake=Math.min(.52,Math.max(0,(b.speed-cruise-.75)*.17));
   assert.notEqual(e.tickMeet(m,{steer,gas,brake}),'impact',name);
   assert.equal(g.offTime,0,name);
   if(g.repairing&&!entered){
    entered=true;
    assert.ok(g.local.bay&&b.speed<=14&&!b.flight,name);
    const copy={...g,b:{...b,speed:20}};
    e.serviceCar(copy,e.STEP);
    assert.equal(copy.repairing,false,name);
    const mesh=new e.Mesh();
    e.venueMotion(mesh,r,g,g.seaTime,false);
    assert.ok(mesh.data.length>0&&mesh.data.every(Number.isFinite),name);
   }
   if(u>bay.run+13){exited=true;break;}
  }
  assert.ok(entered&&exited&&!g.b.dent&&!g.local.bay,name+' incomplete repair or exit');
  passes++;
 }
}
console.log(`Checked race venues on ${e.courses.length} courses and ${passes} repair runs.`);
