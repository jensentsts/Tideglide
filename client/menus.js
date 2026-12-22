function manualGas(){return held.has('KeyW')||held.has('ArrowUp')||padGas>.42||[...touchMap.values()].includes('gas');}
function resetPractice(point){
 const practice={...FORMATS.find(f=>f.freeRoam),grid:1,name:point.label};
 meet=makeMeet(r,vehicle,practice,lastFilm);meet.practice=point;
 g=meet.racers[0];g.reduced=reduceMotion;
 const s=point.s;
 g.b=freshBoat(r,s,lastFilm,MAIN_LINE,vehicle);
 if(point.item)g.item=point.item;
 if(point.aim!=null){
  const q=r.at(point.aim);
  g.b.yaw=g.b.travel=Math.atan2(q.x-g.b.x,g.b.z-q.z);
 }
 if(point.damaged)g.b.dent=[.78,.32,0,.54,0];
 if(point.side){
  const q=r.at(s);
  g.b.x-=q.fz*point.side;g.b.z+=q.fx*point.side;g.b.y+=q.bank*point.side;
 }
 g.safe=g.progress=g.lapDistance=g.safeDistance=s;g.local=refreshSurface(g);
 g.prev={...g.b};g.replay=[frame(g)];g.solo=true;
 cs={};lastMap=-2;accum=0;itemQueued=false;driveEvents.reset(control());clearLapCue();
}
function start(next=false,practice=null){
 if(mode!=='menu'&&mode!=='pause'&&mode!=='result')return;
 return changeScene('grid',()=>{
  const fromRoom=mode==='menu',preGas=fromRoom&&held.has('KeyW'),preArrow=fromRoom&&held.has('ArrowUp');
  if(next){index=(index+1)%courses.length;r=courses[index];options.track=index;storeSettings(options);}
  saveExhibition();resetRoom();liveCast=null;raceFilmWriter=null;lastRank=0;rankAt=-10;h.rankChange.textContent='';h.hudname.textContent=r.name;
  clearInput();if(preGas)held.add('KeyW');if(preArrow)held.add('ArrowUp');
  mode='countdown';countdown=gridDuration;gridWaves=startWaves(lastFilm);
  if(practice)resetPractice(practice);
  else{meet=makeMeet(r,vehicle,selectedRule(),lastFilm,options.rivals,options.homeDriver,options.difficulty);g=meet.racers[0];}
  meet.kit=savedBuild(vehicle);g.reduced=reduceMotion;setScene();if(!fromRoom)cs={};idleAtGrid();
  gridSignal={held:manualGas(),armed:false};accum=finishAge=finishCarry=0;lastCount='';lastMap=-2;win=null;feedback='';renderMode();focusGame();
 });
}
function pause(){if(live()){resumeTo=mode;mode='pause';clearInput();renderMode();sounds.update(g.b,false);focusGame();}}
function resume(){if(mode!=='pause')return;mode=resumeTo;last=performance.now();clearInput();sounds.arm();renderMode();focusGame();}
function finish(){
 let old=null,best=false,saved=true;
 if(meet.rule.id==='ghost'&&!meet.spectating){
  const key=recordPrefix(r,vehicle),diskBest=loadRecord(r,vehicle);old=personalBest();
  if(diskBest&&(!old||diskBest.time<old.time)){old=diskBest;records.set(key,old);}
  best=!old||g.t<old.time-.00001;
  if(best){const rec={ver:3,course:index,vehicle,time:g.t,split:[...g.split],frames:g.replay};records.set(key,rec);saved=saveRecord(rec,r);}
 }
 const order=standings(meet);win={old:old?.time,best,saved,order,rank:meet.spectating?1:order.indexOf(g)+1};
 if(raceFilmWriter){win.film=keepRaceFilm(raceFilmWriter.finish(meet),win.rank,meet.spectating?order[0].displayName:null);raceFilmWriter=null;}
 mode='finish';finishAge=finishCarry=0;sounds.cue('finish');clearInput();renderMode();focusGame();
}
const controlGuides={
 keyboard:[['gas','油门 / 刹车倒车','W','S'],['turn','转向 · 空中需氮气','A','D'],['drift','漂移 / 松开小喷','Shift'],['boost','氮气加速','空格'],['item','使用道具','E'],['rescue','救援 · +2 秒','R'],['interact','场景互动','F'],['pause','暂停','Esc']],
 gamepad:[['gas','油门 / 刹车倒车','RT','LT'],['turn','转向 · 空中需氮气','左摇杆'],['drift','漂移 / 松开小喷','A'],['boost','氮气加速','B'],['item','使用道具','X'],['interact','场景互动','Y'],['pause','暂停','Start']],
 touch:[['gas','油门 / 刹车倒车','油门','刹车'],['turn','转向 · 空中需氮气','◀','▶'],['drift','漂移 / 松开小喷','漂移'],['boost','氮气加速','加速'],['item','使用道具','道具栏'],['pause','暂停','暂停键']]
};
let guideDevice='',closingSettings=false,helpPanel='help';
function showBindings(device){
 if(!controlGuides[device])return;guideDevice=device;
 for(const tab of h.sheet.querySelectorAll('[data-device]'))tab.setAttribute('aria-pressed',String(tab.dataset.device===device));
 const list=h.sheet.querySelector('.bindings');list.innerHTML=controlGuides[device].map(([action,label,...keys])=>'<li data-action="'+action+'"><span>'+label+'</span><span class="capGroup">'+keys.map(key=>'<kbd>'+key+'</kbd>').join('')+'</span></li>').join('');
 if(!reduceMotion)list.animate?.([{opacity:.6,transform:'translateX(4px)'},{opacity:1,transform:'none'}],{duration:105});
}
function showSensitivity(input){
 const value=Number(input.value);h.sheet.querySelector('output').textContent=value+'%';input.setAttribute('aria-valuetext',value+'%');
 input.style.setProperty('--fill',(value-80)*2.5+'%');input.closest('.steerDial').style.setProperty('--wheel',(value-100)*1.6+'deg');
}
let tuneTab='drive';
const graphicPresets=['流畅','均衡','精致'];
function graphicsSheet(){
 const rows=Object.entries(graphicsLabels).map(([key,label])=>
  '<div class="qualityRow">'+icon(key)+'<span>'+label+'</span><div class="qualityLevels" data-graphic="'+key+'" role="group" aria-label="'+label+'">'+
   ['低','中','高'].map((title,i)=>'<button data-level="'+i+'" aria-label="'+label+' '+title+'">'+title+'</button>').join('')+'</div></div>').join('');
 return '<div id="tg-picture" class="tuneBody pictureBody" hidden>'+
  '<section class="presetBoard"><div class="presetCover">'+poster(index)+'<strong aria-live="polite"></strong></div>'+
  '<div class="presetPicks" role="group" aria-label="画质预设">'+graphicPresets.map((name,i)=>
   '<button data-preset="'+i+'" aria-label="'+name+' · '+['低','中','高'][i]+'画质"><i aria-hidden="true"></i>'+name+'</button>').join('')+'</div>'+
  '<span class="softNotice" hidden>仅可调整分辨率</span></section>'+
  '<section class="qualityOptions"><div class="tuneGroupHead"><h3>画面细节</h3><button class="resetPicture" data-reset-graphics aria-label="恢复默认画质">'+icon('returnTrack')+'恢复默认</button></div>'+
   rows+'</section></div>';
}
function paintGraphics(){
 const body=h.sheet.querySelector('.pictureBody');if(!body)return;
 const basic=renderer.lite,values=options.graphics,level=values.resolution;
 const preset=Object.values(values).every(v=>v===level)?level:-1;
 body.querySelector('.presetCover strong').textContent=basic?'兼容渲染':graphicPresets[preset]||'自定义';
 body.querySelector('.presetPicks').hidden=basic;
 body.querySelector('.softNotice').hidden=!basic;
 for(const button of body.querySelectorAll('[data-preset]')){
  button.setAttribute('aria-pressed',String(+button.dataset.preset===preset));
  button.tabIndex=+button.dataset.preset===level?0:-1;
 }
 for(const row of body.querySelectorAll('[data-graphic]')){
  const key=row.dataset.graphic,locked=basic&&key!=='resolution';
  for(const button of row.children){
   button.disabled=locked;
   button.setAttribute('aria-pressed',String(!locked&&+button.dataset.level===values[key]));
   button.tabIndex=+button.dataset.level===values[key]?0:-1;
  }
 }
}
function selectGraphics(button){
 const data=button.dataset,group=button.closest('[data-graphic]'),key=group?.dataset.graphic;
 if(data.resetGraphics!==undefined){
  if(renderer.lite)options.graphics.resolution=1;
  else options.graphics=graphicsProfile();
 }else if(data.preset!==undefined&&!renderer.lite)options.graphics=graphicsProfile(null,+data.preset);
 else if(key&&(!renderer.lite||key==='resolution'))options.graphics[key]=+data.level;
 else return;
 paintGraphics();storeSettings(options);
}
function switchTuneTab(tab){
 tuneTab=tab;
 for(const button of h.sheet.querySelectorAll('[data-tune-tab]')){
  const active=button.dataset.tuneTab===tab;
  button.setAttribute('aria-pressed',String(active));
  button.tabIndex=active?0:-1;
  h.sheet.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;
 }
 if(tab==='picture'){ensureRenderer();paintGraphics();}
}
function settingsSheet(){
 const devices=[['keyboard','键盘','keyboard'],['gamepad','手柄','gamepad'],['touch','触屏','touchpad']];
 const switches=[['auto','自动油门','car'],['rumble','手柄震动','gamepad'],['ghost','个人最佳幽灵车','ghost'],['sound','游戏声音','sound'],['music','背景音乐','music'],['guide','路线引导与弯道预告','track']];
 const dial='<svg class="dialArt" viewBox="0 0 76 49" fill="none" aria-hidden="true"><path d="M11 32a27 27 0 0 1 54 0" stroke="#71988c" stroke-width="2" stroke-dasharray="2 4"/><g class="wheelMove" stroke="currentColor" stroke-width="2.5"><circle cx="38" cy="32" r="15"/><circle cx="38" cy="32" r="4"/><path d="m24 27 10 4m18-4-10 4m-4 5v10"/><path d="M38 16v4" stroke="#ffad71" stroke-width="4"/></g></svg>';
 h.sheet.innerHTML='<header class="tuneHead">'+icon('tune')+'<h2>设置</h2>'+
  '<div class="tuneTabs" role="group" aria-label="设置类别"><button data-tune-tab="drive" aria-controls="tg-drive">'+icon('wheel')+'驾驶</button><button data-tune-tab="picture" aria-controls="tg-picture">'+icon('photo')+'画面</button></div>'+
  '<button class="closeRoom" data-do="back" aria-label="返回" title="返回">'+icon('close')+'</button></header>'+
  '<div id="tg-drive" class="tuneBody"><section aria-labelledby="tg-drive-title"><div class="tuneGroupHead"><h3 id="tg-drive-title">驾驶调校</h3></div>'+
  '<label class="steerDial" for="tg-steer"><span class="dialLine"><span id="tg-steer-label">转向力度</span><output for="tg-steer"></output></span>'+dial+'<input id="tg-steer" class="sensitivityRange" type="range" data-setting="sensitivity" aria-labelledby="tg-steer-label" min="80" max="120" step="5"></label>'+
  switches.map(([key,label,shape])=>'<label class="tuneSwitch">'+icon(shape)+'<span>'+label+'</span><input role="switch" data-setting="'+key+'" type="checkbox"><i class="switchRail" aria-hidden="true"></i></label>').join('')+'</section>'+
  '<section aria-labelledby="tg-controls-title"><div class="tuneGroupHead"><h3 id="tg-controls-title">操控</h3><div class="deviceSelect" role="group" aria-label="输入设备">'+devices.map(([key,label,shape])=>'<button data-device="'+key+'" aria-controls="tg-bindings">'+icon(shape)+label+'</button>').join('')+'</div></div><ul id="tg-bindings" class="bindings"></ul></section></div>'+graphicsSheet();
 for(const el of h.sheet.querySelectorAll('[data-setting]')){
  const k=el.dataset.setting;if(k==='sensitivity'){el.value=Math.round(options[k]*100);showSensitivity(el);}else el.checked=options[k];
 }
 showBindings(guideDevice||(padOld?'gamepad':touch?'touch':'keyboard'));
 switchTuneTab(tuneTab);
}
function showControls(panel='help'){
 if(sceneChange||mode!=='menu'&&mode!=='pause')return;
 if(pickerOpen)setTrackPicker(false,false);
 helpPanel=panel;helpFrom=mode;mode='help';
 if(panel==='jukebox')sounds.arm();
 renderMode();h.sheet.querySelector('[data-do=back]').focus({preventScroll:true});
}
async function dismissControls(){
 if(mode!=='help'||closingSettings)return;closingSettings=true;
 if(!reduceMotion&&!document.hidden)await tween(h.sheet,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(6px)'}],95);
 if(helpPanel==='help')applyGraphics();
 mode=helpFrom;closingSettings=false;renderMode();
 const opener=(mode==='menu'?h.mast:h.sheet).querySelector('[data-do='+helpPanel+']');if(opener)opener.focus({preventScroll:true});else focusGame();
}
function saveExhibition(){
 if(raceFilmWriter&&meet?.rule.freeRoam&&meet.time>0){keepRaceFilm(raceFilmWriter.finish(meet),null);raceFilmWriter=null;}
}
const rankBeats=[.44,.92,1.35,1.65,1.80,1.95];
function resultSheet(btn){
 const subject=meet.spectating?win.order[0]:g;
 const rule=meet.rule,id=rule.id,solo=id==='ghost',tier=r.medals.findIndex(v=>subject.t<=v);
 const field=rule.grid>1,podium=field&&win.rank<=3?win.rank:0;
 let title=field?(podium?['冠军','亚军','季军'][podium-1]:'第 '+win.rank+' 名'):meet.reason;
 if(solo)title=win.best?'个人新纪录':tier<0?'完赛':['金牌','银牌','铜牌'][tier];
 if(id==='relay')title=meet.reason==='冲线'?'挑战完成':'时间耗尽';
 const score=id==='drift'?subject.driftPoints+' 分':id==='endurance'?subject.laps+' 圈 · '+Math.floor(sat(subject.lapDistance/r.length)*100)+'%':id==='knockout'?(meet.spectating?clock(meet.time):meet.reason):clock(subject.t);
 const summary=meet.spectating?subject.displayName+' · '+score:score;
 const value=a=>{
  if(id==='drift')return a.driftPoints+' 分';
  if(id==='knockout')return a.outAt!==null?clock(a.outAt)+' 淘汰':meet.racers.filter(v=>v.outAt===null).length===1?'胜出':'在赛';
  if(a.finishTime!==null)return clock(a.finishTime);
  return a.laps+' 圈 · '+Math.floor(sat(a.lapDistance/r.length)*100)+'%';
 };
 const rows=field?'<ol class="finishOrder" data-large="'+(rule.grid>6)+'"'+(rule.grid>6?' tabindex="0"':'')+' aria-label="最终排名">'+win.order.map((a,i)=>'<li class="orderLine" data-rank="'+(i+1)+'" data-me="'+(a===g&&!meet.spectating)+'" style="--beat:'+(rankBeats[i]??(2+Math.min(i-6,10)*.04))+'s"><b class="orderRank">'+String(i+1).padStart(2,'0')+'</b><strong>'+a.displayName+'</strong><span class="orderCar">'+a.model.name+'</span><span class="orderValue">'+value(a)+'</span></li>').join('')+'</ol>':'';
 const note=solo&&win.old?(win.best?'快了 '+(win.old-g.t).toFixed(2)+' 秒':'个人最佳 '+clock(win.old)):'';
 const splinters=podium?'<div class="awardSparks" aria-hidden="true">'+Array.from({length:[12,8,6][podium-1]},(_,i)=>{const angle=(-156+i*27)*PI/180,len=44+(i%3)*23;return '<i style="--dx:'+Math.round(Math.cos(angle)*len)+'px;--dy:'+Math.round(Math.sin(angle)*len)+'px;--tilt:'+(i*31)+'deg"></i>';}).join('')+'</div>':'';
 return '<header class="resultIntro" data-podium="'+podium+'"><div class="raceCredit">'+r.name+' <i></i> '+rule.name+'</div><div class="resultHero">'+
  (field?'<div class="placingArt" aria-hidden="true">'+(podium?medalArt(podium):'')+'<b>'+win.rank+'</b>'+splinters+'</div>':'')+
  '<div class="resultCopy"><h2>'+title+'</h2><span class="resultMetric">'+summary+'</span></div></div></header>'+rows+(note?'<p>'+note+'</p>':'')+(!win.saved?'<p>纪录仅在本次打开期间保留</p>':'')+'<div class="actions resultActions">'+btn('restart','再赛一场',true)+(win.film?btn('watchRace','观看回放'):'')+btn('nextRace','下一赛道')+btn('menu','返回房间')+'</div>';
}
function soundResults(){
 if(win.announced)return;win.announced=true;
 if(meet.rule.grid===1||!sounds.on)return;
 const awarded=win;if(win.rank<=3)sounds.cue('award'+win.rank);
 for(let i=0;i<3&&i<win.order.length;i++)setTimeout(()=>{if(mode==='result'&&win===awarded&&!sceneChange&&!document.hidden)sounds.cue('stamp',1-i*.22);},rankBeats[i]*1000);
}
function syncGameMusic(restart=false){
 sounds.on=options.sound;sounds.musicOn=options.music;
 if(document.hidden||!options.sound||!options.music){sounds.pauseMusic();return;}
 if(sceneChange==='grid'){sounds.stopMusic();return;}
 if(sceneChange||mode==='archive'){sounds.pauseMusic();return;}
 const courseId=options.song??r.id;
 if(jukeboxOpen()){
  sounds.syncMusic({courseId,active:true,preset:'race',restart});return;
 }
 if(mode==='pause'||(mode==='help'&&helpFrom==='pause')){
  sounds.syncMusic({courseId,active:true,preset:'pause',restart});return;
 }
 if(mode==='menu'||(mode==='help'&&helpFrom==='menu')){
  sounds.syncMusic({courseId,active:true,preset:options.song===null?'paddock':'race',restart});return;
 }
 if(mode==='countdown'){
  const fromPause=sounds.musicPreset==='pause';
  sounds.syncMusic({courseId,active:true,preset:'countdown',restart,ramp:fromPause?.50:null});return;
 }
 if(mode==='replay'){
  const w=filmWatch;
  if(!w){sounds.pauseMusic();return;}
  sounds.syncMusic({courseId:options.song??w.race.r.id,active:w.playing&&!w.dragging,preset:w.view==='overview'?'overview':'broadcast',restart});return;
 }
 if(mode==='finish'||mode==='result'){
  sounds.syncMusic({courseId,active:true,preset:'finish',restart});return;
 }
 if(mode==='race'){
  const subject=meet?.racers?.[meet.viewSlot??0]||g;
  const fromPause=sounds.musicPreset==='pause';
  const state=computeRaceMusicState(subject,meet,!!liveCast,fromPause);
  if(options.song===null)state.place=courseMusicPlace(subject);
  sounds.syncMusic({courseId,active:true,restart,...state});return;
 }
 sounds.pauseMusic();
}
function renderMode(musicRestart=false){
 const menu=mode==='menu'||(mode==='help'&&helpFrom==='menu'),modal=['help','pause','result'].includes(mode);
 const casting=!!liveCast&&(mode==='race'||mode==='finish'),cinema=casting||mode==='replay'||mode==='archive';
 root.dataset.room=menu?'yes':'no';root.dataset.cinema=String(cinema);lastHudStamp=-Infinity;stillFrame='';h.overlay.dataset.screen=mode;
 h.paddock.hidden=!menu;h.paddock.inert=modal;h.hud.hidden=menu||modal||cinema;
 filmScreen.hidden=mode!=='replay'&&!casting;filmScreen.dataset.live=String(casting);
 const broadcastTitle=casting?'比赛直播':'比赛回放';filmScreen.setAttribute('aria-label',broadcastTitle);filmScreen.querySelector('.filmKind').textContent=broadcastTitle;
 filmArchive.hidden=mode!=='archive';if(cinema)h.ink.hidden=true;h.boundary.hidden=true;syncInteractions();
 h.touch.hidden=!live()||!touch||!!meet?.spectating;h.overlay.hidden=!modal;h.count.hidden=mode!=='countdown';h.target.hidden=!live()||!!meet?.spectating;h.notice.hidden=true;
 if(!live()||meet?.spectating)h.itemkey.hidden=true;
 if(mode==='menu'){paintMenu();syncGameMusic(musicRestart);return;}
 const btn=(act,label,primary=false)=>'<button class="'+(primary?'mainbutton':'second')+'" data-do="'+act+'">'+label+'</button>';
 h.sheet.dataset.panel=mode==='help'?helpPanel:mode;
 if(modal)h.sheet.setAttribute('aria-label',jukeboxOpen()?'点歌':mode==='help'?'设置':mode==='pause'?'暂停':'比赛结果');
 if(mode==='archive'){
  showFilmList();
 }else if(mode==='help'){
  if(jukeboxOpen())jukeboxSheet();else settingsSheet();
 }else if(mode==='pause'){
  h.sheet.innerHTML='<div class="label">'+r.name+' / '+meet.rule.name+'</div><h2>已暂停</h2><div class="actions">'+btn('resume','继续比赛',true)+btn('restart',meet.practice?'重练本段':'重新发车')+btn('jukebox','点歌')+btn('help','设置')+btn('menu',meet.rule.freeRoam&&!meet.practice?'结束表演':'返回房间')+'</div>';
 }else if(mode==='result'){
  h.sheet.innerHTML=resultSheet(btn);soundResults();
 }
 syncGameMusic(musicRestart);
}
