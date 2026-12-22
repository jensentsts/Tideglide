function mapProjection(r,w,h,pad){
 const [xmin,zmin,xmax,zmax]=r.bounds,scale=Math.min((w-pad*2)/(xmax-xmin),(h-pad*2)/(zmax-zmin));
 return q=>[w/2+(q.x-(xmin+xmax)/2)*scale,h/2+(q.z-(zmin+zmax)/2)*scale];
}
const minimapBackings=new WeakMap();
const radarOffsets=[{x:0,y:0}];
for(const radius of [17,26,38,50]){
 for(let i=0;i<12;i++){
  const angle=i*TAU/12-Math.PI*.5;
  radarOffsets.push({x:Math.cos(angle)*radius,y:Math.sin(angle)*radius});
 }
}
function radarLabels(points,focus,W,H,previous){
 const placed=focus?[{x:focus[0],y:focus[1],r:9.5}]:[],out=[];
 for(const p of points){
  let best=null,cost=Infinity;const last=previous.get(p.slot);
  for(const offset of radarOffsets){
   const x=clamp(p.at[0]+offset.x,8,W-8),y=clamp(p.at[1]+offset.y,8,H-8);
   const dx=x-p.at[0],dy=y-p.at[1];
   const clearance=placed.reduce((min,o)=>Math.min(min,Math.hypot(x-o.x,y-o.y)-o.r-8.1),Infinity);
   const loss=dx*dx+dy*dy+Math.max(0,-clearance)*2500+(last ? .22*((last.x-dx)**2+(last.y-dy)**2) : 0);
   if(loss<cost){best={...p,x,y,r:7.1,dx,dy};cost=loss;}
   if(loss===0)break;
  }
  previous.set(p.slot,{x:best.dx,y:best.dy});placed.push(best);out.push(best);
 }
 return out;
}
function drawMap(canvas,r,b,meet=null,focusSlot=0){
 const W=canvas.clientWidth,H=canvas.clientHeight;if(W<1||H<1)return;
 const dp=Math.min(window.devicePixelRatio||1,2),w=Math.round(W*dp),h=Math.round(H*dp);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const ctx=canvas.getContext('2d');if(!ctx)return;
 let base=minimapBackings.get(canvas);
 const partner=typeof pinePartner==='function'&&pinePartner(r),wide=!!(partner&&meet?.racers[focusSlot]?.excursion);
 if(!base||base.r!==r||base.w!==w||base.h!==h||base.dp!==dp||base.wide!==wide){
  const layer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');layer.width=w;layer.height=h;
  const frame=wide?{bounds:r.bounds.map((x,i)=>(i<2?Math.min:Math.max)(x,partner.bounds[i]))}:r;
  const ink=layer.getContext('2d'),pt=mapProjection(frame,W,H,clamp(H*.11,13,18));ink.setTransform(dp,0,0,dp,0,0);ink.lineJoin='round';ink.lineCap='round';
  const stroke=(points,color,width,dashes=[])=>{ink.beginPath();points.forEach((q,i)=>i?ink.lineTo(...pt(q)):ink.moveTo(...pt(q)));ink.strokeStyle=color;ink.lineWidth=width;ink.setLineDash(dashes);ink.stroke();};
  const traces=routeTraces(r);
  if(wide){
   for(const path of routeTraces(partner))stroke(path.points,'#c1ded9',2.3);
   stroke(pineLane().points,'#ffe3a6',2.6,[2,3]);
  }
  for(const {edge,points} of traces){stroke(points,'#09232b',edge.line===MAIN_LINE?6.5:4.5);}
  const tint=edge=>edge.surface==='water'?'#99eadb':'#ffb27e';
  for(const {edge,points} of traces){const main=edge.line===MAIN_LINE;stroke(points,main?tint(edge):'#e3beff',main?3.7:2.7,main?[]:[3,2.6]);}
  for(const {upper:u} of r.topology.crossings){
   const pts=[r.at(u.s-13,u.line),u,r.at(u.s+13,u.line)];
   stroke(pts,'#122e37',7.1);stroke(pts,pts[1].kind==='water'?'#99eadb':'#ffb27e',3.7);
  }
  const [x,y]=pt(r.at(0));
  ink.setLineDash([]);ink.fillStyle='#122b36';ink.fillRect(x-1.8,y-11,11,7.2);ink.fillRect(x-1.8,y-9,2,9);
  for(let j=0;j<2;j++)for(let i=0;i<3;i++)if((i+j)%2===0){ink.fillStyle='#fff5d7';ink.fillRect(x+i*2.65,y-10+j*2.5,2.65,2.5);}
  base={r,w,h,dp,layer,pt,wide,previous:new Map()};minimapBackings.set(canvas,base);
 }
 if(base.meet!==meet||base.focus!==focusSlot||meet&&Math.abs(meet.time-(base.time??0))>1){base.previous.clear();base.meet=meet;base.focus=focusSlot;}
 base.time=meet?.time;
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.drawImage(base.layer,0,0);ctx.setTransform(dp,0,0,dp,0,0);
 const pt=base.pt,focus=b?pt(b):null,order=meet?standings(meet):[];
 const bay=meet&&repairBay(r);
 if(bay){
  const [x,y]=pt(bay);
  ctx.fillStyle='#143338';ctx.beginPath();ctx.arc(x,y,5.6,0,TAU);ctx.fill();
  ctx.fillStyle='#a6ffd5';ctx.fillRect(x-3.7,y-1,7.4,2);ctx.fillRect(x-1,y-3.7,2,7.4);
 }
 if(meet&&!meet.rule.freeRoam){
  const a=meet.racers[focusSlot],next=nextTiming(r,a.outsideRun?.s??a.progress);
  for(const q of timingLines(r)){
   const [x,y]=pt(q),size=q===next?4:2.25;
   ctx.beginPath();ctx.moveTo(x,y-size);ctx.lineTo(x+size,y);ctx.lineTo(x,y+size);ctx.lineTo(x-size,y);ctx.closePath();
   ctx.fillStyle=q===next?'#9dffdc':'#53817b';ctx.fill();ctx.strokeStyle='#16343c';ctx.lineWidth=1.25;ctx.stroke();
  }
 }
 const points=order.flatMap((a,i)=>a.slot===focusSlot||!visibleRacer(a)?[]:[{at:pt(a.b),rank:i+1,slot:a.slot}]);
 let badges=points;
 if(points.length>10){
  const myRank=order.findIndex(a=>a.slot===focusSlot)+1;
  badges=points.filter(p=>p.rank<=3||Math.abs(p.rank-myRank)<=2);
  ctx.fillStyle='#abdfcf';ctx.strokeStyle='#16313a';ctx.lineWidth=1;
  for(const p of points){ctx.beginPath();ctx.arc(...p.at,2.5,0,TAU);ctx.fill();ctx.stroke();}
 }
 const labels=radarLabels(badges,focus,W,H,base.previous);
 ctx.lineCap='round';
 for(const mark of labels){
  if(Math.hypot(mark.dx,mark.dy)<3)continue;
  ctx.beginPath();ctx.moveTo(...mark.at);ctx.lineTo(mark.x,mark.y);ctx.strokeStyle='#102830';ctx.lineWidth=3.1;ctx.stroke();ctx.strokeStyle='#e9ecdb';ctx.lineWidth=1;ctx.stroke();
  ctx.beginPath();ctx.arc(...mark.at,1.65,0,TAU);ctx.fillStyle='#fff2cd';ctx.fill();
 }
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 10px system-ui,sans-serif';
 for(const mark of labels){
  const medal=['','#ffe093','#d6e8f1','#efae87'][mark.rank];
  ctx.beginPath();ctx.arc(mark.x,mark.y,6.4,0,TAU);ctx.strokeStyle='#102831';ctx.lineWidth=2.4;ctx.stroke();
  ctx.fillStyle=medal||'#24444f';ctx.fill();if(!medal){ctx.strokeStyle='#b5d4cd';ctx.lineWidth=1;ctx.stroke();}
  ctx.fillStyle=medal?'#162d36':'#fff4da';ctx.fillText(String(mark.rank),mark.x,mark.y+.45);
 }
 if(!b)return;
 ctx.save();ctx.translate(...focus);ctx.rotate(b.yaw);
 ctx.beginPath();ctx.arc(0,0,9.3,0,TAU);ctx.fillStyle='#17343e';ctx.fill();ctx.strokeStyle='#ffda7c';ctx.lineWidth=1.6;ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,-8.1);ctx.lineTo(6,5.3);ctx.lineTo(0,3.0);ctx.lineTo(-6,5.3);ctx.closePath();
 ctx.fillStyle='#fff3c6';ctx.fill();ctx.restore();
}
