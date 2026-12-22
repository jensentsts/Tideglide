// One appearance per stable catalog key. None of the trim choices enters the
// control model or timing state. The editor lives outside the race HUD.
const kitStore=prefix+'garage.kits.1';
const outfits=new Map();
try{
 const saved=JSON.parse(disk?.getItem(kitStore)||'{}');
 for(const car of VEHICLES)if(saved?.[car.key])outfits.set(car.key,raceKit(saved[car.key]));
}catch(_){}
const shop=document.createElement('dialog');
shop.className='workshop';
shop.setAttribute('aria-labelledby','workshopTitle');
shop.innerHTML='<header><div><small>赛事工坊</small><h2 id="workshopTitle"></h2></div><button type="button" data-fit="cancel" aria-label="取消改装">'+icon('close')+'</button></header>'+
 '<div class="bench"><div class="fitStage"><canvas aria-label="拖动旋转赛车" tabindex="0"></canvas><div class="fitViews"><button data-fit="front">车头</button><button data-fit="side">侧面</button><button data-fit="rear">车尾</button></div></div>'+
 '<div class="fitParts"></div></div><footer><button data-fit="undo">恢复原厂</button><span aria-live="polite"></span><button data-fit="apply">装车 '+icon('next')+'</button></footer>';
root.appendChild(shop);
const fitCanvas=shop.querySelector('canvas'),fitParts=shop.querySelector('.fitParts');
const partNames={paint:'涂装',wing:'尾翼',rim:'轮圈',jet:'喷口'};
const fitViews={front:-.92,side:-1.56,rear:2.66};
let fitting=null,fitFrame=0;
function savedBuild(id){return outfits.get(VEHICLES[id].key);}
function garageBuild(id){return fitting?.id===id?fitting.kit:savedBuild(id);}
function kitColor(id,kit){return paintChips[kit?.paint]?.base??VEHICLES[id].paint;}
function fitColor(n){return '#'+n.toString(16).padStart(6,'0');}
function drawFit(){
 if(fitFrame||!fitting)return;
 fitFrame=requestAnimationFrame(()=>{
  fitFrame=0;if(fitting&&shop.open)garageDrawing(fitCanvas,fitting.id,fitting.angle,true,1.6);
 });
}
function refreshFit(){
 const {id,kit}=fitting;
 shop.style.setProperty('--finish',fitColor(kitColor(id,kit)));
 for(const b of fitParts.querySelectorAll('button'))b.setAttribute('aria-pressed',String(kit[b.dataset.slot]===b.dataset.part));
 plateMeshes.delete(id);drawFit();
}
function openWorkshop(){
 if(mode!=='menu'||garageOpen||sceneChange||mapLevel===2||fitting)return;
 const id=vehicle,v=VEHICLES[id],body=raceBodies[v.platform];
 fitting={id,angle:fitViews.front,kit:raceKit(savedBuild(id)),drag:null};
 shop.querySelector('h2').textContent=v.name;
 shop.querySelector('footer span').textContent='';
 fitParts.replaceChildren();
 for(const [slot,parts] of Object.entries(kitCatalog)){
  const set=document.createElement('fieldset'),title=document.createElement('legend');
  title.textContent=partNames[slot];set.append(title);
  for(const [key,item] of Object.entries(parts)){
   // A platform's own factory rim/nozzle occurs once, in the first position.
   if((slot==='rim'||slot==='jet')&&body[slot]===key)continue;
   const b=document.createElement('button');b.dataset.part=key;b.dataset.slot=slot;
   if(slot==='paint'){
    b.title=item.name;b.setAttribute('aria-label',item.name);
    b.style.setProperty('--base',fitColor(item.base??v.paint));
    b.style.setProperty('--stripe',fitColor(item.accent??v.accent));
    b.innerHTML='<i></i>'+icon('check');
   }else b.textContent=item;
   set.append(b);
  }
  fitParts.append(set);
 }
 refreshFit();shop.showModal();fitParts.querySelector('[aria-pressed="true"]').focus();drawFit();
}
function closeWorkshop(commit){
 if(!fitting)return;
 const {id,kit}=fitting;
 if(commit){
  const v=VEHICLES[id],key=v.key;
  if(Object.values(kit).every(value=>value==='stock'))outfits.delete(key);
  else outfits.set(key,raceKit(kit));
  try{disk.setItem(kitStore,JSON.stringify(Object.fromEntries(outfits)));}
  catch(_){info('改装仅本次有效');}
  h.showroom.style.setProperty('--livery',fitColor(kitColor(id,kit)));
  delete h.entrantList.dataset.lineup;
  filmTrack=-1;
 }
 fitting=null;plateMeshes.delete(id);
 shop.close();paintMenu();queueGarage();
 $('.openShop').focus({preventScroll:true});
}
shop.addEventListener('cancel',e=>{e.preventDefault();closeWorkshop(false);});
shop.addEventListener('click',e=>{
 e.stopPropagation();
 const b=e.target.closest('button');
 if(!b||!fitting)return;
 const {fit,slot,part}=b.dataset;
 if(fit==='cancel'||fit==='apply')return closeWorkshop(fit==='apply');
 if(fit==='undo'){fitting.kit=raceKit();refreshFit();return;}
 if(Object.hasOwn(fitViews,fit)){fitting.angle=fitViews[fit];drawFit();return;}
 if(slot){
  fitting.kit[slot]=part;
  if(slot!=='paint')fitting.angle=slot==='rim'?fitViews.side:fitViews.rear;
  refreshFit();
 }
});
fitCanvas.addEventListener('pointerdown',e=>{
 if(!fitting)return;
 fitCanvas.setPointerCapture(e.pointerId);fitting.drag={id:e.pointerId,x:e.clientX};
});
fitCanvas.addEventListener('pointermove',e=>{
 if(fitting?.drag?.id!==e.pointerId)return;
 fitting.angle=wrap(fitting.angle-(e.clientX-fitting.drag.x)*.011);
 fitting.drag.x=e.clientX;drawFit();
});
fitCanvas.addEventListener('lostpointercapture',()=>{if(fitting)fitting.drag=null;});
window.addEventListener('resize',drawFit);
function shopStep(delta,vertical=false){
 if(document.activeElement===fitCanvas&&!vertical){fitting.angle=wrap(fitting.angle-delta*.3);drawFit();return;}
 const rows=Array.from(shop.querySelectorAll('header,.fitViews,fieldset,footer'));
 const i=rows.findIndex(row=>row.contains(document.activeElement));
 const group=rows[Math.max(0,i)];
 if(vertical){
  const next=rows[mod(i+delta,rows.length)];
  (next.querySelector('[aria-pressed=true]')||next.querySelector('button')).focus();
 }else{
  const list=Array.from(group.querySelectorAll('button'));
  list[mod(list.indexOf(document.activeElement)+delta,list.length)].focus();
 }
}
shop.addEventListener('keydown',e=>{
 e.stopPropagation();
 if(e.code.startsWith('Arrow')){
  e.preventDefault();shopStep(['ArrowLeft','ArrowUp'].includes(e.code)?-1:1,['ArrowUp','ArrowDown'].includes(e.code));
 }
});
function shopPad(mask){
 if(mask&2)closeWorkshop(false);
 else if(mask&(1<<9))closeWorkshop(true);
 else if(mask&1)document.activeElement?.click();
 else if(mask&(15<<12))shopStep(mask&((1<<12)|(1<<14))?-1:1,!!(mask&(3<<12)));
}

// Keep the factory fleet shared. A single optional slot follows the first
// driver even when a replay or spectator camera changes its subject.
function carsForScene(replay){
 const lite=renderer.lite;
 if(!fleets.has(lite))fleets.set(lite,VEHICLES.map((_,i)=>vehicleMesh(i,lite)));
 const base=fleets.get(lite);
 const id=replay?replay.racers[0].vehicle:vehicle,raw=replay?replay.kit:savedBuild(id);
 if(!raw)return base;
 const kit=raceKit(raw),key=VEHICLES[id].key+JSON.stringify(kit);
 if(renderer.fitKey!==key){
  renderer.fitKey=key;
  renderer.fitFleet=base.concat(vehicleMesh(id,lite,kit));
  renderer.fitFleet.owner=id;
 }
 return renderer.fitFleet;
}

