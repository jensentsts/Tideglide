const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+`
 return {courses,recordedCourse,FORMATS,VEHICLES,makeMeet,wrap,lookAhead,tickMeet,drivingWidth,
  hillsideFace,surfaceAt,pinePavement,pinePartner,pineForkPlot,pavementChunks,roadMesh};
`)(catalog());
let runs=0,points=0;
for(const [id,paths] of [[11,['alpineCut','switchyard','cloudGarden']],[8,['sawmill']]]){
 const r=e.courses[id],old=e.recordedCourse(id,10);
 const partner=e.pinePartner(r);
 e.makeMeet(r,0,e.FORMATS[0]);
 assert.ok(!r.world.trees.some(o=>e.pineForkPlot(r,o.x,o.z)));
 for(const key of paths){
  const b=r.topology.lines.get(key),at=d=>b.at(b.stationAtMetres(d));
  assert.ok(!old.topology.lines.has(key));
  assert.ok(r.world.cornerRails.filter(rail=>rail.line===key&&rail.mass>0).length>10,key+' outer guards');
  const chunks=e.pavementChunks(r).filter(c=>c.line===key);
  assert.ok(chunks.length>0);
  for(const chunk of chunks)for(const lite of [false,true]){
   const mesh=e.roadMesh(r,chunk,lite);
   assert.ok(mesh.data.length>0&&mesh.data.every(Number.isFinite),key+' batch');
  }
  for(const s of [b.start,b.end]){
   const main=r.at(s),q=b.at(s);
   assert.ok(Math.hypot(q.x-main.x,q.h-main.h,q.z-main.z)<.01,key+' join');
   assert.ok(Math.abs(q.grade-main.grade)<.01,key+' grade at join');
  }
  // A visitor via the other Pine course still rides this pavement.
  // The active lap graph must never award progress on a remote fork.
  const centre=at(b.length*.5),local=partner.nearest(centre.x,centre.z);
  const deck=e.pinePavement({b:centre,r:partner},local);
  assert.equal(deck.remote,id);assert.equal(deck.line,'main');
  assert.ok(Math.abs(deck.h-centre.h)<.04);
  for(let d=1;d<b.length-1;d+=2){
   const q=at(d);
   assert.equal(q.lanes,1);
   assert.ok(Math.abs((at(d+.1).h-at(d-.1).h)/.2-q.grade)<.02,key+' ramp '+d);
   for(const scale of [-.9,0,.9]){
    const v=e.drivingWidth(q)*scale,x=q.x-v*q.fz,z=q.z+v*q.fx;
    assert.ok(e.hillsideFace(r,x,z)<e.surfaceAt(r,q,x,z)-.15,key+' roadbed '+d);
    points++;
   }
  }
  // Take the turnoff from the main road using ordinary steering inputs.
  for(let vehicle=0;vehicle<e.VEHICLES.length;vehicle++){
   const meet=e.makeMeet(r,vehicle,e.FORMATS[2]),a=meet.racers[0],car=a.b;
   const s=b.start-35,q=r.at(s),speed=a.model.land;
   Object.assign(car,{x:q.x,y:q.h+.4,z:q.z,yaw:q.yaw,travel:q.yaw,speed,vx:q.fx*speed,vz:q.fz*speed,supportHeight:null});
   Object.assign(a,{progress:s,safe:s,lapDistance:s,energy:.18});
   let middle=false;
   while(a.progress<b.end+8&&meet.time<36){
    const aim=e.lookAhead(r,a.progress,8+car.speed*.57,key);
    const angle=e.wrap(Math.atan2(aim.x-car.x,car.z-aim.z)-car.yaw);
    e.tickMeet(meet,{gas:1,steer:Math.max(-1,Math.min(1,angle*2.4-car.omega*.22)),drift:Math.abs(angle)>.43});
    if(a.line===key&&Math.abs(a.progress-centre.s)<4)middle=true;
   }
   assert.ok(middle&&a.progress>=b.end+8&&a.line==='main'&&!a.penalty,key+' car '+vehicle);
   runs++;
  }
 }
}
console.log(points,'Pine roadbed probes and',runs,'vehicle passages including both merges passed.');
