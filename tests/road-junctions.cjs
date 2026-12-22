const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+`
 return {courses,STRIDE,drivingWidth,pavementChunks,roadMesh,pineJunctionMesh,pineLane,surfaceAt,RED,CHALK,GOLD,tone,channelMargins,Mesh};
`)(catalog());

// Cast through actual pavement (including both ends of a clipped alley).
// Bin the queries so a mesh only has to be read once.
let samples=0,markings=0,forks=0;
function survey(){
 const points=[],bins=new Map(),bin=(x,z)=>x*16384+z;
 function sample(q,w,ground,name,limit){
  for(const part of [-1,-.82,-.5,0,.5,.82,1]){
   const d=part*(w-.3),x=q.x-d*q.fz,z=q.z+d*q.fx;
   const p={x,z,h:ground(x,z,d),top:-Infinity,name,limit},id=bin(Math.floor(x/8),Math.floor(z/8));
   if(!bins.has(id))bins.set(id,[]);
   bins.get(id).push(p);points.push(p);
  }
 }
 function add(mesh,check){
  const d=mesh.data,v=e.STRIDE;
  assert.ok(d.every(Number.isFinite));
  for(let i=0;i<d.length;i+=3*v){
   const x=d[i],z=d[i+2],a=d[i+v]-x,b=d[i+v+2]-z,c=d[i+2*v]-x,f=d[i+2*v+2]-z;
   const det=a*f-b*c;
   if(Math.abs(det)<1e-7)continue;
   if(check)check(x+(a+c)/3,(d[i+1]+d[i+v+1]+d[i+2*v+1])/3,z+(b+f)/3,
    color=>color.every((value,k)=>Math.abs(value-d[i+3+k])<.00001));
   for(let u=Math.floor((x+Math.min(0,a,c))/8);u<=Math.floor((x+Math.max(0,a,c))/8);u++)
    for(let w=Math.floor((z+Math.min(0,b,f))/8);w<=Math.floor((z+Math.max(0,b,f))/8);w++){
     const group=bins.get(bin(u,w));if(!group)continue;
     for(const p of group){
      const dx=p.x-x,dz=p.z-z,t=(dx*f-dz*c)/det,s=(dz*a-dx*b)/det;
      if(t<-.00001||s<-.00001||t+s>1.00001)continue;
      const h=d[i+1]*(1-t-s)+d[i+v+1]*t+d[i+2*v+1]*s;
      if(h<p.h+.65)p.top=Math.max(p.top,h);
     }
    }
  }
 }
 function verify(){
  for(const p of points){
   const delta=Math.abs(p.h-p.top);
   assert.ok(delta<p.limit,`${p.name} at ${p.x}, ${p.z} differs by ${delta} m`);
   samples++;
  }
 }
 return {sample,add,verify};
}
const red=e.tone(e.RED,.9),white=e.tone(e.CHALK,.9);
function paint(r,branch,link=false){
 return (x,y,z,is)=>{
  if(!(link?is(e.CHALK)||is(e.GOLD):is(red)||is(white)))return;
  const n=r.nearest(x,z);
  if(Math.abs(e.surfaceAt(r,n,x,z)-y)>.3)return;
  if(branch||link){
   // Neither the red kerb nor an incoming centreline crosses the through lanes.
   assert.ok(n.dist>=(link&&is(e.CHALK)?n.w:e.drivingWidth(n))-.15,`${branch?.id||'pine link'} paint on main at ${n.s}`);
  }else for(const b of r.topology.branches){
   if(!b.via||b.surface==='water'||Math.min(Math.abs(n.s-b.start),Math.abs(n.s-b.end))>115)continue;
   const q=b.nearest(x,z);
   assert.ok(q.dist>=e.drivingWidth(q)-1.15,`${b.id} blocked by main kerb at ${n.s}`);
  }
  markings++;
 };
}
const near=(c,s)=>c.end>=s-150&&c.start<=s+150;
for(const lite of [false,true]){
 const link=survey();
 // Include raised paint and arrows, which stand up to 82 mm off the deck.
 for(const q of e.pineLane().points)link.sample(q,q.w,(x,z,d)=>q.h+d*q.bank,'pine link',.09);
 for(const r of e.courses){
  const branches=r.topology.branches.filter(b=>b.surface!=='water');
  if(!branches.length)continue;
  const bed=survey();
  for(const b of branches){
   forks++;
   // Dynamic hints must not put a duplicate strip over a freshly
   // clipped merge. The old alley markers reached into a through lane.
   e.channelMargins(new e.Mesh(),r,b.at(b.stationAtMetres(46)),0,lite);
   if(b.surface==='asphalt'||b.surface==='bridge')assert.equal(b.margins,undefined);
   for(const q of b.margins||[]){
    if(q.kind==='water')continue;
    const through=r.nearest(q.x,q.z);
    if(Math.abs(q.h-through.h)<1)assert.ok(through.dist>=q.w+e.drivingWidth(through),b.id+' margin');
   }
   for(const exit of [false,true])for(let d=0;d<=100;d+=.5){
    const q=b.at(b.stationAtMetres(exit?b.length-d:d));if(q.kind==='water')continue;
    bed.sample(q,e.drivingWidth(q),(x,z)=>{
     const n=r.locate(x,z,q.s,q.line);
     return e.surfaceAt(r,n,x,z);
    },b.id,b.via?.11:.20);
   }
  }
  for(const c of e.pavementChunks(r)){
   if(!c.line&&(r.id===8||r.id===11)&&near(c,r.id===8?3626:175))link.add(e.roadMesh(r,c,lite));
   if(!c.line&&!branches.some(b=>near(c,b.start)||near(c,b.end)))continue;
   const b=r.topology.lines.get(c.line);
   bed.add(e.roadMesh(r,c,lite),r.id===8||r.id===11?paint(r,b):null);
  }
  bed.verify();
 }
 const tie=e.pineJunctionMesh(),plain=paint(e.courses[8],null,true),summit=paint(e.courses[11],null,true);
 link.add(tie,(...args)=>{plain(...args);summit(...args);});
 link.verify();
}
assert.ok(forks>=30&&markings>100&&samples>76000);
console.log(forks/2,'paved forks and both Pine tie-ins checked in both detail levels.',samples,'surface samples,',markings,'marking checks.');
