function sweepLeg(frame,layers,rates,entering,direction,duration){
 const left=entering?direction>0:direction<0;
 const offsets=layers.map(layer=>{const box=layer.getBoundingClientRect();return left?frame.left-box.right-5:frame.right-box.left+5;});
 const times=offsets.map((offset,i)=>Math.abs(offset)/rates[i]),longest=Math.max(1,...times);
 return offsets.map((off,i)=>({off,ms:duration*times[i]/longest}));
}
function sweepCut(entering,dir,duration,lead=0){
 sceneCut.dataset.phase=entering?'enter':'leave';
 if(reduceMotion)return tween(sceneCut,entering?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],entering?120:150);
 // Measure the resting composition so every band travels in the same screen direction.
 for(const el of cutBands)el.style.translate='none';
 const legs=sweepLeg(sceneCut.getBoundingClientRect(),cutBands,cutRates,entering,dir,duration);
 return Promise.all(cutBands.map((el,i)=>{
  const off=legs[i].off+'px 0px',from=entering?off:'0px 0px',to=entering?'0px 0px':off;
  el.style.translate=to;if(!el.animate||document.hidden)return;
  const animation=el.animate([{translate:from},{translate:to}],{duration:legs[i].ms,delay:lead,fill:'backwards',easing:'cubic-bezier(.36,.06,.54,1)'});
  return animation.finished.catch(()=>{});
 }));
}
function tween(el,frames,duration,easing='ease-out'){
 if(!el.animate||document.hidden)return Promise.resolve();
 try{return el.animate(frames,{duration,easing}).finished.catch(()=>{});}catch(_){return Promise.resolve();}
}
async function changeScene(kind,commit){
 if(sceneChange)return;
 const entering=kind!=='room'&&kind!=='filmBack',direction=entering?1:-1,press=kind==='grid'&&mode==='menu';
 sceneChange=kind;suspendEntry=false;sceneCut.hidden=false;syncGameMusic();
 if(press)launchButton.dataset.fired='yes';
 if(kind==='grid'){sounds.arm();sounds.cue('ignition');}
 try{
  await sweepCut(true,direction,290,press?35:0);
  sceneCut.dataset.phase='hold';
  commit();
  if(suspendEntry&&live())pause();
  await new Promise(painted=>requestAnimationFrame(()=>requestAnimationFrame(painted)));
  await sweepCut(false,direction,310);
 }finally{
  sceneCut.hidden=true;delete launchButton.dataset.fired;sceneChange='';suspendEntry=false;
  if(mode==='countdown'){last=0;sounds.cue('count1');}
  syncGameMusic(mode==='countdown');
 }
}

