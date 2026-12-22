const assert=require('node:assert/strict');
const {read,manifest,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+
 ';return {courses,VEHICLES,makeMeet,tickMeet,FORMATS,freshBoat,refreshSurface,drivingWidth,lanePitch,landingRoll,shoulderLoad,lockGap,lockCenter}')(catalog());

const seen=new Set();
function survey(q){
 if(!q.lanes)return;
 assert.ok(Math.abs(q.w*2-e.lanePitch*q.lanes)<1e-6);
 if(!q.merge){assert.ok(Number.isInteger(q.lanes));seen.add(q.lanes);}
 else{
  const m=q.merge;
  assert.ok(q.s>=m.start&&q.s<=m.end&&m.end-m.start>=70);
  assert.equal(Math.abs(m.from-m.to),m.left+m.right);
  assert.equal(m.keep,Math.min(m.from,m.to));
 }
}
let pavement=0,single=0;
for(const r of e.courses){
 e.makeMeet(r,1,e.FORMATS[2]);
 for(const f of r.world.features.filter(f=>f.kind==='lock')){
  const gap=e.lockGap(f);
  assert.ok(gap>Math.max(...e.VEHICLES.map(v=>v.halfWidth)));
  for(let t=0;t<8;t+=.125)assert.ok(Math.abs(e.lockCenter(f,t))+gap<f.w);
 }
 for(let s=0;s<r.length;s+=2){
  const q=r.at(s);survey(q);
  if(q.lanes)pavement+=2;
  if(q.lanes===1&&!q.merge){single+=2;assert.ok(e.drivingWidth(q)<4);}
 }
 for(const fork of r.topology.branches)for(let s=fork.start;s<fork.end;s+=2)survey(fork.at(s));
}
assert.deepEqual([...seen].sort(),[1,2,3,4,5,6]);
assert.ok(single>pavement*.09,'Keep sustained single-lane roads outside the optional shortcuts.');

function approach(r,vehicle,s,lane,speed,tilt=0){
 const m=e.makeMeet(r,vehicle,e.FORMATS[2]),a=m.racers[0],b=a.b=e.freshBoat(r,s,0,'main',vehicle);
 const q=r.at(s),yaw=q.yaw+tilt;
 Object.assign(b,{x:q.x-q.fz*lane,z:q.z+q.fx*lane,y:b.y+q.bank*lane,yaw,travel:yaw,vx:Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,speed});
 Object.assign(a,{progress:s,safe:s,lapDistance:s,prev:{...b}});
 e.refreshSurface(a);
 return m;
}
// Drive into an actual banked guardrail. Cross several post / segment seams.
function drive(vehicle,tilt){
 const r=e.courses[3],s=409,lane=e.drivingWidth(r.at(s))-(tilt<.2?2.72:5);
 const m=approach(r,vehicle,s,lane,44,tilt),a=m.racers[0],b=a.b;
 let last=null,events=0,first=0;
 for(let i=0;i<(tilt>1?360:90);i++){
  const before=b.speed;
  e.tickMeet(m,{gas:1,steer:tilt<.2?.20:tilt>1&&i>90&&i<210?-1:0});
  const h=a.hitSpot;
  if(!h||h===last)continue;
  if(!last){
   assert.equal(h.kind,'rail');
   first=b.speed;
   if(tilt<.2){
    assert.ok(h.scrape&&first>before*.97);
    assert.ok(Math.abs(h.vx*h.nx+h.vz*h.nz)<1e-5);
   }else{
    assert.ok(!h.scrape&&a.lastImpact>0);
    if(tilt>1)assert.ok(b.vx*h.nx+b.vz*h.nz>5);
   }
  }
  events++;last=h;
 }
 assert.ok(events>0&&!b.tumbling&&a.penalty===0);
 if(tilt<.2)assert.ok(events>=3&&a.lastImpact<0&&b.speed>32);
 if(tilt>1)assert.ok(b.speed>20&&a.progress>s+12,'steer off the wall under throttle');
 return first;
}
for(let vehicle=0;vehicle<e.VEHICLES.length;vehicle++){
 const [brush,angle,front]=[.12,.68,1.35].map(t=>drive(vehicle,t));
 assert.ok(brush>angle+9&&angle>front+8);
 const r=e.courses[8],s=330,edge=e.drivingWidth(r.at(s));
 const a=approach(r,vehicle,s,0,32).racers[0];
 assert.equal(Math.abs(e.shoulderLoad(a)),0);
 for(const sign of [-1,1]){
  const outer=approach(r,vehicle,s,sign*(edge-.48),32).racers[0];
  assert.ok(e.shoulderLoad(outer)*sign>.46);
 }
 const b=a.b;
 Object.assign(b,{yaw:0,roll:0,vx:0,vz:-32});
 e.landingRoll(a,1,0,7);assert.equal(b.vz,-32);
 b.vx=8;e.landingRoll(a,1,0,7);
 assert.ok(b.vx<7.8&&b.vx>0&&!b.tumbling);assert.equal(b.vz,-32);
}
// Follow the physical verge down and back up at the mountain pinch.
// Previously, crossing 1.9 m of gravel could put the car under the road
// as far as the next bridge, even when it was back on the centre line.
for(const sign of [-1,1]){
 const r=e.courses[11],s=2998,q=r.at(s),edge=e.drivingWidth(q);
 const a=approach(r,2,s,0,24).racers[0],b=a.b;
 let lowest=0;
 for(let i=0;i<=180;i++){
  const offset=sign*(edge+3.4)*(1-Math.abs(i-90)/90);
  b.x=q.x-q.fz*offset;b.z=q.z+q.fx*offset;
  const n=e.refreshSurface(a),deck=n.h+n.bank*n.side;
  if(Math.abs(offset)<edge-.15)assert.equal(b.surface,'asphalt');
  assert.ok(Math.abs(b.y-.4-b.floor)<.16,'step in mountain shoulder');
  lowest=Math.max(lowest,deck-b.floor);
  b.y=b.supportHeight=b.floor+.4;
 }
 assert.ok(lowest>.85&&lowest<1.3);
}
console.log('Fixed lane pitch, merge tapers, kerbs, mountain re-entry, landings and 18 live bridge strikes passed.');
