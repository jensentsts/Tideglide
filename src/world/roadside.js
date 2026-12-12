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
 return r.pavedRuns=runs;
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
    if(previous&&q.h>1.2)for(const [j,sign] of [-1,1].entries())if(!r.openSide(q,sign*q.w))span(previous[j],edges[j],i%2===0);
    previous=edges;
   }
  }
 }
 return rails;
}

function rideShoulder(g,n,width,deckHeight,bed){
 const r=g.r,b=g.b,beyond=n.dist-width,lift=r.topology.lines.get(n.line)?.lift;
 if(r.landOnly||r.district&&(n.kind!=='water'||beyond>.4)){
  b.floor=bed?bed.h-.47:terrainHeight(r,b.x,b.z);
  b.surface=b.floor>.25?r.frozen?'snow':r.district?'cobbles':'grass':'water';
 }
 if(n.kind==='water'||beyond<0)return;
 if(r.district){
  const alley=n.kind==='alley',walk=alley?.36:2.15;
  if(n.kind!=='slipway'&&beyond<=walk&&deckHeight<=b.y+.8&&!r.openSide(n,n.side)){
   b.floor=deckHeight+(alley?.09:.29);b.surface='cobbles';b.floorX=n.fx*n.grade-n.fz*n.bank;b.floorZ=n.fz*n.grade+n.fx*n.bank;
  }
  return;
 }
 if(n.kind==='bridge'||n.kind==='dock')return;
 if(lift){
  if(beyond<1.8){
   const depth=clamp(n.h-r.at(n.s).h,.6,3.6),side=Math.sign(n.side);
   const h=deckHeight-depth*beyond/1.8,cross=n.bank-side*depth/1.8;
   if(h<=b.y+.8&&h>b.floor){b.floor=h;b.surface='snow';b.floorX=n.fx*n.grade-n.fz*cross;b.floorZ=n.fz*n.grade+n.fx*cross;}
  }
  return;
 }
 if(r.landOnly){
  if(beyond<1.9&&deckHeight<=b.y+.8)b.floor=Math.max(b.floor,deckHeight-.47*beyond/1.9);
  return;
 }
 const forks=r.shoulderJunctions??=pavedRuns(r).filter(p=>p.junction);
 const joined=forks.some(p=>n.s>=p.start&&n.s<=p.end&&(n.line===MAIN_LINE||n.line===p.line));
 const flat=joined?0:2.6,toe=joined?6+Math.max(0,n.h)*.4:4.1+Math.max(0,n.h)*.43;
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
function tunnelRows(r,start,end){
 const cached=r.tunnelSections??=new Map();
 if(cached.has(start))return cached.get(start);
 const count=Math.ceil((end-start)/8),rows=[];
 for(let i=0;i<=count;i++){
  const s=lerp(start,end,i/count),q=r.at(s);
  rows.push(iceArch(r,s,i).map(([x,y,z])=>({d:-(x-q.x)*q.fz+(z-q.z)*q.fx,y})));
 }
 cached.set(start,rows);return rows;
}
