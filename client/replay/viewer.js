let filmWatch=null,filmListVersion=0;
const filmViews={broadcast:'转播',free:'自由',overview:'全场',chase:'跟车',cockpit:'驾驶席'};
const viewSymbols={
 broadcast:'<path d="M3 7h12v11H3zM15 10l6-3v11l-6-3z"/>',
 free:'<path d="m3 11 18-8-7 18-3-8zM11 13 21 3"/>',
 overview:'<path d="m3 9 9-5 9 5-9 5zM3 13l9 5 9-5"/>',
 chase:'<path d="m5 12 2-5h10l2 5v5H5zM7 17v2m10-2v2M7 12h10"/>',
 cockpit:'<circle cx="12" cy="12" r="8"/><path d="m5 10 7 3 7-3m-7 3v7"/>'
};
const filmSvg=body=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+body+'</svg>';
filmScreen=document.createElement('section');
filmScreen.className='filmScreen';filmScreen.hidden=true;filmScreen.setAttribute('aria-label','比赛回放');
filmScreen.innerHTML='<div class="filmVignette"></div><div class="filmSplice"></div><svg class="filmRoute" aria-hidden="true"></svg><div class="filmMarkers"></div>'+
 '<div class="filmFlight" aria-label="自由镜头，拖动环视" hidden><div class="flightPad" role="group" aria-label="移动摇杆"><i></i></div><div class="flightLift"><button data-flight-key="KeyE" aria-label="升高">＋</button><button data-flight-key="KeyQ" aria-label="降低">−</button></div></div>'+
 '<header class="filmHeading"><div class="filmIdentity"><small>'+icon('film')+'<span class="filmKind">比赛回放</span></small><strong></strong><span class="filmFormat"></span></div><button data-do="leaveFilm">'+icon('prev')+'<span></span></button></header>'+
 '<aside class="filmTower" aria-label="实时排名"><div class="filmTowerHead">'+icon('flag')+'排名</div><ol></ol></aside>'+
 '<div class="filmDesk"><div class="filmTimeline"><div class="filmTicks" aria-hidden="true"></div><input type="range" aria-label="回放进度" min="0" step="any"><div class="filmMoments"></div></div>'+
 '<div class="filmControls"><div class="filmTransport"><button data-do="filmPlay"></button><output class="filmClock"></output><span aria-hidden="true">/</span><output class="filmEnd"></output><button data-do="filmRate" aria-label="切换播放速度">1×</button></div>'+
 '<div class="filmAngles" role="group" aria-label="镜头">'+Object.entries(filmViews).map(([k,v])=>'<button data-view="'+k+'" aria-label="'+(k==='free'?'自由视角':v)+'">'+filmSvg(viewSymbols[k])+'<span>'+v+'</span></button>').join('')+'</div>'+
 '<div class="filmDriver"><label class="filmPilot">'+icon('helmet')+'<select aria-label="观看选手"></select></label><output class="filmRank"></output></div></div></div>'+
 '<div class="flightHelp" hidden><span></span><button data-do="aimFlight" title="对准选手（F）">对准选手</button></div>';
root.appendChild(filmScreen);
const inFilm=s=>filmScreen.querySelector(s);
const filmUI={route:inFilm('.filmRoute'),markers:inFilm('.filmMarkers'),pilot:inFilm('select'),title:inFilm('.filmHeading strong'),
 format:inFilm('.filmFormat'),back:inFilm('[data-do=leaveFilm] span'),desk:inFilm('.filmDesk'),tower:inFilm('.filmTower'),order:inFilm('.filmTower ol'),
 rank:inFilm('.filmRank'),clock:inFilm('.filmClock'),end:inFilm('.filmEnd'),slider:inFilm('input'),play:inFilm('[data-do=filmPlay]'),
 rate:inFilm('[data-do=filmRate]'),flight:inFilm('.filmFlight'),hint:inFilm('.flightHelp'),splice:inFilm('.filmSplice'),moments:inFilm('.filmMoments')};
