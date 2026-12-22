function course(spec,id){
 // Old films refer to both fork indices and the order of their item boxes.
 if(spec.revision<11&&spec.network)spec={...spec,network:{...spec.network,
  forks:(spec.network.forks||[]).filter(b=>!b.since||b.since<=spec.revision)}};
 const base=spec.tour?.start?[spec.tour.start,spec.tour.start]:surveyCircuit(spec,id);
 let tour=spec.revision>=7?spec.tour:null;
 const layout=tour?surveyStages(base,tour):null,raw=layout?.points||base,arc=[0],scale=spec.design.scale;
 for(let i=1;i<raw.length;i++)arc.push(arc[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]));
 const surveyLength=arc.at(-1),station=followContours(raw,arc,tour?.bends);
 if(tour?.bends)tour=moveStakes(tour,station);
 if(tour){
  // A fourth coordinate moves a feature across the lane in the new layout.
  // Keep the old lateral offset for films recorded before the change.
  const features=(tour.features||spec.features).map(([k,v,l,current=l])=>[k,station(v*surveyLength)/arc.at(-1),spec.revision>=8?current:l]);
  spec={...spec,tour,features,design:{...spec.design,featureMoves:null,chargeBends:tour.charges||[]}};
 }
 const length=arc[arc.length-1],cnt=Math.ceil(length/4),pts=[],seg=[];
 for(let i=0,j=0;i<cnt;i++){
  const s=i*length/cnt;while(arc[j+1]<s)j++;
  pts.push(raw[j].map((v,k)=>lerp(v,raw[j+1][k],(s-arc[j])/(arc[j+1]-arc[j]))));
 }
 for(let i=0;i<cnt;i++){
  const a=pts[i],b=pts[(i+1)%cnt],dx=b[0]-a[0],dz=b[1]-a[1];
  seg.push([dx,dz,1/(dx*dx+dz*dz)]);
 }
 const yaws=pts.map((p,i)=>{const a=pts[mod(i-1,cnt)],b=pts[(i+1)%cnt];return Math.atan2(b[0]-a[0],a[1]-b[1]);});
 const limits=widthLimits(pts,yaws,length/cnt,true);
 const keyS=k=>{if(tour?.start)return station(k);
  const key=clamp(k*40,0,base.length-1),j=Math.min(base.length-2,Math.floor(key));
  const v=layout?lerp(layout.indices[j],layout.indices[j+1],key-j):key,i=Math.min(arc.length-2,Math.floor(v));return lerp(arc[i],arc[i+1],v-i);};
 const network=spec.design.bypasses?{...spec.network,forks:spec.network.forks.map(b=>spec.design.bypasses[b.id]?{...b,offset:0,via:spec.design.bypasses[b.id]}:b)}:spec.network;
 const flatForks=(network.forks||[]).filter(b=>b.offset&&!b.lift).map(b=>b.metres??[keyS(b.from),keyS(b.to)]);
 const chicanes=(spec.design.chicanes||[]).map(({name,knots})=>({name,start:keyS(knots[0][0]),end:keyS(knots.at(-1)[0]),apex:knots.slice(1,-1).map(([k])=>keyS(k))}));
 // A water fork needs a submerged mouth until it clears the whole road.
 // Earlier films still use the old shorelines.
 const decks=spec.revision>=9&&tour?.roads||spec.roads||[];
 const roads=decks.map(([a,b,c,d,h,kind,bank])=>({start:keyS(a),rise:keyS(b),fall:keyS(c),end:keyS(d),h,kind,bank}));
 if(layout)for(const [i,leg] of tour.legs.entries()){
  const origin=layout.stages[i].start;
  for(const [a,b,c,d,h,kind,bank] of leg.decks||[])roads.push({start:station(origin+a),rise:station(origin+b),fall:station(origin+c),end:station(origin+d),h,kind,bank});
 }
 if(tour?.bends)for(const row of [...layout.stages,...layout.corners]){
  row.start=station(row.start);row.end=station(row.end);if(row.s!=null)row.s=station(row.s);
 }
 roads.sort((a,b)=>a.start-b.start);
 const summit=spec.summit&&summitSurface(spec.summit,length);
 if(summit){
  const ends=[0,...tour.bridges.flat(),length];
  for(let i=1;i<ends.length;i++){
   const start=ends[i-1],end=ends[i];
   roads.push({start,rise:start,fall:end,end,kind:i%2?'asphalt':'bridge',h:summit((start+end)/2,0).h});
  }
 }else if(spec.landOnly)roads.push({start:0,rise:0,fall:length,end:length,kind:spec.frozen?'ice':'asphalt',h:Math.round(pts.reduce((m,p)=>Math.max(m,ridgeSurface(...p).h),0))});
 if(spec.district)roads.push({start:0,rise:0,fall:length,end:length,kind:'street',h:9,bank:0});
 const coastal=!!tour?.bridges&&!spec.district&&!spec.landOnly;
 const roadType=(kind,s)=>{
  if(!coastal||kind!=='bridge'&&kind!=='dock'||tour.bridges.some(([a,b])=>s>=a&&s<=b))return kind;
  return id===6?'ice':id===7||id===1?'basalt':id===4?'sand':'asphalt';
 };
 const surfaces=coastal?roads.flatMap(road=>{
  const points=[road.start,...tour.bridges.flat().filter(s=>s>road.start&&s<road.end),road.end];
  return points.slice(1).map((end,i)=>({...road,start:points[i],end,kind:roadType(road.kind,(points[i]+end)/2)}));
 }):roads;
 function profile(s){
  for(const v of roads)if(s>=v.start&&s<=v.end){
   const rising=s<v.rise,falling=s>v.fall,len=rising?v.rise-v.start:v.end-v.fall;
   const t=rising?(s-v.start)/len:falling?(v.end-s)/len:1,blend=t*t*(3-2*t);
   return {h:-1.05+(v.h+1.05)*blend,grade:(rising?1:falling?-1:0)*(v.h+1.05)*6*t*(1-t)/len,bank:v.bank*blend*flatForks.reduce((k,[a,b])=>k*smooth01(Math.max(a-s,s-b,0)/18),1),kind:v.kind};
  }
  return {h:-1.05,grade:0,bank:0,kind:'water'};
 }
 const sectionAt=spec.revision>=9&&tour?.lanes?lanePlan(tour,surfaces,length):null;
 function at(s){
  s=mod(s,length);const u=s*cnt/length,i=Math.min(cnt-1,Math.floor(u)),t=u-i,a=pts[i],d=seg[i];
  const yaw=turn(yaws[i],yaws[(i+1)%cnt],t),x=a[0]+t*d[0],z=a[1]+t*d[1],fx=Math.sin(yaw),fz=-Math.cos(yaw);
  const ground=summit?summit(s,wrap(yaws[(i+3)%cnt]-yaws[mod(i-2,cnt)])*cnt/(5*length)):spec.district?townSurface(x,z,fx,fz):spec.landOnly?ridgeSurface(x,z,fx,fz):profile(s);
  if(summit&&tour.bridges.some(([a,b])=>s>=a&&s<=b))ground.kind='bridge';
  if(caveRuns[id])glacierFloor(id,s,ground);
  if(tour?.hills)for(const [a,b,c,d,lift] of tour.hills){
   if(s<=a||s>=d)continue;
   const u=s<b?(s-a)/(b-a):s>c?(d-s)/(d-c):1;
   ground.h+=lift*smooth01(u);
   ground.grade+=lift*6*u*(1-u)*(s<b?1/(b-a):-1/(d-c));
  }
  if(spec.frozen)ground.kind='ice';
  if(coastal)ground.kind=roadType(ground.kind,s);
  const blendLanes=sectionAt?sectionAt(s,ground):0;
  if(ground.lanes){
   return {s,line:MAIN_LINE,x,z,yaw,fx,fz,w:ground.lanes*lanePitch*.5,...ground};
  }
  const lap=u/cnt,pinch=(centre,span)=>Math.max(0,1-((lap-centre)/span)**2)**2;
  const extra=id===8?4.7*pinch(.08,.10)-4.0*pinch(.47,.062)+3.3*pinch(.68,.08):spec.frozen?4.2*pinch(.34,.12)-4.9*pinch(.155,.10)-3.7*pinch(.52,.09):0;
  let nominal=spec.width+extra+1.6*Math.sin(3*lap*TAU+id)*Math.sin(2*lap*TAU+.7);
  if(layout){
   // Tight entries narrow progressively. Keep the wider runoff at the exit.
   for(const c of layout.corners){
    if(c.radius>34||s<c.start-52||s>c.end+37)continue;
    const w=Math.max(spec.district?6.8:id===4?11.9:8.6,c.radius*.4);
    nominal=Math.min(nominal,lerp(w,nominal,smooth01(Math.max((c.start-s)/52,(s-c.end)/37,0))));
   }
  }
  const fromStart=Math.min(s,length-s);
  // Every narrowing has a surveyed entry, usable throat and separate exit.
  // The same half-width feeds the mesh, contact, navigation and drivers.
  for(const [a,b,c,d,half] of tour?.narrows||[]){
   if(s<a)break;
   if(s>=d)continue;
   const weight=smooth01(Math.min((s-a)/(b-a),(d-s)/(d-c)));
   nominal=lerp(nominal,Math.min(half,nominal),weight);break;
  }
  // Keep the first grid rows intact, then taper to race width over a longer run.
  const taper=spec.revision>=5?(spec.district?132:96):65;
  const width=fromStart<taper?nominal+Math.max(0,gridApronWidth-nominal)*smooth01((taper-fromStart)/(taper-18)):nominal;
  const natural=Math.min(width,lerp(limits[i],limits[(i+1)%cnt],t)-(ground.kind==='water'?0:1.7));
  const w=blendLanes?lerp(natural,ground.approach,blendLanes):natural;
  return {s,line:MAIN_LINE,x,z,yaw,fx,fz,w,...ground};
 }
 function nearest(x,z,hint,stayLocal=false,levelY=null){
  let best=Infinity,u=0;
  const local=Number.isFinite(hint),center=local?Math.floor(mod(hint,length)*cnt/length):0;
  for(let j=local?-12:0;j<(local?13:cnt);j++){const i=local?mod(center+j,cnt):j,a=pts[i],d=seg[i],px=x-a[0],pz=z-a[1],t=sat((px*d[0]+pz*d[1])*d[2]);
   const dx=px-d[0]*t,dz=pz-d[1]*t,sq=dx*dx+dz*dz;if(sq<best){if(levelY!==null){if(sq>(spec.width+3.5)**2)continue;const q=at((i+t)*length/cnt);if(!nearSurface({...q,side:-dx*q.fz+dz*q.fx},levelY))continue;}best=sq;u=i+t;}
  }
  if(best===Infinity)return null;
  if(local&&!stayLocal&&best>68*68)return nearest(x,z);
  const s=mod(u*length/cnt,length),q=at(s);return {...q,s,dist:Math.sqrt(best),side:(x-q.x)*(-q.fz)+(z-q.z)*q.fx};
 }

 if(spec.revision>=11&&spec.diverters){
  // These stations were surveyed on the final route, after applying bends.
  const additions=spec.diverters.map(d=>({...d,at:d.s+31,end:d.s+91,
   lane:d.side*clamp(at(d.s).w*.50,3.45,6.2)}));
  tour={...tour,devices:[...tour.devices,...additions]};spec={...spec,tour};
 }
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
 const medals=spec.medals;
 const caves=caveRuns[id]?.map(row=>row.map(station)),gorges=gorgeSpans.map(row=>row.map(station));
 const route=compileNetwork({...spec,id,scale,medals,network,chicanes,stages:layout?.stages||[],corners:layout?.corners||[],streetCorners:spec.district?spec.keys.map((_,i)=>keyS(i)):undefined,caves,gorges,station,coastal,roads:surfaces,at,nearest,pts,length,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]},keyS);
 route.relaySite=branchRelay(route);
 return route;
}
const earlierFilmCourses=new Map();
function recordedCourse(id,revision=3){
 const current=courses[id],live=ROUTES[id];
 if(!current||revision>=current.revision)return current;
 // Replays use the original geometry, timing targets and feature order.
 if(live.tour){
  if(revision>=9&&(!live.summit||revision>=10)){
   const version=live.summit?10:9,key=id+':'+version;
   if(!earlierFilmCourses.has(key))earlierFilmCourses.set(key,course({...live,revision:version},id));
   return earlierFilmCourses.get(key);
  }
  if(revision===8||live.summit){
   const version=live.summit&&revision>=9?9:8,key=id+':'+version;
   if(!earlierFilmCourses.has(key)){
    const survey=live.viaduct?pineOldAlignment(live):live;
    earlierFilmCourses.set(key,course({...survey,revision:version},id));
   }
   return earlierFilmCourses.get(key);
  }
  if(revision>=7){
   const key=id+':7',tour={...live.tour};
   delete tour.narrows;delete tour.devices;delete tour.bridges;delete tour.bends;
   if(!earlierFilmCourses.has(key))earlierFilmCourses.set(key,course({...live,revision:7,tour},id));
   return earlierFilmCourses.get(key);
  }
  const old={...live,revision:6,medals:live.tour.oldMedals};
  delete old.tour;
  if(revision>=6){
   const key=id+':6';
   if(!earlierFilmCourses.has(key))earlierFilmCourses.set(key,course(old,id));
   return earlierFilmCourses.get(key);
  }
  return legacyCourse(old,id,revision);
 }
 return legacyCourse(live,id,revision);
}
function legacyCourse(live,id,revision){
 const spec={...live,...live.layoutBefore6},prior=spec.previousSurvey;
 const version=revision>=spec.revision?spec.revision:Math.min(revision,prior?.revision??3);
 const key=id+':'+version;
 if(!earlierFilmCourses.has(key)){
  if(version<spec.revision){
   if(prior?.lastKey)spec.keys=[...spec.keys.slice(0,-1),prior.lastKey];
   if(prior?.features)spec.features=prior.features;
   const design={...spec.design};
   if(prior?.apices)design.apices=prior.apices;
   if(prior?.chicanes)design.chicanes=prior.chicanes;
   if(version<=3)Object.assign(design,{chicanes:[],bypasses:null,featureMoves:null});
   spec.design=design;
  }
  earlierFilmCourses.set(key,course({...spec,revision:version},id));
 }
 return earlierFilmCourses.get(key);
}
