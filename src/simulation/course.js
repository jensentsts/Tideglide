function course(spec,id){
 const raw=surveyCircuit(spec,id),arc=[0],scale=spec.design.scale;
 for(let i=1;i<raw.length;i++)arc.push(arc[i-1]+Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]));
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
 const keyS=k=>{const v=clamp(k*40,0,arc.length-1),i=Math.min(arc.length-2,Math.floor(v));return lerp(arc[i],arc[i+1],v-i);};
 const network=spec.design.bypasses?{...spec.network,forks:spec.network.forks.map(b=>spec.design.bypasses[b.id]?{...b,offset:0,via:spec.design.bypasses[b.id]}:b)}:spec.network;
 const flatForks=(network.forks||[]).filter(b=>b.offset&&!b.lift).map(b=>[keyS(b.from),keyS(b.to)]);
 const chicanes=(spec.design.chicanes||[]).map(({name,knots})=>({name,start:keyS(knots[0][0]),end:keyS(knots.at(-1)[0]),apex:knots.slice(1,-1).map(([k])=>keyS(k))}));
 const roads=(spec.roads||[]).map(([a,b,c,d,h,kind,bank])=>({start:keyS(a),rise:keyS(b),fall:keyS(c),end:keyS(d),h,kind,bank}));
 if(spec.landOnly)roads.push({start:0,rise:0,fall:length,end:length,kind:spec.frozen?'ice':'asphalt',h:Math.round(pts.reduce((m,p)=>Math.max(m,ridgeSurface(...p).h),0))});
 if(spec.district)roads.push({start:0,rise:0,fall:length,end:length,kind:'street',h:9,bank:0});
 function profile(s){
  for(const v of roads)if(s>=v.start&&s<=v.end){
   const rising=s<v.rise,falling=s>v.fall,len=rising?v.rise-v.start:v.end-v.fall;
   const t=rising?(s-v.start)/len:falling?(v.end-s)/len:1,blend=t*t*(3-2*t);
   return {h:-1.05+(v.h+1.05)*blend,grade:(rising?1:falling?-1:0)*(v.h+1.05)*6*t*(1-t)/len,bank:v.bank*blend*flatForks.reduce((k,[a,b])=>k*smooth01(Math.max(a-s,s-b,0)/18),1),kind:v.kind};
  }
  return {h:-1.05,grade:0,bank:0,kind:'water'};
 }
 function at(s){
  s=mod(s,length);const u=s*cnt/length,i=Math.min(cnt-1,Math.floor(u)),t=u-i,a=pts[i],d=seg[i];
  const yaw=turn(yaws[i],yaws[(i+1)%cnt],t),x=a[0]+t*d[0],z=a[1]+t*d[1],fx=Math.sin(yaw),fz=-Math.cos(yaw),ground=spec.district?townSurface(x,z,fx,fz):spec.landOnly?ridgeSurface(x,z,fx,fz):profile(s);
  if(caveRuns[id])glacierFloor(id,s,ground);
  if(spec.frozen)ground.kind='ice';
  const lap=u/cnt,pinch=(centre,span)=>Math.max(0,1-((lap-centre)/span)**2)**2;
  const extra=id===8?4.7*pinch(.08,.10)-4.0*pinch(.47,.062)+3.3*pinch(.68,.08):spec.frozen?4.2*pinch(.34,.12)-4.9*pinch(.155,.10)-3.7*pinch(.52,.09):0;
  const nominal=spec.width+extra+1.6*Math.sin(3*lap*TAU+id)*Math.sin(2*lap*TAU+.7);
  const fromStart=Math.min(s,length-s);
  const width=fromStart<65?nominal+Math.max(0,gridApronWidth-nominal)*smooth01((65-fromStart)/47):nominal;
  return {s,line:MAIN_LINE,x,z,yaw,fx,fz,w:Math.min(width,lerp(limits[i],limits[(i+1)%cnt],t)-(ground.kind==='water'?0:1.7)),...ground};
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

 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
 const medals=spec.medals;
 return compileNetwork({...spec,id,scale,medals,network,chicanes,streetCorners:spec.district?spec.keys.map((_,i)=>keyS(i)):undefined,caves:caveRuns[id],roads,at,nearest,pts,length,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]},keyS);
}
const earlierFilmCourses=new Map();
function recordedCourse(id,revision){
 const current=courses[id];if(!current?.chicanes.length||revision===current.revision)return current;
 if(!earlierFilmCourses.has(id)){
  const spec=ROUTES[id];
  earlierFilmCourses.set(id,course({...spec,revision:spec.revision-1,design:{...spec.design,chicanes:[],bypasses:null,featureMoves:null}},id));
 }
 return earlierFilmCourses.get(id);
}
