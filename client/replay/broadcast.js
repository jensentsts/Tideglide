const broadcastLayer=document.createElement('div');
broadcastLayer.className='broadcastLayer';
broadcastLayer.innerHTML='<svg class="pilotLeaders" aria-hidden="true"></svg><div class="pilotTags"></div><div class="filmRadar"><canvas aria-label="选手实时位置"></canvas><b></b></div>'+
 '<div class="filmFocus" aria-label="当前选手"><b></b><i class="broadcastHelmet" aria-hidden="true"></i><div><strong></strong><span></span></div></div>'+
 '<div class="filmTelemetry" aria-label="选手状态"><div class="filmInventory"><span class="itemSlot primarySlot"><span class="slotGlyph"></span></span><span class="itemSlot reserveSlot"><span class="slotGlyph"></span></span></div><div class="gauges">'+raceDial()+'</div></div>'+
 '<button class="recallDesk" aria-label="显示播放控制">'+filmSvg('<path d="M3 8h18M3 16h18M7 5v6m9 2v6"/>')+'</button>';
filmScreen.insertBefore(broadcastLayer,filmUI.desk);
const broadcastUI={tags:broadcastLayer.querySelector('.pilotTags'),lines:broadcastLayer.querySelector('svg'),map:broadcastLayer.querySelector('canvas'),name:broadcastLayer.querySelector('.filmRadar b'),
 focus:broadcastLayer.querySelector('.filmFocus'),focusRank:broadcastLayer.querySelector('.filmFocus b'),helmet:broadcastLayer.querySelector('.broadcastHelmet'),focusName:broadcastLayer.querySelector('.filmFocus strong'),focusCar:broadcastLayer.querySelector('.filmFocus span'),
 inventory:broadcastLayer.querySelector('.filmInventory'),slots:[...broadcastLayer.querySelectorAll('.itemSlot')],dial:broadcastLayer.querySelector('.gauges'),wake:broadcastLayer.querySelector('.recallDesk')};
