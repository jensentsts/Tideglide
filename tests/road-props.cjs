const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',files.map(read).join('\n')+`
 return {courses,makeMeet,FORMATS,drivingWidth,lightPlan,roadLights,fixtureMeshes,narrowScenery,barrierIndex,syncBarriers,
 strikeRoadProp,hullContact,resolveContacts,stepRoadParts,Mesh,drawCrashScene,RaceFilmWriter,RaceFilmReader,
 foliageBlocks,joined,leafFan,STRIDE,staticShadowCasters,propShadows,FrameMesh};`)(catalog());
const meet=r=>e.makeMeet(r,0,{...e.FORMATS[0],grid:1});
let number=0;
for(const r of e.courses){
 meet(r);
 const world=r.world;
 for(const o of world.roadProps){
  assert.equal(world.railCatalog.get(o.railKey),o);
  assert.ok(o.mass>0&&o.anchorWork>0&&o.yawInv>0);
  const near=r.nearestCorridor(o.x,o.z);
  if(o.prop==='lamp')assert.ok(near.dist-o.radius>e.drivingWidth(near));
  else for(const [x,z] of o.outline){
   const p=r.nearestCorridor(x,z);
   assert.ok(p.dist>=e.drivingWidth(p)+.24);
  }
  number++;
 }
}
function face(g,o,speed,sliding=0,offset=0){
 const b=g.b;
 Object.assign(b,{x:o.x+offset,z:o.z+2.8,y:o.ground+.38,yaw:0,omega:0,speed,vz:-speed,vx:sliding,land:1});
 return {x:o.x+offset,z:o.z+.17,nx:0,nz:1};
}
function strike(r,o,speed,sliding,offset){
 const m=meet(r),g=m.racers[0],c=face(g,o,speed,sliding,offset);
 const impact=e.strikeRoadProp(g,o,c);
 return {m,g,impact,event:m.roadState.changed.get(o.railKey)};
}
const r=e.courses[7],site=e.lightPlan(r).sites.find(s=>s.kind==='shore'&&s.propKey&&!s.bridge);
const lamp=r.world.railCatalog.get(site.propKey);
const slow=strike(r,lamp,1),graze=strike(r,lamp,1,46);
assert.ok(!slow.event&&!graze.event);
const fast=strike(r,lamp,36),off=strike(r,lamp,36,0,.18);
assert.ok(fast.event.broken&&fast.event.vz<0);
assert.ok(Math.abs(fast.event.omega)<.001&&Math.abs(off.event.omega)>.1);
const stone=r.world.roadProps.find(o=>o.prop==='stone');
const rock=strike(r,stone,36);
assert.ok(rock.impact.normal>fast.impact.normal);
const ice=e.courses[9],shard=ice.world.roadProps.find(o=>o.prop==='ice');
const fractured=strike(ice,shard,36);
assert.ok(fractured.event.split&&fractured.event.up>rock.event.up);
for(const {m,event} of [fast,rock,fractured]){
 const o=m.r.world.railCatalog.get(event.id);
 const debris=t=>{const mesh=new e.Mesh();m.time=t;e.stepRoadParts(m);e.drawCrashScene(mesh,m,o,false);return mesh.data;};
 const airborne=debris(.18),grounded=debris(5);
 assert.ok(airborne.length&&grounded.length&&[...airborne,...grounded].every(Number.isFinite));
 assert.notDeepEqual(grounded,airborne);assert.deepEqual(grounded,debris(60));
 assert.ok(!m.roadState.moving.size&&m.roadState.changed.has(event.id));
}

// A real collision, a second pass through the cleared space and a replay rewind.
const m=meet(r),g=m.racers[0],writer=new e.RaceFilmWriter(m);
const view={eye:[site.x,site.y,site.z+6],f:[0,0,-1]};
const lit=race=>{
 const a=race.racers[0];
 const l=e.roadLights(race.r,a,a.b,0,view,false);
 const glow=l.halos.some(p=>p[0]===site.x&&p[2]===site.z);
 assert.equal(glow,l.near.some(p=>p.x===site.x&&p.z===site.z));
 return glow;
};
assert.ok(lit(m));
m.time=g.seaTime=.25;face(g,lamp,43);
assert.ok(e.hullContact(g.b,lamp,null,g.vehicle));
e.resolveContacts(g);assert.ok(m.roadState.changed.has(lamp.railKey));
assert.ok(!lit(m));writer.capture(m,true);
m.time=6;face(g,lamp,43);e.resolveContacts(g);
assert.equal(g.b.vz,-43);e.stepRoadParts(m);writer.capture(m,true);
assert.ok(!lit(m)&&lit(meet(r)));
const reader=new e.RaceFilmReader(writer.finish(m));
for(const [time,on] of [[4,false],[.1,true],[1,false],[.05,true]])assert.equal(lit(reader.at(time,true,true)),on);

// Software and GPU patches restore exactly the slice, including the
// emissive tags in the GPU normals, while the source arrays stay untouched.
const index=e.barrierIndex([...e.fixtureMeshes(r),e.narrowScenery(r,false)]);
const span=index.spans.get(lamp.railKey),{mesh,begin,end}=span;
const original=mesh.data.slice(begin,end);
e.syncBarriers(index,m.roadState);
assert.ok(index.copies.get(mesh).data.subarray(begin,end).every(x=>x===0));
e.syncBarriers(index,null);assert.equal(index.copies.size,0);
assert.deepEqual(mesh.data.slice(begin,end),original);
let restored;
const gl={bindBuffer(){},bufferSubData(_,offset,d){if(offset===4*(span.offset+begin))restored=d;}};
e.syncBarriers(index,m.roadState,gl);assert.ok(restored.every(x=>x===0));
e.syncBarriers(index,null,gl);assert.ok(restored.some((v,i)=>i%9>=6&&Math.abs(v)>7));
// Lower foliage detail compacts the GPU copy. A mixed town block may
// contain leaves before a lamp, in addition to earlier woodland batches.
for(const level of [0,1,2]){
 const parts=[new e.Mesh(),new e.Mesh(),new e.Mesh()];
 for(const p of parts.slice(0,2))e.leafFan(p,[4,1,2],[1,0,0],[0,2,0],0,[.3,.6,.2],2);
 for(const [i,p] of parts.entries()){
  const begin=p.data.length;
  p.tri([51+i,1,0],[54+i,2,1],[56+i,4,2],[1,0,0]);
  if(i)p.railSpans=[{id:i,begin,end:p.data.length,prop:true}];
  p.seal();
 }
 const joined=e.joined(parts),blocks=e.foliageBlocks(parts,joined,level),index=e.barrierIndex(parts,blocks,level);
 for(const [id,s] of index.spans)assert.equal(joined.data[s.offset+s.begin],51+id);
 const casts=new Set();
 e.staticShadowCasters(index,{drawArrays(_,first,count){
  for(let j=first;j<first+count;j++)casts.add(joined.data[j*e.STRIDE]);
 }},null,0,joined.data.length/e.STRIDE);
 assert.ok(casts.has(51)&&!casts.has(52)&&!casts.has(53));
}
for(const {m,g} of [fast,rock,fractured,slow]){
 const mesh=new e.Mesh();e.propShadows(mesh,g,g.b);
 assert.ok(mesh.data.length&&mesh.data.every(Number.isFinite));
 const frame=new e.FrameMesh().reset();e.propShadows(frame,g,g.b);
 assert.equal(frame.seal().data.length,mesh.data.length);
}
console.log(number+' off-lane props, normal and angular impacts, detached lights, persistent rubble and replay restoration OK');


