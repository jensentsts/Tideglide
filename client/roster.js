let editingRival=null,crewPage=0;
const fieldControl=$('.fieldControl'),fieldNumber=$('#tg-players'),fieldRangeInput=$('.fieldRange'),crewPages=$('.crewPages');
// Difficulty applies to every computer driver, including the first seat in spectator mode.
const difficultyLabel=document.createElement('span'),difficultyControl=document.createElement('div');
difficultyLabel.id='tg-bot-label';difficultyLabel.innerHTML=icon('tune')+'电脑难度';
difficultyControl.className='botDifficulty';difficultyControl.setAttribute('role','group');
difficultyControl.setAttribute('aria-labelledby',difficultyLabel.id);
difficultyControl.setAttribute('aria-description','按各车手的等级调整驾驶表现');
difficultyControl.innerHTML=Object.entries(botDifficulties).map(([value,label],i)=>
 '<button type="button" data-difficulty="'+value+'"><i aria-hidden="true" style="--bars:'+(i+1)+'"></i>'+label+'</button>').join('');
fieldControl.append(difficultyLabel,difficultyControl);
difficultyControl.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button||mode!=='menu'||sceneChange||activeSheet!==2||editingRival!==null||difficultyControl.hidden)return;
 const choice=normalizeDifficulty(button.dataset.difficulty);
 if(choice===options.difficulty)return;
 options.difficulty=choice;storeSettings(options);paintMenu();sounds.cue('select');
});
function paintFieldControl(rule){
 const [min,max]=fieldRange(FORMATS[format]);fieldControl.dataset.fixed=String(min===max);
 difficultyLabel.hidden=difficultyControl.hidden=rule.grid===1&&!options.homeDriver;
 for(const button of difficultyControl.children)button.setAttribute('aria-pressed',String(button.dataset.difficulty===options.difficulty));
 for(const input of [fieldNumber,fieldRangeInput]){input.min=min;input.max=max;input.disabled=min===max;input.value=rule.grid;}
 fieldRangeInput.style.setProperty('--seats',100*(rule.grid-min)/(max-min||1)+'%');
 fieldControl.querySelector('[data-do=fewerSeats]').disabled=rule.grid<=min;
 fieldControl.querySelector('[data-do=moreSeats]').disabled=rule.grid>=max;
}
function setFieldSize(count){
 if(mode!=='menu'||sceneChange||editingRival!==null)return;
 const rule=selectedRule();
 if(fieldRange(FORMATS[format])[1]===1||!Number.isInteger(count)){paintFieldControl(rule);return;}
 options.players=roomRule(FORMATS[format],count).grid;storeSettings(options);paintMenu();
}
function showCrewPage(size){
 const pages=Math.ceil(size/gridCapacity);crewPage=clamp(crewPage,0,pages-1);
 crewPages.hidden=pages===1||editingRival!==null;
 if(!crewPages.hidden){
  crewPages.querySelector('output').textContent=(1+crewPage*gridCapacity)+'–'+Math.min(size,(crewPage+1)*gridCapacity)+' / '+size;
  crewPages.firstElementChild.disabled=crewPage===0;crewPages.lastElementChild.disabled=crewPage===pages-1;
 }
 return crewPage;
}
function turnCrewPage(step){
 if(mode!=='menu'||activeSheet!==2||editingRival!==null)return;
 const next=clamp(crewPage+step,0,Math.ceil(selectedRule().grid/gridCapacity)-1);
 if(next===crewPage)return;
 crewPage=next;paintMenu();sounds.cue('select');
 if(!reduceMotion)Array.from(h.entrantList.children).forEach((card,i)=>card.animate?.([
  {opacity:.48,transform:'translateX('+(step*12)+'px)'},{opacity:1,transform:'none'}
 ],{duration:170,delay:(step>0?i%3:2-i%3)*13,easing:'ease-out',fill:'backwards'}));
}
fieldRangeInput.addEventListener('input',()=>{fieldNumber.value=fieldRangeInput.value;fieldRangeInput.style.setProperty('--seats',100*(fieldNumber.value-fieldNumber.min)/(fieldNumber.max-fieldNumber.min||1)+'%');});
for(const input of [fieldNumber,fieldRangeInput])input.addEventListener('change',()=>setFieldSize(input.valueAsNumber));
fieldNumber.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();fieldNumber.blur();}});

