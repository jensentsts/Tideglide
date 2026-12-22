const assert=require('node:assert/strict');
const {manifest,catalog,read}=require('../server/assets.cjs');
const all=manifest.engine.concat(manifest.render);
const src=all.map(read).join('\n');
const e=new Function('TideData',src+'\nreturn {makeMeet,FORMATS,courses,refreshSurface,tickMeet,drivingWidth,environment,bindCameraWorld,cameraIndex,harborPlan,townPaving};;')(catalog());

const r=e.courses[10],rule={...e.FORMATS[2],grid:1};
e.makeMeet(r,4,rule);
const {houses,facilities}=r.world;
for(const type of ['clinic','police','primary','secondary'])assert.equal(houses.filter(b=>b.civic===type).length,1);
for(const shop of ['noodles','florist','grocer'])assert.ok(houses.some(b=>b.trade===shop));
assert.ok(facilities.some(f=>f.kind==='pavilion'));
for(const course of [e.courses[2],e.courses[6]]){
 e.makeMeet(course,0,rule);
 const lots=e.harborPlan(course,course.world);
 for(const [site,lot] of lots)assert.equal(lot.floe,!lot.pier&&!site.hero);
}
// From the planters across from the service bay, with automatic scene
// collisions bound, drive to the street using only the selected pedal.
function approach(s,out,id,angle=0,reverse=false){
 const m=e.makeMeet(r,id,rule),a=m.racers[0],b=a.b,q=r.at(s),d=-e.drivingWidth(q)-out;
 const yaw=q.yaw+Math.PI/2+angle+(reverse?Math.PI:0);
 Object.assign(a,{progress:s,safe:s,safeDistance:s,lapDistance:s,line:'main'});
 Object.assign(b,{x:q.x-q.fz*d,z:q.z+q.fx*d,y:q.h+1,land:1,yaw,reverse,travel:yaw,vx:0,vz:0,speed:0,supportHeight:null});
 a.local=e.refreshSurface(a);b.y=b.floor+.40;b.supportHeight=b.y;a.prev={...b};return a;
}
for(const lite of [true,false]){
 const parts=e.environment(r,lite);
 e.bindCameraWorld(r.world,parts);
 const grid=e.cameraIndex(r.world);
 assert.ok(grid.contact(approach(3128,5.9,4),null),'the planter itself must remain solid');
 for(const [s,out,angle] of [[3104,6.6,-.27],[3114,5.9,0]]){
  for(const id of [0,1,2,3,4,5])for(const reverse of [false,true]){
   const a=approach(s,out,id,angle,reverse),b=a.b;
   const early=id===4&&!reverse;
   for(let i=0;i<(early?120:300)&&a.local.dist>e.drivingWidth(a.local)-.4;i++){
    const y=b.y;e.tickMeet(a.meet,reverse?{reverse:1}:{gas:1});
    assert.ok(!b.flight&&Math.abs(b.y-y)<.14);
   }
   assert.ok(!a.penalty&&a.local.dist<=e.drivingWidth(a.local)-.4,[lite,s,id,reverse].join('/'));
  }
 }
 e.bindCameraWorld(r.world,null);
}
console.log('Both graphics paths, 48 town re-entries, solid planters, civic blocks and two polar ports passed.');
