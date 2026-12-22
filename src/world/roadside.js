// These runs partition the rendered pavement. Guardrails are built once at full detail for every renderer and the simulation.
function pavedRuns(r){
 if(r.pavedRuns)return r.pavedRuns;
 const runs=[];
 for(const road of r.roads){
  let start=road.start;
  for(const fork of r.topology.branches.filter(b=>b.offset&&!b.lift&&b.start>=road.start&&b.end<=road.end)){
   if(fork.start>start)runs.push({kind:road.kind,line:road.line,start,end:fork.start});
   runs.push({kind:fork.surface,line:fork.id,start:fork.start,end:fork.end,junction:fork});start=fork.end;
  }
  if(start<road.end)runs.push({kind:road.kind,line:road.line,start,end:road.end});
 }
 for(const b of r.topology.branches)if(b.lift||r.district||b.via&&b.surface!=='water')runs.push({kind:b.surface,line:b.id,start:b.start,end:b.end});
 // Split precisely at each lip. The through lane stays open beside the jump.
 for(const jump of r.decks){
  const j=runs.findIndex(v=>!v.line&&v.start<jump.start&&v.end>jump.end);
  if(j<0)throw Error('Missing takeoff deck: '+r.name);
  const run=runs[j];
  runs.splice(j,1,{...run,end:jump.start},{...run,start:jump.start,end:jump.end,gap:jump},{...run,start:jump.end});
 }
 return r.pavedRuns=runs;
}
// A draw batch may end inside a road, but a bridge abutment must be a
// complete cross section. Use the same cuts for the ice shelf and its apron.
function pavementChunks(r){
 if(r.pavementChunks)return r.pavementChunks;
 const chunks=[];
 for(const run of pavedRuns(r)){
  if(run.junction){chunks.push(run);continue;}
  const spans=r.id===8&&r.tour&&!run.line?r.gorges:[];
  const shelf=r.topology.lines.get(run.line)?.lift;
  const mouths=r.topology.branches.filter(b=>b.shelf&&(!run.line||run.line===b.id))
   .flatMap(b=>[[b.start,b.start+b.shelf],[b.end-b.shelf,b.end]]);
  const cuts=[run.start,...[...(shelf?r.caves:spans),...mouths].flat()
   .filter(v=>v>run.start&&v<run.end).sort((a,b)=>a-b),run.end];
  for(let j=1;j<cuts.length;j++){
   const a=cuts[j-1],b=cuts[j],n=Math.ceil((b-a)/140);
   const gorge=spans.some(([lo,hi])=>a>=lo&&b<=hi);
   const mouth=mouths.some(([lo,hi])=>a>=lo&&b<=hi);
   for(let i=0;i<n;i++)chunks.push({...run,gorge,mouth,start:lerp(a,b,i/n),end:lerp(a,b,(i+1)/n)});
  }
 }
 return r.pavementChunks=chunks;
}
function pavementSteps(r,road,lite){
 const quarry=r.id===8&&road.start<1705&&road.end>1500;
 const step=quarry?1.65:road.mouth?2:road.line?2.6:lite?4.4:3.15;
 return Math.ceil((road.end-road.start)/step);
}
function pavedPoint(r,q,side,bend=0,up=0){
 if(side*bend>.90)side=.90/bend;
 const x=q.x-q.fz*side,z=q.z+q.fx*side;
 return [x,surfaceAt(r,q,x,z)+up,z];
}
// Intersect both corridors with one cross section. Partition their union at a single seam.
function junctionRow(r,b,s){
 const q=r.at(s),f=b.at(s),w=drivingWidth(q),d=b.offsetAt(s),sign=Math.sign(b.offset),m=Math.abs(d),fw=drivingWidth(f)/Math.max(.55,q.fx*f.fx+q.fz*f.fz);
 const gap=m-w-fw,joined=gap<=0,seam=joined?clamp(m*w/(w+fw),Math.max(-w,m-fw),Math.min(w,m+fw)):0;
 const aEnd=joined?seam:w,bStart=joined?seam:m-fw;
 const lanes=[[-w,aEnd,0],[bStart,Math.max(w,m+fw),m]].map(([l,h,center])=>({left:Math.min(sign*l,sign*h),right:Math.max(sign*l,sign*h),center:sign*center}));
 return {q,lanes,gap,sign};
}
function buildGuardrails(r,solid){
 const rails=[];
 function span(a,b,post){
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.02)return;
  const o=solid('rail',(a[0]+b[0])*.5,(a[2]+b[2])*.5,length*.5+.16);
  Object.assign(o,{a,b,dx,dz,invLength2:1/(length*length),post,base:Math.min(a[1],b[1]),top:Math.abs(b[1]-a[1])+.86});rails.push(o);
 }
 for(const run of pavedRuns(r)){
  if(run.kind!=='bridge'&&run.kind!=='dock'||r.district&&!run.junction)continue;
  const fork=run.junction,step=fork?2.6:4,count=Math.ceil(Math.max(run.end-run.start,fork?.length||0)/step);
  let previous;
  for(let i=0;i<=count;i++){
   const s=lerp(run.start,run.end,i/count);
   if(fork){
    const row=junctionRow(r,fork,s);
    if(previous)for(let j=0;j<2;j++)for(const sign of [-1,1]){
     const inner=sign===(j===0?row.sign:-row.sign);
     if(inner&&Math.min(row.gap,previous.gap)<=3)continue;
     const side=sign<0?'left':'right';
     span(pavedPoint(r,previous.q,previous.lanes[j][side]),pavedPoint(r,row.q,row.lanes[j][side]),i%4===0);
    }
    previous=row;
   }else{
    const q=r.at(s,run.line),w=drivingWidth(q),bend=wrap(r.at(s+1,run.line).yaw-r.at(s-1,run.line).yaw)*.5;
    const edges=[pavedPoint(r,q,-w,bend),pavedPoint(r,q,w,bend)];
    if(previous&&q.h>1.2)for(const [j,sign] of [-1,1].entries())if(!(run.gap&&sign>0)&&!r.openSide(q,sign*q.w))span(previous[j],edges[j],i%2===0);
    previous=edges;
   }
  }
 }
 if(r.id===8&&r.tour)for(const [start,end] of r.gorges){
  for(const side of [-1,1]){
   let prev;
   for(let i=0;i<=40;i++){
    const q=r.at(lerp(start,end,i/40)),edge=pavedPoint(r,q,side*drivingWidth(q));
    if(prev)span(prev,edge,i%2===0);
    prev=edge;
   }
  }
 }
 return rails;
}