const pitEditor=document.createElement('section');
pitEditor.className='pitEditor';pitEditor.hidden=true;pitEditor.setAttribute('aria-label','车手整备');
h.entrantList.parentElement.append(pitEditor);
const pitAutoIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 7h3c4 0 7 10 11 10h4m-3-3 3 3-3 3M3 17h3c2 0 4-3 5-5m2-3c2-2 3-2 5-2h3m-3-3 3 3-3 3"/></svg>';
const pitDriving=profile=>'<button class="pitPilot" data-pit-driver="'+profile.id+'" style="--suit:'+profile.paint+';--trim:'+profile.trim+'">'+driverPortrait({driver:profile.id},profile.paint)+'<span class="pitPilotName"><strong>'+profile.name+'</strong><small data-tier="'+profile.level+'"><i aria-hidden="true"></i>'+rivalLevels[profile.level]+'</small></span></button>';
function editRival(slot){
 if(!Number.isInteger(slot)||slot<0||mode!=='menu'||activeSheet!==2||slot>=selectedRule().grid)return;
 if(slot>0)options.rivals[slot-1]??=rivalSetup(options.rivals,slot);
 editingRival=slot;crewPages.hidden=true;fieldControl.hidden=true;h.entrantList.hidden=true;h.entrantList.inert=true;pitEditor.hidden=false;
 pitEditor.innerHTML='<header class="pitHead"><button data-pit="back" aria-label="返回参赛阵容">'+icon('prev')+'</button><strong></strong><span class="pitPairCar"></span>'+(slot===0?'<button class="pitManual" data-pit="manual">'+icon('helmet')+'自己驾驶</button>':'')+'</header>'+
  '<div class="pitShelves"><section><div class="pitShelfHead"><h3>车手</h3><div class="pilotSteps"><button data-pit="prev" aria-label="上一组车手">'+icon('prev')+'</button><button data-pit="next" aria-label="下一组车手">'+icon('next')+'</button></div></div>'+
  '<div class="pitDrivers" role="group" aria-label="选择车手">'+rivalDrivers.map(pitDriving).join('')+'</div></section>'+
  '<section class="pitCarsSection"><div class="pitShelfHead"><h3>车辆</h3>'+(slot===0?'':'<button data-pit="auto" title="自动配车" aria-label="自动配车">'+pitAutoIcon+'</button>')+'</div>'+
  '<div class="pitGarage" role="group" aria-label="选择车辆">'+VEHICLES.map((car,i)=>'<button data-pit-car="'+i+'" aria-label="'+car.name+'" style="--swatch:'+paintColor(car)+'"><canvas aria-hidden="true" data-car="'+i+'"></canvas><span>'+car.name+'</span></button>').join('')+'</div></section></div>';
 paintPit();
 const belt=pitEditor.querySelector('.pitDrivers'),chosen=belt.querySelector('[aria-pressed=true]');
 belt.scrollLeft=chosen?chosen.offsetLeft-(belt.clientWidth-chosen.offsetWidth)/2:0;
 belt.addEventListener('scroll',pitArrows,{passive:true});pitArrows();
 pitEditor.querySelector('[data-pit=back]').focus({preventScroll:true});
}
function pitArrows(){
 const belt=pitEditor.querySelector('.pitDrivers');if(editingRival===null||!belt)return;
 pitEditor.querySelector('[data-pit=prev]').disabled=belt.scrollLeft<2;
 pitEditor.querySelector('[data-pit=next]').disabled=belt.scrollLeft+belt.clientWidth>=belt.scrollWidth-2;
}
function paintPit(){
 if(editingRival===null)return;
 const lineup=startingGrid(vehicle,selectedRule(),options.rivals,options.homeDriver),seat=lineup[editingRival],car=VEHICLES[seat.vehicle];
 pitEditor.style.setProperty('--suit',driversById.get(seat.driver)?.paint??paintColor(car));
 pitEditor.querySelector('.pitHead strong').textContent=seat.displayName;pitEditor.querySelector('.pitPairCar').textContent=car.name;
 for(const button of pitEditor.querySelectorAll('[data-pit-driver]')){
  const profile=driversById.get(button.dataset.pitDriver);
  const label=profile.name+' · '+rivalLevels[profile.level];
  button.setAttribute('aria-pressed',String(profile.id===seat.driver));button.setAttribute('aria-label',label);button.title=label;
 }
 for(const button of pitEditor.querySelectorAll('[data-pit-car]'))button.setAttribute('aria-pressed',String(Number(button.dataset.pitCar)===seat.vehicle));
 if(editingRival===0)pitEditor.querySelector('[data-pit=manual]').setAttribute('aria-pressed',String(!seat.driver));
 else pitEditor.querySelector('[data-pit=auto]').setAttribute('aria-pressed',String(options.rivals[editingRival-1].vehicle===null));
 queueGarage();pitArrows();
}
function closePit(focus=true){
 if(editingRival===null)return;
 const slot=editingRival;editingRival=null;pitEditor.hidden=true;fieldControl.hidden=false;showCrewPage(selectedRule().grid);h.entrantList.hidden=false;h.entrantList.inert=false;queueGarage();
 if(focus)h.entrantList.querySelector('[data-rival="'+slot+'"]')?.focus({preventScroll:true});
}
function setSeatDriver(slot,id){
 if(slot===0)options.homeDriver=id;
 else Object.assign(options.rivals[slot-1],{driver:id,level:driversById.get(id).level});
}
pitEditor.addEventListener('click',ev=>{
 const button=ev.target.closest('button');if(!button||editingRival===null)return;
 const effect=button.dataset.pit;
 if(effect==='back'){closePit();return;}
 if(effect==='prev'||effect==='next'){
  const belt=pitEditor.querySelector('.pitDrivers'),cards=belt.querySelectorAll('button');
  const step=3*(cards[1].offsetLeft-cards[0].offsetLeft);belt.scrollBy({left:effect==='next'?step:-step,behavior:reduceMotion?'instant':'smooth'});return;
 }
 if(effect==='manual'&&editingRival===0)setSeatDriver(0,null);
 else if(effect==='auto'&&editingRival>0)options.rivals[editingRival-1].vehicle=null;
 else if(button.dataset.pitCar!==undefined){
  if(editingRival===0){selectRace(1,Number(button.dataset.pitCar));return;}
  options.rivals[editingRival-1].vehicle=Number(button.dataset.pitCar);
 }
 else if(driversById.has(button.dataset.pitDriver))setSeatDriver(editingRival,button.dataset.pitDriver);
 else return;
 storeSettings(options);paintMenu();paintPit();
});
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(editingRival!==null){queueGarage();pitArrows();}}).observe(pitEditor);
