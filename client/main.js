function idleAtGrid(){
 for(const racer of meet.racers){racer.seaTime=g.seaTime;const a=r.at(racer.progress,racer.line),b=racer.b;
  if(a.h>.65){b.y=surfaceAt(r,a,b.x,b.z)+.40;Object.assign(racer.prev,b);continue;}
  const w=seaAt(b.x,b.z,g.seaTime,r.id);b.y=w.h-waterline(racer.vehicle);b.vy=w.vertical;b.pitch=Math.atan(w.dx*a.fx+w.dz*a.fz)*.85;b.roll=Math.atan(-w.dx*a.fz+w.dz*a.fx)*.70;Object.assign(racer.prev,b);}
}
function drawRoomFilm(stamp){
 if(mapLevel===2||mode==='help'||stamp<filmReadyAt)return;
 const w=Math.max(2,root.clientWidth),height=Math.max(2,root.clientHeight);
 if(filmTrack===index&&w===filmWidth&&height===filmHeight&&(stamp-lastFilmStamp<85||reduceMotion||renderer instanceof Soft))return;
 if(!renderer||filmTrack!==index)setScene();
 filmTrack=index;filmWidth=w;filmHeight=height;lastFilmStamp=stamp;
 const softwareFilm=renderer instanceof Soft;root.dataset.film=softwareFilm?'pan':'orbit';
 const scale=Math.min(1,(softwareFilm?650:820)/w,(softwareFilm?360:460)/height);
 const pw=Math.round(w*scale),ph=Math.round(height*scale);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 const t=reduceMotion||softwareFilm?4:menuSea,a=t*TAU/28,q=r.at(r.length*(.13+.026*Math.sin(a))),side=32+9*Math.cos(a),along=33+6*Math.sin(a);
 const eye=[q.x-q.fx*along-q.fz*side,Math.max(0,q.h)+18+5*Math.cos(a),q.z-q.fz*along+q.fx*side],v=r.at(q.s+27+8*Math.sin(a));
 const target=[v.x,Math.max(0,v.h)+2.4,v.z],grid=cameraIndex(r.world);
 const visible=grid?.sweep(target,eye,.38).t??1;
 const cam=cameraView(visible<1?add(target,mul(sub(eye,target),Math.max(0,visible-.007))):eye,target,57,w,height);
 renderer.draw(cam,PALETTES[index],r,g,g.b,null,t,true);h.paddock.dataset.film='yes';
}
function raceCanvasSize(W,H){
 const pixel=(renderer.lite?Math.min(window.devicePixelRatio||1,1.25,1056/W,660/H):Math.min(window.devicePixelRatio||1,1.75,2048/W,1280/H))*quality;
 const pw=Math.max(1,Math.round(W*pixel)),ph=Math.max(1,Math.round(H*pixel));
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
}
function loop(stamp){
 const dt=last?Math.max(0,(stamp-last)/1000):0;last=stamp;
 if(document.hidden){requestAnimationFrame(loop);return;}
 const frameDt=Math.min(dt,.35);elapsed+=Math.min(dt,.15);gamepad();
 if(jukeboxOpen())tickJukebox(stamp);
 if(mode==='replay'){renderRaceFilm(stamp,dt);requestAnimationFrame(loop);return;}
 const resting=mode==='pause'||mode==='help'&&helpFrom==='pause'||mode==='result'&&finishAge>=3.8;
 if(resting){const key=mode+'-'+root.clientWidth+'x'+root.clientHeight;if(stillFrame===key){requestAnimationFrame(loop);return;}stillFrame=key;}else stillFrame='';
 if(mode==='archive'){requestAnimationFrame(loop);return;}
 if(mode==='menu'||(mode==='help'&&helpFrom==='menu')){menuSea+=frameDt;g.seaTime=lastFilm=menuSea;h.ink.hidden=true;drawRoomFilm(stamp);requestAnimationFrame(loop);return;}
 if(mode==='countdown'&&!sceneChange){
  const gridLamp=rem=>clamp(1+Math.floor((gridDuration-rem)/(gridDuration/3)),1,3);
  const beforeLamp=gridLamp(countdown);g.seaTime+=Math.min(countdown,frameDt);countdown-=frameDt;
  alignWaves(gridWaves,1-countdown/gridDuration);idleAtGrid();
  if(!meet.spectating)sampleStart(gridSignal,countdown,manualGas());
  if(countdown<=0){
   mode='race';if(!meet.spectating&&gridSignal.armed){launchAssist(g);sounds.cue('boost');}
   g.replay[0]=frame(g);raceFilmWriter=new RaceFilmWriter(meet,!meet.spectating&&meet.rule.id==='ghost'&&options.ghost?personalBest():null);
   if(meet.spectating)startLiveCast(meet);
   sounds.cue('go');accum=Math.max(0,-countdown);renderMode(false);
  }
  else{const nextLamp=gridLamp(countdown);if(nextLamp>beforeLamp)sounds.cue('count'+nextLamp);}
 }else if(mode==='race')accum+=frameDt;
 if(mode==='race'){
  const input=meet.spectating?{}:control();
  while(accum+1e-10>=STEP&&mode==='race'){
   const subject=meet.racers[meet.viewSlot??0],previousPickup=subject.pickFx,previousLap=g.laps;
   input.item=itemQueued;itemQueued=false;const e=tickMeet(meet,input);raceFilmWriter?.capture(meet);
   if(!meet.spectating&&g.laps>previousLap)announceLap();
   if(previousPickup!==subject.pickFx&&e!=='pickup')sounds.cue('pickup');accum=Math.max(0,accum-STEP);
   if(e==='finish'){finish();finishCarry=accum;accum=0;break;}
   if(e){sounds.cue(e,subject.impact,subject.hitSpot);if(e==='rescue'&&!meet.spectating)cs.ready=false;}

  }
 }else if(mode==='finish'||mode==='result')finishCarry+=frameDt;
 if(mode==='finish'||mode==='result'){
  while(finishCarry+1e-10>=STEP){
   finishCarry=Math.max(0,finishCarry-STEP);finishAge+=STEP;if(meet.spectating)continue;
   g.seaTime+=STEP;Object.assign(g.prev,g.b);
   hullMotion(g,{brake:.12+.30*smooth01(finishAge/3)},STEP,false);waterEffects(g,STEP);
  }
  if(mode==='finish'&&finishAge>=1.55&&(!lapCue||(g.seaTime-lapAt)*1000>=lapCue.end)){mode='result';renderMode();}
 }
 const frozen=mode==='pause'||mode==='help',phase=mode==='pause'?resumeTo:mode==='help'?(helpFrom==='pause'?resumeTo:'menu'):mode;
 const racing=phase==='race',outro=phase==='finish'||phase==='result',menu=phase==='menu';
 const alpha=racing?sat(accum/STEP):outro?sat(finishCarry/STEP):1;
 const W=Math.max(1,root.clientWidth),H=Math.max(1,root.clientHeight);
 if(live()&&!sceneChange&&dt>0&&dt<.16){
  if(dt>.033){slow++;fastFrames=0;}else{slow=Math.max(0,slow-1);fastFrames=dt<.023?fastFrames+1:0;}
  if(slow>=58&&quality>.76){quality=Math.max(.76,quality-.12);slow=0;}
  if(fastFrames>=160&&quality<1){quality=Math.min(1,quality+.12);fastFrames=0;}
 }
 raceCanvasSize(W,H);
 if((mode==='race'||mode==='countdown')&&stamp-lastMusicStamp>=40){lastMusicStamp=stamp;syncGameMusic();}
 if(liveCast&&(racing||outro)){
  renderLiveCast(stamp,frozen?0:Math.min(frameDt,.12),W,H,racing?alpha:1);
  requestAnimationFrame(loop);return;
 }
 const b={...g.b};
 for(const field of ['x','y','z','vx','vz','vy','speed','pitch','omega','slip','jet','nitroLoad','steer','slide','contact','bowLoad','portLoad','starboardLoad','slam','forwardAccel','sideAccel','land','driveBlend','floor'])b[field]=lerp(g.prev[field],g.b[field],alpha);
 b.roll=turn(g.prev.roll,g.b.roll,alpha);b.yaw=turn(g.prev.yaw,g.b.yaw,alpha);b.travel=turn(g.prev.travel,g.b.travel,alpha);b.spin=turn(g.prev.spin,g.b.spin,alpha);b.propSpin=turn(g.prev.propSpin,g.b.propSpin,alpha);
 const film=menu?menuSea:g.seaTime-(racing||outro?(1-alpha)*Math.min(STEP,g.t):0);
 lastFilm=film;
 const s=shot(r,b,phase,film,frozen?0:Math.min(frameDt,.12),W,H,cs,g,1-countdown/gridDuration,finishAge);
 const ghost=options.ghost&&racing&&meet?.rule.id==='ghost'?ghostAt(personalBest(),g.t):null;
 renderer.draw(s.cam,PALETTES[index],r,g,s.boat,ghost,film,menu);
 drawInk(s.cam,b,g,film,mode==='race'||mode==='finish'&&finishAge<.4);
 if((live()||mode==='finish')&&stamp-lastHudStamp>=1000/30-.4){hud(s.cam,b);lastHudStamp=stamp;}
 if(!live())h.count.hidden=true;
 sounds.update(b,mode==='race'||mode==='finish'||mode==='result'&&finishAge<3.8);
 requestAnimationFrame(loop);
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(live())pause();renderer=software();if(filmWatch){bindScene(filmWatch.reader.m.r);filmWatch.dirty=true;}else setScene();});
renderMode();requestAnimationFrame(loop);
