// Metres on each path stay anchored in the world as the car moves.
// Main and optional lines retain their own colour at a split and through a merge.
const forkTint=col(0xd7afff),guideTint=col(0x78ffe1);
function nextFork(g){
 if(g.line!==MAIN_LINE)return null;
 return g.r.topology.branches.find(f=>{const d=trackDelta(f.start,g.progress,g.r);return d>=-29&&d<128;});
}
function forkDirection(r,f){
 const q=r.at(f.start+24),v=f.at(f.start+24);
 return Math.sign(-(v.x-q.x)*q.fz+(v.z-q.z)*q.fx)||1;
}
function guideLane(g,q,d){
 const r=g.r,line=readLine(r,q),width=q.w*.65;
 let lane=line.lane*.42,priority=0;
 if(g.mechanisms&&r.relaySite?.b.id===q.line)return relayAim(r.relaySite,q,lane);
 if(q.line===MAIN_LINE)for(const site of r.tour?.devices||[]){
  if(site.side&&q.s>site.s-29&&q.s<=site.end){
   const power=devicePower(g.meet,site,g.meet.time);
   if(g.progress<site.s&&q.s<=site.s+15&&!power)return site.lane;
   return valveLane(site,q,g.progress<site.s&&!power?1:power);
  }
  if(site.bed==='void'&&q.s>site.s-32&&q.s<=site.end){
   const at=g.progress,eta=g.meet.time+Math.max(0,site.at-at)/Math.max(12,g.b.speed);
   const committed=at<site.s||g.local?.side>g.r.viaduct.edge&&devicePower(g.meet,site,eta)>.55;
   return committed&&g.b.speed>27?site.lane:-1.45;
  }
  if(site.kind==='yard'&&q.s>=site.s-49&&q.s<site.end+14)return yardLane(g,site,q,g.meet.time+d/Math.max(12,g.b.speed));
  if(site.kind==='crane'&&q.s>=site.s-32&&q.s<=site.at+6){
   if(g.progress<=site.s)return site.lane;
   const eta=g.meet.time+Math.max(0,site.at-g.progress)/Math.max(12,g.b.speed);
   return cargoLift(g.meet,site,1,eta)>cargoLift(g.meet,site,-1,eta)?6.3:-6.3;
  }
  if(q.s>site.s-32&&q.s<=site.end&&site.kind!=='crane'){
   if(g.progress<site.s||devicePower(g.meet,site,g.meet.time)>.25)return site.lane;
  }
 }
 for(const f of featuresNear(r,q.s)){
  if(f.line!==q.line||f.upper)continue;
  const delta=trackDelta(f.s,q.s,r);
  if(Math.abs(delta)>40)continue;
  const eta=g.meet.time+Math.max(0,d+delta)/Math.max(12,g.b.speed);
  let goal=f.lane,weight=smooth01(1-Math.max(0,Math.abs(delta)-6)/34);
  if(f.kind==='lock')goal+=lockCenter(f,eta,g.meet);
  else if(f.kind==='apex'){
   if(g.apexLaps.get(f.id)===g.laps)continue;
   weight*=.89;
  }else if(f.kind==='pad')weight*=.62;
  else if(f.kind==='vortex'&&f.orbit){
   goal=whirlPass(f,g.seaTime,d+delta,g.b.speed);
   weight=smooth01((40-Math.abs(delta))/26);
  }
  else if(['boom','floe','ramp','vortex','vent','powder','sandbed'].includes(f.kind)){
   if(f.kind==='floe')goal+=floeLane(f,eta);
   const radius=f.kind==='boom'?10:f.kind==='vortex'?whirlRadius+1:6.5;
   if(Math.abs(lane-goal)>=radius)continue;
   const sign=goal>1?-1:goal<-1?1:lane<0?-1:1;
   goal+=sign*radius;
  }else continue;
  if(weight>priority){priority=weight;lane=lerp(line.lane*.42,clamp(goal,-width,width),weight);}
 }
 for(const f of r.flights)if(q.s>f.start-47&&q.s<f.end+9)lane=Math.min(lane,f.edge-4);
 return lane;
}
function drawRouteGuide(mesh,g,t){
 if(g.excursion)return;
 const r=g.r,s=g.progress,branch=r.topology.lines.get(g.line),split=nextFork(g);
 const reach=clamp(60+g.b.speed*1.6,85,136);
 function chevron(q,d,alternative){
  if(d<12||d>reach||q.kind==='water'&&q.h>.55)return;
  const scale=clamp(q.w/8,.64,1)*smooth01((d-12)/9)*smooth01((reach-d)/24);
  if(scale<.1)return;
  const lane=guideLane(g,q,d),water=q.h<.5;
  if(r.viaduct&&q.s>r.viaduct.start-2&&q.s<r.viaduct.end+2&&lane>r.viaduct.edge)return;
  const point=(u,v,h)=>{
   const side=lane+scale*v,along=scale*u,x=q.x+q.fx*along-q.fz*side,z=q.z+q.fz*along+q.fx*side;
   const y=r.id===8?ridgeSurface(x,z).h:q.h+q.grade*along+q.bank*side;
   return [x,(water?Math.max(y,waterHeight(x,z,t,r.id)):y)+h,z];
  };
  const color=alternative?forkTint:guideTint;
  for(const sign of [-1,1]){
   const draw=(top,width,height,y,ink)=>{
    const left=point(top,0,y),right=point(top-2.1,sign*width,y),low=point(top-2.1-height,sign*width,y),inner=point(top-height,0,y);
    if(sign>0)mesh.quad(inner,low,right,left,ink);else mesh.quad(left,right,low,inner,ink);
   };
   draw(2.1,2.02,1.52,.13,NAVY);
   draw(1.83,1.83,.97,.16,color);
  }
 }
 // Sampling on the local arc keeps the chevrons equally spaced on tight side streets.
 function marks(path,at,offset){
  const step=17,limit=path?path.length:r.length;
  for(let k=Math.ceil(at/step)*step;k<limit&&offset+k-at<reach;k+=step){
   const q=path?path.at(path.stationAtMetres(k)):r.at(k);
   if(path&&!branch&&k<22)continue;
   chevron(q,offset+k-at,!!path);
  }
 }
 if(branch){
  const at=branch.metresAt(s);
  marks(branch,at,0);
  marks(null,branch.end,branch.length-at);
 }else{
  marks(null,s,0);
  if(r.length-s<reach)marks(null,0,r.length-s);
  if(split)marks(split,0,trackDelta(split.start,s,r));
 }
}
