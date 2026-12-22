// Put transponders on common, nearly straight ground. Alternate lines use
// the same distance coordinate, so no gate sits between a fork and its merge.
function timingLines(r){
 if(r.timingLines)return r.timingLines;
 const gates=[],count=Math.max(4,Math.round(r.length/970)),bay=repairBay(r);
 const signs=[...(r.design?.chargeBends||[]),...(r.tour?.devices||[]).map(d=>d.s),
  ...(r.tunnels||r.caves||[]).map(t=>t[0]),...r.flights.map(f=>f.ramp)].map(s=>r.at(s));
 for(let i=1;i<count;i++){
  const centre=r.length*i/count;
  let best=-Infinity,gate;
  for(let j=-350;j<=350;j+=10){
   const s=centre+j;
   if(s<160||s>r.length-160||gates.length&&s-gates.at(-1).s<395)continue;
   if(bay&&s>bay.start-16&&s<bay.end+16||
      r.topology.branches.some(f=>s>f.start-38&&s<f.end+38)||
      r.flights.some(f=>s>f.ramp-70&&s<f.end+64)||
      (r.tunnels||r.caves||[]).some(([a,b])=>s>a-24&&s<b+24))continue;
   const q=r.at(s),before=r.at(s-28),after=r.at(s+28);
   if(before.kind!==q.kind||q.kind!==after.kind||q.kind!=='water'&&q.h<1.5)continue;
   const curvature=Math.abs(wrap(before.yaw-q.yaw))+Math.abs(wrap(q.yaw-after.yaw));
   // Reserve icon space on the atlas, including turns on a nearby deck.
   const separation=Math.min(...signs.map(p=>Math.hypot(p.x-q.x,p.z-q.z)));
   const quality=-Math.abs(j)-curvature*240-Math.abs(q.grade)*160-4*Math.max(0,82-separation);
   if(quality>best){best=quality;gate={...q,s};}
  }
  if(gate)gates.push(gate);
 }
 return r.timingLines=gates;
}
function nextTiming(r,s){
 return timingLines(r).find(v=>v.s>s+.05);
}
// The swept plane is wide enough for a drift onto the verge and high
// enough for an airborne crossing. A separate deck below it cannot score.
function crossedTiming(prev,b,q){
 const local=p=>(p.x-q.x)*q.fx+(p.z-q.z)*q.fz;
 const lo=local(prev),hi=local(b);
 if(lo>0||hi<=0)return false;
 const t=lo/(lo-hi),side=-(lerp(prev.x,b.x,t)-q.x)*q.fz+(lerp(prev.z,b.z,t)-q.z)*q.fx;
 const y=lerp(prev.y,b.y,t)-Math.max(0,q.h+q.bank*side);
 return Math.abs(side)<drivingWidth(q)+8&&y>-4&&y<18;
}
// Reconcile from the departure point exactly once. This also handles a
// nearest-line change of hundreds of metres at the mouth of a hairpin.
function scoreExcursion(g,n,run){
 const r=g.r,delta=trackDelta(n.s,run.s,r);
 if(delta>0){
  // One bypass is legal. Both the takeoff and the landing belong to
  // the same sector or adjacent sectors. The start stripe is never optional.
  let skipped=0;
  for(const gate of timingLines(r)){
   if(gate.s>run.s&&gate.s<run.s+delta&&!run.crossed?.has(gate.s))skipped++;
  }
  const jumpedFinish=run.s+delta>=r.length&&delta>run.metres*1.28+14;
  if(skipped>1||jumpedFinish){
   if(recover(g,true)){g.lastEvent='跳段 +2 秒';return 'rescue';}
   return '';
  }
 }
 g.lapDistance+=delta;
 return '';
}
function timingPosts(r,solid){
 const posts=[];
 for(const q of timingLines(r))for(const dir of [-1,1]){
  const sea=q.kind==='water',s=dir*(drivingWidth(q)+.8);
  const o=solid('sensor',q.x-q.fz*s,q.z+q.fx*s,sea?.95:.38);
  o.q=q;o.dir=dir;o.base=sea?0:q.h+q.bank*s;o.top=4.15;
  o.railKey=r.id*1000000+o.id+1;
  o.mass=(sea?76:24)/referenceMassKg;posts.push(o);
 }
 return posts;
}
function tripSensor(g,o,c){
 const m=g.meet;
 if(!m||m.r!==g.r||g.local.remote!==undefined||m.roadState.moving.has(o.railKey))return;
 const other={vx:0,vz:0,omega:0},b=g.b;
 const hit=solveContact(b,other,c,1/g.model.mass,1/o.mass,yawInverse(g.model),0,.09,.1);
 if(hit.closing<.75)return;
 setRoadPart(m.roadState,{id:o.railKey,at:m.time,nx:c.nx,nz:c.nz,flex:sat(hit.closing/24),sensor:true});
 if(o.q.kind==='water')splashRing(g,o.x,o.z,1+sat(hit.closing/25));
}
function timingMesh(r){
 return r.world.posts.map(o=>{
  const m=new Mesh();
  drawSensor(m,o);
  m.railSpans=[{id:o.railKey,begin:0,end:m.data.length}];
  return m.seal();
 });
}
function drawSensor(m,o,e=null,age=0){
   const {q,dir}=o,sea=q.kind==='water',w=drivingWidth(q)+.8;
   const angle=e?1.55*e.flex*Math.sin(age*11)*Math.exp(-age*4.4):0;
   const sine=Math.sin(angle),cos=Math.cos(angle);
   const pos=(side,h,u=0)=>{
    const x=q.x-q.fz*side+q.fx*u,z=q.z+q.fx*side+q.fz*u,y=(sea?0:q.h+q.bank*side)+h;
    if(!e)return [x,y,z];
    const along=(x-o.x)*e.nx+(z-o.z)*e.nz;
    const shift=(cos-1)*along-sine*(y-o.base);
    return [x+e.nx*shift,o.base+cos*(y-o.base)+sine*along,z+e.nz*shift];
   };
   const s=dir*w,tip=sea?5.95:6.4;
   if(sea){
    tube(m,pos(s,-1),pos(s,.83),1.26,.82,NAVY,8);
    tube(m,pos(s,.83),pos(s,1.23),.82,.71,MINT,8);
    tube(m,pos(s,1.23),pos(s,1.68),.71,.36,GOLD,8);
   }else tube(m,pos(s,-.33),pos(s,.6),.51,.49,NAVY,6);
   tube(m,pos(s,-.35),pos(s,tip),.20,.145,NAVY,6);
   tube(m,pos(s,1.7),pos(s,3.62),.265,.23,MINT,6);
   // The same cut-out diamond appears on the map and on the timing boards.
   const plate=(x,y,d=0)=>pos(s-x*dir,y,d);
   const top=tip-.12,bottom=tip-2.08;
   m.quad(plate(-.42,top),plate(2.55,top),plate(2.21,bottom),plate(-.42,bottom),NAVY);
   m.quad(plate(-.42,top,-.02),plate(2.55,top,-.02),plate(2.52,top-.16,-.02),plate(-.42,top-.16,-.02),MINT);
   m.quad(plate(2.12,top-.17,-.03),plate(2.55,top-.17,-.03),plate(2.21,bottom,-.03),plate(1.78,bottom,-.03),GOLD);
   const diamond=(rad,depth,color)=>{
    const point=(x,y)=>plate(.96+x,tip-1.17+y,depth);
    m.quad(point(-rad,0),point(0,rad),point(rad,0),point(0,-rad),color);
   };
   diamond(.76,-.05,MINT);diamond(.33,-.08,NAVY);
   if(!sea)tube(m,plate(0,3.13),plate(1.68,bottom),.086,.086,NAVY,4);
   if(!sea)for(let j=0;j<4;j++){
    const at=.35+j*.475,pt=(inside,z)=>pos(dir*(w-inside),.065,z);
    m.quad(pt(at,-.34),pt(at+.46,-.34),pt(at+.46,.34),pt(at,.34),j%2?CHALK:NAVY);
   }
}