// The gravel wedge is also used by the pavement mesh. A shorter physical
// shoulder would strand a returning car underneath the mountain road.
const summitVerge={reach:4.8,drop:1.58},lowVerge={reach:1.9,drop:.47};
function roadVerge(r){return r.summit?summitVerge:lowVerge;}
// Keep the snow shelf rideable. The cliff starts at the outside of it.
const iceVerge=1.8,iceDrop=.60;
// Each station owns its outside vertex. Compute it from this station's
// surface and the same ground triangle used by suspension and collision.
function vergeFoot(r,q,side,w,point){
 const {reach,drop}=roadVerge(r),d=side*(w+reach);
 const p=point?point(d,-drop):pavedPoint(r,q,d,0,-drop);
 p[1]=Math.max(p[1],hillsideFace(r,p[0],p[2])+.045);
 return p;
}
function embankmentWidth(q,joined=false){
 return joined?6+Math.max(0,q.h)*.4:4.1+Math.max(0,q.h)*.43;
}
function rideShoulder(g,n,width,deckHeight,bed){
 const r=g.r,b=g.b,beyond=n.dist-width,lift=r.topology.lines.get(n.line)?.lift;
 if(r.landOnly||r.district&&(n.kind!=='water'||beyond>.4)){
  b.floor=pinePartner(r)||r.frozen?hillsideFace(r,b.x,b.z,b):bed?bed.h-.47:terrainHeight(r,b.x,b.z);
  if(bed&&r.tour&&gorgeDepth(b.x,b.z)>0||pinePartner(r)&&b.z< -1092){
   if(!g.meet?.rule.freeRoam&&deckHeight>b.y+2.4)n.detached=true;
  }
  b.surface=b.floor>.25?r.frozen?'snow':r.district?'cobbles':'grass':'water';
 }
 if(n.kind==='water'||beyond<0)return;
 if(r.district){
  b.floor=townPavingHeight(r,b.x,b.z,b.floor);
  if(beyond<=3.68&&deckHeight<=b.y+.8){
   const side=Math.sign(n.side),d=side*width;
   const base=[n.x-n.fz*d,n.h+n.bank*d,n.z+n.fx*d];
   const k=townKerb(r,n,side,width,base);
   if(k.width&&beyond<=k.width+k.run){
    const top=base[1]+n.bank*side*k.width+k.rise;
    b.floor=beyond<=k.width?deckHeight+k.rise*sat(beyond/k.bevel):lerp(top,k.outer,(beyond-k.width)/k.run);
    b.surface='cobbles';b.floorX=n.fx*n.grade-n.fz*n.bank;b.floorZ=n.fz*n.grade+n.fx*n.bank;
   }
  }
  return;
 }
 if(n.kind==='bridge'||n.kind==='dock')return;
 if(lift){
  if(beyond<iceVerge){
   const depth=iceDrop,side=Math.sign(n.side);
   const h=deckHeight-depth*beyond/iceVerge,cross=n.bank-side*depth/iceVerge;
   if(h<=b.y+.8&&h>b.floor){
    b.floor=h;b.surface='snow';b.floorX=n.fx*n.grade-n.fz*cross;b.floorZ=n.fz*n.grade+n.fx*cross;
    return true;
   }
  }
  return;
 }
 if(r.landOnly){
  const course=n.remote>0?courses[n.remote]:r,{reach}=roadVerge(course);
  if(beyond<reach){
   const side=Math.sign(n.side),toe=vergeFoot(course,n,side,width);
   const edge=surfaceAt(course,n,n.x-n.fz*side*width,n.z+n.fx*side*width);
   const top=lerp(edge,toe[1],beyond/reach);
   if(top>b.floor&&top<=b.y+.8){
    const cross=side*(toe[1]-edge)/reach;
    b.floor=top;b.floorX=n.fx*n.grade-n.fz*cross;b.floorZ=n.fz*n.grade+n.fx*cross;
   }
  }
  return;
 }
 const forks=r.shoulderJunctions??=pavedRuns(r).filter(p=>p.junction);
 const joined=forks.some(p=>n.s>=p.start&&n.s<=p.end&&(n.line===MAIN_LINE||n.line===p.line));
 if(r.coastal&&!joined&&n.line===MAIN_LINE){rideCoast(b,r,n,beyond);return;}
 const flat=joined?0:2.6,toe=embankmentWidth(n,joined);
 if(beyond>toe)return;
 const sign=Math.sign(n.side),t=sat((beyond-flat)/(toe-flat)),top=n.h+n.bank*sign*(width+flat);
 const height=beyond<=flat?deckHeight:lerp(top,-.7,t);
 if(b.supportHeight!==null&&height>b.y+.8)return;
 const grade=beyond<=flat?n.grade:n.grade*(1-t),cross=beyond<=flat?n.bank:sign*(-.7-top)/(toe-flat);
 b.floor=height;b.surface=height>-.2?'gravel':'water';b.onBank=beyond>flat&&height>.4;
 b.floorX=n.fx*grade-n.fz*cross;b.floorZ=n.fz*grade+n.fx*cross;
}

