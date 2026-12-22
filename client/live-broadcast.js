let liveCast=null;
const castTools=document.createElement('div');castTools.className='castTools';
castTools.innerHTML='<label>'+filmSvg(viewSymbols.broadcast)+'<select aria-label="直播镜头"></select></label><button data-do="pause" aria-label="暂停比赛">'+filmSvg('<path d="M8 5h2v14H8zm6 0h2v14h-2z" fill="currentColor"/>')+'</button>';
filmScreen.querySelector('.filmHeading').append(castTools);
const castSelect=castTools.querySelector('select'),castClock=document.createElement('span');
castClock.className='castClock';filmUI.title.parentNode.append(castClock);
function startLiveCast(race){
 liveCast={race,focus:0,autoPilot:true,nextPick:5.2,view:'broadcast',folded:true,cs:{},time:0,epoch:race.racers[0].seaTime,uiAt:-Infinity};
 race.viewSlot=0;
 filmScreen.dataset.view='broadcast';filmScreen.dataset.folded='true';
 filmUI.title.textContent=race.r.name;filmUI.format.textContent=race.rule.name;
 castSelect.replaceChildren(new Option('自动导播','-1'),...race.racers.map(a=>new Option(a.displayName+' · '+a.model.name,String(a.slot))));
 castSelect.value='-1';buildFilmScoreboard(race);setupBroadcast(liveCast);
}
function selectLivePilot(slot){
 const w=liveCast;if(!w||mode!=='race')return;
 if(slot===-1){w.autoPilot=true;w.nextPick=0;}
 else{
  if(!w.race.racers[slot]||w.race.racers[slot].done)return;
  w.autoPilot=false;frameBroadcastPilot(w,slot);
 }
 castSelect.value=String(slot);w.uiAt=-Infinity;
}
function cycleLivePilot(direction){
 const w=liveCast,choices=[-1,...w.race.racers.filter(a=>!a.done).map(a=>a.slot)];
 const i=choices.indexOf(w.autoPilot?-1:w.focus);
 selectLivePilot(choices[mod(i+direction,choices.length)]);
}
castSelect.addEventListener('change',()=>selectLivePilot(Number(castSelect.value)));
function renderLiveCast(stamp,delta,W,H,alpha){
 const w=liveCast,race=w.race;
 w.time=Math.max(0,race.time-(1-alpha)*STEP);
 let order;
 if((w.autoPilot&&w.time>=w.nextPick)||race.racers[w.focus].done){
  order=standings(race);
  if(!w.autoPilot&&race.racers[w.focus].done){w.autoPilot=true;castSelect.value='-1';}
  if(w.autoPilot)directRace(w,order);
 }
 const a=race.racers[w.focus];a.reduced=reduceMotion;
 if(w.penalty!==a.penalty||w.relocations!==a.relocations){
  w.penalty=a.penalty;w.relocations=a.relocations;w.cs={};w.segment=null;
 }
 const worldTime=w.epoch+w.time,pose=focusPose(a,alpha);
 const cam=directorFilmCamera(w,a,W,H,delta,pose,worldTime);
 w.lastCam=cam;cam.hideFocus=!visibleRacer(a);
 race.spectatorEye={x:cam.eye[0],z:cam.eye[2]};
 lastFilm=worldTime;
 renderer.draw(cam,PALETTES[race.r.id],race.r,a,pose,null,worldTime,false);
 h.ink.hidden=true;
 if(!filmScreen.hidden&&stamp-w.uiAt>=1000/30-.5){
  w.uiAt=stamp;order??=standings(race);w.order=order;
  updateFilmStandings(w,order);filmTelemetry(w,a,cam,order,stamp);
  for(const driver of race.racers){
   const option=castSelect.options[driver.slot+1];
   if(option.disabled!==driver.done)option.disabled=driver.done;
   const button=filmUI.order.children[driver.slot].firstElementChild;if(button.disabled!==driver.done)button.disabled=driver.done;
  }
  const rule=race.rule,knockout=rule.id==='knockout',timed=Number.isFinite(race.deadline);
  const time=knockout?race.nextCut-race.time:timed?race.deadline-race.time:race.time;
  const clockLabel=race.over?'完赛 '+filmClock(race.time):(knockout?'下次淘汰 ':timed?'剩余 ':'')+filmClock(Math.max(0,time));
  const progress=rule.freeRoam||rule.laps||rule.id==='endurance'?lapReadout(rule,a.laps):rule.id==='drift'?a.driftPoints+' 分':'';
  const label=progress?clockLabel+'　'+progress:clockLabel;if(castClock.textContent!==label)castClock.textContent=label;
 }
 // Attach nameplates on every presented frame. Scoreboard layout and
 // sorting still run at the lower telemetry rate.
 if(!filmScreen.hidden)drawDriverTags(w,cam,w.order,stamp,alpha);
 sounds.update(pose,mode==='race'&&!sceneChange);
}