for(const k of ['speed','energy','fill','bank','speedArc','speedNeedle','boostname'])broadcastUI[k]=broadcastUI.dial.querySelector('.'+k);
function foldFilmDesk(w,fold){
 if(w.folded===fold)return;
 w.folded=fold;w.dirty=true;filmScreen.dataset.folded=String(fold);
 if(fold&&filmUI.desk.contains(document.activeElement))focusGame();
 filmUI.desk.inert=fold;filmUI.desk.setAttribute('aria-hidden',String(fold));broadcastUI.wake.tabIndex=fold?0:-1;
}
function wakeFilmDesk(keyboard=false){
 const w=filmWatch;if(!w)return;
 w.lastControl=performance.now();w.keyboardNav=keyboard;foldFilmDesk(w,false);
}
for(const type of ['pointermove','pointerdown','wheel'])root.addEventListener(type,()=>{if(mode==='replay')wakeFilmDesk();},{capture:true,passive:true});
root.addEventListener('keydown',()=>{if(mode==='replay')wakeFilmDesk(true);},true);
broadcastUI.wake.onclick=()=>{wakeFilmDesk(true);filmUI.play.focus({preventScroll:true});};
function filmDeskClock(w,stamp){
 if(!w.playing||w.dragging||sceneChange){w.lastControl=stamp;foldFilmDesk(w,false);return;}
 const editing=w.keyboardNav&&filmUI.desk.contains(document.activeElement);
 if(!editing&&stamp-w.lastControl>3000)foldFilmDesk(w,true);
}
function setupBroadcast(w){
 if(w===filmWatch)wakeFilmDesk();broadcastUI.tags.replaceChildren();broadcastUI.lines.replaceChildren();
 w.labels=w.race.racers.map(a=>{
  const tag=document.createElement('div');tag.className='pilotSlug';tag.hidden=true;
  tag.innerHTML='<b></b><strong></strong>';tag.querySelector('strong').textContent=a.displayName;
  tag.style.setProperty('--livery',paintColor(a.model));broadcastUI.tags.append(tag);
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('fill','none');broadcastUI.lines.append(line);
  return {tag,line,lastRay:-Infinity,occluded:false};
 });
 w.radarAt=-Infinity;
}
function drawDriverTags(w,cam,order,stamp){
 if(w.view!=='broadcast')return;
 const race=w.race,W=cam.w,H=cam.h,compact=W<660,th=compact?18:22;
 const occupied=[],ranked=[race.racers[w.focus],...order.filter(a=>a.slot!==w.focus)];
 if(!w.safeRects||w.tagW!==W||w.tagH!==H||w.tagFold!==w.folded){
  const rect=filmScreen.getBoundingClientRect(),elements=[filmUI.tower,filmUI.title.parentElement,w===liveCast?castTools:filmUI.back.parentElement,broadcastUI.map.parentElement,broadcastUI.focus];
  if(!w.folded)elements.push(filmUI.desk);else elements.push(broadcastUI.dial,broadcastUI.inventory);
  w.safeRects=elements.filter(el=>el.offsetWidth).map(el=>{const b=el.getBoundingClientRect();return [b.left-rect.left,b.top-rect.top,b.right-rect.left,b.bottom-rect.top];});
  w.tagW=W;w.tagH=H;w.tagFold=w.folded;
 }
 const blocks=w.safeRects.slice(),grid=cameraIndex(race.r.world);
 for(const a of ranked){
  const focus=a.slot===w.focus,l=w.labels[a.slot],b=a.b,head=[b.x,b.y+2.05,b.z],p=project(cam,head);
  const tw=(compact?25:29)+Array.from(a.displayName).length*(compact?11:13);
  let pos=null;
  if(visibleRacer(a)&&p.z>1&&p.z<(focus?185:105)&&p.x>0&&p.x<W&&p.y>0&&p.y<H&&occupied.length<(compact?3:4)){
   if(stamp-l.lastRay>110||w.time<l.at||Math.abs(w.time-l.at)>.3||l.cut!==w.segment){
    l.occluded=(grid?.sweep(cam.eye,head,.08).t??1)<.987;l.lastRay=stamp;l.at=w.time;l.cut=w.segment;
   }
   if(!l.occluded){
    const leftFirst=p.x>W*.51;
    for(const [dx,dy] of [[-tw*.5,-th-9],[leftFirst?-tw-10:10,-th-16],[leftFirst?10:-tw-10,-th-16],[-tw*.5,-th-39]]){
     const x=clamp(p.x+dx,5,W-tw-5),y=p.y+dy;
     if(y<4||y+th>H-4||blocks.some(([l,t,r,b])=>x<r+4&&x+tw>l-4&&y<b+3&&y+th>t-3))continue;
     pos={x,y};blocks.push([x,y,x+tw,y+th]);occupied.push(a);break;
    }
   }
  }
  l.tag.hidden=!pos;
  if(!pos){if(l.line.getAttribute('d'))l.line.setAttribute('d','');continue;}
  const place=order.indexOf(a)+1;
  if(l.tag.dataset.place!==String(place)){l.tag.firstElementChild.textContent=String(place).padStart(2,'0');l.tag.dataset.place=String(place);}
  if(l.tag.dataset.focus!==String(focus))l.tag.dataset.focus=String(focus);
  l.tag.style.transform='translate3d('+pos.x.toFixed(1)+'px,'+pos.y.toFixed(1)+'px,0)';
  const tx=clamp(p.x,pos.x+4,pos.x+tw-4),ty=pos.y+th;
  l.line.setAttribute('stroke',focus?'#fff0c4':'#fff4de');l.line.setAttribute('d','M'+p.x.toFixed(1)+' '+(p.y-2).toFixed(1)+' L'+tx.toFixed(1)+' '+ty.toFixed(1));
 }
}
function filmTelemetry(w,a,cam,order,stamp){
 const ui=broadcastUI,rank=String(order.indexOf(a)+1).padStart(2,'0');
 if(ui.focusRank.textContent!==rank)ui.focusRank.textContent=rank;
 if(w.shownPilot!==a.slot){w.shownPilot=a.slot;ui.focusName.textContent=a.displayName;ui.focusCar.textContent=a.model.name;ui.helmet.innerHTML=driverPortrait(a,paintColor(a.model));ui.focus.style.setProperty('--livery',paintColor(a.model));w.safeRects=null;}
 if(stamp-w.radarAt>=55||w.radarSlot!==a.slot||Math.abs(w.radarTime-w.time)>.15||w.radarW!==cam.w||w.radarH!==cam.h){
  drawMap(ui.map,w.race.r,a.b,w.race,a.slot);w.radarAt=stamp;w.radarTime=w.time;w.radarSlot=a.slot;w.radarW=cam.w;w.radarH=cam.h;
  ui.name.textContent=a.displayName;ui.map.setAttribute('aria-label',a.displayName+'在赛道上的位置');ui.name.style.setProperty('--livery',paintColor(a.model));
 }
 drawDriverTags(w,cam,order,stamp);
 if(!w.folded)return;
 const speed=Math.round(a.b.speed*3.6),supply=Math.round(a.energy*100);
 if(ui.speed.textContent!==String(speed)){
  ui.speed.textContent=String(speed);const frac=sat(speed/dialLimit);ui.speedArc.setAttribute('stroke-dasharray',100*frac+' 100');ui.speedNeedle.setAttribute('transform','rotate('+(-116+dialSweep*frac)+' 110 103)');
 }
 if(ui.energy.textContent!==supply+'%'){ui.energy.textContent=supply+'%';ui.fill.setAttribute('stroke-dasharray',supply+' 100');ui.bank.setAttribute('stroke-dasharray','0 100');}
 ui.dial.dataset.reverse=a.b.reverse?'yes':'no';ui.dial.dataset.firing=a.b.jet>.3?'yes':'no';ui.boostname.textContent=a.b.jet>.3?'冲刺':a.b.slide>.45?'漂移':'氮气';
 ui.inventory.hidden=w.race.racers.length===1;
 for(const [i,item] of [a.item,a.reserveItem].entries()){
  const slot=ui.slots[i];if(slot.dataset.item===(item||''))continue;
  slot.dataset.item=item||'';slot.dataset.filled=item?'yes':'no';slot.firstElementChild.innerHTML=item?prizeGlyph(item):'';
  slot.setAttribute('aria-label',(i+1)+'号道具，'+(ITEMS[item]||'空'));slot.style.setProperty('--prize',prizeInk[item]||'#a1e7cb');
 }
}
