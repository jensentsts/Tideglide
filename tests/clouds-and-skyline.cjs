const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const source=[...manifest.engine,...manifest.render].map(read).join('\n');
const e=new Function('TideData',source+`
return {courses,pineClouds,cloudEast,cloudBase,cloudSouth,cloudDensity,softClouds,smokePuffs,
 distantLandmarks,summitSkyline,CameraTriangleGrid,STRIDE};`)(catalog());
const low=e.courses[8],high=e.courses[11];

function driverAt(s){
 const q=high.at(s);
 return {x:q.x,y:q.h+1,z:q.z};
}
// A replay seek and a trip to the sister course must encounter the same
// drifting banks. The lower bends enter and exit several layers while
// the summit road, exposed jump and open plain stay above or below them.
for(const t of [0,12,30,90,145]){
 for(const bank of e.pineClouds){
  const p={x:e.cloudEast(bank,t),y:e.cloudBase(bank,t),z:e.cloudSouth(bank,t)};
  assert.equal(e.cloudDensity(high,p,t),bank[6]);
  assert.equal(e.cloudDensity(low,p,t),bank[6]);
  assert.equal(e.cloudDensity(e.courses[0],p,t),0);
  assert.equal(e.cloudDensity(high,{...p,y:0},t),0);
  assert.equal(e.cloudDensity(high,{...p,z:0},t),0);
  assert.equal(e.cloudDensity(high,{...p,y:300},t),0);
 }
 for(const s of [760,1200,6055,6900,7290])
  assert.ok(e.cloudDensity(high,driverAt(s),t)>.45,`missing lower bank at ${s} m`);
 for(const s of [200,1645,3600,4100,5725,6400,7990])
  assert.equal(e.cloudDensity(high,driverAt(s),t),0,`obscured view at ${s} m`);
 let distance=0,sections=0,previous=false;
 for(let s=0;s<high.length;s+=5){
  const p=driverAt(s),density=e.cloudDensity(high,p,t),inCloud=density>.1;
  if(p.y>300)assert.equal(density,0);
  if(inCloud)distance+=5;
  if(inCloud&&!previous)sections++;
  previous=inCloud;
 }
 assert.ok(distance>1050&&distance<2100&&sections>=5,`cloud cover ${distance} m at ${t}s`);
}
// The old 356 m sample lies in the clear now. Verify movement at the
// trailing edge of the first cloud on the eastern climb instead.
const lee=driverAt(872);
assert.ok(Math.abs(e.cloudDensity(high,lee,0)-e.cloudDensity(high,lee,30))>.1);
const lookout={pine:true,eye:[775,574,-2540],f:[0,-.35,.937],airDensity:.2};
const deck=[],diagram=[];
e.softClouds(deck,lookout,12);
e.softClouds(diagram,{...lookout,overview:true},12);
assert.ok(deck.some(p=>p[4]>.35),'free camera should reveal low clouds from above');
assert.ok(deck.every(p=>p[1]<295&&p[2]<-1150));
assert.equal(diagram.length,0);

for(const lite of [true,false]){
 const valley=e.distantLandmarks(low,lite),summit=e.distantLandmarks(high,lite);
 assert.equal(valley.length,summit.length);
 let north=-Infinity,south=-Infinity,count=0;
 for(const [i,m] of valley.entries()){
  assert.deepEqual(m.data,summit[i].data);
  assert.ok(m.silhouette);
  count+=m.data.length/(3*e.STRIDE);
  for(let j=0;j<m.data.length;j+=e.STRIDE){
   const h=m.data[j+1],z=m.data[j+2];
   if(z>=-1092)south=Math.max(south,h);
   else north=Math.max(north,h);
  }
 }
 assert.ok(north>1000&&south<100,`skyline N ${north} S ${south}`);
 assert.ok(count<(lite?8000:18000),`backdrop budget ${count} triangles`);
 const grid=new e.CameraTriangleGrid(valley);
 assert.equal(grid.ranges,0);
 assert.equal(grid.cells.size,0);
 assert.equal(grid.large.length,0);
}
for(const part of e.summitSkyline()){
 const d=part.data;
 for(let j=0;j<d.length;j+=e.STRIDE)if(d[j+2]>=-1092)assert.ok(d[j+1]<100,'no raised side wing at the plains');
}

const camera={eye:[0,0,0],f:[0,0,-1],rt:[1,0,0],tx:1};
function smoke(z,age){
 const out=[];
 e.smokePuffs(out,{x:0,y:0,z,age,owner:1},camera);
 return out;
}
const near=smoke(-10,1);
assert.deepEqual(near,smoke(-10,1));
assert.notDeepEqual(near,smoke(-10,2));
assert.ok(near.every(p=>p.flat().every(Number.isFinite)&&p[3]>0&&p[4]>0&&p[4]<=1));
assert.ok(near.length>smoke(-146,1).length);
assert.equal(smoke(-240,1).length+smoke(60,1).length,0);
console.log('Pine cloud cover, open plains, camera filtering and smoke checks passed.');
