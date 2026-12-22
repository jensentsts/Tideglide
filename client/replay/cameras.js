const filmSurveyCache=new WeakMap();
function filmSurvey(r){
 let survey=filmSurveyCache.get(r);if(survey)return survey;
 const sample=(start,end,line)=>{
  const count=Math.ceil((end-start)/9),rows=[];
  for(let i=0;i<=count;i++){const q=r.at(start+(end-start)*i/count,line);rows.push({p:[q.x,Math.max(0,q.h)+.40,q.z],wet:q.kind==='water'||q.kind==='creek'&&q.h<.45});}
  return rows;
 };
 survey=[sample(0,r.length,MAIN_LINE),...r.topology.branches.map(b=>sample(b.start,b.end,b.id))];filmSurveyCache.set(r,survey);return survey;
}
function filmOverview(course,w,h,margin){
 const frame=typeof margin==='number'?{left:18,right:w-18,top:margin,bottom:h-margin}:margin;
 const pts=filmSurvey(course).flat().map(row=>row.p),n=pts.length;
 const cx=pts.reduce((s,p)=>s+p[0],0)/n,cz=pts.reduce((s,p)=>s+p[2],0)/n;
 let xx=0,zz=0,xz=0,extent=0;
 for(const p of pts){const dx=p[0]-cx,dz=p[2]-cz;xx+=dx*dx;zz+=dz*dz;xz+=dx*dz;extent=Math.max(extent,Math.hypot(dx,dz));}
 const portrait=frame.right-frame.left<frame.bottom-frame.top;
 const a=.5*Math.atan2(2*xz,xx-zz)+(portrait?Math.PI/2:0),alt=Math.max(140,extent*1.23);
 const cam=cameraView([cx-Math.sin(a)*.44*alt,alt+22,cz+Math.cos(a)*.44*alt],[cx,4,cz],57,w,h);
 for(let pass=0;pass<7;pass++){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,depth=0;
  for(const p of pts){const d=sub(p,cam.eye),z=dot3(d,cam.f),x=dot3(d,cam.rt)/z,y=dot3(d,cam.u)/z;
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);depth+=z;}
  cam.ty=1.045*Math.max((x1-x0)*h/(2*Math.max(1,frame.right-frame.left)),(y1-y0)*h/(2*Math.max(1,frame.bottom-frame.top)));
  cam.tx=cam.ty*w/h;
  const dx=(x0+x1)*.5-((frame.left+frame.right)/w-1)*cam.tx,dy=(y0+y1)*.5-(1-(frame.top+frame.bottom)/h)*cam.ty;
  cam.eye=add(cam.eye,add(mul(cam.rt,dx*depth/n),mul(cam.u,dy*depth/n)));
 }
 cam.overview=true;cam.airDensity=.095;cam.remote=true;return cam;
}
function filmDrawing(course,cam){
 const ns='http://www.w3.org/2000/svg',svg=(tag,attrs)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const group=svg('g',{}),rows=filmSurvey(course);
 rows.forEach((route,branch)=>{
  const points=route.map(q=>project(cam,q.p)),xy=p=>p.x.toFixed(1)+' '+p.y.toFixed(1),path=points.map((p,i)=>(i?'L':'M')+xy(p)).join('')+(branch?'':'Z');
  group.append(svg('path',{d:path,class:'courseCasing'}));
  if(branch){group.append(svg('path',{d:path,class:'courseFork'}));return;}
  let from=0;
  for(let i=1;i<points.length;i++)if(i===points.length-1||route[i].wet!==route[from].wet){
   group.append(svg('path',{d:points.slice(from,i+1).map((p,j)=>(j?'L':'M')+xy(p)).join(''),class:route[from].wet?'courseWet':'courseDry'}));from=i;
  }
  const start=points[0];group.append(svg('path',{d:'M0 5V-12h14l-3 4 3 4H1',transform:'translate('+xy(start)+')',class:'courseFlag'}));
 });
 return group;
}
function directorFilmCamera(w,a,width,height,dt,b=a.b,time=a.seaTime){
 const segment=Math.floor(w.time/5.2),type=segment%3;
 if(w.segment!==segment){
  w.segment=segment;w.cs={};
  if(type===2){
   const atCut=w.reader?w.reader.frame(w.reader.index(segment*5.2)).rows[a.slot]:a;
   const q=lookAhead(a.r,atCut.progress,12+atCut.b.speed*2.6,atCut.line),side=q.w+4.3;
   w.tracksideEye=[q.x-q.fz*side,Math.max(0,q.h)+4.8,q.z+q.fx*side];
  }
  if(!reduceMotion&&w.lastCam)filmUI.splice.animate?.([{opacity:.20},{opacity:0}],{duration:160});
 }
 const chase=()=>driverFilmCamera(a,width,height,'chase',w.cs,dt,b,time);
 if(type===0||w.cs.blocked)return chase();
 const pivot=[b.x,b.y+1.35,b.z],r=a.r,grid=cameraIndex(r.world);
 let eye;
 if(type===1){
  // Travel is unstable around zero speed and during impacts. Pan through
  // the heading change on the short arc without lagging behind the car.
  const heading=turn(b.yaw,b.travel,b.reverse?0:smooth01((b.speed-2)/7));
  w.cs.orbit=turn(w.cs.orbit??heading,heading,ease(12,dt));
  const angle=w.cs.orbit+.63+.25*Math.sin((w.time-segment*5.2)*.45),elevation=9+sat(b.speed/41)*4;
  eye=[b.x-Math.sin(angle)*17,b.y+elevation,b.z+Math.cos(angle)*17];
 }else{
  eye=w.tracksideEye;
  if(Math.hypot(...sub(eye,pivot))>125)return chase();
 }
 const hit=grid?.sweep(pivot,eye,.35).t??1;
 // If a building occludes a shot, keep the follow camera until the cut.
 // A row of posts must not switch perspectives on alternating frames.
 if(hit<.55){w.cs.blocked=true;return chase();}
 const limit=hit<1?Math.max(0,hit-.012):1;
 const reach=w.cs.reach??1;
 w.cs.reach=limit<reach?limit:lerp(reach,limit,ease(6,dt));
 if(w.cs.reach<.9999)eye=add(pivot,mul(sub(eye,pivot),w.cs.reach));
 const ahead=type===1?1.8:1.05,aim=[b.x+b.vx*.052,b.y+ahead,b.z+b.vz*.052];
 return cameraView(eye,aim,type===1?53:clamp(58-Math.hypot(...sub(eye,pivot))*.37,21,55),width,height);
}
function driverFilmCamera(a,w,h,view,cs,dt,b=a.b,time=a.seaTime){
 if(view==='chase')return shot(a.r,b,'race',time,dt,w,h,cs,a).cam;
 const f=[Math.sin(b.yaw),0,-Math.cos(b.yaw)],pitch=clamp(b.pitch*.68,-.34,.34);
 const nose=.43*a.model.length,height=1.38+.20*a.model.width;
 const eye=cameraSlide(cameraIndex(a.r.world),[b.x,b.y+.53,b.z],[b.x+f[0]*nose,b.y+height+pitch*nose,b.z+f[2]*nose],.20);
 const aim=[eye[0]+f[0]*20,eye[1]-1.15+Math.tan(pitch)*20,eye[2]+f[2]*20];
 const cam=cameraView(eye,aim,69+4*b.jet,w,h,clamp(b.roll*.36,-.17,.17));
 cam.cockpit=true;return cam;
}

