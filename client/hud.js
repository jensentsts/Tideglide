const lapLayers=[...h.lapBanner.querySelectorAll('.lapBand'),h.lapContent],lapRates=[.86,1.24,1.66,1.03];
let lapCue=null;
function clearLapCue(){
 if(lapCue)for(const move of lapCue.moves)move.cancel();
 lapCue=null;lapAt=-10;h.lapBanner.hidden=true;
}
function announceLap(){
 clearLapCue();const completed=g.laps,total=g.goalLaps,finished=g.done&&Number.isFinite(total),finalLap=!g.done&&completed+1===total;
 const strong=finished||finalLap,number=finalLap?total:completed,split=clock(g.split.at(-1)-(g.split.at(-2)||0));
 h.lapDigit.textContent=String(number);h.lapTitle.textContent=finalLap?'最后一圈':finished?'圈完赛':'圈完成';
 const bonus=meet.rule.id==='relay'&&meet.extendedBy===g.slot&&!g.done?' · +'+Math.ceil(r.medals[1])+' s':'';
 h.lapDetail.textContent=(finalLap?'第 '+completed+' 圈 · ':'')+split+bonus;
 h.lapSpoken.textContent='第 '+completed+' 圈完成，'+split+(finalLap?'，进入最后一圈，第 '+total+' 圈':finished?'，冲线':'')+bonus;
 h.lapBanner.dataset.emphasis=strong?'yes':'no';h.lapBanner.dataset.phase='enter';h.lapBanner.hidden=false;lapAt=g.seaTime;
 const entry=reduceMotion?100:360,leave=reduceMotion?110:300,hold=strong?1790:1250,end=entry+hold+leave,rest=entry+hold,moves=[];
 const record=(node,frames)=>{if(!node.animate)return;const motion=node.animate(frames,{duration:end,fill:'both'});motion.pause();motion.currentTime=0;moves.push(motion);};
 if(reduceMotion)record(h.lapBanner,[{opacity:0,offset:0},{opacity:1,offset:entry/end},{opacity:1,offset:rest/end},{opacity:0,offset:1}]);
 else{
  const frame=h.lapBanner.getBoundingClientRect(),arrive=sweepLeg(frame,lapLayers,lapRates,true,1,entry),depart=sweepLeg(frame,lapLayers,lapRates,false,1,leave),curve='cubic-bezier(.36,.06,.54,1)';
  lapLayers.forEach((node,i)=>record(node,[{translate:arrive[i].off+'px',offset:0,easing:curve},{translate:'0px',offset:arrive[i].ms/end},{translate:'0px',offset:rest/end,easing:curve},{translate:depart[i].off+'px',offset:(rest+depart[i].ms)/end},{translate:depart[i].off+'px',offset:1}]));
  record(h.lapDigit,[{scale:'.9',offset:0},{scale:'.9',offset:entry/end,easing:'ease-out'},{scale:strong?'1.18':'1.09',offset:(entry+110)/end,easing:'ease-out'},{scale:'1',offset:(entry+305)/end},{scale:'1',offset:1}]);
 }
 lapCue={entry,rest,end,moves,parked:false};
}
function updateLapCue(){
 if(!lapCue)return;
 const ms=Math.max(0,(g.seaTime-lapAt)*1000);
 if(ms>=lapCue.end){clearLapCue();return;}
 const phase=ms<lapCue.entry?'enter':ms<lapCue.rest?'hold':'leave';
 if(h.lapBanner.dataset.phase!==phase)h.lapBanner.dataset.phase=phase;
 const settled=ms>lapCue.entry+305&&ms<lapCue.rest;
 if(!settled||!lapCue.parked)for(const move of lapCue.moves)move.currentTime=ms;
 lapCue.parked=settled;
}
function prizeGlyph(item){return '<svg viewBox="-14 -14 28 28" aria-hidden="true"><path fill="'+prizeInk[item]+'" stroke="#203d44" stroke-width="1.1" stroke-linejoin="round" d="'+prizePaths[item]+'"/><path fill="none" stroke="#f7f2cc" stroke-width=".65" d="'+prizeDetail[item]+'"/></svg>';}
function activePrizes(m,a){
 const list=[];
 const add=(kind,left,hit=false)=>{
  if(left<=0)return;
  const old=list.find(p=>p.kind===kind&&p.hit===hit);
  if(old)old.left=Math.max(old.left,left);
  else list.push({kind,left:sat(left),hit});
 };
 add('shield',a.shield/shieldDuration);
 add('flash',a.flash/1.75,true);
 if(a.surfaceLabel!=='蒸汽'||a.surfaceUntil<a.seaTime)add('smoke',a.fog/.88,true);
 for(const fx of m.itemEffects)if(fx.slot===a.slot&&fx.mode!=='miss')
  add(fx.kind,1-(m.time-fx.born)/fx.life,fx.mode==='hit');
 for(const f of m.fields)if(f.owner===a.slot&&f.hitAt==null){
  const life=f.kind==='arc'?.34:f.kind==='ray'?fieldLife(f.kind)-.28:fieldLife(f.kind);
  add(f.kind,1-(m.time-f.born)/life);
 }
 for(const p of m.pulses)if(p.owner===a.slot)add('flash',1-p.age/.53);
 return list;
}
function showActivePrizes(m,a){
 const rack=h.itemkey.querySelector('.activePrizes'),list=activePrizes(m,a);
 const key=list.map(p=>p.kind+Number(p.hit)).join('.');
 if(rack.dataset.active!==key){
  rack.dataset.active=key;
  rack.innerHTML=list.map(p=>'<span class="'+(p.hit?'struck':'running')+'" style="--prize:'+prizeInk[p.kind]+'">'+prizeGlyph(p.kind)+'</span>').join('');
 }
 list.forEach((p,i)=>rack.children[i].style.setProperty('--left',Math.ceil(p.left*100)+'%'));
}
function updateItemRack(){
 h.itemkey.hidden=mode!=='race'||(meet.rule.grid===1&&!(meet.practice?.item&&g.item));if(h.itemkey.hidden)return;
 showActivePrizes(meet,g);
 const moving=meet.time<g.nextItemAt,slots=[h.primarySlot,h.reserveSlot],items=[g.item,g.reserveItem];
 const accessible='使用道具，1 号位'+(ITEMS[g.item]||'空')+'，2 号位'+(ITEMS[g.reserveItem]||'空');
 if(h.itemkey.getAttribute('aria-label')!==accessible){h.itemkey.setAttribute('aria-label',accessible);h.itemkey.title=accessible;}
 const fx=g.pickFx,age=fx?g.seaTime-fx.t:2;
 for(let i=0;i<2;i++){
  const el=slots[i],item=items[i]||'',glyph=el.firstElementChild;
  if(el.dataset.item!==item){
   el.dataset.item=item;el.dataset.filled=item?'yes':'no';
   glyph.innerHTML=item?prizeGlyph(item):'';
   el.style.setProperty('--prize',prizeInk[item]||'#a1e7cb');
  }
  const pulse=fx&&age>.47&&age<.88&&fx.slotIndex===i&&items[i]===fx.item?'yes':'no';if(el.dataset.pulse!==pulse)el.dataset.pulse=pulse;
 }
 h.itemkey.disabled=!g.item||moving;
 const glyph=h.primarySlot.firstElementChild;
 if(moving){
  if(!g.rackTravel||g.rackTravel.time!==g.shiftedAt){
   const a=h.primarySlot.getBoundingClientRect(),b=h.reserveSlot.getBoundingClientRect();
   g.rackTravel={time:g.shiftedAt,x:b.x+b.width/2-a.x-a.width/2,y:b.y+b.height/2-a.y-a.height/2,k:b.width/a.width};
  }
  const u=smooth01(sat((meet.time-g.shiftedAt)/itemSwapDuration)),d=g.rackTravel;
  if(reduceMotion)glyph.style.opacity=String(.3+.7*u);
  else glyph.style.transform='translate('+((1-u)*d.x).toFixed(2)+'px,'+((1-u)*d.y).toFixed(2)+'px) scale('+lerp(d.k,1,u).toFixed(4)+')';
 }else if(glyph.style.transform||glyph.style.opacity){glyph.style.transform='';glyph.style.opacity='';}
}
function lapReadout(rule,completed){
 if(rule.freeRoam)return '第 '+(completed+1)+' 圈';
 return rule.laps?Math.min(completed+1,rule.laps)+' / '+rule.laps+' 圈':completed+' 圈';
}
function updateRacePosition(){
 const rule=meet.rule,rank=standings(meet).indexOf(g)+1;
 h.place.hidden=rule.grid===1&&(!rule.freeRoam||!!meet.practice);
 if(!h.place.hidden){
  if(lastRank&&rank!==lastRank){const change=lastRank-rank;h.place.dataset.direction=change>0?'up':'down';h.rankChange.textContent=(change>0?'▲':'▼')+Math.abs(change);rankAt=g.seaTime;
   if(!reduceMotion)h.rankValue.animate?.([{translate:'0 4px',opacity:.70},{translate:'0 0',opacity:1}],{duration:175});}
  if(rank!==lastRank){h.rankValue.textContent=String(rank);rankChip.dataset.rank=String(rank);h.place.setAttribute('aria-label','第 '+rank+' 名，共 '+rule.grid+' 名');}
  h.rankField.textContent='/ '+rule.grid;h.rankChange.hidden=g.seaTime-rankAt>1.35;lastRank=rank;
 }else if(rankChip.dataset.rank){delete rankChip.dataset.rank;}
 h.lapcount.textContent=meet.practice?'赛段练习':rule.id==='drift'?g.driftPoints+' 分'+(g.pendingPoints>=1?'　+'+Math.floor(g.pendingPoints):''):lapReadout(rule,g.laps);
 h.ticks.style.setProperty('--distance',100*(g.done&&g.finishTime!==null?1:sat(g.lapDistance/r.length))+'%');
}
function hud(v,b){
 const rule=meet.rule,id=rule.id;
 updateRacePosition();updateLapCue();
 const timed=Number.isFinite(meet.deadline),cut=id==='knockout';
 h.timelabel.textContent=cut?'下次淘汰':timed?'剩余':'用时';
 h.timer.textContent=clock(cut?Math.max(0,meet.nextCut-meet.time):timed?Math.max(0,meet.deadline-meet.time):g.t);
 syncInteractions();
 const remaining=Math.max(0,boundarySeconds-g.offTime);
 h.boundary.hidden=mode!=='race'||g.offTime<=0;
 if(!h.boundary.hidden){
  const fraction=remaining/boundarySeconds;h.boundary.style.color=fraction<.36?'#ff8d71':'#ffcb87';
  const digit=String(Math.max(1,Math.ceil(remaining-1e-8))),beat=reduceMotion?0:Math.pow(1-(g.offTime%1),3);
  h.boundarylabel.textContent='返回赛道';h.boundarytime.textContent=digit;h.boundarytime.dataset.digit=digit;
  h.boundarytime.style.setProperty('--beat',1+.18*beat);h.boundarytime.style.setProperty('--spread',1.08+.35*(1-beat));h.boundarytime.style.setProperty('--echo',.48*beat);
  h.boundaryarc.setAttribute('stroke-dasharray',(100*fraction).toFixed(2)+' 100');h.boundaryarrow.setAttribute('transform','rotate('+(boundaryDirection(g,b,v)*180/PI).toFixed(1)+' 22 22)');
 }
 const remainRace=cut?meet.nextCut-meet.time:meet.deadline-meet.time;
 h.clockbar.style.width=(mode==='race'&&(cut||timed)&&remainRace<=10?100*sat(remainRace/10):0)+'%';
 const urgent=mode==='race'&&(cut||timed)&&remainRace<=10?'yes':'no';if(timeChip.dataset.urgent!==urgent)timeChip.dataset.urgent=urgent;
 paintRaceDial(instrument,g,b);
 updateItemRack();
 if(elapsed-lastMap>=.05||lastMap<0){drawMap(h.livemap,r,b,meet);lastMap=elapsed;}
 if(mode==='finish'){h.target.hidden=h.count.hidden=true;h.notice.hidden=!h.lapBanner.hidden;h.notice.textContent=meet.reason;return;}
 const remainingMetres=r.length-g.progress,nearFinish=remainingMetres<90&&g.lapDistance>r.length*.82;
 h.target.hidden=mode!=='race'||rule.freeRoam||!nearFinish||g.offTime>0;
 if(!h.target.hidden){const q=r.at(0),p=project(v,[q.x,6.9,q.z]);h.target.hidden=p.z<3||p.x<0||p.x>v.w||p.y<0||p.y>v.h;
  h.target.textContent=(g.laps+1===g.goalLaps?'终点':'圈线')+'　'+Math.ceil(remainingMetres)+' m';h.target.style.left=(100*p.x/v.w)+'%';h.target.style.top=(100*p.y/v.h)+'%';}
 let message='';if(feedback&&elapsed<feedbackUntil)message=feedback;
 else if(g.seaTime-g.lastImpact<.7&&g.t-g.eventAt<.7)message=g.lastEvent;
 else if(g.offTime>0)message='';
 else if(g.t-g.eventAt<1.23)message=g.lastEvent;
 else if(mode==='race'&&g.t<5&&g.b.speed<2&&!options.auto)message=touch?'按住油门起步':'按住 W 起步';
 h.notice.hidden=!message;if(message)h.notice.textContent=message;
 const grid=mode==='countdown',lamps=clamp(1+Math.floor((gridDuration-countdown)/(gridDuration/3)),1,3),go=mode==='race'&&g.t<.63;
 h.count.hidden=!grid&&!go;h.gridlights.hidden=!grid;h.gosign.hidden=!go;
 if(grid){
  for(let i=0;i<3;i++)h.gridlights.children[i].classList.toggle('lit',i<lamps);
  h.gridlights.dataset.final=lamps===3?'yes':'';h.gridlights.dataset.ready=gridSignal.armed?'yes':'';
  h.gridlights.style.setProperty('--aim',String(1+sat(countdown/.8)*.78));const count=String(4-lamps);
  if(lastCount!==count){h.gridlights.setAttribute('aria-label','发车倒数 '+count);lastCount=count;}
 }
}
