function sampleStart(signal,remaining,held){
 if(held&&!signal.held)signal.armed=remaining>=-.04&&remaining<=.34;
 if(!held)signal.armed=false;signal.held=held;
}
function launchAssist(g){g.miniTimer=.43;g.launchUntil=g.seaTime+.43;g.kickScale=.68;g.boostAt=g.seaTime;}
const boundarySeconds=5,nitroRefill=1/12,respawnProtection=1.65;
function updateBoundary(g,n,dt){
 const outside=!n.bay&&(n.detached||n.dist-drivingWidth(n)>(g.offKind==='edge'?0:.45));
 const roaming=!!g.meet?.rule.freeRoam;
 if(outside&&!roaming){
  // A new excursion always gets the whole window. The audio fade after
  // recovery is cosmetic and must never subtract from the next attempt.
  g.offTime=Math.min(boundarySeconds,g.offTime+dt);
  g.alertHeat=sat(Math.max(g.alertHeat+dt/boundarySeconds,g.offTime/boundarySeconds));
 }else{
  g.offTime=0;g.alertHeat=Math.max(0,g.alertHeat-dt/(g.rescueCarry?respawnProtection:.36));if(g.alertHeat===0)g.rescueCarry=false;
 }
 g.alertPhase=mod(g.alertPhase+dt*(.72+1.96*g.alertHeat),1);
 g.offKind=outside?'edge':'';g.returnS=n.remote!==undefined?g.safe:n.s;g.returnLine=n.remote!==undefined?g.safeLine:n.line;
 return !roaming&&outside&&g.offTime>=boundarySeconds-1e-8;
}
// All parallel racing lines share a longitudinal coordinate. Integrate signed travel so
// reversing, teleporting or oscillating across the stripe cannot earn a lap.
function updateRaceDistance(g,n){
 const r=g.r,b=g.b,prev=g.prev,previous=g.progress,delta=trackDelta(n.s,previous,r);
 if(n.remote!==undefined){
  g.excursion??={at:g.outsideRun?.s??previous};
  g.outsideRun=null;
  return '';
 }
 if(g.excursion){
  if(n.dist>drivingWidth(n)+.45)return '';
  // A far-away rejoin cannot exchange a scenic detour for race distance.
  const change=trackDelta(n.s,g.excursion.at,r);
  if(!g.meet?.rule.freeRoam&&Math.abs(change)>48&&recover(g,true))return 'rescue';
  g.lapDistance+=Math.min(0,change);g.progress=n.s;g.excursion=null;
  return '';
 }
 const inside=n.bay||!n.detached&&n.dist<=drivingWidth(n)+(g.offKind==='edge'?0:.45),moved=Math.hypot(b.x-prev.x,b.z-prev.z);
 let reconciled=false;
 if(!g.meet?.rule.freeRoam&&r.revision>=6){
  if(!inside&&!g.outsideRun)g.outsideRun={s:previous,metres:0,x:prev.x,z:prev.z};
  const run=g.outsideRun;
  if(run){
   run.metres+=moved;
   for(const gate of timingLines(r)){
    if(Math.abs(b.x-gate.x)>64||Math.abs(b.z-gate.z)>64)continue;
    if(crossedTiming(prev,b,gate))(run.crossed??=new Set()).add(gate.s);
   }
  }
  if(inside){
   g.outsideRun=null;
   if(run){
    const result=scoreExcursion(g,n,run);
    if(result)return result;
    reconciled=true;
   }else if(Math.abs(delta)>1+5*moved){
    // Adjacent decks can exchange the nearest line without an
    // out-of-bounds sample. Debit reverse transfers symmetrically.
    const result=scoreExcursion(g,n,{s:previous,metres:moved});
    if(result)return result;
    reconciled=true;
   }
  }
 }
 if(!reconciled&&inside&&Math.abs(delta)<=1+5*moved)g.lapDistance+=delta;
 g.progress=n.s;
 if(!inside)return '';
 const line=r.at(0),front=(p)=>(p.x-line.x)*line.fx+(p.z-line.z)*line.fz;
 if(Math.abs(trackDelta(n.s,0,r))<8&&front(prev)<=0&&front(b)>0){
  const t=-front(prev)/(front(b)-front(prev)),side=-(lerp(prev.x,b.x,t)-line.x)*line.fz+(lerp(prev.z,b.z,t)-line.z)*line.fx;
  if(Math.abs(side)<=drivingWidth(line)+.45&&Math.abs(lerp(prev.y,b.y,t)-Math.max(0,line.h+line.bank*side))<9){
   const eligible=g.lapDistance>=r.length*.82;
   g.lapDistance=n.s<8?n.s:0;g.safeDistance=g.lapDistance;g.safe=g.lapDistance;g.safeLine=MAIN_LINE;
   if(eligible){
    g.laps++;
    if(g.meet?.rule.freeRoam&&g.split.length===2)g.split.shift();
    g.split.push(g.t);
    if(g.laps>=g.goalLaps){g.done=true;g.finishTime=g.t;if(!g.bot)g.replay.push(frame(g));return 'finish';}
    return 'lap';
   }
  }
 }
 if(n.dist<n.w-1.8&&!b.flight&&!b.tumbling&&!b.onShoe&&b.rampId<0&&!(g.r.decks||g.r.flights).some(f=>n.s>f.start-74&&n.s<f.end+6)){g.safe=n.s;g.safeLine=n.line;g.safeDistance=g.lapDistance;}
 return '';
}
const driftReady=.044,linkWindow=2.65;
function driftKick(chain){return .65+.16*(chain-1);}
function resetDrift(g){
 g.chain=g.driftTime=g.driftSide=g.bank=g.pendingPoints=g.chainSpray=0;
 g.linkUntil=-1;g.lastSlip=-Infinity;
}
function driftStep(g,input,dt,ignition){
 const b=g.b;
 if(b.tumbling||b.reverse||input.reverse||g.offTime>.12||g.seaTime-g.lastImpact<.16&&g.impact>.36){
  resetDrift(g);g.miniTimer=0;return false;
 }
 if(g.seaTime>g.linkUntil&&g.seaTime-(g.lastSlip??-Infinity)>.17)g.chain=0;
 const sliding=input.drift&&b.speed>8&&!b.flight&&!g.offTime&&(input.brake||0)<.7;
 // Require an actual reversal of sideslip. Merely tapping left and right
 // on a straight never earns the second stage.
 const direction=Math.abs(b.slip)>.055?Math.sign(b.slip):0;
 const transfer=sliding&&direction&&g.driftSide&&direction!==g.driftSide;
 let fired=false;
 if(!sliding||transfer){
  const valid=g.driftTime>=.16&&g.bank>=driftReady;
  if(valid){
   g.chain=Math.min(3,g.chain+1);g.chainAt=g.seaTime;g.linkUntil=g.seaTime+linkWindow;
   g.energy=sat(g.energy+g.bank+.035+.045*(g.chain-1));
   g.eventAt=g.t;g.lastEvent='';fired=true;
   if(ignition&&!b.flight&&b.contact>.65&&(input.brake||0)<.12){
    const extra=sat((g.bank-driftReady)/.24);
    g.miniTimer=Math.max(g.miniTimer,.44+.22*(g.chain-1)+.26*extra);
    // A drift finished under power re-ignites the jets. The unspent
    // part of the mini boost carries on if the nitro key is released.
    g.kickScale=driftKick(g.chain);g.boostAt=g.seaTime;
    g.chainSpray=.69+.12*(g.chain-1);
   }
  }
  if(g.bank>=.025)g.driftPoints+=Math.round(g.pendingPoints*(1+.28*Math.max(0,g.chain-1)));
  g.driftTime=g.driftSide=g.bank=g.pendingPoints=0;
 }
 if(sliding){
  if(direction)g.driftSide=direction;
  const grip=sat((Math.abs(b.slip)-.027)/.255)*b.slide*sat(b.speed/21);
  if(grip>.075){g.driftTime+=dt;g.lastSlip=g.seaTime;}
  g.bank=Math.min(.58,g.bank+dt*.59*grip);
  if(!g.off)g.pendingPoints+=dt*115*grip;
 }
 return fired;
}
function advance(g,input,dt=STEP){
 if(g.done)return '';
 const b=g.b,r=g.r;Object.assign(g.prev,b);g.t+=dt;g.seaTime+=dt;
 let event='';
 if(!input.boost)g.lock=false;
 const forward=!input.reverse&&!b.reverse,ignition=forward&&!b.tumbling&&g.seaTime>=g.nitroCutUntil;
 const enabled=ignition&&(input.brake||0)<.12,free=enabled&&g.turbo>0;
 // 70% is an ignition threshold. A held valve may drain to empty.
 // A pad or item cannot silently arm an empty tank for air steering.
 const nitro=!!(enabled&&input.boost&&!g.lock&&(g.nitroOn?g.energy>.001:g.energy>=nitroIgnition)&&(!free||b.flight||g.nitroOn));
 const source=free?(g.seaTime<g.turboUntil?3:2):nitro?1:0,boost=!!source;
 if(source&&g.boostSource!==source&&(source===3||g.seaTime-g.lastKick>.62)){
  event='boost';g.boostAt=g.lastKick=g.seaTime;g.kickScale=source===3?1.32:source===2?.83:1;
 }
 if(nitro&&(!free||b.flight)){
  g.energy=Math.max(0,g.energy-dt*.32-(g.nitroOn?0:.035));if(g.energy<=.001)g.lock=true;
 }else if(!boost)g.energy=sat(g.energy+dt*nitroRefill);
 g.nitroOn=nitro;g.boostSource=source;g.boosting=boost;g.miniTimer=Math.max(0,g.miniTimer-dt);
 if(!ignition||(input.brake||0)>.12||g.offTime>.12)g.miniTimer=0;
 const mini=g.chainAt===g.boostAt?g.chainSpray:.64;
 const hit=hullMotion(g,input,dt,boost?1:g.miniTimer>0?mini:0);
 serviceCar(g,dt);
 if(driftStep(g,input,dt,ignition))event='drift';
 if(hit)event='impact';
 const n=g.local;g.off=n.bay||g.meet?.rule.freeRoam?0:sat((n.dist-drivingWidth(n))/8);
 const lapEvent=updateRaceDistance(g,n);if(lapEvent==='finish'||lapEvent==='rescue')return lapEvent;if(lapEvent)event=lapEvent;
 if(updateBoundary(g,n,dt)&&recover(g,true))return 'rescue';
 if(!g.bot){
  if(!g.meet||g.meet.rule.id==='ghost'){g.snap+=dt;if(g.snap>=1/15){g.snap%=1/15;if(g.t-g.replay.at(-1)[0]>.001&&g.replay.length<100000)g.replay.push(frame(g));}}
 }
 waterEffects(g,dt);
 return event;
}
function distanceScore(a){
 // While off track, show only the direct distance made toward a rejoin.
 // Neither spins nor following a neighbouring road can bank a lap.
 const run=a.outsideRun;
 const provisional=run&&Number.isFinite(run.x)?Math.min(Math.hypot(a.b.x-run.x,a.b.z-run.z),Math.max(0,trackDelta(a.progress,run.s,a.r))):0;
 return a.laps*a.r.length+(a.finishTime===null?clamp(a.lapDistance+provisional,0,a.r.length-.01):0);
}
function standings(m){
 return [...m.racers].sort((a,b)=>{
  if(a.outAt!==null||b.outAt!==null)return (b.outAt??Infinity)-(a.outAt??Infinity);
  if(a.finishTime!==null||b.finishTime!==null)return (a.finishTime??Infinity)-(b.finishTime??Infinity);
  if(m.rule.id==='drift'&&a.driftPoints!==b.driftPoints)return b.driftPoints-a.driftPoints;
  return distanceScore(b)-distanceScore(a)||a.slot-b.slot;
 });
}
function visibleRacer(a){
 return a.outAt===null&&(!a.bot||a.finishTime===null||a.meet.time-a.finishTime<1.45);
}
const rivalLevels={rookie:'新秀',pro:'职业',ace:'王牌',legend:'传奇'};
const botDifficulties={easy:'简单',standard:'标准',hard:'困难',master:'大师'};
function normalizeDifficulty(value){
 return typeof value==='string'&&Object.hasOwn(botDifficulties,value)?value:'standard';
}
const rivalDrivers=TideData.drivers;
const driversById=new Map(rivalDrivers.map(driver=>[driver.id,driver]));
function rivalSetup(list,slot){
 const choice=Array.isArray(list)?list[slot-1]:null,vehicle=choice?.vehicle;
 const tier=Object.hasOwn(rivalLevels,choice?.level)?choice.level:slot===1?'ace':'pro';
 const profile=driversById.get(choice?.driver)??rivalDrivers.find(driver=>driver.crew===1+(slot-1)%5&&driver.level===tier)??rivalDrivers.find(driver=>driver.level===tier);
 return {vehicle:Number.isInteger(vehicle)&&VEHICLES[vehicle]?vehicle:null,driver:profile.id,level:profile.level};
}
function labelGrid(grid){
 const counts=new Map();for(const seat of grid)counts.set(seat.name,(counts.get(seat.name)||0)+1);
 for(const seat of grid){
  const repeated=counts.get(seat.name)>1;
  seat.displayName=repeated?seat.name+' #'+String(seat.slot+1).padStart(2,'0'):seat.name;
 }
 return grid;
}
function startingGrid(vehicle,rule,rivals,homeDriver=null){
 const home=driversById.get(homeDriver),seats=Array.from({length:rule.grid-1},(_,i)=>rivalSetup(rivals,i+1));
 const lineup=[{slot:0,vehicle,name:home?.name??'你',driver:home?.id??null,level:home?.level??null,ace:home?.level==='ace'||home?.level==='legend'}];
 for(const [i,seat] of seats.entries()){
  const profile=driversById.get(seat.driver);
  lineup.push({slot:i+1,vehicle:seat.vehicle??(vehicle+i+1)%VEHICLES.length,name:profile.name,driver:profile.id,level:profile.level,ace:profile.level==='ace'||profile.level==='legend'});
 }
 return labelGrid(lineup);
}
function gridLanes(grid,halfRoad){
 const lanes=new Array(grid.length);
 if(grid.length===1)return [0];
 const widths=grid.map(entry=>VEHICLES[entry.vehicle].halfWidth),total=widths.reduce((sum,w)=>sum+2*w,0);
 const gap=Math.min(1.7,(2*(halfRoad-1.55)-total)/(grid.length-1));
 const middle=(grid.length-1)/2;
 const centreOut=grid.map((_,i)=>i).sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle)||a-b);
 const seats=[];centreOut.forEach((lane,slot)=>{seats[lane]=slot;});
 let x=-(total+gap*(grid.length-1))/2;
 for(const slot of seats){lanes[slot]=x+widths[slot];x+=2*widths[slot]+gap;}
 return lanes;
}
function formGrid(r,entries){
 const places=[];
 let back=0;
 while(places.length<entries.length){
  const q=r.at(-back),row=entries.slice(places.length,places.length+gridCapacity);
  const span=group=>group.reduce((n,seat)=>n+2*VEHICLES[seat.vehicle].halfWidth,0)+(group.length-1)*.9+2.5;
  while(row.length>1&&span(row)>2*q.w)row.pop();
  const lanes=gridLanes(row,q.w),spots=row.map((seat,i)=>{
   const side=lanes[i],nose=VEHICLES[seat.vehicle].nose;
   return {q,side,x:q.x-q.fx*nose-q.fz*side,z:q.z-q.fz*nose+q.fx*side};
  });
  // Inside lanes cover less distance around a bend. Leave a full car length there too.
  if(spots.some(p=>places.some(prev=>Math.hypot(prev.x-p.x,prev.z-p.z)<8.3))){back+=2;continue;}
  places.push(...spots);back+=9.5;
 }
 return places;
}
function makeMeet(r,vehicle,rule,seaTime=0,rivals,homeDriver=null,difficulty='standard'){
 rule=roomRule(rule,rule.grid);
 r.world??=makeChart(r);
 if(r.world.whirls)courseWhirls[r.id]=r.world.whirls;
 const m={r,rule,spectating:driversById.has(homeDriver),time:0,racers:[],clouds:[],pulses:[],fields:[],pickups:[],itemEffects:[],crates:new Map(),draw:0,nextCut:20,deadline:rule.freeRoam?Infinity:rule.id==='relay'?Math.ceil(r.medals[1]*1.18):rule.seconds??Infinity,over:false,reason:''};
 m.difficulty=normalizeDifficulty(difficulty);
 const grid=startingGrid(vehicle,rule,rivals,homeDriver),places=formGrid(r,grid);
 m.signals=new Map();m.outages=new Map();m.roadState=newRoadState();
 for(const entry of grid){
  const i=entry.slot,a=freshTrial(r,seaTime,entry.vehicle),{q,side,x,z}=places[i],b=a.b;
  Object.assign(b,freshBoat(r,q.s,seaTime,MAIN_LINE,entry.vehicle),{x,z});
  if(q.kind==='water'){const w=seaAt(x,z,seaTime,r.id);b.y=w.h-waterline(a.vehicle);b.vy=w.vertical;}
  if(q.h>.65){b.floor=surfaceAt(r,q,x,z);b.y=b.floor+.40;b.pitch=Math.atan(q.grade);b.roll=Math.atan(q.bank);}
  a.local=r.nearest(x,z,q.s);a.prev={...b};a.lapDistance=a.safeDistance=grid.length>gridCapacity?Math.min(0,trackDelta(a.local.s,0,r)):0;a.progress=a.safe=a.local.s;
  a.slot=i;a.name=entry.name;a.displayName=entry.displayName;a.driver=entry.driver;a.bot=entry.driver!==null;a.meet=m;a.goalLaps=rule.freeRoam?Infinity:rule.laps??Infinity;
  a.buoyMotion=i?m.racers[0].buoyMotion:a.buoyMotion;
  a.ai={level:entry.level,ace:entry.ace,gridLane:side/q.w,lane:((i*7%13)/12-.5)*r.width*.75,next:0,input:{},itemAt:.4+i*.025};
  a.replay=[frame(a)];m.racers.push(a);
 }
 return m;
}
function tickMeet(m,input,dt=STEP){
 if(m.over)return 'finish';
 m.time+=dt;stepRoadParts(m);sampleSeaPoses(m);
 if(m.outages.size)for(const [key,event] of m.outages)if(event.to<=m.time)m.outages.delete(key);
 let playerEvent='';
 if(m.spectating)stepBuoys(m.racers[0],dt);
 m.clouds=m.clouds.filter(c=>(c.age+=dt)<5.2);m.pulses=m.pulses.filter(p=>(p.age+=dt)<.53);
 for(let i=m.itemEffects.length-1;i>=0;i--){
  const fx=m.itemEffects[i];if(m.time-fx.born>=fx.life)m.itemEffects.splice(i,1);
 }
 while(m.pickups.length&&m.time-m.pickups[0].at>.85)m.pickups.shift();
 for(const [id,until] of m.crates)if(until<=m.time)m.crates.delete(id);
 for(const a of m.racers){
  if(a.done){if(a.bot&&a.finishTime!==null&&visibleRacer(a)){a.seaTime+=dt;Object.assign(a.prev,a.b);hullMotion(a,{brake:.40},dt,false);}continue;}
  for(const field of ['turbo','shield','flash','fog'])a[field]=Math.max(0,a[field]-dt);
  for(const c of m.clouds)if(c.owner!==a.slot&&a.seaTime>=a.respawnUntil&&Math.abs(a.b.y-c.y)<6&&Math.hypot(a.b.x-c.x,a.b.z-c.z)<4+c.age*.76){if(a.shield>0)shieldImpact(a,c.x,c.z);else a.fog=Math.max(a.fog,.88);}
  const command=a.bot?botInput(a,m,dt):input;
  const used=!a.bot&&command.item&&!a.usedItem&&useItem(m,a);a.usedItem=!!command.item;
  const was=a.laps,pickup=a.pickFx,impact=a.lastImpact,e=advance(a,command,dt);if(!a.done){trackActions(m,a,dt);if(m.time<a.smokeUntil&&m.time>=a.nextSmoke)laySmoke(m,a);}
  if(a.slot===(m.viewSlot??0)&&e!=='finish')playerEvent=e||(a.lastImpact!==impact?'impact':used?'item':pickup!==a.pickFx?'pickup':'');
  if(m.rule.id==='relay'&&a.laps>was&&!a.done&&a.laps>(m.extendedLap||0)){
   m.extendedLap=a.laps;m.extendedBy=a.slot;m.deadline+=Math.ceil(m.r.medals[1]);
  }
 }
 const player=m.racers[0],focus=m.racers[m.viewSlot??0],impactBefore=focus.lastImpact;updateFields(m,dt);traffic(m);if(focus.lastImpact!==impactBefore)playerEvent='impact';
 traceTires(m);
 if(m.rule.id==='knockout'&&m.time+1e-7>=m.nextCut){
  const active=standings(m).filter(a=>!a.done),last=active.at(-1);last.outAt=m.time;last.done=true;m.nextCut+=20;
  if(active.length===2||!m.spectating&&last===player){m.over=true;m.reason=!m.spectating&&last===player?'淘汰':'获胜';}
 }
 if(player.finishTime!==null&&(!m.spectating||m.racers.every(a=>a.finishTime!==null))){m.over=true;m.reason='冲线';}
 if(m.time+1e-7>=m.deadline&&!m.over){m.over=true;m.reason=m.rule.id==='relay'?'时间耗尽':'时间到';}
 if(m.over&&m.rule.id==='drift')for(const a of m.racers){a.driftPoints+=Math.round(a.pendingPoints);a.pendingPoints=0;}
 return m.over?'finish':playerEvent;
}
function ghostAt(record,t){
 if(!record||!record.frames||record.frames.length<2)return null;
 const f=record.frames;if(t<f[0][0]||t>f[f.length-1][0])return null;
 let lo=0,hi=f.length-1;while(hi-lo>1){const m=(hi+lo)>>1;if(f[m][0]<=t)lo=m;else hi=m;}
 const a=f[lo],b=f[hi],d=b[0]-a[0];if(d>.3||d<=0)return null;const u=sat((t-a[0])/d);
 const pose={x:lerp(a[1],b[1],u),z:lerp(a[2],b[2],u),yaw:turn(a[3],b[3],u),roll:turn(a[4],b[4],u)};
 if(a.length===7&&b.length===7){pose.ride=lerp(a[5],b[5],u);pose.pitch=lerp(a[6],b[6],u);}
 return pose;
}
function clock(t){if(!Number.isFinite(t))return '—';const cs=Math.floor(t*100+.0001),s=Math.floor(cs/100);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');}
