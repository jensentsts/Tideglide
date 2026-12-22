const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const names='courses,makeMeet,FORMATS,resolveContacts,Mesh,box,CameraTriangleGrid,venueMeshes,venueMotion,uploadLandscape,barrierIndex,syncBarriers,drawCrashScene,STRIDE';
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+'\nreturn {'+names+'};')(catalog());
const r=e.courses[11],m=e.makeMeet(r,3,e.FORMATS[2]),g=m.racers[0],b=g.b;
const o=r.world.signs.find(s=>s.style==='fork');
assert.ok(o);
const index=e.barrierIndex(r.world.signMeshes);
assert.ok(index.spans.has(o.railKey));
Object.assign(b,{x:o.x-o.fx*2.58,z:o.z-o.fz*2.58,y:o.ground+.39,land:1,
 yaw:Math.atan2(o.fx,-o.fz),vx:o.fx*34,vz:o.fz*34,speed:34,omega:0});
e.resolveContacts(g);
assert.ok(m.roadState.changed.get(o.railKey)?.broken,'a fork sign must break away');
e.syncBarriers(index,m.roadState);
const span=index.spans.get(o.railKey);
const cut=index.copies.get(span.mesh);
assert.ok(cut.data.subarray(span.begin,span.end).every(x=>x===0));
assert.ok(span.mesh.data.subarray(span.begin,span.end).some(x=>x!==0));
m.time=.2;
const debris=new e.Mesh();
e.drawCrashScene(debris,m,o,false);
assert.equal(debris.data.length,span.end-span.begin);
assert.ok(debris.data.every(Number.isFinite));
for(let i=0;i<debris.data.length;i+=e.STRIDE){
 for(let j=3;j<6;j++)assert.equal(debris.data[i+j],span.mesh.data[span.begin+i+j]);
}
e.syncBarriers(index,null);
assert.equal(index.copies.size,0);

// A new, unmarked mesh participates immediately. Keep the upper deck
// clear and leave explicitly surveyed objects to their own colliders.
Object.assign(b,{x:0,z:2.7,y:.4,yaw:0});
function sample(y,tags={}){
 const mesh=new e.Mesh();
 e.box(mesh,0,y,0,.35,3,.35,[.3,.3,.3]);
 const grid=new e.CameraTriangleGrid([Object.assign(mesh.seal(),tags)]);
 return grid.contact(g,null);
}
assert.ok(sample(0)?.depth>.05);
assert.equal(sample(5),null);
assert.equal(sample(0,{collision:'chart'}),null);
assert.equal(sample(0,{groundEnd:270}),null);
assert.equal(sample(0,{botany:[0,0,54,0,108,0,162,0,216,0]}),null);

const active=e.venueMeshes(r,true,true),vacant=e.venueMeshes(r,true,false);
const count=parts=>parts.reduce((s,p)=>s+p.data.length,0);
assert.ok(active.length>1&&active.length===vacant.length&&count(active)>count(vacant));
const point=r.world.venues.find(s=>s.role!=='judge');
function crowd(course,freeRoam){
 const mesh=new e.Mesh();
 e.venueMotion(mesh,r,{b:point,meet:{r:course,rule:{freeRoam}}},2,true);
 return mesh.data.length;
}
assert.ok(crowd(r,false)>crowd(r,true));
assert.equal(crowd(e.courses[8],false),crowd(r,true));

// Two upload pages, a cullable tree, and a destructible panel on the
// second page. Rewind must put the panel back at its packed GPU offset.
const part=code=>({data:new Float32Array(12000*3*e.STRIDE).fill(code)});
const first=part(1),second=part(2),third=part(3);
first.botany=[0,32];third.railSpans=[{id:'post',begin:27,end:81}];
let buffer;
const gl={bindBuffer(){},bufferData(t,size){buffer=new Float32Array(size/4);},
 bufferSubData(t,offset,data){buffer.set(data,offset/4);}};
for(const level of [0,2]){
 const parts=[first,second,third],{blocks,count}=e.uploadLandscape(gl,null,parts,level);
 assert.equal(count*e.STRIDE,buffer.length);
 assert.equal(blocks[0].count,36000-(level<2?6:0));
 for(let i=1;i<3;i++){
  const offset=blocks[i].first*e.STRIDE;
  assert.equal(buffer[offset-1],i);
  assert.equal(buffer[offset],i+1);
 }
 const idx=e.barrierIndex(parts,blocks,level),p=blocks[2].first*e.STRIDE+27;
 e.syncBarriers(idx,{changed:new Map([['post',{}]]),version:1},gl,null);
 assert.deepEqual([buffer[p-1],buffer[p],buffer[p+53],buffer[p+54]],[3,0,0,3]);
 e.syncBarriers(idx,null,gl,null);
 assert.equal(buffer[p],3);
 assert.ok(first.data.every(v=>v===1));
}
console.log('Fork sign, solid scenery, spectator occupancy and paged landscape upload checked.');