installFlightControls(filmUI.flight,inFilm('.flightPad'));
function filmClock(t){const sec=Math.floor(t+1e-7);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
function openRaceFilm(tape){
 if(!tape||sceneChange||!['result','archive'].includes(mode))return;
 return changeScene('replay',()=>mountRaceFilm(new RaceFilmReader(tape)));
}
function mountRaceFilm(reader){
 const returnTo=mode,tape=reader.tape;
 filmWatch={reader,race:reader.m,returnTo,time:0,rate:1,playing:true,focus:0,autoPilot:reader.m.spectating,nextPick:5.2,view:'broadcast',cs:{},waves:wavePhase.slice(),dirty:true,
  trails:true,lastDraw:-Infinity,dragging:false,wasPlaying:false,w:0,h:0,overview:null};
 clearInput();sounds.update(g.b,false);sounds.stopMusic();wavePhase.set(tape.waves);
 mode='replay';bindScene(reader.m.r);renderMode();last=0;
 filmUI.title.textContent=reader.m.r.name;filmUI.format.textContent=tape.rule.name;
 filmUI.back.textContent=returnTo==='result'?'返回成绩':'返回录像库';
 filmUI.pilot.replaceChildren(...reader.m.racers.map(a=>new Option(a.displayName+' · '+a.model.name,String(a.slot))));
 filmUI.markers.replaceChildren(...reader.m.racers.map(a=>{
  const marker=document.createElement('button');marker.className='filmDot';marker.dataset.pilot=a.slot;
  marker.setAttribute('aria-label','观看'+a.displayName);marker.title=a.displayName+' · '+a.model.name;
  marker.style.setProperty('--livery','#'+a.model.paint.toString(16).padStart(6,'0'));return marker;
 }));
 if(reader.m.spectating){filmUI.pilot.add(new Option('自动导播','-1'),0);filmUI.pilot.value='-1';}
 buildFilmScoreboard(reader.m);buildFilmMoments(reader);setupBroadcast(filmWatch);
 filmUI.slider.max=tape.duration;filmUI.slider.value=0;filmUI.end.textContent=filmClock(tape.duration);
 filmUI.rate.textContent='1×';setFilmView('broadcast');updateFilmPlay();focusGame();
}
function leaveRaceFilm(){
 const w=filmWatch;if(!w)return;
 return changeScene('filmBack',()=>unmountRaceFilm(w));
}
function unmountRaceFilm(w){
 stopFilmFlight();sounds.update(w.reader.m.racers[w.focus].b,false);wavePhase.set(w.waves);filmWatch=null;
 mode=w.returnTo;clearInput();bindScene(r);filmTrack=-1;stillFrame='';last=0;
 renderMode();focusGame();
 const button=mode==='result'?h.sheet.querySelector('[data-do=watchRace]'):archiveUI.archivePlay;button?.focus({preventScroll:true});
}
function setFilmView(view){
 const w=filmWatch;if(!w||!Object.hasOwn(filmViews,view))return;
 if(w.view==='free')stopFilmFlight();
 wakeFilmDesk();w.view=view;w.cs={};w.dirty=true;w.overview=null;w.segment=null;filmScreen.dataset.view=view;
 if(view!=='broadcast'&&w.autoPilot){w.autoPilot=false;filmUI.pilot.value=w.focus;}
 if(view==='free')aimFilmFlight(w,w.lastCam);
 filmUI.flight.hidden=filmUI.hint.hidden=view!=='free';
 filmUI.hint.querySelector('span').textContent=touch?'拖动环视 · 双指推拉':'拖动环视 · WASD 移动 · Q / E 升降 · 滚轮推拉';
 for(const button of filmScreen.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===view));
 filmUI.route.hidden=view!=='overview';filmUI.route.style.display=view==='overview'?'':'none';
 filmUI.markers.hidden=view!=='overview';
 syncGameMusic();
}
function selectFilmPilot(slot){
 const w=filmWatch;if(!w)return;
 if(slot===-1&&w.race.spectating){setFilmView('broadcast');w.autoPilot=true;w.nextPick=0;filmUI.pilot.value='-1';return;}
 if(!w.race.racers[slot])return;
 wakeFilmDesk();w.autoPilot=false;frameBroadcastPilot(w,slot);filmUI.pilot.value=slot;
 w.trails=true;w.dirty=true;
}
function updateFilmPlay(){
 const w=filmWatch,label=w.playing?'暂停':w.time>=w.reader.tape.duration?'重播':'播放';
 filmUI.play.innerHTML=filmSvg(w.playing?'<path d="M8 5h2v14H8zm6 0h2v14h-2z" fill="currentColor"/>':'<path d="m7 4 13 8-13 8z" fill="currentColor"/>');filmUI.play.title=label;filmUI.play.setAttribute('aria-label',label);filmUI.play.dataset.playing=w.playing;
}
function seekFilm(time){
 const w=filmWatch;if(!w)return;
 wakeFilmDesk();w.radarAt=-Infinity;w.nextPick=0;w.time=clamp(time,0,w.reader.tape.duration);w.trails=true;w.dirty=true;w.cs={};
 if(w.time===w.reader.tape.duration)w.playing=false;
 updateFilmPlay();
}
function toggleFilm(){
 const w=filmWatch;if(!w)return;
 if(!w.playing&&w.time>=w.reader.tape.duration)seekFilm(0);
 w.playing=!w.playing;w.dirty=true;updateFilmPlay();if(w.playing)sounds.arm();else sounds.update(w.reader.m.racers[w.focus].b,false);syncGameMusic();
}
function changeFilmRate(){
 const w=filmWatch,rates=[.5,1,2];w.rate=rates[(rates.indexOf(w.rate)+1)%rates.length];filmUI.rate.textContent=w.rate+'×';
}
filmUI.pilot.addEventListener('change',()=>selectFilmPilot(Number(filmUI.pilot.value)));
filmUI.slider.addEventListener('input',()=>seekFilm(Number(filmUI.slider.value)));
filmUI.slider.addEventListener('pointerdown',e=>{
 const w=filmWatch;if(!w)return;w.dragging=true;w.wasPlaying=w.playing;filmUI.slider.setPointerCapture?.(e.pointerId);
 sounds.update(w.reader.m.racers[w.focus].b,false);syncGameMusic();
});
function releaseFilmScrub(){
 const w=filmWatch;if(!w?.dragging)return;w.dragging=false;
 w.playing=w.wasPlaying&&w.time<w.reader.tape.duration;w.trails=true;w.dirty=true;updateFilmPlay();syncGameMusic();
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])filmUI.slider.addEventListener(ev,releaseFilmScrub);
function nextFilmView(){
 const keys=Object.keys(filmViews);setFilmView(keys[(keys.indexOf(filmWatch.view)+1)%keys.length]);
}
function filmKey(e){
 if(sceneChange||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='Escape'){e.preventDefault();leaveRaceFilm();return;}
 const w=filmWatch,native=e.target.closest?.('select,input');
 if(w.view==='free'&&!e.target.closest?.('select')){
  if(flightKeys.has(e.code)){e.preventDefault();w.flight.keys.add(e.code);w.dirty=true;return;}
  if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)resetFilmFlight();return;}
 }
 if(native){
  if(native===filmUI.slider&&e.code==='Space'){e.preventDefault();if(!e.repeat)toggleFilm();return;}
  if(native===filmUI.slider&&['ArrowLeft','ArrowRight','Home','End'].includes(e.code)){
   e.preventDefault();seekFilm(e.code==='Home'?0:e.code==='End'?w.reader.tape.duration:w.time+(e.code==='ArrowLeft'?-1:1));
  }
  return;
 }
 if(e.code==='Space'&&e.target.closest?.('button'))return;
 if(!['Space','ArrowLeft','ArrowRight','KeyC','ArrowUp','ArrowDown'].includes(e.code))return;
 e.preventDefault();if(e.repeat&&['Space','KeyC'].includes(e.code))return;
 if(e.code==='Space')toggleFilm();
 else if(e.code==='KeyC')nextFilmView();
 else if(e.code==='ArrowLeft'||e.code==='ArrowRight')seekFilm(w.time+(e.code==='ArrowLeft'?-5:5));
 else selectFilmPilot(mod(w.focus+(e.code==='ArrowUp'?-1:1),w.reader.m.racers.length));
}