function frameBroadcastPilot(w,slot){
 if(w.focus===slot)return;
 w.focus=slot;w.race.viewSlot=slot;w.cs={};w.segment=null;w.radarAt=-Infinity;w.safeRects=null;
}
function directRace(w,order){
 const race=w.race,current=race.racers[w.focus];
 if(!current.done&&w.time<w.nextPick)return;
 const liveField=order.filter(a=>!a.done);
 if(!liveField.length){
  frameBroadcastPilot(w,order.at(-1).slot);
  return;
 }
 let subject=liveField[0];
 const nextCut=(race.racers.length-liveField.length+1)*20;
 if(w.time<5.2&&!race.racers[0].done)subject=race.racers[0];
 else if(race.rule.id==='knockout'&&nextCut-w.time<6)subject=liveField.at(-1);
 else if(!(race.rule.laps&&subject.laps===race.rule.laps-1&&subject.lapDistance>race.r.length-135)){
  let closest=37;
  for(let i=1;i<liveField.length;i++){
   const front=liveField[i-1],back=liveField[i];
   if(Math.abs(distanceScore(front)-distanceScore(back))>44)continue;
   const gap=Math.hypot(front.b.x-back.b.x,front.b.y-back.b.y,front.b.z-back.b.z)+i*1.7;
   if(gap<closest){closest=gap;subject=Math.floor(w.time/5.2)%2?back:front;}
  }
 }
 frameBroadcastPilot(w,subject.slot);
 w.nextPick=(Math.floor(w.time/5.2)+1)*5.2;
}