function iceArch(r,s,i){
 const q=r.at(s),w=q.w+2.1,h=9.6+.70*Math.sin(i*.43);
 return [[-1.26,-1],[-1.02,3.1],[-.88,6],[-.54,h],[.05,h+1.5],[.69,h-.60],[.94,5.4],[1.07,2.4],[1.28,-1]].map(([u,up],j)=>{
  const d=w*u+(j>0&&j<8?.36*Math.sin(i*1.72+j):0);return [q.x-q.fz*d,q.h+q.bank*d+up,q.z+q.fx*d];});
}
function passArch(r,s,type){
 const q=r.at(s),width=drivingWidth(q)+.85;
 const cross=type==='gallery'?[[1,-1],[1,1.4],[1,7.9],[.82,9.3],[0,9.3]]:
  type==='granite'?[[1,-1],[1,3.5],[.91,6.7],[.58,9.3],[0,11.2]]:
  [[1,-1],[1,3.1],[.86,6.8],[.53,8.85],[0,9.75]];
 return [...cross.slice(0,4).map(([x,y])=>[-x,y]),...cross.slice().reverse()].map(([x,y])=>{
  const d=x*width;
  return [q.x-q.fz*d,q.h+q.bank*d+y,q.z+q.fx*d];
 });
}
function tunnelRows(r,start,end){
 const cached=r.tunnelSections??=new Map();
 if(cached.has(start))return cached.get(start);
 const type=r.tunnels?.find(t=>t[0]===start)?.[2];
 const count=Math.ceil((end-start)/(type?5:8)),rows=[];
 for(let i=0;i<=count;i++){
  const s=lerp(start,end,i/count),q=r.at(s);
  const arch=type?passArch(r,s,type):iceArch(r,s,i);
  rows.push(arch.map(([x,y,z])=>({d:-(x-q.x)*q.fz+(z-q.z)*q.fx,y})));
 }
 cached.set(start,rows);return rows;
}

