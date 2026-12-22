const mapTraces=new WeakMap();
function routeTraces(r){
 if(mapTraces.has(r))return mapTraces.get(r);
 const traces=r.topology.edges.map(edge=>{
  const steps=Math.max(2,Math.ceil(edge.length/5));
  const points=Array.from({length:steps+1},(_,i)=>r.at(lerp(edge.start,edge.end,i/steps),edge.line));
  return {edge,points};
 });
 mapTraces.set(r,traces);return traces;
}
const ruleTone=['#ffa577','#9fd6bd','#accbea','#f5c56b','#ef927d','#91d7ca','#e7a1b5','#a8ecd6'];
function tracePath(points,project){
 return points.map((q,i)=>(i?'L':'M')+project(q,i).map(v=>v.toFixed(1)).join(' ')).join('');
}
function sectionStamp(r,section){
 const piece=r.topology.sections[section],start=piece?.start??0,end=piece?.end??r.length;
 const sample=(from,to,line,n)=>Array.from({length:n+1},(_,i)=>r.at(lerp(from,to,i/n),line));
 const routes=[sample(start,end,MAIN_LINE,piece?18:55)];
 for(const b of r.topology.branches){const from=Math.max(start,b.start),to=Math.min(end,b.end);if(to>from+.1)routes.push(sample(from,to,b.id,14));}
 const all=routes.flat(),xs=all.map(p=>p.x),zs=all.map(p=>p.z),xmin=Math.min(...xs),xmax=Math.max(...xs),zmin=Math.min(...zs),zmax=Math.max(...zs);
 const scale=Math.min(41/Math.max(1,xmax-xmin),24/Math.max(1,zmax-zmin)),pt=p=>[24+(p.x-(xmax+xmin)*.5)*scale,15+(p.z-(zmax+zmin)*.5)*scale];
 return '<svg viewBox="0 0 48 30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">'+routes.map((pts,i)=>'<path d="'+tracePath(pts,pt)+'"'+(i?' stroke-dasharray="2 3"':'')+'/>').join('')+'</svg>';
}
// A bookmark and its atlas icon use exactly the same station and approach
// on the main line. Keep the original array indices when filtering sections.
function practiceBookmark(hash){
 const match=/^#practice=([0-9]{1,2})(?:-([0-9]{1,2}|pit|mist|(?:cp|[tfd])[0-9]{1,2}))?$/.exec(hash);
 return match&&courses[+match[1]]?{index:+match[1],spot:match[2]}:null;
}
const practiceGlyphs={
 mist:'<circle r="6.2" fill="#285470" stroke="#ccf3ff" stroke-width=".8"/><path d="M-3.5 1a1.9 1.9 0 0 1 0-3.8 2.7 2.7 0 0 1 5.1.3 1.8 1.8 0 1 1 .8 3.5Z" fill="#eefcff"/><path d="M-3 3H3" stroke="#b4eff6" stroke-linecap="round" stroke-width="1.1"/>',
 checkpoint:'<path d="M0-5 5 0 0 5-5 0Z" stroke="#103e42" stroke-width="1.4" fill="#7dffdb"/><circle r="1.52" fill="#103e42"/>',
 bay:'<circle r="5.6" fill="#163c40"/><path d="M0 -3.2V3.2M-3.2 0H3.2" stroke="#98ffdf" stroke-width="2.1"/>',
 pass:'<circle r="5.3" fill="#204961" stroke="#ecf1df" stroke-width="1"/><path d="M-3 2.4V-.5a3 3 0 0 1 6 0v2.9" fill="none" stroke="white" stroke-width="1"/><path d="M.2-2.3H1.8L.5-.5H2L-1.6 3l.8-2.5H-2Z" fill="#ffcf68"/>',
 fork:'<circle r="6" fill="#754e9e" stroke="#fff9eb" stroke-width="1"/><path d="M-1.5 3.5v-6M-1.5 2 2.8-2.3M-3.2-1l1.7-1.8L.2-1M1-2.3h2v2" stroke="white" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
 device:'<path d="M0-6 5.3-3v6L0 6-5.3 3v-6Z" fill="#116477" stroke="#fff9eb"/><path d="M-2.5.1 0-2.6 2.5.1M-2.5 2.9 0 .2 2.5 2.9" fill="none" stroke="#9affdf" stroke-width="1.35" stroke-linejoin="round"/>'
};
// Keep the hexagon for all switches. Use the track beacon's silhouette
// so the player can recognise the flow change before starting a run.
const valveIcons={
 spray:'<path d="M0-3.7Q-4 1.3-1.7 2.4A2.7 2.7 0 0 0 1.7 2.4Q4 1.3 0-3.7Z" fill="#a6ffeb"/>',
 tide:'<path d="M-1.5 3V-3l-1.7 2m1.7-2L0-1m1.5-2v6l1.7-2m-1.7 2L0 1" fill="none" stroke="#a6ffeb" stroke-width="1.2" stroke-linejoin="round"/>',
 snow:'<path d="M0-3.6V3.6M-3-1.8l6 3.6M-3 1.8l6-3.6" fill="none" stroke="white" stroke-width="1.3" stroke-linecap="round"/>'
};
// The overview leads straight to a signature feature. A selected section
// always starts on the main line, with room to gain speed before its entry.
// Allow a straight launch before the entry bend, even when the fork itself
// begins immediately after a hairpin. Distances follow the current survey.
const approachMetres={reef:163,terrace:202,iceShelf:126,willow:147,millstream:124,southLane:89};
function sectionPractice(r,section){
 const sec=r.topology.sections[section],near=s=>!sec||s>=sec.start&&s<sec.end;
 if(r.summit){
  if(!sec&&r.viaduct)return {label:'跨路飞跃',s:1544,side:r.viaduct.lane};
  if(near(1015))return {label:'东坡回头弯',s:928};
  if(near(4275))return {label:'云顶吊桥',s:4035};
  if(near(5707))return {label:'溪谷折返',s:5538};
  if(near(2150))return {label:'鹰嘴涧',s:2044};
  const tunnel=r.tunnels.find(([start])=>near(start));
  if(tunnel)return {label:tunnel[2]==='gallery'?'临崖明廊':'穿山隧道',s:tunnel[0]-87};
 }
 const fork=sec&&r.topology.branches.find(f=>near(f.start));
 if(fork)return {label:fork.name,s:Math.max(0,fork.start-(approachMetres[fork.id]??78))};
 const yard=r.tour?.devices?.find(d=>d.kind==='yard'&&near(d.s));
 if(yard)return {label:'闯货场',s:Math.max(0,yard.s-205)};
 const jump=r.flights.find(f=>near(f.ramp));
 if(jump)return {label:'练习飞跃',s:jump.ramp-132};
 if(r.id===8&&near(r.gorges[0][0]))return {label:'试跑山涧',s:r.station(3085)};
 const device=r.tour?.devices?.find(d=>near(d.s));
 if(device)return {label:'试跑'+(deviceNames[device.kind]||'机关'),s:Math.max(0,device.s-70)};
 if(sec)return {label:'练习此段',s:Math.max(0,sec.start-56)};
 const tight=r.corners.find(c=>Math.abs(c.angle)>1.22&&c.radius<=34);
 return {label:'练习连弯',s:Math.max(0,(tight?.start??r.stages[0]?.start??90)-90)};
}
function practiceSites(r){
 const sites=[];
 function add(kind,id,key,s,name,point,end=s){
  sites.push({kind,id,key,s,end,title:name+' · '+(s/1000).toFixed(2)+' km',point});
 }
 for(const [i,q] of timingLines(r).entries()){
  add('checkpoint',i,'cp'+i,q.s,'计时点 '+(i+1),{label:'试跑 ◇ '+(i+1),s:q.s-64});
 }
 if(r.summit)add('mist',0,'mist',5920,'西岭云带',{label:'穿过云层',s:5780});
 const bay=repairBay(r);
 if(bay)add('bay','pit','pit',bay.s,bay.water?'维修船坞':'维修站',{label:'带伤进站',s:bay.start-38,damaged:true});
 for(const [i,[s,end,type]] of (r.tunnels||r.caves||[]).entries()){
  const name=type==='gallery'?'临崖明廊':type?'穿山隧道':'冰窟入口';
  add('pass',i,'t'+i,s,name+' · 断电试跑',{label:'断电试跑',s:s-10,aim:s+24,item:'flash'},end);
 }
 for(const [i,f] of r.topology.branches.entries()){
  add('fork',i,'f'+i,f.start,f.name,{label:'试跑'+f.name,s:Math.max(0,f.start-75)});
 }
 for(const [i,d] of (r.tour?.devices||[]).entries()){
  const name=deviceNames[d.kind]||'机关';
  add('device',i,'d'+i,d.s,name,{label:'试跑'+name,s:Math.max(0,d.s-75)});
 }
 return sites.sort((a,b)=>a.s-b.s);
}
function practicePins(r,seg,project,w,h,avoid){
 let pins='',leaders='';
 // Try the real entrance first, then nearby positions. A displaced button
 // never owns the space along its leader, keeping neighbouring hits distinct.
 function place(x,y){
  for(let radius=0;radius<Math.max(w,h);radius+=5){
   const steps=radius?16:1;
   for(let i=0;i<steps;i++){
    const angle=i*TAU/steps,a=x+radius*Math.cos(angle),b=y+radius*Math.sin(angle);
    if(a<9||a>w-9||b<9||b>h-9||avoid.some(([u,v,gap])=>(a-u)**2+(b-v)**2<gap*gap))continue;
    avoid.push([a,b,16]);return [a,b];
   }
  }
  return [x,y];
 }
 for(const {kind,id,key,s,end,title} of practiceSites(r)){
  if(seg&&(s>=seg.end||s<seg.start&&end<=seg.start))continue;
  const [x,y]=project(kind==='bay'?repairBay(r):r.at(s)),[u,v]=place(x,y);
  const pos=u.toFixed(1)+' '+v.toFixed(1);
  if(u!==x||v!==y)leaders+='<path d="M'+x.toFixed(1)+' '+y.toFixed(1)+'L'+pos+'"/><circle cx="'+x+'" cy="'+y+'" r="1.6"/>';
  const symbol=kind==='device'&&valveIcons[r.tour.devices[id].kind];
  const glyph=symbol?'<path d="M0-6 5.3-3v6L0 6-5.3 3v-6Z" fill="#116477" stroke="#fff9eb"/>'+symbol:practiceGlyphs[kind];
  pins+='<g tabindex="0" role="button" data-post="'+key+'" data-'+kind+'="'+id+'" aria-label="'+title+'" aria-pressed="false" transform="translate('+pos+')"><title>'+title+'</title><circle class="sensorPick" r="7.8" fill="transparent"/>'+glyph+'</g>';
 }
 return '<g pointer-events="none" fill="#233d40" stroke="#233d40" stroke-width=".85">'+leaders+'</g>'+pins;
}
function routePlate(r,section=-1,part='plan'){
 const seg=r.topology.sections[section],traces=routeTraces(r),kb=(r.length/1000).toFixed(2)+' km';
 const [x0,z0,x1,z1]=r.bounds,scale=246/Math.max(x1-x0,z1-z0),w=(x1-x0)*scale+28,h=(z1-z0)*scale+28;
 const project=q=>[14+(q.x-x0)*scale,14+(q.z-z0)*scale];
 const printed=part==='atlas',ink=printed?'#f9f4e1':'#183b41',water=printed?'#207574':'#9be1c8',land=printed?'#b45138':'#ffac79',active=e=>!seg||e.section===section;
 const stroke=(d,c,size,attrs='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+size+'" '+attrs+'/>';
 if(part==='profile'){
  const max=Math.max(1,topAltitude(r)),sx=s=>2+s/r.length*636,sy=y=>28-Math.max(0,y)/max*23;
  let plot='';
  for(const {edge,points} of traces){
   const path=tracePath(points,(q,i)=>[sx(lerp(edge.start,edge.end,i/(points.length-1))),sy(q.h)]),main=edge.line===MAIN_LINE,color=!main?'#754e9e':edge.surface==='water'?'#387f7a':'#ac5743',opacity=active(edge)?1:.25;
   if(main)plot+='<path d="'+path+'L'+sx(edge.end).toFixed(1)+' 32L'+sx(edge.start).toFixed(1)+' 32Z" fill="'+color+'" opacity="'+opacity*.29+'"/>';
   plot+=stroke(path,color,main?2:1.4,'vector-effect="non-scaling-stroke" opacity="'+opacity+'"'+(main?'':' stroke-dasharray="3 2"'));
  }
  return '<svg viewBox="0 0 640 34" preserveAspectRatio="none" role="img" aria-label="赛道路面高程">'+plot+'</svg>';
 }
 const plan=traces.map(({edge,points})=>({edge,d:tracePath(points,project)}));let drawing='';
 for(const a of plan)drawing+=stroke(a.d,ink,6.3);
 for(const {edge,d} of plan)drawing+=stroke(d,edge.line!==MAIN_LINE?(printed?'#754e9e':'#d8b8ff'):edge.surface==='water'?water:land,edge.line===MAIN_LINE?(printed?4.2:3.3):2.8,(edge.line===MAIN_LINE?'':'stroke-dasharray="4 3" ')+(active(edge)?'':'opacity=".26"'));
 for(const {upper:u} of r.topology.crossings){const d=tracePath([r.at(u.s-14,u.line),u,r.at(u.s+14,u.line)],project);drawing+=stroke(d,ink,7.3)+stroke(d,u.line!==MAIN_LINE?(printed?'#754e9e':'#d8b8ff'):land,3.3,(!seg||u.s>=seg.start&&u.s<seg.end)?'':'opacity=".3"');}
 const marker=q=>project(q).map(v=>v.toFixed(1)).join(' ');
 let detail='';for(const b of r.topology.branches)for(const p of [b.entry,b.exit])detail+='<g transform="translate('+marker(p)+')"><circle r="2.15" fill="'+(printed?'#39584e':ink)+'" stroke="#edf0d4" stroke-width="1.2"/></g>';
 if(printed){
  const [x,y]=project(r.at(0)),avoid=[[x+3,y-4,15]];
  if(seg)avoid.push([...project(r.at(seg.start)),12]);
  for(const s of r.design.chargeBends||[])if(!seg||s>=seg.start&&s<seg.end){
   avoid.push([...project(r.at(s)),12]);
   detail+='<g transform="translate('+marker(r.at(s))+')"><title>弯心补能</title><path d="M0-4 4 0 0 4-4 0Z" fill="#ffc353" stroke="#5e391f" stroke-width="1.1"/></g>';
  }
  const landmarks=[...r.flights.map(f=>[f.ramp,'跨线飞跃']),...(r.id===8?[[flyway.start,'氮气飞跃']]:[])];
  if(r.viaduct)landmarks.push([r.viaduct.upper,'跨路飞跃']);
  for(const [s,name] of landmarks)if(!seg||s>=seg.start&&s<=seg.end){
   avoid.push([...project(r.at(s)),14]);
   detail+='<g transform="translate('+marker(r.at(s))+')"><title>'+name+'</title><circle r="5.3" fill="#ba6745" stroke="#ecf1df" stroke-width="1"/><path d="m-2.8 1.8 4.9-3.8m-2.6.1 2.6-.1-.1 2.4" fill="none" stroke="white" stroke-width="1.25"/></g>';
  }
  detail+=practicePins(r,seg,project,w,h,avoid);
 }
 if(seg)detail+='<g transform="translate('+marker(r.at(seg.start))+')"><circle r="4" fill="'+(printed?'#233f42':ink)+'" stroke="#fff1ce" stroke-width="1.5"/></g>';
 if(printed){
  const finish='<g transform="translate('+marker(r.at(0))+')"><circle r="2.6" fill="#233d40" stroke="#fff6df" stroke-width="1.2"/><path d="M0 0v-10h8v5H.6" fill="#fff6df" stroke="#263f40" stroke-width="1"/><path fill="#263f40" d="M1-9.5h3v2H1zm3 2h3v2H4z"/></g>';
  return '<svg class="routePlan" viewBox="0 0 '+w+' '+h+'" role="group" aria-label="'+r.name+' '+kb+'"><g stroke-linecap="round" stroke-linejoin="round">'+drawing+'</g><g class="routeDetail">'+detail+'</g>'+finish+'</svg>';
 }
 return '<svg class="routePlan" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+r.name+' '+kb+'"><title>'+r.name+' · '+kb+'</title><g stroke-linecap="round" stroke-linejoin="round">'+drawing+'</g><g class="routeDetail">'+detail+'</g><g transform="translate('+marker(r.at(0))+')"><circle r="2.7" fill="#fff2ce" stroke="'+ink+'" stroke-width="1.3"/><path d="M0 0v-9h7l-2 2.4 1.3 2H.7" fill="#ff8957" stroke="'+ink+'" stroke-width="1"/></g></svg>';
}
