const assert=require('node:assert/strict');
const {read,manifest,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+
 ';return {courses,makeMeet,tickMeet,FORMATS,freshBoat,refreshSurface,wrap,STEP,VEHICLES}')(catalog());
function audit(e,id){
 const summary={total:0,flat:0,released:0,braked:0,timed:0,missed:[]};
 for(const r of e.courses){
 for(const corner of r.corners.filter(c=>c.radius<=34&&Math.abs(c.angle)>1.17)){
  // Start at the same distance and speed for each approach. Steering
  // only uses left, right and neutral keys and is sampled every 14 ticks.
  const s=corner.start-48,entry=r.at(s);
  function drive(mode,turnIn=.31,lane=0){
   const m=e.makeMeet(r,id,e.FORMATS[2]),a=m.racers[0],b=a.b=e.freshBoat(r,s,0,'main',id);
   const speed=(entry.kind==='water'?a.model.water:a.model.land)*1.46;
   Object.assign(b,{vx:entry.fx*speed,vz:entry.fz*speed,speed});
   a.safe=a.progress=a.lapDistance=a.safeDistance=s;a.energy=1;a.prev={...b};e.refreshSurface(a);
   let key;
   for(let frame=0;frame<10/e.STEP;frame++){
    if(frame%14===0){
     const q=r.at(a.progress+5+b.speed*turnIn);
     const angle=e.wrap(Math.atan2(q.x-q.fz*lane*q.w-b.x,b.z-q.z-q.fx*lane*q.w)-b.yaw);
     const brake=mode>1&&a.progress<corner.end-13?Math.max(0,Math.min(.95,(b.speed-(mode===2?24:mode===3?17:12))/7)):0;
     const steering=angle*2.45-b.omega*.21;
     key={steer:Math.abs(steering)>.24?Math.sign(steering):0,gas:brake>.2?.1:1,brake,boost:mode===0,drift:mode>0&&Math.abs(angle)>.25};
    }
    e.tickMeet(m,key);
    if(a.lastImpact>0||a.offTime>0||a.penalty)return false;
    if(a.progress>=corner.end+23)return true;
   }
   return false;
  }
  summary.total++;
  // Compare holding boost against lifting, drifting, braking or taking
  // a different line around a moving boom. Contact and excursions fail.
  if(drive(0))summary.flat++;

  if(drive(1,.43))summary.released++;
  else if(drive(2,.43))summary.braked++;
  else if(drive(3,.42)||drive(2,.52)||drive(4,.50)||drive(1,.65)||drive(2,.32)
   ||[-.35,.35].some(lane=>drive(2,.45,lane))
   ||[-.5,.5].some(lane=>drive(2,.38,lane)))summary.timed++;
  else summary.missed.push([r.id,Math.round(corner.s)]);
 }
 }
 return summary;
}

let total=0,flat=0;
for(let id=0;id<e.VEHICLES.length;id++){
 const result=audit(e,id);
 console.log(e.VEHICLES[id].name,result);
 assert.ok(result.total>=100);
 assert.ok(result.flat<result.total/2,'Holding boost should overshoot tight corners');
 assert.deepEqual(result.missed,[],'No clean line found for '+e.VEHICLES[id].name);
 total+=result.total;flat+=result.flat;
}
console.log(total+' technical corner / car pairs cleared. Holding boost cleared '+flat+'.');