// Each gallery/bore has its own breaker in the current match. The race
// clock also drives the light ramp when seeking in a recording.
const outageLife=6,relightTime=.85;
function circuitKey(r,start){return r.id+'/'+start;}
function circuitPower(m,key){
 const event=m?.outages?.get(key);
 if(!event||m.time<event.from)return 1;
 return smooth01((m.time-event.to+relightTime)/relightTime);
}
function passLighting(r,g,b){
 const away=g.local?.remote>0;
 const road=away?courses[g.local.remote]:r,runs=road.tunnels||road.caves;
 if(!runs||g.local?.remote===-1||!away&&g.line!==MAIN_LINE)return null;
 const s=away?g.local.s:g.progress;
 for(const [start,end,type] of runs){
  const depth=Math.min(s-start,end-s);if(depth< -10)continue;
  const q=road.at(s),dx=b.x-q.x,dz=b.z-q.z;
  const d=dz*q.fx-dx*q.fz,h=b.y-q.h-q.bank*d,station=s+dx*q.fx+dz*q.fz;
  if(h< -1||h>11.9||Math.hypot(dx,dz)>q.w+3)continue;
  if(h>3&&(station<start||station>end||!belowPassRoof(road,start,end,station,d,b.y)))continue;
  const gallery=type==='gallery',inside=smooth01((depth+6)/(type?21:31));
  const steps=Math.ceil((end-start)/5),phase=(s-start)*steps/(end-start);
  const key=circuitKey(road,start),power=circuitPower(g.meet,key);
  const light=power*(.5+.5*Math.cos((phase-1)*TAU/3))**2;
  return {shade:inside*(gallery?.32:type?.94:.69),warm:type==='granite',light,grade:q.grade,road,start,end,steps,type,
   key,power,station,side:d};
 }
 return null;
}
function tripPass(m,a){
 const p=passLighting(a.r,a,a.b);
 // The smooth daylight transition extends past the portal, the trigger
 // does not. Reject upper roads, the open hillside and the roof itself.
 if(!p||p.station<p.start||p.station>p.end)return;
 const {road,start,end,station,side,type,key}=p,q=road.at(station);
 if(Math.abs(side)>(type?drivingWidth(q)+.85:q.w+2.1))return;
 if(belowPassRoof(road,start,end,station,side,a.b.y))m.outages.set(key,{key,from:m.time,to:m.time+outageLife});
}
function belowPassRoof(road,start,end,station,side,y){
 const rows=tunnelRows(road,start,end),u=(rows.length-1)*(station-start)/(end-start);
 const roof=row=>{
  for(let i=1;i<row.length;i++){
   const a=row[i-1],b=row[i];
   if(side>=a.d&&side<=b.d&&b.d>a.d)return lerp(a.y,b.y,(side-a.d)/(b.d-a.d));
  }
  return null;
 };
 const j=Math.min(rows.length-2,Math.floor(u)),left=roof(rows[j]),right=roof(rows[j+1]);
 return left!=null&&right!=null&&y<lerp(left,right,u-j);
}
