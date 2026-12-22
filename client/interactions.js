// Each provider appends the actions available to this driver, keyed by action and scene object.
class DrivingInteractions{
 constructor(){this.providers=[];this.choices=[];this.selected=null;this.wheelDelta=0;this.wheelAt=0;}
 register(provider){this.providers.push(provider);}
 update(driver){
  const choices=this.choices;choices.length=0;
  if(driver)for(const collect of this.providers)collect(driver,choices);
  if(!choices.some(choice=>choice.id===this.selected)){this.selected=choices[0]?.id??null;this.wheelDelta=0;}
 }
 move(step){
  const choices=this.choices;if(choices.length<2)return false;
  const index=choices.findIndex(choice=>choice.id===this.selected);
  this.selected=choices[mod(index+step,choices.length)].id;return true;
 }
 wheel(delta,unit,stamp){
  if(this.choices.length<2||!delta)return false;
  if(stamp-this.wheelAt>160||Math.sign(delta)!==Math.sign(this.wheelDelta))this.wheelDelta=0;
  this.wheelAt=stamp;this.wheelDelta+=delta*(unit===1?18:unit===2?120:1);
  if(Math.abs(this.wheelDelta)>=36){this.move(Math.sign(this.wheelDelta));this.wheelDelta=0;}
  return true;
 }
 activate(driver,id=this.selected){
  this.update(driver);
  const action=this.choices.find(choice=>choice.id===id);
  if(!action)return false;
  this.selected=id;action.run(driver);this.update(driver);return true;
 }
}
let interactionPad=false;
const drivingActions=new DrivingInteractions(),interactionRack=$('.interactionRack');
function returnDriverToTrack(driver){
 if(recover(driver)){raceFilmWriter?.capture(meet,true);cs.ready=false;sounds.cue('rescue');}
}
const stalledAction={id:'recover-race',label:'救援 +2 秒',icon:'returnTrack',run:returnDriverToTrack};
const stalledSince=new WeakMap();
const returnAction={id:'return-track',label:'返回赛道',icon:'returnTrack',run:returnDriverToTrack};
drivingActions.register((driver,choices)=>{
 if(driver.excursion){
  stalledSince.delete(driver);
  if(!driver.meet.practice&&driver.seaTime>=driver.respawnUntil)choices.push(driver.meet.rule.freeRoam?returnAction:stalledAction);
  return;
 }
 if(!driver.meet.rule.freeRoam){
  const n=driver.local;
  const stuck=driver.t>3&&driver.seaTime>=driver.respawnUntil&&driver.b.speed<2&&!driver.b.reverse&&
   (driver.offTime>0||n&&n.dist>drivingWidth(n)-3.5||driver.seaTime-driver.lastImpact<3);
  if(!stuck)stalledSince.delete(driver);
  else if(!stalledSince.has(driver))stalledSince.set(driver,driver.seaTime);
  else if(driver.seaTime-stalledSince.get(driver)>.85)choices.push(stalledAction);
  return;
 }
 if(driver.meet.rule.freeRoam&&driver.offKind==='edge'&&driver.seaTime>=driver.respawnUntil)choices.push(returnAction);
});
const signalLock={id:'signal-lock',label:'锁闸',icon:'gate',run:driver=>{
 if(callLock(driver)){sounds.cue('stamp',.55);raceFilmWriter?.capture(driver.meet,true);}
}};
drivingActions.register((driver,choices)=>{
 if(!choices.length&&!driver.excursion&&upcomingLock(driver))choices.push(signalLock);
});
const retrySection={id:'retry-section',label:'重练',icon:'returnTrack',run:driver=>resetPractice(driver.meet.practice)};
drivingActions.register((driver,choices)=>{
 if(driver.meet.practice&&!choices.length)choices.push(retrySection);
});
function interactingDriver(){return mode==='race'&&!sceneChange&&meet&&!meet.spectating&&!g.done?g:null;}
function syncInteractions(){
 const driver=interactingDriver();drivingActions.update(driver);
 const choices=drivingActions.choices;
 interactionRack.hidden=!choices.length;
 const multiple=String(choices.length>1);if(interactionRack.dataset.multiple!==multiple)interactionRack.dataset.multiple=multiple;
 if(!choices.length){if(interactionRack.lastElementChild)interactionRack.replaceChildren();return;}
 for(let i=0;i<choices.length;i++){
  const action=choices[i],selected=action.id===drivingActions.selected;
  let button=interactionRack.children[i];
  if(!button){button=document.createElement('button');button.type='button';button.className='interactionButton';button.innerHTML='<span class="actionDisc" aria-hidden="true"></span><span class="actionCaption"></span><kbd aria-hidden="true">F</kbd>';interactionRack.append(button);}
  if(button.dataset.interaction!==action.id||button.dataset.icon!==action.icon){
   button.dataset.interaction=action.id;button.dataset.icon=action.icon;button.firstElementChild.innerHTML=icon(action.icon);
  }
  if(button.children[1].textContent!==action.label){button.children[1].textContent=action.label;button.setAttribute('aria-label',action.label);}
  const key=interactionPad?'Y':'F';if(button.lastElementChild.textContent!==key)button.lastElementChild.textContent=key;
  if(button.getAttribute('aria-current')!==String(selected)){
   button.setAttribute('aria-current',String(selected));
   if(selected){button.setAttribute('aria-keyshortcuts','F');const y=button.offsetTop;
    if(y<interactionRack.scrollTop)interactionRack.scrollTop=y;
    else if(y+button.offsetHeight>interactionRack.scrollTop+interactionRack.clientHeight)interactionRack.scrollTop=y+button.offsetHeight-interactionRack.clientHeight;
   }else button.removeAttribute('aria-keyshortcuts');
  }
 }
 while(interactionRack.children.length>choices.length)interactionRack.lastElementChild.remove();
}
function activateInteraction(id){
 const driver=interactingDriver();if(!driver)return;
 if(drivingActions.activate(driver,id)){syncInteractions();focusGame();}
}
root.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||!interactingDriver()||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
 drivingActions.update(g);interactionPad=false;
 if(drivingActions.wheel(e.deltaY,e.deltaMode,e.timeStamp)){e.preventDefault();syncInteractions();}
},{passive:false});
