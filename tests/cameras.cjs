const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+
 '\nreturn {Mesh,CameraTriangleGrid,cameraSlide,cameraIndex,bindCameraWorld,placeRaceCamera,courses,environment,makeMeet,FORMATS,shot,surfaceAt,waterHeight,restHeight};')(catalog());
const wall=new e.Mesh();
wall.quad([1,0,-5],[1,4,-5],[1,4,5],[1,0,5],[1,1,1]);
const grid=new e.CameraTriangleGrid([wall.seal()]);
const hit=grid.sweep([0,2,0],[3,2,0],.35);
assert.ok(Math.abs(hit.t-.65/3)<1e-5&&hit.n[0]<-.999);
assert.ok(grid.sweep([0,4.2,0],[3,4.2,0],.35).t<1,'rounded top edge');
assert.equal(grid.sweep([0,4.4,0],[3,4.4,0],.35).t,1);
assert.equal(grid.sweep([2,2,0],[4,2,0],.35).t,1);
const slide=e.cameraSlide(grid,[0,2,0],[3,2,3],.35);
assert.ok(slide[0]<.66&&slide[0]>.60&&slide[2]>2.9,'camera slides along wall');
const testCourse={landOnly:true,world:{}},mount={clear:1},body={land:1};
e.bindCameraWorld(testCourse.world,[wall]);
let camera=e.placeRaceCamera(testCourse,body,{},[0,2,0],[5,2,0],[0,0,1],1/60,mount);
assert.ok(camera[0]<.70&&mount.clear<.2,'boom pulls in before wall');
const short=mount.clear;
camera=e.placeRaceCamera(testCourse,body,{},[0,2,-7],[0,2,-12],[1,0,0],1/60,mount);
assert.ok(mount.clear>short&&mount.clear<.5,'boom releases progressively');
let frames=0,blocked=0;
function drive(r,line,from,to,lateral){
 const m=e.makeMeet(r,1,e.FORMATS[0]),a=m.racers[0],b=a.b,cs={},grid=e.cameraIndex(r.world);let last;
 for(let s=from;s<to;s+=1.15){
  const q=r.at(s,line),off=lateral*q.w,bx=q.x-q.fz*off,bz=q.z+q.fx*off,t=s/34;
  const dry=q.kind!=='water'&&q.h>.6,y=dry?e.surfaceAt(r,q,bx,bz)+.40:e.waterHeight(bx,bz,t,r.id)+e.restHeight;
  Object.assign(b,{x:bx,z:bz,y,yaw:q.yaw,travel:q.yaw,speed:34,vx:q.fx*34,vz:q.fz*34,floor:dry?y-.4:-2,land:dry?1:0});
  a.progress=q.s;a.line=q.line;a.seaTime=t;
  const eye=e.shot(r,b,'race',t,1/30,1280,720,cs,a).cam.eye,pivot=[bx,y+1.25,bz];
  assert.ok(eye.every(Number.isFinite));
  assert.ok(grid.sweep(pivot,eye,.21).t>.999,r.name+' blocked view at '+s.toFixed(1)+' '+line);
  if(last)assert.ok(Math.hypot(...eye.map((n,i)=>n-last[i]))<7.5,r.name+' camera snapped at '+s);
  if(cs.clear<.93)blocked++;frames++;last=eye;
 }
}
for(const id of [3,6,9,10]){
 const r=e.courses[id];e.makeMeet(r,0,e.FORMATS[0]);e.bindCameraWorld(r.world,e.environment(r,true));
 if(id===3){
  const {lower,upper}=r.topology.crossings[0];
  const below=r.at(lower.s,lower.line),above=r.at(upper.s,upper.line);
  assert.ok(e.cameraIndex(r.world).sweep([below.x,below.h+2,below.z],[below.x,above.h+4,below.z],.32).t<1,'bridge underside');
  for(const q of [lower,upper])drive(r,q.line,q.s-44,q.s+55,.17);
 }
 for(const [start,end] of r.caves||[])for(const side of [0,.68,-.68])drive(r,'main',start-26,end+32,side);
 if(r.district){
  for(const b of r.topology.branches)drive(r,b.id,b.start+2,b.end-2,.25);
  const h=r.world.houses.find(h=>h.alley),y=h.base+h.h*.51,n=[-h.fz,0,h.fx];
  const outside=[h.x+n[0]*(h.depth+3),y,h.z+n[2]*(h.depth+3)],inside=[h.x,y,h.z];
  assert.ok(e.cameraIndex(r.world).sweep(outside,inside,.34).t<1,'actual alley facade');
 }
}
console.log(frames+' live chase frames across both bridge decks, ice portals, tunnels and all town forks; '+blocked+' obstructed boom samples.');
