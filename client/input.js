async function downloadable(){
 const link=document.createElement('a');link.download='Tideglide.html';
 if(window.tideService){link.href='/api/offline';link.click();return;}
 const files=document.getElementById('game-files');
 if(!files){link.href=location.href;link.click();return;}
 const loadText=async url=>{const response=await fetch(url);if(!response.ok)throw Error(response.status);return response.text();};
 try{
  const [scripts,styles,logo]=await Promise.all([
   Promise.all(JSON.parse(files.textContent).map(loadText)),
   Promise.all([...document.querySelectorAll('link[rel=stylesheet]')].map(n=>loadText(n.href))),
   loadText('assets/tideglide-title.svg')
  ]);
  const logoURL='data:image/svg+xml;base64,'+btoa(Array.from(new TextEncoder().encode(logo),n=>String.fromCharCode(n)).join(''));
  const source=scripts.join('\n').replace('src="assets/tideglide-title.svg"','src="'+logoURL+'"');
  const code='(function(){"use strict";\nconst TideData='+JSON.stringify(window.TideData)+';\n'+source+'\n})();';
  const page='<!doctype html><html lang="zh-CN" data-tide><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>掠潮 · TIDEGLIDE</title><style>html,body{margin:0;background:#122f39;overflow:hidden}\n'+styles.join('\n')+'</style><main id="tideglide"></main><scr'+'ipt>'+code.replace(/<\/script/gi,'<\\/script')+'</scr'+'ipt></html>';
  link.href=URL.createObjectURL(new Blob([page],{type:'text/html;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }catch{info('离线版导出失败');}
}
function action(a){
 if(sceneChange)return;
 if(a==='films')showFilmArchive();else if(a==='leaveArchive')leaveFilmArchive();else if(a==='watchRace'&&mode==='result')openRaceFilm(win.film?.tape);
 else if(a==='leaveFilm')leaveRaceFilm();else if(a==='aimFlight'&&filmWatch?.view==='free')resetFilmFlight();else if(a==='filmPlay')toggleFilm();else if(a==='filmRate'&&filmWatch)changeFilmRate();
 else if(a==='practice'&&mapLevel===2)start(false,practicePoint());
 else if(a==='start'||a==='restart')start(false,a==='restart'?meet?.practice:null);else if(a==='resume')resume();else if(a==='pause')pause();else if(a==='menu')restoreMenu();
 else if(a==='fewerSeats'||a==='moreSeats')setFieldSize(selectedRule().grid+(a==='moreSeats'?1:-1));
 else if(a==='prevCrew'||a==='nextCrew')turnCrewPage(a==='nextCrew'?1:-1);
 else if(a==='back')dismissControls();else if(a==='help')showControls();else if(a==='jukebox')showControls('jukebox');
 else if(a==='quickPractice'&&mode==='menu')start(false,practicePoint(-1));
 else if(a==='pinSetup'&&mode==='menu')pinSetup();
 else if((a==='backTrack'||a==='aheadTrack')&&mode==='menu')selectRace(0,mod(index+(a==='backTrack'?-1:1),courses.length));
 else if(a==='tracks'&&mode==='menu')setTrackPicker(!pickerOpen);
 else if(a==='olderTracks'||a==='moreTracks'){if(pickerOpen)rollTracks(a==='moreTracks'?1:-1);}
 else if((a==='previousSection'||a==='nextSection')&&mapLevel===2)displayRoute(mapSection+(a==='nextSection'?1:-1));
 else if(a==='map'&&mode==='menu')setMap(Math.min(2,mapLevel+1));else if(a==='closeMap'||a==='foldMap')setMap(Math.max(0,mapLevel-1));
 else if(a==='garage')setGarage(!garageOpen);else if(a==='zoomIn')mapView(mapZoomFactor+.5);else if(a==='zoomOut')mapView(mapZoomFactor-.5);else if(a==='fitMap')mapView(1,0,0);
 else if(a==='nextRace')start(true);
 else if(a==='item'&&mode==='race'&&!meet.spectating&&g.item&&meet.time>=g.nextItemAt)itemQueued=true;
 else if(a==='sound'){options.sound=!options.sound;storeSettings(options);paintMenu();if(options.sound){sounds.arm();sounds.cue('select');}else sounds.update(g.b,false);syncGameMusic();}
 else if(a==='download')downloadable();
 else if(a==='full'){const el=$('[data-do=full]');try{const promise=document.fullscreenElement?document.exitFullscreen():root.requestFullscreen();promise?.catch(()=>{el.title='请使用浏览器全屏';});}catch(_){el.title='请使用浏览器全屏';}}
}
root.addEventListener('click',e=>{
 if(sceneChange||closingSettings)return;
 if(pickerOpen&&!e.target.closest('.trackPicker,.trackTrigger'))setTrackPicker(false,false);
 const post=e.target.closest('[data-post]');
 if(post&&mode==='menu'){choosePost(post);return;}
 const button=e.target.closest('button');
 if(!button){if(mode==='menu'&&!mapLevel&&!garageOpen&&!e.target.closest('input,label,.modelStage'))focusGame();return;}
 const data=button.dataset;
 if(jukeboxOpen()&&data.juke!==undefined){jukeboxAction(data.juke);return;}
 if(mode==='help'&&!jukeboxOpen()){
  if(data.tuneTab){switchTuneTab(data.tuneTab);return;}
  if(button.matches('[data-preset],[data-level],[data-reset-graphics]')){selectGraphics(button);return;}
 }
 if(data.do==='workshop'){openWorkshop();return;}
 if(data.interaction){activateInteraction(data.interaction);return;}if(data.do){action(data.do);return;}if(mode==='archive'&&data.filmId){watchSavedFilm(data.filmId);return;}if(mode==='replay'){if(data.view)setFilmView(data.view);if(data.seek!==undefined)seekFilm(Number(data.seek));if(data.pilot!==undefined)selectFilmPilot(Number(data.pilot));return;}if(mode==='race'&&liveCast&&data.pilot!==undefined){selectLivePilot(Number(data.pilot));return;}if(mode==='help'&&data.device){showBindings(data.device);return;}if(mode!=='menu')return;
 if(data.setup!==undefined){loadSetup(Number(data.setup));return;}
 if(data.rival!==undefined){editRival(Number(data.rival));return;}
 if(data.sheet!==undefined){if(garageOpen)setGarage(false,false);setSheet(Number(data.sheet));}
 else if(data.choice!==undefined){const field=Number(data.field);selectRace(field,Number(data.choice));if(field===0)setTrackPicker(false);else if(field===1)setGarage(false);else setSheet(0,true);}
 else if(data.section!==undefined&&mapLevel===2)displayRoute(Number(data.section));
 else if(data.orbit!==undefined&&mapLevel<2&&!garageOpen){garageAngle=wrap(garageAngle-Number(data.orbit)*PI/6);queueGarage();}
});
root.addEventListener('pointerdown',e=>{
 if(mode!=='menu'||sceneChange)return;
 if(e.target.matches('.modelStage')&&!garageOpen&&mapLevel<2){e.target.setPointerCapture?.(e.pointerId);garageDrag={id:e.pointerId,x:e.clientX};}
 else if(mapLevel===2&&mapZoomFactor>1&&e.target.closest('.mapPlot')&&!e.target.closest('button,[data-post]')){h.mapPlot.setPointerCapture?.(e.pointerId);mapDrag={id:e.pointerId,x:e.clientX-mapPanX,y:e.clientY-mapPanY};}
});
root.addEventListener('pointermove',e=>{
 if(garageDrag?.id===e.pointerId){garageAngle=wrap(garageAngle-(e.clientX-garageDrag.x)*.011);garageDrag.x=e.clientX;queueGarage();}
 if(mapDrag?.id===e.pointerId)mapView(mapZoomFactor,e.clientX-mapDrag.x,e.clientY-mapDrag.y);
});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(ev,e=>{if(garageDrag?.id===e.pointerId)garageDrag=null;if(mapDrag?.id===e.pointerId)mapDrag=null;});
h.mapPlot.addEventListener('wheel',e=>{if(mapLevel===2){e.preventDefault();mapView(mapZoomFactor+(e.deltaY<0?.25:-.25));}},{passive:false});
h.trackGrid.addEventListener('scroll',syncRoll,{passive:true});
h.trackGrid.addEventListener('wheel',e=>{if(pickerOpen&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();h.trackGrid.scrollLeft+=e.deltaY*(e.deltaMode===1?18:1);}},{passive:false});
if(typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(()=>{queueGarage();if(mapLevel===2)mapView();});for(const el of [h.stage,h.entrantList,h.garageGrid,h.mapPlot])ro.observe(el);}
window.addEventListener('resize',()=>{queueGarage();syncRoll();});
root.addEventListener('input',e=>{
 if(jukeboxOpen()&&e.target.matches('.songVolume input')){setSongVolume(Number(e.target.value));return;}
 const k=e.target.dataset.setting;if(!k||mode!=='help')return;
 if(k==='sensitivity'){options[k]=Number(e.target.value)/100;showSensitivity(e.target);}else options[k]=e.target.checked;
 sounds.on=options.sound;sounds.musicOn=options.music;storeSettings(options);
 if(k==='sound'){if(options.sound){sounds.arm();sounds.cue('select');}else sounds.update(g.b,false);}
 else if(k==='music'&&options.sound&&options.music)sounds.arm();
 if(k==='sound'||k==='music')syncGameMusic();
});
root.addEventListener('pointerdown',e=>{
 if(options.sound&&!e.target.closest?.('[data-do=sound]')&&(!sounds.ctx||sounds.ctx.state==='suspended')){sounds.arm();syncGameMusic();}
 if(e.pointerType==='touch'&&!touch){touch=true;touchEnabled();if(live()&&!meet?.spectating)h.touch.hidden=false;}
 const b=e.target.closest('[data-held]');if(!b)return;e.preventDefault();b.setPointerCapture?.(e.pointerId);touchMap.set(e.pointerId,b.dataset.held);if(b.dataset.held==='left'||b.dataset.held==='right')steerPriority=b.dataset.held==='right'?1:-1;b.classList.add('down');
 recordDrive(e);
});
function releasePointer(e){
 const name=touchMap.get(e.pointerId);if(!touchMap.delete(e.pointerId))return;
 recordDrive(e);
 if(![...touchMap.values()].includes(name))root.querySelector('[data-held="'+name+'"]')?.classList.remove('down');
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(name,releasePointer);
const driveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight']);
const keys=new Set([...driveKeys,'Escape','Enter','KeyE','KeyF','KeyR','KeyM','KeyC','KeyP']);
window.addEventListener('keydown',e=>{
 if(e.target.matches?.('.filmTower[data-large=true] ol,.finishOrder[data-large=true]')&&
    ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End','Space'].includes(e.code))return;
 if(mode==='replay'){filmKey(e);return;}
 if(mode==='archive'){archiveKey(e);return;}
 if(mode==='menu'&&mapLevel===2&&e.target.matches?.('[data-post]')&&['Enter','Space'].includes(e.code)){
  e.preventDefault();if(!e.repeat)choosePost(e.target);return;
 }
 if(mode==='help'&&!jukeboxOpen()&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)&&!e.target.matches?.('input[type=range]')){
  e.preventDefault();settingsPad(1<<({ArrowLeft:14,ArrowRight:15,ArrowUp:12,ArrowDown:13}[e.code]));return;
 }
 if(e.code==='Tab'&&(mode==='help'||mode==='menu'&&(mapLevel===2||pickerOpen))){
  const dialog=mode==='help'?h.sheet:pickerOpen?trackPicker:h.mapZoom;
  const buttons=[...dialog.querySelectorAll('button,input')].filter(b=>!b.disabled&&b.offsetWidth&&b.tabIndex>=0),first=buttons[0],last=buttons.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}return;
 }
 if(jukeboxOpen()&&e.target.matches?.('[data-song]')&&['ArrowUp','ArrowDown','Home','End'].includes(e.code)){
  e.preventDefault();
  const rows=[...h.sheet.querySelectorAll('[data-song]')];
  const pos=e.code==='Home'?0:e.code==='End'?rows.length-1:mod(rows.indexOf(e.target)+(e.code==='ArrowDown'?1:-1),rows.length);
  rows[pos].focus();return;
 }
 if(!keys.has(e.code)||e.ctrlKey||e.altKey||e.metaKey)return;
 if(!document.documentElement.hasAttribute('data-tide')&&!root.contains(document.activeElement)&&!live())return;
 if(e.target.matches?.('input,select')&&e.code!=='Escape')return;
 if(e.target.closest?.('button')&&(e.code==='Enter'||e.code==='Space')&&(!live()||meet?.spectating||e.target.closest('[data-interaction]')))return;
 e.preventDefault();held.add(e.code);if(e.repeat)return;
 if(e.code!=='KeyM'&&options.sound&&(!sounds.ctx||sounds.ctx.state==='suspended')){sounds.arm();syncGameMusic();}
 if(mode==='race')interactionPad=false;
 if(sceneChange||closingSettings)return;
 if(['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(e.code))steerPriority=['KeyD','ArrowRight'].includes(e.code)?1:-1;
 if(driveKeys.has(e.code))recordDrive(e);
 if(e.code==='Escape'||e.code==='KeyP'){if(mode==='menu')backInRoom();else if(live())pause();else if(mode==='pause')resume();else if(mode==='help')dismissControls();else if(mode==='result')restoreMenu();return;}
 if(e.code==='KeyM'){options.sound=!options.sound;sounds.on=options.sound;storeSettings(options);if(options.sound)sounds.arm();else sounds.update(g.b,false);if(mode==='menu')paintMenu();if(mode==='help'){const box=h.sheet.querySelector('[data-setting=sound]');if(box)box.checked=options.sound;}syncGameMusic();if(jukeboxOpen())paintJukebox();info(options.sound?'声音开启':'静音');return;}
 if(mode==='menu'){
  if(e.code==='Enter')activateRoom();
  else if(['ArrowLeft','KeyA'].includes(e.code))moveInRoom(-1);
  else if(['ArrowRight','KeyD'].includes(e.code))moveInRoom(1);
  else if(e.code==='ArrowUp')moveInRoom(-1,true);else if(e.code==='ArrowDown')moveInRoom(1,true);
  else if(e.code==='KeyC'&&mapLevel<2&&!garageOpen)showControls();
 }
 else if(mode==='race'&&liveCast){
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')cycleLivePilot(e.code==='ArrowLeft'?-1:1);
 }
 else if(mode==='race'&&e.code==='KeyF')activateInteraction();
 else if(mode==='race'&&e.code==='KeyE')action('item');
 else if(mode==='finish'&&e.code==='Enter'){mode='result';renderMode();}else if(mode==='result'&&['Enter','KeyR'].includes(e.code))start();else if(mode==='pause'&&e.code==='Enter')resume();
 else if(mode==='race'&&e.code==='KeyR'&&meet.practice)resetPractice(meet.practice);
 else if(mode==='race'&&e.code==='KeyR'&&(!meet.rule.freeRoam||g.excursion))returnDriverToTrack(g);
});
window.addEventListener('keyup',e=>{if(held.delete(e.code)&&driveKeys.has(e.code))recordDrive(e);});
window.addEventListener('blur',()=>{if(sceneChange)suspendEntry=true;if(live())pause();clearInput();});
document.addEventListener('fullscreenchange',()=>{if(atlasFullscreen&&document.fullscreenElement!==root){atlasFullscreen=false;if(mapLevel===2)setMap(1);}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(filmWatch){filmWatch.playing=false;filmWatch.wasPlaying=false;updateFilmPlay();sounds.update(filmWatch.reader.m.racers[filmWatch.focus].b,false);}if(sceneChange)suspendEntry=true;if(live())pause();clearInput();}syncGameMusic();last=0;});
function settingsPad(rising,container=h.sheet){
 if(rising&2){dismissControls();return;}
 if(!rising||closingSettings)return;
 const controls=[...container.querySelectorAll('button,input')].filter(el=>!el.disabled&&el.offsetWidth&&el.tabIndex>=0),active=document.activeElement;
 const vertical=rising&(1<<13)?1:rising&(1<<12)?-1:0,horizontal=rising&(1<<15)?1:rising&(1<<14)?-1:0;
 const group=active?.closest?.('.tuneTabs,.presetPicks,.qualityLevels,.deviceSelect');
 if(horizontal&&group&&container.contains(group)){
  const choices=[...group.querySelectorAll('button')],target=choices[mod(choices.indexOf(active)+horizontal,choices.length)];
  target.focus();target.click();
 }else if(horizontal&&active?.type==='range'){
  active.value=clamp(Number(active.value)+horizontal*Number(active.step),Number(active.min),Number(active.max));active.dispatchEvent(new Event('input',{bubbles:true}));
 }else if(vertical||horizontal){controls[mod(controls.indexOf(active)+(vertical||horizontal),controls.length)]?.focus();}
 else if(rising&1&&active?.type!=='range'&&container.contains(active))active.click();
}
function gamepad(){let p=null;try{p=Array.from(navigator.getGamepads?.()||[]).find(g=>g&&g.connected&&g.mapping==='standard');}catch(_){}
 if(mode==='replay')sampleFlightPad(p);
 driveRumble(p);
 if(!p){padOld=padGas=padBrake=padAxis=0;padSlide=padBoost=false;return;}
 padAxis=steeringAxis(Number(p.axes[0])||0);padGas=p.buttons[7]?.value||0;padBrake=p.buttons[6]?.value||0;
 padSlide=!!p.buttons[0]?.pressed;padBoost=!!p.buttons[1]?.pressed;
 let mask=0;for(const i of [0,1,2,3,8,9,12,13,14,15])if(p.buttons[i]?.pressed)mask|=1<<i;
 const rising=mask&~padOld;padOld=mask;
 if(mode==='race'&&(rising||padGas>.1||padBrake>.1||Math.abs(padAxis)>.15))interactionPad=true;
 if(sceneChange)return;
 if(!root.contains(document.activeElement)&&!document.documentElement.hasAttribute('data-tide')&&!live())return;
 if(fitting){shopPad(rising);return;}
 if(mode==='menu'&&mapLevel<2&&!garageOpen&&!pickerOpen&&editingRival===null&&(rising&4)){openWorkshop();return;}
 if(mode==='replay'){if(rising)wakeFilmDesk();if(rising&2)leaveRaceFilm();else if(rising&(1|(1<<9)))toggleFilm();else if(rising&(1<<14))seekFilm(filmWatch.time-5);else if(rising&(1<<15))seekFilm(filmWatch.time+5);else if(rising&4)nextFilmView();else if(rising&((1<<12)|(1<<13)))selectFilmPilot(mod(filmWatch.focus+((rising&(1<<13))?1:-1),filmWatch.reader.m.racers.length));return;}
 if(mode==='archive'){if(rising&2)leaveFilmArchive();else settingsPad(rising,filmArchive);return;}
 if((mode==='menu'||mode==='pause')&&(rising&(1<<8))){showControls();return;}
 if(rising&(1<<9)){if(live())pause();else if(mode==='pause')resume();else if(mode==='menu'&&mapLevel<2&&!garageOpen&&!pickerOpen)start();return;}
 if(mode==='race'&&liveCast){if(rising&((1<<14)|(1<<15)))cycleLivePilot(rising&(1<<15)?1:-1);return;}
 if(mode==='help'){settingsPad(rising);return;}
 if(mode==='menu'){if(rising&2)backInRoom();else if(rising&1)activateRoom();else if(rising&(1<<12))moveInRoom(-1,true);else if(rising&(1<<13))moveInRoom(1,true);else if(rising&(1<<14))moveInRoom(-1);else if(rising&(1<<15))moveInRoom(1);}
 else if(mode==='race'&&(rising&4))action('item');
 else if(mode==='race'&&!meet.spectating&&(rising&8))activateInteraction();
 else if(mode==='race'&&!meet.spectating&&(rising&((1<<12)|(1<<13)))){drivingActions.update(g);if(drivingActions.move(rising&(1<<13)?1:-1))syncInteractions();}
 else if(mode==='finish'&&(rising&1)){mode='result';renderMode();}else if(mode==='result'&&(rising&1))start();else if(mode==='pause'&&(rising&1))resume();
}
function steeringAxis(axis){
 const x=sat((Math.abs(axis)-.105)/.895);
 return x?Math.sign(axis)*x*(.72+.28*x*x):0;
}
// A single rendered frame may span several physics steps, including an
// entire countersteer. Consume transitions on the same clock as RAF.
function driveTimeline(){
 const pending=[];
 let current;
 return {
  reset(value){pending.length=0;current=value;},
  record(time,value){pending.push({time,value});},
  at(time,live){
   while(pending.length&&pending[0].time<=time)current=pending.shift().value;
   if(!pending.length)current=live;
   return current;
  }
 };
}
const driveEvents=driveTimeline();
function recordDrive(e){
 if(mode==='race'&&!meet.spectating)driveEvents.record(e.timeStamp,control());
}
function control(){
 const get=(...ids)=>ids.some(id=>held.has(id));const taps=new Set(touchMap.values());
 const left=get('ArrowLeft','KeyA')||taps.has('left'),right=get('ArrowRight','KeyD')||taps.has('right');
 const manual=left&&right?steerPriority:right?1:left?-1:0;
 const brake=Math.max(get('KeyS','ArrowDown')||taps.has('brake')?1:0,padBrake>.05?padBrake:0);
 const throttle=Math.max(get('KeyW','ArrowUp')||taps.has('gas')?1:0,padGas>.05?padGas:0);
 return {steer:manual||padAxis,gas:throttle||(options.auto&&!brake?1:0),brake,reverse:throttle?0:brake,drift:get('ShiftLeft','ShiftRight')||taps.has('drift')||padSlide,boost:get('Space')||taps.has('boost')||padBoost,sensitivity:options.sensitivity};
}
