const assert=require('node:assert/strict')
const {catalog,manifest,read}=require('../server/assets.cjs')
const e=new Function('TideData',manifest.engine.map(read).join('\n')+'\nreturn {courses,makeMeet,tickMeet,FORMATS,STEP,freshBoat,featurePoint,refreshSurface,recordedCourse}')(catalog())
let total=0
for(const r of e.courses){
 e.makeMeet(r,1,e.FORMATS[2])
 for(const f of r.world.ramps){
  for(let v=0;v<6;v++)for(let speed of [26,38,48]){
   const m=e.makeMeet(r,v,e.FORMATS[2]),a=m.racers[0]
   const [x,y,z]=e.featurePoint(f,-10,0,.4)
   a.progress=a.lapDistance=f.s-10
   a.b=Object.assign(e.freshBoat(r,a.progress,0,'main',v),{x,y,z,speed,yaw:f.yaw,travel:f.yaw,vx:speed*f.fx,vz:speed*f.fz})
   e.refreshSurface(a);a.prev={...a.b}
   let air=false,landed=false
   for(let i=0;i<4/e.STEP;i++){
    e.tickMeet(m,{gas:1,steer:0})
    if(a.b.flight)air=true
    else if(air){
     if(r.id===5&&f===r.world.ramps[1])assert.equal(a.b.surface,'bridge')
     if(f.jump){
      assert.equal(a.b.surface,'bridge')
      assert.ok(a.progress>=f.jump.end&&a.progress<f.jump.end+92)
      assert.equal(a.penalty,0)
      if(speed===26)assert.ok(a.lastEvent==='飞跃 +26%',r.name)
     }
     assert.equal(a.line,'main')
     assert.ok(a.lastImpact<=0)
     total++
     assert.ok(Math.abs(a.local.side)+a.model.halfWidth<a.local.w)
     landed=true;break}
   }
   assert.ok(landed,r.name+' landing '+Math.round(f.s)+', vehicle '+v+' speed '+speed)
  }
 }
}
// Six-car grid, unassisted straight launch. Do not steer through the first real bend.
for(const id of [1,3]){
 const r=e.courses[id],m=e.makeMeet(r,1,e.FORMATS[0]),a=m.racers[0]
 for(let i=0;i<6/e.STEP;i++)e.tickMeet(m,{gas:1,steer:0})
 assert.ok(a.progress>130&&a.b.speed>25&&a.offTime===0,r.name)
}
const salt=e.courses[4]
for(let s=0;s<salt.length;s++){
 const delta=salt.at(s+8).yaw-salt.at(s-8).yaw
 assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.75)
 assert.ok(salt.at(s).w>=3.85)
}
// Archived race films still need the old station map and jump placement.
const townRamp=e.courses[10].world.ramps[1]
assert.ok(townRamp.lane-4.3>1.45,'the street centre line must clear both wheels')
assert.ok(townRamp.lane+4.3<townRamp.w)
assert.equal(e.recordedCourse(10,7).features[1][2],-.48)
for(const [id,length] of [[1,2723.581],[3,2771.067],[4,3160.786],[5,3218.841]]){
 const old=e.recordedCourse(id,id===1?3:4)
 assert.ok(Math.abs(old.length-length)<.002)
 const old5=e.recordedCourse(id,5)
 assert.equal(old5.revision,5)
 assert.ok(Math.abs(old5.length-({1:2688.144,3:2750.841,4:3131.062,5:3213.681})[id])<.002)
 const sixth=e.recordedCourse(id,6)
 assert.equal(sixth.revision,6)
 assert.ok(Math.abs(sixth.length-({1:2623.892,3:2714.659,4:3083.374,5:3206.222})[id])<.002)
 const seventh=e.recordedCourse(id,7)
 assert.equal(seventh.revision,7)
 assert.ok(seventh.length<e.courses[id].length)
 assert.ok(!seventh.tour.devices&&!seventh.tour.narrows)
 const eighth=e.recordedCourse(id,8)
 assert.equal(eighth.revision,8)
 assert.equal(eighth.length,e.courses[id].length)
 assert.equal(eighth.at(45).lanes,undefined)
 const ninth=e.recordedCourse(id,9)
 assert.equal(ninth.revision,9)
 assert.equal(ninth.length,e.courses[id].length)
 assert.ok(ninth.tour.devices.every(d=>!d.side))
 assert.equal(e.recordedCourse(id,11),e.courses[id])
 assert.equal(e.recordedCourse(id,3).chicanes.length,0)
}
assert.equal(e.recordedCourse(5,4).features.filter(f=>f[0]==='ramp')[1][1],.71)
const oldSalt=e.recordedCourse(4,7)
for(let s=0;s<oldSalt.length;s++)assert.ok(oldSalt.at(s).w>11)
console.log('Launch clearance, salt-flat bends, '+total+' ramp landings and archived surveys passed.')

// All three openings sit above another live lane. Approach on the left,
// drive through below, then deliberately miss a jump at low speed.
const jumps=e.courses.flatMap(r=>r.flights.map(f=>[r,f]))
assert.equal(jumps.length,3)
for(const [r,f] of jumps){
 const upper=r.at(f.upper),lower=r.at(f.lower)
 assert.ok(Math.hypot(upper.x-lower.x,upper.z-lower.z)<1&&upper.h-lower.h>15)
 for(const route of ['left','under','short']){
  const m=e.makeMeet(r,1,e.FORMATS[2]),a=m.racers[0],under=route==='under',short=route==='short'
  const s=under?f.lower-7:f.ramp-10,p=r.at(s),d=short?f.lane:under?0:-4,speed=short?18:31
  a.progress=a.safe=a.safeDistance=a.lapDistance=s
  const b=a.b=e.freshBoat(r,s,0,'main',1)
  Object.assign(b,{x:p.x-p.fz*d,z:p.z+p.fx*d,speed,vx:p.fx*speed,vz:p.fz*speed})
  e.refreshSurface(a);a.prev={...b}
  let off=0
  for(let i=0;i<(short?1000:under?56:280);i++){
   e.tickMeet(m,{gas:short?0:1})
   if(!short){
    assert.equal(a.offTime,0);assert.equal(a.penalty,0);assert.equal(b.flight,false)
    assert.ok(Math.abs(b.y-Math.max(0,r.at(a.progress).h))<2)
   }
   if(a.offTime)off++
   if(a.penalty)break
  }
  if(short){
   assert.equal(off,599);assert.equal(a.penalty,2)
   assert.ok(a.progress<f.start&&a.progress>=s-1)
  }else assert.ok(a.progress>(under?f.lower:f.end))
 }
}
console.log('Jump rewards, through lanes, lower roads and five-second recovery passed.')
