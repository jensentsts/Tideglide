const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+`
 return {courses,makeMeet,FORMATS,Mesh,STRIDE,polishHills,ridgeGrain,hillsideFace,rideGroundFaces,
 indexGroundFaces,freshBoat,refreshSurface,drivingWidth};`)(catalog());
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' != '+b);

// A fold in the hillside shares lighting normals. The contact plane is
// independent of those smoothed normals and of any renderer tags.
const m=new e.Mesh(),A=[0,5,0],B=[0,9,4],C=[4,7,0],D=[4,5,4];
m.tri(A,B,C,[1,0,0]);m.tri(C,B,D,[0,0,1]);m.alpine=[0,m.data.length];
const xyz=m.data.filter((_,i)=>i%e.STRIDE<3);
e.polishHills([m]);
assert.deepEqual(m.data.filter((_,i)=>i%e.STRIDE<3),xyz);
assert.equal(m.data[e.STRIDE+3],.5);
const grid=e.indexGroundFaces([m.seal()]);
for(const [x,y,z,dx,dz] of [[1,6.5,1,.5,1],[3,6.5,3,-1,-.5]]){
 const b={x,y:y+.2,z,floor:0};
 e.rideGroundFaces(b,grid,'stone');
 close(b.floor,y);close(b.floorX,dx);close(b.floorZ,dz);
}
const tile=e.ridgeGrain();assert.equal(tile.length,256*256*4);
assert.deepEqual(tile,e.ridgeGrain());
for(const channel of [0,1,2,3]){
 const samples=new Set();
 for(let i=channel;i<tile.length;i+=4)samples.add(tile[i]);
 assert.ok(samples.size>70);
}
let probes=0;
for(const [id,s] of [[11,1310],[8,820],[9,370]]){
 const r=e.courses[id],g=e.makeMeet(r,0,e.FORMATS[2]).racers[0],q=r.at(s);
 for(let i=-6;i<=6;i++)for(let j=-7;j<=7;j++){
  const x=14*(Math.floor(q.x/14)+i)+(j%2?2.5:11.5),z=14*(Math.floor(q.z/14)+j)+4.2;
  const b={},h=e.hillsideFace(r,x,z,b);
  close((e.hillsideFace(r,x+.001,z)-h)*1000,b.floorX);
  close((e.hillsideFace(r,x,z+.001)-h)*1000,b.floorZ);
  probes++;
 }
 if(id===8)continue;
 const place=(station,d)=>{
  const q=r.at(station),x=q.x-q.fz*d,z=q.z+q.fx*d;
  const top={x,z,y:Infinity,floor:-Infinity};
  e.rideGroundFaces(top,r.world.rockCells||r.world.snowCells,'roof');
  assert.ok(Number.isFinite(top.floor));
  g.progress=station;g.b=e.freshBoat(r,station,0,'main',0);
  Object.assign(g.b,{x,z,y:top.floor+.4,vy:-3});
  e.refreshSurface(g);
  close(g.b.floor,top.floor);close(g.b.floorX,top.floorX);close(g.b.floorZ,top.floorZ);
  return top;
 };
 if(id===11){
  const top=place(s,-12-e.drivingWidth(q));
  assert.ok(top.floor>e.hillsideFace(r,top.x,top.z)+10);
 }
 const tunnel=id===11?2520:s,top=place(tunnel,0);
 g.b=e.freshBoat(r,tunnel,0,'main',0);
 e.refreshSurface(g);
 assert.ok(g.b.floor+12<top.floor);
 close(g.b.floor,r.at(tunnel).h);
}
console.log(probes+' hillside triangles, independent contact normals, seeded texture, rock cuts and two tunnel decks OK');

