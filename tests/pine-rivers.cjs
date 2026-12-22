const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const src=[...manifest.engine,...manifest.render].map(read).join('\n');
const e=new Function('TideData',src+`
 return {courses,makeMeet,FORMATS,drivingWidth,mountainFalls,springPoint,springSeep,cascadePoint,gorgeMeshes,gorgeFlow,
  summitChannels,summitReach,summitRoot,summitStreams,summitRapids,hillsideFace,loggingRoad,FrameMesh,STRIDE};
`)(catalog());
const lo=e.courses[8],hi=e.courses[11];
for(const r of [lo,hi])e.makeMeet(r,0,e.FORMATS[2]);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' != '+y);
const clearance=(x,y,z)=>{
 for(const road of [lo.nearestCorridor(x,z),hi.nearestCorridor(x,z),e.loggingRoad(x,z)]){
  if(road)assert.ok(road.dist-e.drivingWidth(road)>3||road.h-y>12,'water overlaps a road at '+[x,y,z]);
 }
};
let metres=0,probes=0,triangles=0;
assert.equal(e.mountainFalls.length,4);
for(const f of e.mountainFalls){
 metres+=f.length;
 assert.ok(f.rows.some(q=>q.pool&&q.width>9));
 let h=f.lip;
 for(const q of f.rows){
  assert.ok(q.h>=h);h=q.h;
  const bed=e.hillsideFace(lo,q.x,q.z);
  close(bed,e.hillsideFace(hi,q.x,q.z));
  assert.ok(q.h-bed>.55&&q.h-bed<6,'invalid depth at '+[q.x,q.z]);
  for(const u of [-1,0,1])clearance(...e.springPoint(q,u));
  probes++;
 }
 for(const u of [-1,-.4,0,.4,1]){
  const [x,y,z]=e.springSeep(f,u,3);
  assert.ok(y<=e.hillsideFace(lo,x,z),'source floats in front of its bank');
  clearance(x,y,z);
  const lip=e.cascadePoint(f,u,0),fall=e.cascadePoint(f,u,.5),toe=e.cascadePoint(f,u,1);
  e.springPoint(f.rows[0],u).forEach((x,i)=>close(x,lip[i]));
  assert.ok(lip[1]>fall[1]&&fall[1]-toe[1]>2*(lip[1]-fall[1]));
  close(toe[1],.04);close(Math.abs(toe[2]+938),21);
  for(const v of [0,.5,1])clearance(...e.cascadePoint(f,u,v));
 }
}
assert.ok(metres>600);
assert.equal(e.summitChannels.length,4);
for(const creek of e.summitChannels){
 const rows=creek.rows;
 assert.ok(rows.some((row,i)=>row[0]<70&&row[2]===rows[i+1]?.[2]&&row[3]>12),'missing headwater basin');
 let h=Infinity;
 for(let s=0;s<=rows.at(-1)[0];s+=2){
  const q=e.summitReach(creek,s);
  assert.ok(q.h<=h);h=q.h;
  assert.ok(e.summitRoot(hi,q.x,q.z,false)<q.h,'summit river dries out at '+[q.x,q.z]);
  if(s<90)assert.ok(e.summitRoot(hi,q.x,q.z,true)<q.h);
  clearance(q.x,q.h,q.z);
  probes++;
 }
}
for(const lite of [false,true]){
 for(const parts of [e.gorgeMeshes(lo,lite),e.summitStreams(hi,lite)]){
  const counts=[0,0,0];
  for(const {data:d,alpine=[]} of parts){
   assert.ok(d.every(Number.isFinite));
   for(let j=0;j<d.length;j+=3*e.STRIDE){
    const len=Math.hypot(d[j+6],d[j+7],d[j+8]);
    if(len<1.15||len>1.43)continue;
    // Stream normals are excluded from obstacle generation. Neither
    // hillside smoothing nor the alpine GPU tag should capture them.
    for(let k=0;k<alpine.length;k+=2)assert.ok(j<alpine[k]||j>=alpine[k+1]);
    counts[Math.round((len-1.20)/.09)]++;
   }
  }
  assert.ok(counts.every(n=>n>250),'missing pond, current or falling stream');
 }
 for(const [x,z,high] of [[649,-938,false],[1150,-938,false],[420,-2790,true],[471,-1960,true]]){
  const frame=t=>{
   const m=new e.FrameMesh().reset();
   if(high)e.summitRapids(m,hi,{x,z},t,lite);else e.gorgeFlow(m,{x,z},t,lite);
   return m.seal().data;
  };
  const first=frame(10),second=frame(10.34);
  assert.ok(first.length>0&&first.every(Number.isFinite));
  assert.notDeepEqual(first,second);
  triangles=Math.max(triangles,first.length/(3*e.STRIDE));
 }
 const far=new e.FrameMesh().reset();
 e.gorgeFlow(far,{x:0,z:0},.3,lite);
 assert.equal(far.seal().data.length,0);
}
assert.ok(triangles<1500);
console.log(metres.toFixed(1)+' m of foothill streams, '+probes+' riverbed and road stations, both detail levels, '+triangles+' peak moving triangles sampled.');
