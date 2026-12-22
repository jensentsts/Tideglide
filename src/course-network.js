// Section and junction positions refer to the numbered control points of each circuit.
// A crossed pair has two different stations even when its world coordinates coincide.
const TRACK_PLANS=ROUTES.map(r=>r.network);
const MAIN_LINE='main';
// Scale the survey, not the vehicles or the driveable widths. A land apex is an offset in metres,
// centred at a survey station and blended to zero before the next straight or shoreline.
const CIRCUIT_DESIGNS=ROUTES.map(r=>r.design);
// Authored in survey stations: changing the length of a bend carries its section and shore with it.
function surveyChicanes(raw,chicanes){
 if(!chicanes?.length)return raw;
 const result=raw.slice();
 for(const {knots} of chicanes){
  for(let j=1;j<knots.length;j++){
   const [start,a]=knots[j-1],[end,b]=knots[j];
   for(let i=Math.ceil(start*40);i<end*40;i++){
    const t=(i/40-start)/(end-start),offset=lerp(a,b,(1-Math.cos(Math.PI*t))*.5);
    const before=raw[i-1],after=raw[i+1],dx=after[0]-before[0],dz=after[1]-before[1],scale=offset/Math.hypot(dx,dz);
    result[i]=[raw[i][0]-dz*scale,raw[i][1]+dx*scale];
   }
  }
 }
 return result;
}
function surveyCircuit(spec,id){
 if(spec.district)return surveyChicanes(townSurvey(spec),spec.design.chicanes);
 const {scale,apices}=spec.design,plan=spec.network,n=spec.keys.length;
 const keys=spec.keys.map((p,i)=>{
  const fixed=!i||spec.landOnly||(spec.roads||[]).some(([a,,,b])=>i>=a-.6&&i<=b+.6)||(plan.forks||[]).some(b=>i>=b.from-1&&i<=b.to+1)||(plan.crossings||[]).some(c=>i===c.upper||i===c.lower);
  const fair=fixed?0:.23;
  return p.map((v,k)=>(v+fair*(spec.keys[mod(i-1,n)][k]+spec.keys[(i+1)%n][k]-2*v))*scale);
 });
 const raw=[];
 for(let i=0;i<n;i++){
  const a=keys[mod(i-1,n)],b=keys[i],c=keys[(i+1)%n],d=keys[(i+2)%n];
  for(let j=0;j<40;j++){
   const t=j/40,location=[],tangent=[];
   for(let k=0;k<2;k++){const v=c[k]-a[k],q=2*a[k]-5*b[k]+4*c[k]-d[k],u=-a[k]+3*b[k]-3*c[k]+d[k];location[k]=b[k]+.5*t*(v+t*(q+t*u));tangent[k]=.5*(v+t*(2*q+3*t*u));}
   let side=0;for(const [at,span,offset] of apices){const x=(i+t-at)/span;if(Math.abs(x)<1)side+=offset*(1-x*x)**3;}
   if(side){const length=Math.hypot(...tangent);location[0]-=tangent[1]*side/length;location[1]+=tangent[0]*side/length;}
   raw.push(location);
  }
 }
 raw.push(raw[0]);return surveyChicanes(raw,spec.design.chicanes);
}
const pavedShoulder=.9;
const drivingWidth=q=>q.w+(q.kind==='alley'?.24:q.lanes?pavedShoulder:q.kind&&q.kind!=='water'?1.7:0);
// Lane pitch leaves room for the 4.22 m wide catamaran. The existing
// shoulder is outside the painted carriageway. Never scale the through
// lanes to follow a bank, corner radius, or grid apron.
const lanePitch=5.6;
function lanePlan(tour,surfaces,length){
 const [initial,...changes]=tour.lanes;
 const slips=[];
 for(const road of surfaces){
  if(!['asphalt','bridge','dock'].includes(road.kind))continue;
  if(road.start>0)slips.push(road.start);
  if(road.end<length)slips.push(road.end);
 }
 let n=initial;
 const sections=changes.map(([start,end,next,side=0])=>{
  const count=Math.abs(n-next);
  const left=side<0?count:side>0?0:Math.floor(count/2);
  const span={start,end,from:n,to:next,keep:Math.min(n,next),left,right:count-left};
  n=next;return span;
 });
 // Only a real crossing gets lane markings on an unpaved course.
 return (s,q)=>{
  const paved=q.kind==='street'||q.kind==='asphalt'||q.kind==='bridge'||q.kind==='dock';
  let shoulder=0,station=s;
  if(!paved){
   for(const mouth of slips){
    const distance=Math.abs(mouth-s);
    if(distance>=80)continue;
    const weight=smooth01(1-distance/Math.min(80,mouth-20,length-mouth-20));
    if(weight>shoulder){shoulder=weight;station=mouth;}
   }
   if(!shoulder)return 0;
  }
  let count=initial;
  for(const span of sections){
   if(station<span.start)break;
   if(station>=span.end){count=span.to;continue;}
   const t=smooth01((station-span.start)/(span.end-span.start));
   count=lerp(span.from,span.to,t);
   if(paved)q.merge=span;
   break;
  }
  if(paved)q.lanes=count;
  else q.approach=count*lanePitch*.5+pavedShoulder-(q.kind==='water'?0:1.7);
  return shoulder;
 };
}
function ridgeSurface(x,z,fx=0,fz=-1){
 const a=(x-130)*.0057-z*.0023,b=z*.0071+.34,c=x*.0099+z*.0041;
 let h=24+10.2*Math.sin(a)+7.2*Math.sin(b)+4*Math.cos(c),dx=.05814*Math.cos(a)-.0396*Math.sin(c),dz=-.02346*Math.cos(a)+.05112*Math.cos(b)-.0164*Math.sin(c);
 // The far side of the pass climbs to a watershed, then descends
 // into the old quarry. Derivatives also drive wheel contact on the slope.
 if(x>380&&z< -522){
  const u=sat((x-380)/380),v=sat((-z-522)/565);
  h+=67*smooth01(u)*smooth01(v);
  dx+=67*6*u*(1-u)*smooth01(v)/380;dz-=67*smooth01(u)*6*v*(1-v)/565;
 }
 if(x< -628){
  const u=sat((-628-x)/693);
  h+=52*smooth01(u);dx-=52*6*u*(1-u)/693;
 }
 const u=(x-389)/70,v=(z+398)/31,fall=1-u*u-v*v;
 if(fall>0){
  const angle=(x-389)*.58+(z+398)*.15,relief=.12*Math.sin(angle)+.04*Math.sin(1.63*angle+.5),slope=.12*Math.cos(angle)+.0652*Math.cos(1.63*angle+.5);
  h+=fall**3*relief;dx+=fall**3*slope*.58-6*fall*fall*u/70*relief;dz+=fall**3*slope*.15-6*fall*fall*v/31*relief;
 }
 return {h,grade:dx*fx+dz*fz,bank:-dx*fz+dz*fx,kind:'asphalt'};
}
const nearSurface=(q,y)=>Math.abs(y-Math.max(0,q.h+q.bank*q.side))<3.1;
// Bound the inside edge by the local turning radius. Feather a narrowing into both approaches.
function widthLimits(points,yaws,spacing,loop){
 const n=points.length,limits=yaws.map((yaw,i)=>{
  const j=loop?(i+1)%n:Math.min(n-1,i+1),angle=Math.abs(wrap(yaws[j]-yaw));
  return angle>.001?.78*Math.hypot(points[j][0]-points[i][0],points[j][1]-points[i][1])/angle:1e4;
 });
 for(let pass=0;pass<(loop?2:1);pass++){
  for(let i=0;i<n;i++)if(i||loop)limits[i]=Math.min(limits[i],limits[(i+n-1)%n]+spacing*.22);
  for(let i=n-1;i>=0;i--)if(i<n-1||loop)limits[i]=Math.min(limits[i],limits[(i+1)%n]+spacing*.22);
 }return limits;
}
// Entry width, exit width and available traction depend on the actual
// metres travelled on this branch, including its tighter inside bends.
const forkThroats={
 reef:[4.7,5.5],inlet:[4.3,4.2],viaduct:[6.2,5.65],glacierSaddle:[5.4,4.8],
 lagoon:[5.2,4.7],rim:[6,5.1],terrace:[6.1,5.3],frostRidge:[4.7,4.25],
 iceShelf:[5.3,4.7],willow:[3.6,3.35],millstream:[5.1,4.8],arcade:[3.8,3.6],southLane:[3.5,3.15]
};
function cleanLineWidth(q){
 return q.w*(q.kind==='alley'||q.kind==='cobbles'?.84:.72);
}
function buildFork(spec,mainAt,stationAt,revision){
 const start=spec.metres?.[0]??stationAt(spec.from),end=spec.metres?.[1]??stationAt(spec.to),entry=mainAt(start),exit=mainAt(end),points=[],arc=[0];
 const shelf=revision>=9&&spec.lift?94:0;
 const mouth=shelf||Math.min(spec.option?116:94,(end-start)*.30);
 // Separate the decks horizontally before climbing. Keep the return
 // crossing inside the mountain, with identical splits at either portal.
 const reach=shelf&&spec.shelfOffset||spec.offset||0;
 const offsetAt=s=>reach*smooth01((s-start)/mouth)*smooth01((end-s)/mouth)*
  (spec.lift?Math.cos(Math.PI*sat((s-start-shelf)/(end-start-2*shelf))):1);
 if(spec.offset){
  const n=Math.ceil((end-start)/2.35);
  for(let i=0;i<=n;i++){const s=lerp(start,end,i/n),q=mainAt(s),off=offsetAt(s);points.push([q.x-q.fz*off,q.z+q.fx*off]);}
 }else{
  const controls=[[entry.x,entry.z],...spec.via,[exit.x,exit.z]],samples=[],dist=[0];
  for(let i=0;i<controls.length-1;i++){
   const b=controls[i],c=controls[i+1],span=Math.hypot(c[0]-b[0],c[1]-b[1]);
   const a=controls[i-1]||[c[0]-2*span*entry.fx,c[1]-2*span*entry.fz],d=controls[i+2]||[b[0]+2*span*exit.fx,b[1]+2*span*exit.fz];
   const steps=Math.max(10,Math.ceil(span/2));
   for(let j=0;j<steps;j++){const t=j/steps;samples.push(b.map((v,k)=>.5*(2*v+(c[k]-a[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t)));}
  }
  samples.push(controls.at(-1));
  for(let j=1;j<samples.length;j++)dist.push(dist[j-1]+Math.hypot(samples[j][0]-samples[j-1][0],samples[j][1]-samples[j-1][1]));
  const n=Math.ceil(dist.at(-1)/2.5);
  for(let i=0,j=0;i<=n;i++){const m=dist.at(-1)*i/n;while(j<dist.length-2&&dist[j+1]<m)j++;
   points.push(samples[j].map((v,k)=>lerp(v,samples[j+1][k],(m-dist[j])/(dist[j+1]-dist[j]))));}
 }
 const count=points.length-1,stations=points.map((_,i)=>lerp(start,end,i/count));
 for(let i=1;i<=count;i++)arc.push(arc[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 const length=arc[count],yaws=points.map((p,i)=>i===0?entry.yaw:i===count?exit.yaw:Math.atan2(points[i+1][0]-points[i-1][0],points[i-1][1]-points[i+1][1]));
 // Progress follows physical metres through a shared mouth, even when the shortcut saves distance.
 if(spec.via)for(let i=0;i<=count;i++)stations[i]=start+arc[i]+(end-start-length)*smooth01(arc[i]/length);
 const limits=widthLimits(points,yaws,length/count,false);
 function coord(s){
  if(!spec.via)return sat((s-start)/(end-start))*count;
  let lo=0,hi=count-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(stations[mid+1]<s)lo=mid+1;else hi=mid;}
  return lo+sat((s-stations[lo])/(stations[lo+1]-stations[lo]));
 }
 function metresAt(s){const v=coord(s),i=Math.min(count-1,Math.floor(v));return lerp(arc[i],arc[i+1],v-i);}
 function stationAtMetres(m){let lo=0,hi=count-1;while(lo<hi){const k=(lo+hi)>>1;if(arc[k+1]<m)lo=k+1;else hi=k;}return lerp(stations[lo],stations[lo+1],sat((m-arc[lo])/(arc[lo+1]-arc[lo])));}
 // Keep a slipway at street level until both full-width roads have physically separated.
 function levelMouth(reverse){
  const reach=Math.min(145,length*.28),road=[];
  for(let d=-12;d<=reach+18;d+=3)road.push(mainAt(reverse?end-d:start+d));
  for(let j=1;j<count;j++){
   const i=reverse?count-j:j,p=points[i],d=reverse?length-arc[i]:arc[i];
   if(d>=reach||road.every(q=>Math.hypot(q.x-p[0],q.z-p[1])>q.w+spec.width+2.4))return d;
  }
  return reach;
 }
 const creekMouths=spec.surface==='creek'?[levelMouth(false),length-levelMouth(true)]:null;
 const laneCount=revision>=9&&(spec.lanes||({willow:1,southLane:1,arcade:2,terrace:2,viaduct:3})[spec.id]);
 function at(s){
  const v=coord(s),u=v/count,i=Math.min(count-1,Math.floor(v)),t=v-i,head=turn(yaws[i],yaws[i+1],t),ref=mainAt(s),water=spec.surface==='water';
  const fx=Math.sin(head),fz=-Math.cos(head),x=lerp(points[i][0],points[i+1][0],t),z=lerp(points[i][1],points[i+1][1],t);
  let w=Math.min(lerp(ref.w,spec.width,smooth01(Math.min(u,1-u)/.20)),lerp(limits[i],limits[i+1],t)-(water?0:1.7));
  // The old town lanes and the forestry track are single carriageways.
  // Their mouths meet the main road at its edge instead of inheriting its width.
  if(laneCount)w=laneCount*lanePitch/2;
  const gates=!laneCount&&revision>=8&&forkThroats[spec.id];
  if(gates){
   const metre=lerp(arc[i],arc[i+1],t),throat=Math.min(110,length*.285);
   for(const j of [0,1]){
    const distance=j?length-metre:metre;
    const pinch=smooth01(1-Math.max(0,Math.abs(distance-throat)-15)/(throat*.68));
    w=lerp(w,Math.min(w,gates[j]),pinch);
   }
  }
  const ratio=(stations[i+1]-stations[i])/(arc[i+1]-arc[i]);
  let deck={h:water?-1.05:ref.h,grade:water?0:ref.grade*ratio,bank:0,kind:spec.surface};
  if(spec.surface==='asphalt')deck=ridgeSurface(x,z,fx,fz);
  if(spec.alpine)deck=pineForkSurface(spec,mainAt,ref,x,z,fx,fz,ratio,lerp(arc[i],arc[i+1],t),length);
  if(spec.lift){
   const level=shelf?78:38,lift=passBlend(s,start+level,end-level,Math.min(155,(end-start)*(shelf?.246:.31)));
   const cross=shelf?offsetAt(s)*ref.bank:0;
   deck.h+=lerp(cross,spec.lift,lift.v);
   deck.grade+=(spec.lift-cross)*lift.d*ratio;
   deck.bank=ref.bank*(1-lift.v);
   if(shelf){
    const lean=wrap(head-ref.yaw);
    deck.grade+=Math.sin(lean)*deck.bank;
    deck.bank=deck.bank*Math.cos(lean)-Math.sin(lean)*ref.grade*(1-lift.v);
   }
  }
  if(['alley','cobbles','creek'].includes(spec.surface)){
   deck=townSurface(x,z,fx,fz);deck.kind=spec.surface;
   if(creekMouths){const d=lerp(arc[i],arc[i+1],t),ramp=passBlend(d,creekMouths[0],creekMouths[1],spec.option?64:43),drop=deck.h+1.2;
    deck.h-=drop*ramp.v;deck.grade=deck.grade*(1-ramp.v)-drop*ramp.d;deck.bank*=1-ramp.v;deck.kind=deck.h<-.45?'water':'slipway';}
  }
  if(laneCount)deck.lanes=laneCount;
  return {x,z,yaw:head,fx,fz,w:laneCount?w:Math.max(spec.surface==='alley'?1.95:3.5,w),...deck,s,line:spec.id};
 }
 function nearest(x,z,hint){
  const center=Number.isFinite(hint)?Math.round(coord(hint)):null,first=center===null?0:Math.max(0,center-25),last=center===null?count:Math.min(count,center+25);
  let sq=Infinity,fraction=0;
  for(let i=first;i<last;i++){const p=points[i],q=points[i+1],dx=q[0]-p[0],dz=q[1]-p[1];
   const t=sat(((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz)),dist=(x-p[0]-dx*t)**2+(z-p[1]-dz*t)**2;if(dist<sq){sq=dist;fraction=(i+t)/count;}}
  const v=fraction*count,i=Math.min(count-1,Math.floor(v)),q=at(lerp(stations[i],stations[i+1],v-i));
  return {...q,dist:Math.sqrt(sq),side:-(x-q.x)*q.fz+(z-q.z)*q.fx};
 }
 return {...spec,start,end,length,at,nearest,points,stations,offsetAt,metresAt,stationAtMetres,shelf};
}
function compileNetwork(r,stationAt){
 const plan=r.network,mainAt=r.at,mainNearest=r.nearest,branches=(plan.forks||[]).map(f=>buildFork(f.via?{...f,via:f.via.map(p=>p.map(v=>v*r.scale))}:f,mainAt,stationAt,r.revision));
 const lines=new Map(branches.map(b=>[b.id,b])),sections=plan.sections.map(([key,name],i)=>({id:i,name,start:stationAt(key),end:i+1<plan.sections.length?stationAt(plan.sections[i+1][0]):r.length}));
 if(!r.tour?.start)for(const stage of r.stages){
  const offset=sections.some(s=>Math.abs(s.start-stage.start)<.1)?26:0;
  sections.push({name:stage.name,start:stage.start+offset});
 }
 sections.sort((a,b)=>a.start-b.start);
 sections.forEach((s,i)=>{s.id=i;s.end=sections[i+1]?.start??r.length;});
 const nodes=[],edges=[],byStation=new Map(),paths=new Map();
 const keyFor=(s,line)=>line+'@'+Math.round(s*1000);
 function node(s,role,line=MAIN_LINE){
  const station=Math.abs(s-r.length)<.00001?0:s,key=keyFor(station,line);let n=byStation.get(key);
  if(!n){const q=line===MAIN_LINE?mainAt(station):lines.get(line).at(s);n={id:nodes.length,line,s:station,x:q.x,z:q.z,h:q.h,roles:[],out:[],into:[]};nodes.push(n);byStation.set(key,n);}
  if(!n.roles.includes(role))n.roles.push(role);return n;
 }
 function sectionAt(s){let i=sections.length-1;while(i>0&&sections[i].start>s)i--;return sections[i];}
 const startNode=node(0,'finish');sections.forEach(s=>node(s.start,'section'));
 if(!r.landOnly)for(const road of r.roads)for(const [edge,role] of [['start','shore'],['rise','crest'],['fall','descent'],['end','shore']])node(road[edge],role);
 const crossings=(plan.crossings||[]).map(c=>({upper:node(stationAt(c.upper),'over'),lower:node(stationAt(c.lower),'under')}));
 for(const [upper,lower] of r.tour?.crossings||[])crossings.push({upper:node(upper,'over'),lower:node(lower,'under')});
 function crossing(b,s,t){
  const main=mainAt(s),fork=b.at(t),rise=fork.h-main.h;if(Math.abs(rise)<6)return;
  const high=rise>0?node(t,'over',b.id):node(s,'over'),low=rise>0?node(s,'under'):node(t,'under',b.id);
  if(!crossings.some(c=>c.upper===high&&c.lower===low))crossings.push({upper:high,lower:low});
 }
 for(const b of branches){
  b.entry=node(b.start,'split');b.exit=node(b.end,'merge');
  if(b.lift){const s=(b.start+b.end)/2;crossing(b,s,s);}
  if(b.surface!=='creek')continue;
  for(let i=0;i<b.points.length-1;i++){
   const p=b.points[i],f=b.points[i+1],fx=f[0]-p[0],fz=f[1]-p[1];if(b.stations[i]<b.start+55||b.stations[i]>b.end-55)continue;
   for(let j=0;j<r.pts.length;j++){
    const a=r.pts[j],d=r.pts[(j+1)%r.pts.length],dx=d[0]-a[0],dz=d[1]-a[1],den=fx*dz-fz*dx;
    if(Math.abs(den)<.000001)continue;
    const x=a[0]-p[0],z=a[1]-p[1],u=(x*dz-z*dx)/den,v=(x*fz-z*fx)/den;
    if(u>=0&&u<1&&v>=0&&v<1)crossing(b,(j+v)*r.length/r.pts.length,lerp(b.stations[i],b.stations[i+1],u));
   }
  }
 }

 function connect(line,points){
  const list=[];
  for(let i=1;i<points.length;i++){const [start,from]=points[i-1],[end,to]=points[i],b=lines.get(line),s=(start+end)/2,q=b?b.at(s):mainAt(s);
   const e={id:edges.length,line,from:from.id,to:to.id,start,end,length:b?b.metresAt(end)-b.metresAt(start):end-start,section:sectionAt(s).id,surface:q.kind,grade:q.grade};
   edges.push(e);list.push(e);from.out.push(e.id);to.into.push(e.id);
  }paths.set(line,list);
 }
 const ordered=list=>list.sort((a,b)=>a[0]-b[0]);
 connect(MAIN_LINE,[...ordered(nodes.filter(n=>n.line===MAIN_LINE).map(n=>[n.s,n])),[r.length,startNode]]);
 for(const b of branches){
  for(const sec of sections)if(sec.start>b.start+.01&&sec.start<b.end-.01)node(sec.start,'section',b.id);
  if(b.surface!=='water')for(const road of r.roads)for(const s of [road.rise,road.fall])if(s>b.start+.01&&s<b.end-.01)node(s,'slope',b.id);
  connect(b.id,[[b.start,b.entry],...ordered(nodes.filter(n=>n.line===b.id).map(n=>[n.s,n])),[b.end,b.exit]]);
 }
 const roadAt=(s,line=MAIN_LINE)=>{const b=lines.get(line);return b&&s>=b.start-.00001&&s<=b.end+.00001?b.at(s):mainAt(s);};
 function edgeAt(s,line=MAIN_LINE){
  const b=lines.get(line),list=paths.get(b&&s>=b.start&&s<b.end?line:MAIN_LINE);s=mod(s,r.length);
  let low=0,high=list.length-1;while(low<high){const mid=(low+high)>>1;if(s>=list[mid].end)low=mid+1;else high=mid;}return list[low];
 }
 // A line change is possible only through its shared entry or exit. Nearby XZ coordinates alone never connect decks.
 function locate(x,z,hint,line=MAIN_LINE,direction=0,yaw=null){
  const base=mainNearest(x,z,hint,true),active=lines.get(line);
  for(const b of active?[active]:branches){
   const mouth=Math.min(72,(b.end-b.start)*.34),atStart=hint>=b.start-8&&hint<=b.start+mouth,atEnd=hint>=b.end-mouth&&hint<=b.end+8;
   if(!active&&(!atStart&&!atEnd||direction>0&&!atStart||direction<0&&!atEnd))continue;
   const rival=b.nearest(x,z,hint),delta=1.15;
   if(active){
    if((atStart||atEnd)&&base.dist+delta<rival.dist)return base;
    return rival;
   }
   // At a shared mouth a car may straddle both centre lines for several frames.
   // Keep its line while its heading still follows the main road.
   if(b.option&&yaw!==null&&base.dist<drivingWidth(base)&&
      Math.abs(wrap(yaw-rival.yaw))>Math.abs(wrap(yaw-base.yaw))+.13)continue;
   if((!direction||base.dist>(b.surface==='alley'?3.6:2.2))&&rival.dist+delta<base.dist&&rival.dist<=rival.w+1.5&&rival.s>b.start+.5&&rival.s<b.end-.5)return rival;
  }
  return base;
 }
 function rejoin(x,z,y,local){
  if(local.dist<=drivingWidth(local)+.45&&nearSurface(local,y))return local;
  let found=null;const accept=q=>{if(q&&q.dist<=drivingWidth(q)&&nearSurface(q,y)&&(!found||q.dist<found.dist))found=q;};
  accept(mainNearest(x,z,undefined,false,y));for(const b of branches)accept(b.nearest(x,z));return found||local;
 }
 function nearestCorridor(x,z){
  let best=mainNearest(x,z);for(const b of branches){const q=b.nearest(x,z);if(q.dist-q.w<best.dist-best.w)best=q;}return best;
 }
 function openSide(q,side){
  const x=q.x-q.fz*side,z=q.z+q.fx*side;
  for(const b of branches){
   if(Math.min(Math.abs(q.s-b.start),Math.abs(q.s-b.end))>85)continue;
   const other=q.line===b.id?mainNearest(x,z,q.s,true):b.nearest(x,z,q.s);
   if(other.dist<other.w+1&&Math.abs(Math.max(0,other.h)-Math.max(0,q.h))<1.6)return true;
  }return false;
 }

 const bounds=r.bounds.slice();for(const b of branches)for(const [x,z] of b.points){bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);}
 const flights=(r.tour?.crossings||[]).map(([upper,lower])=>{
  const q=mainAt(upper),lane=q.w*.61;
  return {upper,lower,lane,ramp:upper-27,start:upper-19,end:upper+19,edge:lane-4.32};
 });
 const decks=r.viaduct?[...flights,r.viaduct]:flights;
 return {...r,flights,decks,bounds,at:roadAt,locate,rejoin,edgeAt,nearestCorridor,openSide,topology:{nodes,edges,paths,sections,crossings,branches,lines,sectionAt}};
}