function info(msg){feedback=msg;feedbackUntil=elapsed+2.1;}
function clearInput(){
 held.clear();touchMap.clear();itemQueued=false;$$('[data-held]').forEach(b=>b.classList.remove('down'));
 padGas=padBrake=padAxis=0;padSlide=padBoost=false;driveEvents.reset(control());
}
function focusGame(){try{root.focus({preventScroll:true});}catch(_){root.focus();}}
function setScene(){
 prepareRacingLines(r);g.solo=(meet?.rule??selectedRule()).grid===1;bindScene(r);cs.ready=false;
}
function ensureRenderer(){
 if(!renderer){try{renderer=new Gpu(canvas);}catch(_){renderer=software();}}
}
function activeGraphics(){
 return renderer.lite?graphicsProfile({resolution:options.graphics.resolution},0):{...options.graphics};
}
function bindScene(course){
 ensureRenderer();
 renderer.graphics=activeGraphics();
 root.dataset.glass=renderer.lite||quality<.83?'matte':'frost';
 const key=course.id+'-'+(course.revision||3)+'-'+renderer.lite;
 // Geometry is independent of GPU shadow/foliage buffers. Re-upload only
 // for these two options and keep the same course, racers and camera.
 const rule=mode==='replay'?filmWatch.reader.m.rule:meet?.rule??selectedRule();
 const quiet=!!rule.freeRoam;
 const sceneKey=key+'-'+renderer.graphics.foliage+'-'+renderer.graphics.shadows+'-'+quiet;
 const cars=carsForScene(mode==='replay'?filmWatch.reader.m:null);
 if(renderer.sceneKey===sceneKey){renderer.setFleet(cars);return;}
 // Drop the old alpine set before constructing another. Reuse the
 // scene between race and exploration. Only three buildings change.
 let scene=cached.get(key);
 if(!scene){
  if(typeof bindCameraWorld==='function')bindCameraWorld(null,null);
  cached.clear();
  scene=environment(course,renderer.lite);cached.set(key,scene);
 }
 if(typeof bindCameraWorld==='function')bindCameraWorld(course.world,scene);
 if(quiet){
  const stands=venueMeshes(course,renderer.lite,false);
  let n=0;scene=scene.map(p=>p.venue===course.id?stands[++n]:p);
 }
 courseWhirls[course.id]=course.world.whirls;
 renderer.set(scene,cars,course);renderer.sceneKey=sceneKey;
}
function applyGraphics(){
 if(!renderer)return;
 const next=activeGraphics();
 if(Object.keys(next).every(key=>next[key]===renderer.graphics?.[key]))return;
 quality=1;slow=fastFrames=0;stillFrame='';filmTrack=-1;
 bindScene(r);
}
function personalBest(){
 const key=recordPrefix(r,vehicle);if(!records.has(key))records.set(key,loadRecord(r,vehicle));return records.get(key);
}
function drawGarage(){
 garageFrame=0;if(mode!=='menu'||mapLevel===2)return;
 if(!garageOpen)garageDrawing(h.modelStage,vehicle,garageAngle,true,1.5);
 if(activeSheet===2&&editingRival!==null)pitEditor.querySelector('.pitGarage')?.addEventListener('scroll',queueGarage,{passive:true});
 const thumbnails=[...(garageOpen?h.garageGrid.querySelectorAll('canvas'):[]),...(activeSheet===2?(editingRival!==null?pitEditor:h.entrantList).querySelectorAll('canvas'):[])];
 for(const cv of thumbnails){
  const box=cv.getBoundingClientRect(),grid=cv.closest('.garageGrid,.entrantList,.pitGarage'),group=grid?.getBoundingClientRect();
  if(group&&(box.bottom<group.top-12||box.top>group.bottom+12))continue;
  const id=Number(cv.dataset.car),stock=!!cv.closest('.pitGarage')||cv.dataset.factory==='1',cacheId=stock?-id-1:id,scale=grid===h.garageGrid?1.6:1,d=Math.min(Math.max(scale,window.devicePixelRatio||1),1.6);
  if(box.width>1&&box.height>1&&(!cv.dataset.painted||!plateMeshes.has(cacheId)||garageBuffers.get(cv)?.key!==plateMeshes.get(cacheId).token||cv.width!==Math.round(box.width*d)||cv.height!==Math.round(box.height*d))){
   garageDrawing(cv,id,-.95,false,scale,stock);cv.dataset.painted='1';
  }
 }
}
function queueGarage(){if(mode==='menu'&&!garageFrame)garageFrame=requestAnimationFrame(drawGarage);}
const paintColor=m=>'#'+m.paint.toString(16).padStart(6,'0');
const choiceLists=[courses,VEHICLES,FORMATS];
function choices(field){
 const grid=[h.trackGrid,h.garageGrid,h.formatGrid][field],current=[index,vehicle,format][field];
 if(grid.dataset.current===String(current))return;
 grid.dataset.current=String(current);
 grid.innerHTML=choiceLists[field].map((o,i)=>{
  if(field===0)return '<button class="trackTicket" data-field="0" data-choice="'+i+'" aria-pressed="'+(i===current)+'"><span class="ticketArt">'+poster(i)+'</span><span class="ticketType"><strong>'+o.name+'</strong><small>'+(o.length/1000).toFixed(2)+' km</small></span><i class="ticketFlag" aria-hidden="true">'+icon('flag')+'</i></button>';
  const art=field===1?'<canvas data-car="'+i+'" aria-label="'+o.name+'"></canvas>':formatPlate(i,i===current&&!reduceMotion);
  const detail=field===1?o.type:o.hint;
  return '<button class="choice" data-field="'+field+'" data-choice="'+i+'" aria-pressed="'+(i===current)+'"><span class="thumb">'+art+'</span><span class="choiceName"><b>'+o.name+'</b><small>'+detail+'</small></span><span class="checked">'+icon('check')+'</span></button>';
 }).join('');
}
function paintMenu(){
 const car=VEHICLES[vehicle],rule=selectedRule(),top=topAltitude(r);
 paintSetups();
 if(h.carname.textContent!==car.name){
  const swapped=!!h.carname.textContent;h.showroom.style.setProperty('--livery',fitColor(kitColor(vehicle,savedBuild(vehicle))));h.carname.textContent=car.name;h.cartype.textContent=car.type;h.modelStage.setAttribute('aria-label',car.name+'，拖动旋转');
  h.specs.innerHTML=[['water','水上',car.water],['land','陆上',car.land]].map(([key,label,v])=>'<span>'+icon(key)+'<small>'+label+'</small><strong>'+Math.round(v*3.6)+'<em>km/h</em></strong></span>').join('');
  if(swapped&&!reduceMotion)h.modelStage.animate?.([{opacity:.3,translate:'9px 0'},{opacity:1,translate:'0 0'}],{duration:230});
 }
 if(h.cover.dataset.track!==String(index)){
  const previous=h.cover.firstElementChild;h.cover.innerHTML=h.roomScenery.innerHTML=poster(index);
  filmReadyAt=previous&&!reduceMotion?performance.now()+170:0;
  if(previous&&!reduceMotion&&previous.animate){
   const incoming=h.cover.firstElementChild;
   incoming.animate([{transform:'translateX(5%) scale(1.11)'},{transform:'none'}],{duration:370,easing:'ease-out'});
   h.cover.appendChild(previous);
   tween(previous,[{opacity:1,transform:'none'},{opacity:0,transform:'translateX(-10%)'}],285).then(()=>previous.remove());
  }
  h.cardRoute.innerHTML=routePlate(r);h.cover.dataset.track=String(index);
  roomTrackBrief.textContent=h.trackname.textContent=r.name;trackTrigger.setAttribute('aria-label','选择赛道，当前'+r.name);h.trackmeta.textContent=(r.length/1000).toFixed(2)+' km · '+(top?'最高 '+top+' m':'全水道');h.hudname.textContent=r.name;
  filmTrack=-1;h.paddock.dataset.film='';mapSection=-1;
  $('.courseCounter').innerHTML=String(index+1).padStart(2,'0')+'<small> / '+courses.length+'</small>';
  const quick=$('.quickPractice');quick.title='试跑 · '+practicePoint().label;quick.setAttribute('aria-label',quick.title);
 }
 h.ruleicon.innerHTML=icon(rule.id);h.rulename.textContent=rule.name;h.rulehint.textContent=rule.id==='relay'?'2 圈 · '+(rule.grid>1?'领跑过首圈续时':'首圈限时 '+Math.ceil(r.medals[1]*1.18)+' s'):rule.hint;
 paintFieldControl(rule);
 const bots=options.homeDriver?rule.grid:rule.grid-1;
 h.gridcount.textContent=bots?(options.homeDriver?'':'你 + ')+bots+' 位电脑车手 · '+botDifficulties[options.difficulty]+'难度':'单人';
 launchButton.querySelector('.launchTitle').textContent=options.homeDriver?'观赛':'发车';
 const page=showCrewPage(rule.grid);
 const key=page+'-'+vehicle+'-'+rule.grid+'-'+options.homeDriver+'-'+JSON.stringify(options.rivals);
 if(h.entrantList.dataset.lineup!==key){h.entrantList.dataset.lineup=key;h.entrantList.dataset.solo=rule.grid===1?'yes':'no';h.entrantList.dataset.large=String(rule.grid>6);
  h.entrantList.innerHTML=startingGrid(vehicle,rule,options.rivals,options.homeDriver).slice(page*gridCapacity,(page+1)*gridCapacity).map(p=>{
   const m=VEHICLES[p.vehicle],paint=p.slot===0?fitColor(kitColor(p.vehicle,savedBuild(p.vehicle))):paintColor(m),tag=p.driver?'<i class="levelMark" data-level="'+p.level+'">'+rivalLevels[p.level]+'</i>':'';
   return '<li style="--paint:'+paint+'">'+driverPortrait(p,paint)+'<canvas class="gridCar" data-factory="'+(p.slot?1:0)+'" data-car="'+p.vehicle+'" aria-label="'+m.name+'"></canvas><div class="lineupName" data-repeat="'+(p.name!==p.displayName)+'"><b>'+p.displayName+'</b>'+tag+'<small>'+m.name+'</small></div>'+
    '<button class="rivalHit" data-rival="'+p.slot+'" aria-label="配置'+p.displayName+'" aria-description="'+(p.driver?rivalLevels[p.level]+' · ':'')+m.name+'"><svg viewBox="0 0 22 22" aria-hidden="true"><path d="m5 16 1-4 8-8 3 3-8 8zm8-10 3 3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button></li>';
  }).join('');
 }
 const best=rule.id==='ghost'&&!options.homeDriver?personalBest():null;h.best.hidden=!best;if(best)h.best.textContent='个人最佳　'+clock(best.time);
 h.soundbtn.innerHTML=icon(options.sound?'sound':'mute');h.soundbtn.title=options.sound?'静音':'开启声音';h.soundbtn.setAttribute('aria-label',h.soundbtn.title);h.soundbtn.setAttribute('aria-pressed',String(options.sound));sounds.on=options.sound;sounds.musicOn=options.music;
 if(pickerOpen)choices(0);if(activeSheet===1)choices(2);if(garageOpen)choices(1);queueGarage();
}
function setTrackPicker(open,focus=true){
 if(open&&(mode!=='menu'||sceneChange||activeSheet!==0||mapLevel))return;
 pickerOpen=open;trackTrigger.setAttribute('aria-expanded',String(open));trackPicker.setAttribute('aria-hidden',String(!open));trackPicker.inert=!open;
 if(open){
  choices(0);const current=h.trackGrid.querySelector('[aria-pressed=true]');
  if(current){h.trackGrid.scrollLeft=current.offsetLeft-(h.trackGrid.clientWidth-current.offsetWidth)*.5;if(focus)current.focus({preventScroll:true});}
  syncRoll();
 }
 else if(focus)trackTrigger.focus({preventScroll:true});
}
function syncRoll(){
 if(!pickerOpen)return;
 const grid=h.trackGrid;
 trackPicker.querySelector('[data-do=olderTracks]').disabled=grid.scrollLeft<2;
 trackPicker.querySelector('[data-do=moreTracks]').disabled=grid.scrollLeft+grid.clientWidth>=grid.scrollWidth-2;
}
function rollTracks(dir){
 const width=h.trackGrid.firstElementChild?.offsetWidth||100,step=width+6,visible=Math.max(1,Math.floor(h.trackGrid.clientWidth/step));
 h.trackGrid.scrollBy({left:dir*step*visible,behavior:reduceMotion?'instant':'smooth'});
}
function setGarage(open,focus=true){
 if(open&&pickerOpen)setTrackPicker(false,false);
 garageOpen=open;garageDrag=null;h.garageDrawer.inert=!open;h.garageDrawer.setAttribute('aria-hidden',String(!open));h.changeCar.setAttribute('aria-expanded',String(open));h.stage.inert=open;
 if(open){
  choices(1);
  const selected=h.garageGrid.querySelector('[aria-pressed=true]');
  h.garageGrid.addEventListener('scroll',queueGarage,{passive:true});
  if(selected){
   if(focus)selected.focus({preventScroll:true});
   const bounds=selected.getBoundingClientRect(),area=h.garageGrid.getBoundingClientRect();
   if(bounds.top<area.top||bounds.bottom>area.bottom)h.garageGrid.scrollTop+=bounds.top-area.top+(bounds.height-area.height)*.5;
  }
 }
 else if(focus)h.changeCar.focus({preventScroll:true});queueGarage();
}
function setSheet(i,focus=false){
 if(i<0||i>2||mapLevel===2)return;
 if(i!==2)closePit(false);
 if(pickerOpen)setTrackPicker(false,false);
 if(i!==0&&mapLevel===1)setMap(0,false);
 activeSheet=i;
 for(const card of $$('.raceCard')){const n=Number(card.dataset.card),open=n===i;card.dataset.slot=open?'active':n<i?'before':'after';
  const head=card.querySelector('.sheetHead'),body=card.querySelector('.sheetBody');head.setAttribute('aria-expanded',String(open));body.inert=!open;body.setAttribute('aria-hidden',String(!open));if(open&&focus)head.focus({preventScroll:true});
 }
 if(i===1)choices(2);queueGarage();
}
function selectRace(field,value){
 if(mode!=='menu'||!Number.isInteger(value)||!choiceLists[field]?.[value])return;
 if(field===0)index=value;if(field===1){if(vehicle!==value)garageAngle=-.85;vehicle=value;}if(field===2)format=value;
 r=courses[index];g=freshTrial(r,menuSea,vehicle);g.solo=selectedRule().grid===1;
 Object.assign(options,{track:index,car:vehicle,rule:format});storeSettings(options);paintMenu();
 if(field===0){if(options.sound)sounds.arm();syncGameMusic(options.song===null);}
 if(editingRival!==null){if(editingRival>=selectedRule().grid)closePit(false);else paintPit();}
}
let selectedPost=null;
function choosePost(el){
 if(mapLevel!==2)return;
 const site=practiceSites(r).find(p=>p.key===el.dataset.post);
 if(!site)return;
 selectedPost=el.getAttribute('aria-pressed')==='true'?null:site.point;
 for(const p of h.mapArt.querySelectorAll('[data-post]'))p.setAttribute('aria-pressed',String(!!selectedPost&&p===el));
 h.mapInfo.textContent=selectedPost?site.title:h.mapInfo.dataset.summary;
 const launch=h.mapZoom.querySelector('.trySection');
 launch.textContent=practicePoint().label;
 if(selectedPost)launch.focus({preventScroll:true});
}
function practicePoint(section=mapSection){
 if(mapLevel===2&&selectedPost)return selectedPost;
 return sectionPractice(r,section);
}
function displayRoute(section){
 selectedPost=null;
 mapSection=clamp(section,-1,r.topology.sections.length-1);const sec=r.topology.sections[mapSection];h.mapArt.innerHTML=routePlate(r,mapSection,'atlas');h.mapProfile.innerHTML=routePlate(r,mapSection,'profile');
 h.mapZoom.querySelector('.trySection').textContent=practicePoint().label;
 const forks=r.topology.branches.filter(b=>!sec||b.start<sec.end-.01&&b.end>sec.start+.01);
 if(sec){const choices=forks.map(b=>b.name+' · '+forkBenefit(b));
  for(const bend of r.chicanes)if(bend.start<sec.end&&bend.end>sec.start)choices.push(bend.name);
  if(r.flights.some(f=>f.ramp>=sec.start&&f.ramp<sec.end)||r.viaduct&&r.viaduct.upper>=sec.start&&r.viaduct.upper<sec.end)choices.push('跨线飞跃');
  if(r.id===8&&flyway.start<sec.end&&flyway.end>sec.start)choices.push('氮气飞跃');
  if(r.caves?.some(([a,b])=>a<sec.end&&b>sec.start))choices.push('冰窟');
  if(r.tunnels?.some(([a,b])=>a<sec.end&&b>sec.start))choices.push('隧道');
  h.mapInfo.textContent=[(forks.length?'主线 ':sec.name+' · ')+Math.round(sec.end-sec.start)+' m',...choices].join(' / ');
 }else h.mapInfo.textContent=(forks.length?'主线 ':'')+(r.length/1000).toFixed(2)+' km';
 h.mapInfo.dataset.summary=h.mapInfo.textContent;
 previousSection.disabled=mapSection===-1;nextSection.disabled=mapSection===r.topology.sections.length-1;
 for(const el of h.sectionList.querySelectorAll('button')){
  const selected=Number(el.dataset.section)===mapSection;el.setAttribute('aria-pressed',String(selected));
  if(selected){const offset=el.offsetLeft-h.sectionList.offsetLeft;h.sectionList.scrollTo({left:offset-(h.sectionList.clientWidth-el.offsetWidth)*.5,behavior:reduceMotion?'instant':'smooth'});}
 }
}
function mapView(zoom=mapZoomFactor,x=mapPanX,y=mapPanY){
 mapZoomFactor=clamp(zoom,1,3);const maxX=h.mapArt.clientWidth*(mapZoomFactor-1)*.5,maxY=h.mapArt.clientHeight*(mapZoomFactor-1)*.5;
 mapPanX=clamp(x,-maxX,maxX);mapPanY=clamp(y,-maxY,maxY);h.mapArt.style.setProperty('--zoom',mapZoomFactor);h.mapArt.style.setProperty('--pan-x',mapPanX+'px');h.mapArt.style.setProperty('--pan-y',mapPanY+'px');h.zoomValue.textContent=Math.round(mapZoomFactor*100)+'%';
 h.mapPlot.querySelector('[data-do=zoomOut]').disabled=mapZoomFactor===1;h.mapPlot.querySelector('[data-do=zoomIn]').disabled=mapZoomFactor===3;
}
function setMap(level,focus=true){
 const last=mapLevel;mapLevel=level;const full=level===2;
 if(pickerOpen)setTrackPicker(false,false);trackTrigger.hidden=!!level;
 h.courseArt.dataset.open=level?'yes':'no';h.routeThumb.setAttribute('aria-expanded',String(!!level));h.routeThumb.title=level?'全屏查看路线图':'展开路线图';h.routeThumb.setAttribute('aria-label',h.routeThumb.title);h.routeThumb.setAttribute('aria-controls',level?'tg-route-map':'tg-card-route');h.mapFold.hidden=!level;
 if(level===2||last===2){const from=h.courseArt.getBoundingClientRect(),box=root.getBoundingClientRect();
  h.mapZoom.style.setProperty('--clip','inset('+[from.top-box.top,box.right-from.right,box.bottom-from.bottom,from.left-box.left].map(v=>Math.max(0,v)+'px').join(' ')+')');
 }
 if(full&&last!==2&&!document.documentElement.hasAttribute('data-tide')&&!document.fullscreenElement){
  root.dataset.atlas='full';
  if(root.requestFullscreen)try{root.requestFullscreen().then(()=>{if(document.fullscreenElement!==root)return;if(mapLevel===2)atlasFullscreen=true;else document.exitFullscreen()?.catch(()=>{});}).catch(()=>{});}catch(_){}
 }else if(!full){delete root.dataset.atlas;if(atlasFullscreen){atlasFullscreen=false;if(document.fullscreenElement===root)document.exitFullscreen()?.catch(()=>{});}}
 h.roomBody.inert=h.mast.inert=full;h.mapZoom.inert=!full;h.mapZoom.setAttribute('aria-hidden',String(!full));mapDrag=null;
 if(full){h.mapTitle.textContent=r.name;const key=(label,color,cls='')=>'<span><i class="'+cls+'" style="--key:'+color+'"></i>'+label+'</span>';
  if(atlasPrint.dataset.course!==String(index)){
   atlasPrint.innerHTML=poster(index);atlasPrint.dataset.course=String(index);h.mapZoom.style.setProperty('--atlas-sea',printColors[index][4]);
   h.legend.innerHTML=(r.landOnly?'':key('水道','#207574'))+(r.roads.length?key(r.frozen?'冰道':'陆段','#b45138'):'')+(r.topology.branches.length?key('支路','#754e9e','forkKey'):'')+(r.tour?.devices?.length?key('机关','#116477','deviceKey'):'')+key('弯心补能','#ffbe4b','apexKey')+key('计时点','#167867','apexKey');
   const high=topAltitude(r);profileTitle.textContent=high?'最高 '+high+' m':'全水道';
   h.sectionList.innerHTML=['全程',...r.topology.sections.map(s=>s.name)].map((s,i)=>'<button data-section="'+(i-1)+'">'+sectionStamp(r,i-1)+'<b>'+s+'</b></button>').join('');
  }
  displayRoute(mapSection);mapView(1,0,0);if(focus)h.mapZoom.querySelector('.closeRoom').focus({preventScroll:true});
 }else if(focus)h.routeThumb.focus({preventScroll:true});
 queueGarage();
}
function backInRoom(){
 if(editingRival!==null)closePit();else if(pickerOpen)setTrackPicker(false);else if(mapLevel)setMap(mapLevel-1);else if(garageOpen)setGarage(false);else if(activeSheet)setSheet(0,true);
}
function resetRoom(){setMap(0,false);setGarage(false,false);setSheet(0);clearLapCue();}
function moveInRoom(dir,vertical=false){
 let list;
 const focused=document.activeElement,grid=focused?.closest?.('.choicegrid');
 if(grid&&!grid.closest('[inert]')){list=[...grid.querySelectorAll('button')];if(vertical)dir*=list.filter(el=>Math.abs(el.offsetTop-list[0].offsetTop)<2).length||1;}
 else list=[...(pickerOpen?trackPicker:mapLevel===2?h.mapZoom:h.paddock).querySelectorAll('button,[data-post]')].filter(el=>!el.disabled&&!el.hidden&&!el.closest('[inert]')&&el.getClientRects().length);
 if(list.length){const i=list.indexOf(focused);list[mod((i<0?(dir>0?-1:0):i)+dir,list.length)].focus({preventScroll:false});}
}
function activateRoom(){
 const el=document.activeElement;
 if(mapLevel===2&&el?.matches?.('[data-post]'))return choosePost(el);
 const button=el?.closest?.('button');
 if(button&&h.paddock.contains(button)&&!button.closest('[inert]'))button.click();
 else if(mapLevel<2&&!garageOpen&&!pickerOpen)start();
}
function restoreMenu(){
 if(mode!=='pause'&&mode!=='result')return;
 return changeScene('room',()=>{
  saveExhibition();resetRoom();clearInput();raceFilmWriter=null;liveCast=null;mode='menu';menuSea=lastFilm;meet=null;g=freshTrial(r,menuSea,vehicle);g.solo=selectedRule().grid===1;win=null;cs.ready=false;feedback='';filmTrack=-1;filmReadyAt=0;renderMode();focusGame();
 });
}
