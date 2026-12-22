function renderRaceFilm(stamp,dt){
 const w=filmWatch;if(!w)return;
 filmDeskClock(w,stamp);
 const reader=w.reader,race=reader.m,course=race.r,W=Math.max(1,root.clientWidth),H=Math.max(1,root.clientHeight);
 if(w.playing&&!w.dragging&&!sceneChange){
  w.time=Math.min(reader.tape.duration,w.time+w.rate*dt);
  if(w.time===reader.tape.duration){w.playing=false;w.dirty=true;updateFilmPlay();syncGameMusic();}
 }
 const resized=w.w!==W||w.h!==H,flightActive=w.view==='free'&&flightMoving(w.flight);
 if(!resized&&!w.dirty&&((!w.playing||w.dragging)&&!flightActive||renderer instanceof Soft&&stamp-w.lastDraw<1000/30-1))return;
 const cameraDt=w.lastDraw===-Infinity?0:Math.min(.12,(stamp-w.lastDraw)*.001);
 w.lastDraw=stamp;w.w=W;w.h=H;
 race.viewSlot=w.focus;
 if(!w.trails&&w.frame!==undefined){
  const end=reader.index(w.time);
  if(end-w.frame>filmHz)w.cs={};
  else for(let i=w.frame+1;i<=end;i++)if(filmJump(reader.frame(i),w.focus)){w.cs={};break;}
 }
 reader.at(w.time,w.trails,w.dragging);w.frame=w.dragging?reader.index(w.time):reader.fxFrame;w.trails=false;w.dirty=false;
 const order=standings(race);
 if(w.view==='broadcast'&&w.autoPilot)directRace(w,order);
 const a=race.racers[w.focus],b=a.b;
 a.reduced=reduceMotion;raceCanvasSize(W,H);
 let cam;
 if(w.view==='overview'){
  if(!w.overview||resized)w.overview=buildFilmMap(w,W,H);
  cam=w.overview;cam.hideFocus=!visibleRacer(a);
 }else if(w.view==='free')cam=freeFilmCamera(w,W,H,cameraDt);
 else if(w.view==='broadcast')cam=directorFilmCamera(w,a,W,H,cameraDt);
 else cam=driverFilmCamera(a,W,H,w.view,w.cs,cameraDt);
 w.lastCam=cam;
 race.spectatorEye=cam.remote||w.view==='broadcast'?{x:cam.eye[0],z:cam.eye[2]}:null;
 const ghost=reader.tape.ghost?ghostAt(reader.tape.ghost,a.t):null;
 renderer.draw(cam,PALETTES[course.id],course,a,b,ghost,a.seaTime,false);
 if(w.view!=='chase'&&w.view!=='cockpit')h.ink.hidden=true;
 else{
  if(a.offTime>0){a.local=course.locate(b.x,b.z,a.progress,a.line);a.returnLine=a.line;a.returnS=a.progress;}else a.local=null;
  drawInk(cam,b,a,a.seaTime,true,false);
 }
 updateFilmStandings(w,order);filmTelemetry(w,a,cam,order,stamp);drawDriverTags(w,cam,order,stamp);
 if(w.view==='overview')placeFilmMarkers(w,cam,order);
 if(race.rule.freeRoam){
  const format=race.rule.name+' · 第 '+(order.indexOf(a)+1)+' 名 · '+lapReadout(race.rule,a.laps);
  if(filmUI.format.textContent!==format)filmUI.format.textContent=format;
 }
 const reading=a.outAt!==null?'已淘汰':Math.round(b.speed*3.6)+' km/h';if(filmUI.rank.textContent!==reading)filmUI.rank.textContent=reading;
 if(!w.dragging)filmUI.slider.value=w.time;
 filmUI.slider.style.setProperty('--played',100*w.time/(reader.tape.duration||1)+'%');
 filmUI.clock.textContent=filmClock(w.time);filmUI.slider.setAttribute('aria-valuetext',filmClock(w.time));
 sounds.update(b,!sceneChange&&w.playing&&!w.dragging&&w.view!=='overview'&&(w.view!=='free'||Math.hypot(b.x-cam.eye[0],b.y-cam.eye[1],b.z-cam.eye[2])<36)&&visibleRacer(a));
}
