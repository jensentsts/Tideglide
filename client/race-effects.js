function boundaryDirection(g,b,v){
 const q=g.r.at(g.returnS,g.returnLine),dx=q.x-b.x,dz=q.z-b.z;
 return Math.atan2(dx*v.rt[0]+dz*v.rt[2],dx*v.f[0]+dz*v.f[2]);
}
function edgeApproach(g,b){
 const n=g.local;if(!n||g.offTime>0||g.meet?.rule.freeRoam)return 0;
 const outward=Math.sign(n.side)*(-n.fz*b.vx+n.fx*b.vz);
 return sat((n.dist-drivingWidth(n)+3.4)/3.6)*sat(outward/3.8);
}
function boundaryPaint(ctx,v,g,b,near){
 const n=g.local;if(!n)return;const r=g.r,f=g.offTime/boundarySeconds;
 const col=f>.62?'255,104,73':'255,183,99',alpha=g.offTime?.67+.33*f:near*.70;
 if(!alpha)return;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 const side=Math.sign(n.side)||1,point=(s,delta=0)=>{
  const row=r.at(s,g.line),offset=side*(row.w+delta),x=row.x-row.fz*offset,z=row.z+row.fx*offset;
  return project(v,[x,Math.max(row.h+row.bank*offset,waterHeight(x,z,g.seaTime,r.id))+.14,z]);
 };
 const line=(p,q,color,width)=>{if(p.z<.7||q.z<.7||Math.max(p.z,q.z)>145)return;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();};
 {const base=Math.floor(n.s/4)*4;
  for(let j=-5;j<22;j++){
   const u=base+j*4,p=point(u),q=point(u+2.9),width=clamp(42/Math.max(1,p.z),1.1,5.5);
   line(p,q,'rgba(32,44,43,'+alpha*.67+')',width+2.4);line(p,q,'rgba('+col+','+alpha+')',width);
   if(j%3===0){const tip=point(u+1,-1.65);line(point(u),tip,'rgba('+col+','+alpha*.80+')',width);line(tip,point(u+2.4),'rgba('+col+','+alpha*.80+')',width);}
  }
 }
 if(g.offTime>0){
  const W=v.w,H=v.h,edge=Math.min(W,H)*(.09+.17*f),strength=.14+.34*f*f;
  for(const sign of [-1,1]){const x0=sign<0?0:W,x1=x0-sign*edge,grad=ctx.createLinearGradient(x0,0,x1,0);
   grad.addColorStop(0,'rgba('+col+','+strength+')');grad.addColorStop(1,'rgba('+col+',0)');ctx.fillStyle=grad;ctx.fillRect(Math.min(x0,x1),0,edge,H);
   ctx.fillStyle='rgba('+col+','+(.40+.55*f)+')';const len=3+f*6;
   for(let y=H*.18;y<H*.84;y+=28){ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0-sign*len,y-7);ctx.lineTo(x0-sign*len,y+2);ctx.lineTo(x0,y+9);ctx.fill();}
  }
 }
 ctx.restore();
}
const prizePaths={
 arc:'M-12 5 -5 -3 0 -1 6 -9 12 -9 2 4 -2 2 -7 9Z',
 ray:'M0 -11 4 -4 12 0 10 5 4 3 0 12 -2 3 -10 5 -12 0 -4 -4Z',
 pulse:'M-11 2Q-5-8 0-8T11 2L8 4Q4-3 0-3T-8 4ZM-6 4Q0-4 6 4L3 6Q0 3-3 6ZM-2 7 0 5 2 7 0 10Z',
 snare:'M-9-8-4-8-4 1Q0 7 4 1V-8H9V2Q7 11 0 11T-9 2Z',
 flash:'M-1 -10 8 -10 2 -2 7 -2 -5 11 -2 3 -8 3Z',
 smoke:'M-9 5Q-12 1 -7 -2Q-9 -7 -4 -7Q-2 -12 3 -8Q10 -9 8 -3Q14 0 8 4Q5 6 -1 5L-4 9 -4 5Z',
 shield:'M0 -10 9 -7 8 1Q8 6 0 11Q-8 6 -8 1L-9 -7Z',
 turbo:'M-11 -7 -5 -7 2 0 -5 7 -11 7 -4 0ZM-1 -7 5 -7 12 0 5 7 -1 7 6 0Z'
};
const prizeDetail={arc:'M-8 4 -4 0 0 1 7 -6',ray:'M-8 1 -3 -1 0 -6 3 -1 8 1M0 -2V5',pulse:'M-7 0q7-10 14 0',snare:'M-8 -3h4m8 0h4',flash:'M2 -8 -1 -2',smoke:'M-5 0q2-4 6-2m-3-3q3-4 6-2',shield:'M0 -7 6 -5 5 2 0 7 -5 2 -6 -5ZM0 -6V6',turbo:'M-7 -5 -2 0 -7 5M3 -5 8 0 3 5'};
const prizeInk={arc:'#ffb970',ray:'#79eada',pulse:'#7ee9fa',snare:'#d8aaff',flash:'#ffba73',smoke:'#d0ded9',shield:'#a1e7cb',turbo:'#ffd384'};
let prizeShapes;
function paintPickup(ctx,v,g,t){
 const p=g.pickFx;if(!p)return;const age=Math.max(0,t-p.t);if(age>=.82)return;
 if(!prizeShapes)prizeShapes=Object.fromEntries(Object.entries(prizePaths).map(([k,d])=>[k,new Path2D(d)]));
 if(!p.screen){
  const world=project(v,p.p),fallback=project(v,[g.b.x,g.b.y+1.4,g.b.z]),q=world.z>.75?world:fallback;
  p.screen=[clamp(q.x/v.w,.10,.90),clamp(q.y/v.h,.14,.81)];
 }
 if(!p.slot){const a=(p.slotIndex?h.reserveSlot:h.primarySlot).getBoundingClientRect(),rootRect=root.getBoundingClientRect();
  if(a.width>2)p.slot=[(a.left-rootRect.left+a.width/2)/rootRect.width,(a.top-rootRect.top+a.height/2)/rootRect.height];}
 const x0=p.screen[0]*v.w,y0=p.screen[1]*v.h,end=p.slot||[.09,.88],x1=end[0]*v.w,y1=end[1]*v.h,dye=prizeInk[p.item];
 ctx.save();
 if(age<.30){const u=age/.30,r=12+u*(reduceMotion?16:44);ctx.strokeStyle=dye;ctx.lineWidth=3.2*(1-u)+1;ctx.globalAlpha=1-u;
  for(let j=0;j<8;j++){const a=j*TAU/8+p.phase,dx=Math.cos(a),dy=Math.sin(a);ctx.beginPath();ctx.moveTo(x0+dx*(r-6),y0+dy*(r-6));ctx.lineTo(x0+dx*(r+7),y0+dy*(r+7));ctx.stroke();}
 }
 const u=smooth01((age-.14)/.46),fade=age>.61?sat((.82-age)/.21):1;
 function pos(vv){return [lerp(x0,x1,vv),lerp(y0,y1,vv)-Math.min(v.h*.16,88)*4*vv*(1-vv)];}
 const q=reduceMotion?[x1,y1]:pos(u);
 if(!reduceMotion&&u>.035&&u<.99){ctx.globalAlpha=.76;ctx.strokeStyle=dye;ctx.lineWidth=3;ctx.beginPath();
  for(let j=0;j<=8;j++){const z=pos(Math.max(0,u-.22+.22*j/8));if(j)ctx.lineTo(...z);else ctx.moveTo(...z);}ctx.stroke();}
 ctx.globalAlpha=fade;ctx.translate(q[0],q[1]);const scale=(reduceMotion?1:1.10+.40*Math.sin(PI*sat(age/.27))-.29*u)*Math.min(1.25,Math.max(.86,v.w/1100));ctx.scale(scale,scale);
 ctx.fillStyle='#173b40';ctx.strokeStyle=dye;ctx.lineWidth=2.3;ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(17,-5);ctx.lineTo(12,13);ctx.lineTo(-11,16);ctx.lineTo(-18,-4);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle=dye;ctx.fill(prizeShapes[p.item]);ctx.restore();
}
const speedStreaks=Array.from({length:34},(_,i)=>({
 angle:TAU*((i*.61803398875+.12)%1),offset:(i*.41421356)%1,length:.13+.14*((i*.75487767)%1),rate:1.08+.49*((i*.5286)%1)
}));
function boostInk(ctx,view,b,g,t){
 const intensity=sat(b.jet),onset=Math.exp(-Math.max(0,t-g.boostAt)*7.4)*(g.kickScale??1),flow=intensity*(.48+.52*sat(b.speed/34));
 if(flow<.025)return;
 const W=view.w,H=view.h,bearing=b.speed>2?b.travel:b.yaw,far=project(view,[b.x+Math.sin(bearing)*88,b.y+1.45,b.z-Math.cos(bearing)*88]);
 const x=clamp(far.x,W*.34,W*.66),y=clamp(far.y,H*.28,H*.58),reduced=g.reduced;
 ctx.save();
 // Only draw where the screen meets the slipstream. The convergence point follows the heading of travel.
 const count=reduced?8:speedStreaks.length;
 for(let i=0;i<count;i++){
  const line=speedStreaks[i],dx=Math.cos(line.angle),dy=Math.sin(line.angle);
  const radius=Math.min(dx<0?-x/dx:(W-x)/dx,dy<0?-y/dy:(H-y)/dy);
  const cycle=mod((t-g.boostAt)*line.rate*(reduced?.64:1.33)+line.offset,1),travel=cycle*cycle;
  const inner=(reduced?.80:.68)+travel*.38-(reduced?0:.075*onset),outer=inner+line.length*(.46+flow*.68);
  const alpha=Math.sin(cycle*PI)*flow*(reduced?.14:.49+.36*onset);
  if(alpha<.014)continue;
  const spread=Math.min(W,H)*(.0013+.0024*travel)*(.66+flow*.45),bend=clamp(b.omega||0,-1.25,1.25)*H*.009;
  const px=x+dx*radius*inner,py=y+dy*radius*inner,ex=x+dx*radius*outer+bend*travel,ey=y+dy*radius*outer;
  ctx.fillStyle=i%7===0?'#ffbf77':i%3?'#fff3d7':'#a0ebdd';ctx.globalAlpha=alpha;
  ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(ex-dy*spread,ey+dx*spread);ctx.lineTo(ex+dy*spread,ey-dx*spread);ctx.closePath();ctx.fill();
 }
 if(!reduced&&onset>.16){ctx.globalAlpha=.17*onset*flow;ctx.strokeStyle='#ffefd0';ctx.lineWidth=1+onset;
  const ring=1-onset;for(let i=0;i<8;i++){const a=i*TAU/8+.14;ctx.beginPath();ctx.ellipse(x,y,W*(.47+.23*ring),H*(.51+.27*ring),0,a,a+.12);ctx.stroke();}
 }
 ctx.restore();
}
// Preview the first coherent turn, including the exit to the main road.
// Keep route advice glanceable at speed. Distances are in game metres.
function bendPreview(g,b){
 if(!g.local||b.reverse||b.speed<6||g.offTime>0||g.meet?.rule.freeRoam&&!g.meet.practice||g.done)return null;
 const ahead=d=>lookAhead(g.r,g.progress,d,g.line),reach=clamp(b.speed*2.75,52,123),fork=nextFork(g);
 if(fork){
  const d=trackDelta(fork.start,g.progress,g.r);
  if(d<reach)return {kind:'fork',side:forkDirection(g.r,fork),d};
 }
 for(const f of g.r.flights){
  const d=f.start-g.progress;
  if(d>0&&d<125)return {kind:'jump',d};
  if(d<=0&&g.progress<f.end+57&&b.jump&&!b.missedDeck)return {kind:'land'};
 }
 if(g.line===MAIN_LINE)for(const [i,c] of g.r.corners.entries()){
  const d=c.start-g.progress;
  if(d< -8||d>reach||Math.abs(c.angle)<1.21||c.radius>62)continue;
  const next=g.r.corners[i+1],hairpin=next&&next.angle*c.angle>0&&next.start-c.end<18;
  return {kind:hairpin?'hairpin':'square',side:Math.sign(c.angle),d,tight:c.radius<=30||hairpin};
 }
 let prev=ahead(0),angle=0;
 for(let d=6;d<reach;d+=6){
  const q=ahead(d),delta=wrap(q.yaw-prev.yaw);
  if(angle*delta<0&&Math.abs(delta)>.012)angle=0;
  angle+=delta;
  if(Math.abs(angle)>.34)return {kind:'bend',side:Math.sign(angle),tight:Math.abs(angle+wrap(ahead(d+26).yaw-q.yaw))>.81};
  prev=q;
 }
 return null;
}
const turnGlyphs={
 bend:'<path d="M-7 10Q-7-6 8-6M3-11 9-6 4 0"/>',
 square:'<path d="M-8 10V-5H9M3-11 9-5 3 1"/>',
 hairpin:'<path d="M-9 10V-2a8 8 0 0 1 16 0V8M1 2 7 9 13 2"/>',
 fork:'<path d="M-6 10V-10M-11-5-6-10-1-5"/><path stroke="#e2baff" d="M-6 6 10-7H3M10-7V0"/>',
 jump:'<path d="M-13 9V-9M-18-4-13-10-8-4"/><path stroke="none" fill="#ffc47c" d="M-4 10 8 2V10Z"/><path stroke="#ffc47c" d="M-3 3Q7-9 18-7M12-12 18-7 12-2"/>',
 land:'<path stroke="#ffc47c" d="M-10 9 0 1 10 9M-10-1 0-9 10-1"/>'
};
function paintBend(bend){
 const el=h.turnCue;
 if(!bend){if(!el.hidden)el.hidden=true;return;}
 const {kind,side,tight,d}=bend,svg=el.firstElementChild,metres=el.lastElementChild;
 if(el.hidden)el.hidden=false;
 const style=kind+(side<0?'-':'+')+(tight?'!':'');
 if(el.dataset.cue!==style){
  el.dataset.cue=style;svg.innerHTML=turnGlyphs[kind];
  svg.style.transform=side<0?'scaleX(-1)':'';
  svg.style.color=tight?'#ffac73':'#8fffe2';
  svg.style.width=kind==='jump'?'1.95em':'1.55em';
  svg.setAttribute('viewBox',kind==='jump'?'-21 -14 42 28':'-16 -14 32 28');
 }
 const text=d>3?Math.ceil(d)+' m':'';
 if(metres.textContent!==text)metres.textContent=text;
}
function drawInk(v,b,g,t,active,raceHud=true){
 const inkCanvas=h.ink,flash=active?sat(g.flash/1.23):0,fog=active?sat(g.fog/.88):0;
 const near=active?edgeApproach(g,b):0,warn=active&&(g.offTime>0||near>.08);
 const pickup=raceHud&&active&&g.pickFx&&t-g.pickFx.t<.82;
 const rushing=active&&b.jet>.045&&g.seaTime-g.boostAt>=0;
 const incoming=active&&g.meet?.fields.find(f=>f.target===g.slot&&attackInFlight(f,g.meet.time));
 const glints=active&&((b.surface==='ice'&&g.grit.length>0||b.land<.35&&g.spray.length>0)&&b.speed>9||g.hitSpot&&t-g.hitSpot.t<.32);
 const bend=active&&raceHud&&options.guide&&!g.excursion&&!g.meet?.spectating&&h.lapBanner.hidden&&bendPreview(g,b);
 paintBend(bend);
 if(flash<.003&&fog<.003&&!warn&&!pickup&&!rushing&&!glints&&!incoming){inkCanvas.hidden=true;return;}
 inkCanvas.hidden=false;const ctx=inkCanvas.getContext('2d');if(!ctx)return;
 const w=v.w,height=v.h,dpr=Math.min(window.devicePixelRatio||1,2,2560/w,1600/height),W=Math.max(1,Math.round(w*dpr)),H=Math.max(1,Math.round(height*dpr));
 if(inkCanvas.width!==W||inkCanvas.height!==H){inkCanvas.width=W;inkCanvas.height=H;}
 ctx.setTransform(W/w,0,0,H/height,0,0);ctx.clearRect(0,0,w,height);

 if(glints)contactInk(ctx,v,g,b,t);
 if(rushing)boostInk(ctx,v,b,g,t);
 if(incoming){
  const phase=g.meet.time-incoming.born,cx=w*.5,cy=height*.76;
  const gap=reduceMotion?25:18+12*(1-sat(phase/(incoming.kind==='arc'?.34:1.2)));
  ctx.save();ctx.strokeStyle=prizeInk[incoming.kind];ctx.lineWidth=3;ctx.lineJoin='round';ctx.shadowColor='#16333b';ctx.shadowBlur=2;
  for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(cx+side*(gap+11),cy-6);ctx.lineTo(cx+side*gap,cy);ctx.lineTo(cx+side*(gap+11),cy+6);ctx.stroke();}
  prizeShapes??=Object.fromEntries(Object.entries(prizePaths).map(([k,d])=>[k,new Path2D(d)]));
  ctx.translate(cx,cy);ctx.fillStyle=ctx.strokeStyle;ctx.fill(prizeShapes[incoming.kind]);ctx.restore();
 }
 if(warn)boundaryPaint(ctx,v,g,b,near);
 if(pickup)paintPickup(ctx,v,g,t);
 if(fog>.01){const haze=ctx.createRadialGradient(w*.52,height*.45,0,w*.52,height*.45,w*.7);
  haze.addColorStop(0,'rgba(95,112,120,'+fog*.56+')');haze.addColorStop(1,'rgba(44,61,73,'+fog*.77+')');ctx.fillStyle=haze;ctx.fillRect(0,0,w,height);}
 if(flash>.01){const glow=ctx.createRadialGradient(w*.5,height*.42,0,w*.5,height*.42,w*.76);glow.addColorStop(0,'rgba(255,247,209,'+flash*(reduceMotion?.51:.86)+')');glow.addColorStop(1,'rgba(246,200,129,'+flash*.50+')');ctx.fillStyle=glow;ctx.fillRect(0,0,w,height);}
}
