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
   const path=tracePath(points,(q,i)=>[sx(lerp(edge.start,edge.end,i/(points.length-1))),sy(q.h)]),main=edge.line===MAIN_LINE,color=edge.surface==='water'?'#387f7a':'#ac5743',opacity=active(edge)?1:.25;
   if(main)plot+='<path d="'+path+'L'+sx(edge.end).toFixed(1)+' 32L'+sx(edge.start).toFixed(1)+' 32Z" fill="'+color+'" opacity="'+opacity*.29+'"/>';
   plot+=stroke(path,color,main?2:1.4,'vector-effect="non-scaling-stroke" opacity="'+opacity+'"'+(main?'':' stroke-dasharray="3 2"'));
  }
  return '<svg viewBox="0 0 640 34" preserveAspectRatio="none" role="img" aria-label="赛道路面高程">'+plot+'</svg>';
 }
 const plan=traces.map(({edge,points})=>({edge,d:tracePath(points,project)}));let drawing='';
 for(const a of plan)drawing+=stroke(a.d,ink,6.3);
 for(const {edge,d} of plan)drawing+=stroke(d,edge.surface==='water'?water:land,edge.line===MAIN_LINE?(printed?4.2:3.3):2.8,(edge.line===MAIN_LINE?'':'stroke-dasharray="4 3" ')+(active(edge)?'':'opacity=".26"'));
 for(const {upper:u} of r.topology.crossings){const d=tracePath([r.at(u.s-14,u.line),u,r.at(u.s+14,u.line)],project);drawing+=stroke(d,ink,7.3)+stroke(d,land,3.3,(!seg||u.s>=seg.start&&u.s<seg.end)?'':'opacity=".3"');}
 const marker=q=>project(q).map(v=>v.toFixed(1)).join(' ');
 let detail='';for(const b of r.topology.branches)for(const p of [b.entry,b.exit])detail+='<g transform="translate('+marker(p)+')"><circle r="2.15" fill="'+(printed?'#39584e':ink)+'" stroke="#edf0d4" stroke-width="1.2"/></g>';
 if(printed){
  const landmarks=[...(r.caves||[]).map(([from,to])=>[from,'冰窟入口',false]),...(r.id===8?[[flyway.start,'氮气飞跃',true]]:[])];
  for(const [s,name,jump] of landmarks)if(!seg||s>=seg.start&&s<=seg.end){
   detail+='<g transform="translate('+marker(r.at(s))+')"><title>'+name+'</title><circle r="5.3" fill="'+(jump?'#ba6745':'#51889a')+'" stroke="#ecf1df" stroke-width="1"/><path d="'+(jump?'m-2.8 1.8 4.9-3.8m-2.6.1 2.6-.1-.1 2.4':'M-2.8 2V-.4L0-2.6 2.8-.4V2')+'" fill="none" stroke="white" stroke-width="1.25"/></g>';
  }
 }
 if(seg)detail+='<g transform="translate('+marker(r.at(seg.start))+')"><circle r="4" fill="'+(printed?'#233f42':ink)+'" stroke="#fff1ce" stroke-width="1.5"/></g>';
 if(printed){
  const finish='<g transform="translate('+marker(r.at(0))+')"><circle r="2.6" fill="#233d40" stroke="#fff6df" stroke-width="1.2"/><path d="M0 0v-10h8v5H.6" fill="#fff6df" stroke="#263f40" stroke-width="1"/><path fill="#263f40" d="M1-9.5h3v2H1zm3 2h3v2H4z"/></g>';
  return '<svg class="routePlan" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+r.name+' '+kb+'"><g stroke-linecap="round" stroke-linejoin="round">'+drawing+'</g><g class="routeDetail">'+detail+'</g>'+finish+'</svg>';
 }
 return '<svg class="routePlan" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+r.name+' '+kb+'"><title>'+r.name+' · '+kb+'</title><g stroke-linecap="round" stroke-linejoin="round">'+drawing+'</g><g class="routeDetail">'+detail+'</g><g transform="translate('+marker(r.at(0))+')"><circle r="2.7" fill="#fff2ce" stroke="'+ink+'" stroke-width="1.3"/><path d="M0 0v-9h7l-2 2.4 1.3 2H.7" fill="#ff8957" stroke="'+ink+'" stroke-width="1"/></g></svg>';
}
