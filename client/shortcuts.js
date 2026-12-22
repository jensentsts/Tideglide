// One tap stores the actual grid as well as the vehicle and circuit.
// The music and driving preferences remain global when recalling a setup.
const garagePins=(()=>{
 try{
  const list=JSON.parse(disk.getItem(prefix+'pins'));
  if(Array.isArray(list))return list.filter(p=>p&&Number.isInteger(p.car)&&VEHICLES[p.car]&&
   Number.isInteger(p.track)&&courses[p.track]&&Number.isInteger(p.rule)&&FORMATS[p.rule]&&
   Number.isInteger(p.grid)&&p.grid>0&&p.grid<=roomLimits.maxPlayers&&Array.isArray(p.rivals)).slice(0,3);
 }catch(_){}
 return [];
})();
function garageSetup(){
 const grid=selectedRule().grid;
 return {car:vehicle,track:index,rule:format,grid,difficulty:options.difficulty,homeDriver:options.homeDriver,
  rivals:Array.from({length:grid-1},(_,i)=>rivalSetup(options.rivals,i+1))};
}
function paintSetups(){
 const group=$('.savedSetups'),current=JSON.stringify(garageSetup());
 const active=garagePins.findIndex(p=>JSON.stringify(p)===current),filled=active>=0;
 const action=filled?'移除当前搭配':garagePins.length===3?'已存满，选中搭配后点星标移除':'收藏当前搭配';
 const key=current+JSON.stringify(garagePins);if(group._key===key)return;
 group._key=key;
 group.innerHTML='<button data-do="pinSetup" aria-pressed="'+filled+'" title="'+action+'" aria-label="'+action+'"'+
  (!filled&&garagePins.length===3?' disabled':'')+'>'+icon('pinSetup')+(garagePins.length?'':'<span>收藏搭配</span>')+'</button>'+
  garagePins.map((p,i)=>{
   const label=[courses[p.track].name,VEHICLES[p.car].name,FORMATS[p.rule].name,p.grid+' 人',botDifficulties[normalizeDifficulty(p.difficulty)]].join(' · ');
   return '<button data-setup="'+i+'" aria-pressed="'+(active===i)+'" aria-label="'+label+'" title="'+label+'"><b>0'+(i+1)+'</b><span>'+courses[p.track].name+'</span></button>';
  }).join('');
}
function pinSetup(){
 const setup=garageSetup(),i=garagePins.findIndex(p=>JSON.stringify(p)===JSON.stringify(setup));
 if(i>=0)garagePins.splice(i,1);
 else if(garagePins.length<3)garagePins.push(setup);
 try{disk.setItem(prefix+'pins',JSON.stringify(garagePins));}catch(_){}
 paintSetups();sounds.cue('select');$('.savedSetups button').focus({preventScroll:true});
}
function loadSetup(i){
 const p=garagePins[i];if(!p||mode!=='menu')return;
 if(editingRival!==null)closePit(false);
 if(mapLevel)setMap(0,false);
 if(activeSheet!==0)setSheet(0,false);
 if(vehicle!==p.car)garageAngle=-.85;
 vehicle=p.car;format=p.rule;options.players=p.grid;
 options.homeDriver=driversById.has(p.homeDriver)?p.homeDriver:null;
 options.difficulty=normalizeDifficulty(p.difficulty);
 for(let j=1;j<p.grid;j++)options.rivals[j-1]=rivalSetup(p.rivals,j);
 selectRace(0,p.track);sounds.cue('select');focusGame();
}

// Impacts interrupt the softer, short pulses for traction and jet load.
// Some browsers expose the gamepad but omit or reject the vibration API.
const rumble={next:0,lastHit:null,lastLand:null};
function driveRumble(p){
 const pad=p?.vibrationActuator;
 if(!options.rumble||mode!=='race'||!interactionPad||!pad?.playEffect||document.hidden||sceneChange||meet?.spectating)return;
 const now=performance.now(),hit=g.hitSpot,land=g.touchdown;
 const impact=hit&&hit!==rumble.lastHit&&g.seaTime-hit.t<.24?hit.strength||.25:0;
 const touchdown=land&&land!==rumble.lastLand&&g.seaTime-land.t<.24;
 if(!impact&&!touchdown&&now<rumble.next)return;
 rumble.lastHit=hit;rumble.lastLand=land;
 const heavy=Math.max(impact,touchdown?.40+.42*(g.b.slam||0):0);
 const buzz=Math.min(.43,.21*g.b.slide+.15*g.b.jet+.14*g.b.slam);
 if(heavy<.01&&buzz<.09)return;
 const duration=heavy?Math.round(55+110*heavy):76;
 rumble.next=now+duration+18;
 try{
  pad.playEffect('dual-rumble',{startDelay:0,duration,strongMagnitude:sat(heavy+.23*buzz),weakMagnitude:sat(heavy*.74+buzz)})?.catch?.(()=>{});
 }catch(_){}
}
