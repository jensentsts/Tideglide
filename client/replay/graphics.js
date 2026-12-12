function buildFilmScoreboard(race){
 filmUI.order.replaceChildren();
 filmUI.order.scrollTop=0;filmUI.order.tabIndex=race.racers.length>8?0:-1;
 filmUI.order.style.setProperty('--drivers',race.racers.length);filmUI.tower.dataset.large=String(race.racers.length>8);
 for(const a of race.racers){
  const row=document.createElement('li'),button=document.createElement('button');button.dataset.pilot=a.slot;
  button.style.setProperty('--livery','#'+a.model.paint.toString(16).padStart(6,'0'));
  button.innerHTML='<b></b><i></i><strong></strong><small></small>';button.querySelector('strong').textContent=a.displayName;
  button.querySelector('small').textContent=a.model.name;button.setAttribute('aria-label','观看'+a.displayName+'，'+a.model.name);
  row.append(button);filmUI.order.append(row);
 }
}
function updateFilmStandings(w,order){
 for(const [rank,a] of order.entries()){
  const row=filmUI.order.children[a.slot],button=row.firstElementChild,place=String(rank+1);
  if(row.dataset.place!==place){row.dataset.place=place;row.style.setProperty('--place',rank);button.firstElementChild.textContent=place.padStart(2,'0');}
  const selected=String(a.slot===w.focus);if(button.getAttribute('aria-pressed')!==selected)button.setAttribute('aria-pressed',selected);
  const state=a.outAt!==null?'out':a.finishTime!==null?'finish':'race';
  if(row.dataset.state!==state){row.dataset.state=state;button.lastElementChild.textContent=state==='out'?'淘汰':state==='finish'?'冲线':a.model.name;}
 }
}
function buildFilmMoments(reader){
 const tape=reader.tape,points=[],first=reader.milestone(0);let lap=first.laps,penalty=first.penalty;
 for(let i=1;i<tape.count;i++){
  const a=reader.milestone(i);
  if(a.laps>lap&&tape.duration-a.time>.3)points.push({t:a.time,label:'第 '+a.laps+' 圈完成',kind:'lap'});
  if(a.penalty>penalty)points.push({t:a.time,label:'救援',kind:'rescue'});
  lap=a.laps;penalty=a.penalty;
 }
 for(const e of tape.events)if(e.group==='pickups'&&e.value.owner===0)points.push({t:e.from-reader.start,label:'获得'+ITEMS[e.value.item],kind:'item'});
 const plotted=[];filmUI.moments.replaceChildren();
 for(const p of points.sort((a,b)=>a.t-b.t)){
  if(p.t<.4||p.t>tape.duration-.4||plotted.some(q=>Math.abs(q-p.t)<Math.max(1.4,tape.duration*.026)))continue;
  plotted.push(p.t);const button=document.createElement('button');button.dataset.seek=String(p.t);button.dataset.kind=p.kind;
  button.style.left=100*p.t/tape.duration+'%';button.title=p.label+' · '+filmClock(p.t);button.setAttribute('aria-label',button.title);
  filmUI.moments.append(button);
 }
}
function filmMapFrame(w,h){
 const rootBox=filmScreen.getBoundingClientRect(),tower=filmUI.tower.getBoundingClientRect(),desk=filmUI.desk.getBoundingClientRect();
 const header=filmScreen.querySelector('.filmHeading').getBoundingClientRect();
 return {left:tower.width?tower.right-rootBox.left+18:18,right:w-20,top:header.bottom-rootBox.top+15,bottom:desk.top-rootBox.top-20};
}
function buildFilmMap(w,W,H){
 const r=w.reader.m.r,cam=filmOverview(r,W,H,filmMapFrame(W,H));
 filmUI.route.setAttribute('viewBox','0 0 '+W+' '+H);filmUI.route.replaceChildren(filmDrawing(r,cam));
 w.tethers=w.reader.m.racers.map(()=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('class','filmTether');filmUI.route.append(path);return path;
 });
 return cam;
}
function placeFilmMarkers(w,cam,order){
 const occupied=[],focused=order.findIndex(a=>a.slot===w.focus);
 for(const [rank,car] of order.entries()){
  const marker=filmUI.markers.children[car.slot],line=w.tethers[car.slot],p=project(cam,[car.b.x,car.b.y+1,car.b.z]);
  marker.hidden=car.outAt!==null;
  if(marker.hidden){line.setAttribute('d','');continue;}
  const dot=order.length>12&&rank>2&&Math.abs(rank-focused)>2;marker.dataset.compact=String(dot);
  if(dot){marker.textContent='';marker.setAttribute('aria-pressed','false');marker.style.transform='translate('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px) translate(-50%,-50%)';line.setAttribute('d','');continue;}
  let x=p.x,y=p.y-12;
  // Fan out a starting pack, but retain each dot's contact with its true position.
  for(let ring=0;ring<3&&occupied.some(q=>Math.hypot(x-q.x,y-q.y)<27);ring++){
   let best=-1;
   for(let j=0;j<10;j++){const theta=(j/10-.25)*TAU,dx=p.x+Math.cos(theta)*(24+ring*13),dy=p.y+Math.sin(theta)*(24+ring*13);
    const clearance=Math.min(...occupied.map(q=>Math.hypot(dx-q.x,dy-q.y)));
    if(clearance>best){best=clearance;x=dx;y=dy;}
   }
  }
  occupied.push({x,y});line.setAttribute('d','M'+p.x.toFixed(1)+' '+p.y.toFixed(1)+'L'+x.toFixed(1)+' '+y.toFixed(1));
  marker.setAttribute('aria-pressed',String(car.slot===w.focus));marker.dataset.place=String(rank+1);
  marker.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%)';marker.textContent=rank+1;
 }
}
