const assert=require('node:assert/strict');
const {read,manifest,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+
 '\nreturn {courses,STRIDE,terrainHeight,hillsideFace,drivingWidth,pavementChunks,pavementSteps,pavedPoint,roadVerge,roadMesh,wrap,glacierMass,shoreBreak};')(catalog());

// Intersect the emitted triangles rather than checking only the analytic
// profile. Height limits select one deck at a crossing.
function heightProbe(parts){
 const cells=new Map(),v=e.STRIDE,key=(i,j)=>i*65536+j;
 for(const {data:d} of parts)for(let i=0;i<d.length;i+=v*3){
  const x=d[i],y=d[i+1],z=d[i+2],a=d[i+v]-x,b=d[i+v+2]-z,c=d[i+2*v]-x,f=d[i+2*v+2]-z;
  const det=a*f-b*c;
  if(Math.abs(det)<1e-7)continue;
  const face={x,y,z,a,b,c,f,det,h:d[i+v+1]-y,k:d[i+2*v+1]-y};
  for(let u=Math.floor((x+Math.min(0,a,c))/12);u<=Math.floor((x+Math.max(0,a,c))/12);u++)
   for(let t=Math.floor((z+Math.min(0,b,f))/12);t<=Math.floor((z+Math.max(0,b,f))/12);t++){
    const id=key(u,t);if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push(face);
   }
 }
 return (x,z,limit)=>{
  let best=-Infinity;
  for(const tri of cells.get(key(Math.floor(x/12),Math.floor(z/12)))||[]){
   const dx=x-tri.x,dz=z-tri.z;
   const u=(dx*tri.f-dz*tri.c)/tri.det,w=(dz*tri.a-dx*tri.b)/tri.det;
   if(u<-.00001||w<-.00001||u+w>1.00001)continue;
   const h=tri.y+tri.h*u+tri.k*w;
   if(h<=limit)best=Math.max(best,h);
  }
  return best;
 };
}
let checks=0,skirts=0,portals=0;
for(const lite of [false,true]){
 for(const r of e.courses.filter(r=>r.coastal)){
  for(const chunk of e.pavementChunks(r)){
   if(chunk.line||chunk.kind==='bridge'||chunk.kind==='dock')continue;
   for(const s of [chunk.start,chunk.end]){
    const q=r.at(s);
    if(q.h<2||!e.shoreBreak(r,{q,s}))continue;
    // The centre of an exposed abutment used to be open down to sea level.
    const {data}=e.roadMesh(r,chunk,lite),v=e.STRIDE;
    let closed=false;
    for(let i=0;i<data.length&&!closed;i+=v*3){
     const p=[i,i+v,i+v*2];
     if(!p.every(j=>Math.abs((data[j]-q.x)*q.fx+(data[j+2]-q.z)*q.fz)<.002))continue;
     const side=p.map(j=>-(data[j]-q.x)*q.fz+(data[j+2]-q.z)*q.fx);
     if(Math.min(...side)<-1&&Math.max(...side)>1&&p.some(j=>data[j+1]<.05))closed=true;
    }
    assert.ok(closed,r.name+' open abutment at '+s);
    portals++;
   }
  }
 }
 for(const id of [8,9,11]){
  const r=e.courses[id],verge=e.roadVerge(r);
  for(const run of e.pavementChunks(r)){
   if(run.line||run.gorge||run.kind==='bridge')continue;
   const mesh=e.roadMesh(r,run,lite),n=e.pavementSteps(r,run,lite);
   // At each gravel or snow toe there must be a side face descending
   // from the exact outer vertex. Check both sides of every batch seam.
   const sides=new Set(),v=e.STRIDE,tag=(x,y,z)=>[x,y,z].map(Math.fround).join(',');
   for(let i=0;i<mesh.data.length;i+=v*3){
    const data=mesh.data;
    for(const [j,k] of [[i,i+v],[i+v,i+v*2],[i+v*2,i]]){
     if(data[j]===data[k]&&data[j+2]===data[k+2]&&Math.abs(data[j+1]-data[k+1])>.45)
      sides.add(tag(data[j],Math.max(data[j+1],data[k+1]),data[j+2]));
    }
   }
   for(let j=0;j<=n;j++){
    const s=run.start+(run.end-run.start)*(j/n),q=r.at(s);
    const bend=e.wrap(r.at(s+1).yaw-r.at(s-1).yaw)/2;
    for(const sign of [-1,1]){
     const p=e.pavedPoint(r,q,sign*(e.drivingWidth(q)+verge.reach),bend,-verge.drop);
     // The shoulder follows the terrain where the old fixed profile sank underground.
     p[1]=Math.max(p[1],e.hillsideFace(r,p[0],p[2])+.045);
     assert.ok(sides.has(tag(...p)),r.name+' open shoulder at '+s+' side '+sign);
     skirts++;
    }
   }
  }
 }
 for(const id of [6,9]){
  const r=e.courses[id];
  const deck=heightProbe(e.pavementChunks(r).map(c=>e.roadMesh(r,c,lite)));
  const ice=heightProbe(r.caves.map(bounds=>e.glacierMass(r,...bounds)));
  for(const b of r.topology.branches)for(let s=b.start;s<b.end;s+=.75){
   for(const q of [r.at(s),b.at(s)])for(const side of [-1,-.5,0,.5,1]){
    const [x,h,z]=e.pavedPoint(r,q,side*(e.drivingWidth(q)-.6));
    const top=deck(x,z,h+2.5);
    assert.ok(top>=h-.35&&top<h+.16,r.name+' '+q.line+' road at '+s+' delta '+(top-h));
    assert.ok(ice(x,z,h+2.5)<h+.1,r.name+' portal at '+s);
    checks++;
   }
  }
 }
}
// The ridge pass and the lower circuit meet in the same open world.
for(let x=-588;x<2100;x+=3){
 const y=e.terrainHeight(e.courses[8],x,-1092);
 assert.ok(Math.abs(y-e.terrainHeight(e.courses[11],x,-1092.001))<.01);
}
const salt=e.courses[4],inlet=salt.topology.branches[0];
for(let s=inlet.start;s<inlet.end;s+=.5){
 const p=inlet.at(s),q=salt.nearest(p.x,p.z);
 if(q.dist<e.drivingWidth(q)+p.w)assert.ok(q.h+q.bank*q.side<-.2,'dry sand blocking the inlet at '+s);
}
assert.ok(portals>10&&checks>40000&&skirts>20000);
console.log(portals,'shore cuts,',skirts,'shoulder vertices and',checks,'ice deck samples passed in both detail levels.');

