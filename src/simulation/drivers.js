// Difficulty changes the driver's decisions. The selected crew, vehicle,
// grip, thrust, fuel and collision rules remain identical in every field.
function driverTuning(ai,difficulty){
 const base=driverTiming[ai.level]??driverTiming.pro;
 if(difficulty==='standard'||!difficulty)return base;
 const easy=difficulty==='easy',master=difficulty==='master';
 const think=easy?1.20:master?.60:.78;
 return {...base,reaction:Math.min(.135,base.reaction*think),scan:base.scan*think,
  forkMargin:easy?base.forkMargin+.82:base.forkMargin*(master?.22:.55),
  charge:easy?base.charge*.46:Math.min(.95,base.charge+(master?.27:.14)),
  bank:easy?base.bank:master?.070:.080,pause:base.pause*(easy?1.7:master?.29:.56),
  carve:base.carve*(easy?.86:master?1.14:1.07)};
}
function paceDriver(a,m,plan,err,follow,precision,lineUp,blind){
 const ai=a.ai,b=a.b,cmd=ai.input;
 if(lineUp||b.flight||b.reverse||a.offTime>.05||b.driveBlend!==b.driveTarget)return;
 const top=lerp(a.model.water,a.model.land,b.land);
 if(m.difficulty==='easy'){
  // Coast before the bend and save a full burst for an unobstructed straight.
  if(!ai.urgent){
   cmd.gas=Math.min(cmd.gas,b.speed>top*(ai.ace?.92:.84)?.08:.81);
   if(a.energy<(a.boosting?.66:.94)||plan.exit<top*1.30||Math.abs(err)>.24||cmd.drift)cmd.boost=false;
  }
  return;
 }
 const master=m.difficulty==='master';
 if(precision||cmd.brake||blind>.37||ai.obstacleAhead||follow<b.speed+3||a.turbo>.05||a.miniTimer>.06)return;
 // Keep the kick from a banked slide, then use a short burst while unwinding.
 const link=master||ai.ace;
 const ready=link?a.bank>=driftReady&&a.driftTime>=.16:a.bank>=.068;
 if(cmd.drift&&ready&&Math.abs(err)<(link?.40:.21)&&plan.exit>b.speed&&m.rule.id!=='drift'){
  cmd.drift=false;cmd.boost=false;ai.swing=0;ai.chargeRun=null;ai.release=m.time+.10;
  return;
 }
 if(a.bank>=driftReady||Math.abs(err)>(master?.55:.44))return;
 const reserve=ai.urgent?.03:master?.095:.19;
 const target=master?1.65:1.58;
 const spend=a.energy>=(a.nitroOn?reserve:nitroIgnition)&&b.speed<top*target&&(a.boosting||b.speed<top*(target-.08));
 if(spend&&plan.limit>b.speed+2&&plan.exit>b.speed-1){
  cmd.boost=true;cmd.gas=1;
 }
}
function botLine(a,lead,timing){
 const {r,ai}=a;if(a.line!==MAIN_LINE)return a.line;
 for(const b of r.topology.branches){
  if(a.progress<b.start-lead-10||a.progress>b.start+Math.min(58,(b.end-b.start)*.25))continue;
  if(ai.fork!==b.id||ai.decisionLap!==a.laps){
   const supply=forkStrategy(b)==='supply'?1.45*sat((.62-a.energy)/.48):0;
   ai.fork=b.id;ai.decisionLap=a.laps;ai.takeFork=aceForkTime(a,b)+supply>timing.forkMargin;
   if(b.option&&a.meet.rule.grid>=4){
    // A pair of drivers try the alternate route, the rest consider traffic and pace.
    // In the street race the human slot cannot reserve an alley.
    const freeSeat=r.district&&!a.meet.racers[0].bot?1:0;
    const stagger=mod(a.slot-freeSeat+a.laps+b.entry.id,a.meet.rule.grid-freeSeat);
    if(stagger<2)ai.takeFork=true;
    else if(stagger<4)ai.takeFork=false;
   }
   if(b.surface==='alley'&&a.meet.rule.grid>=4&&!a.meet.racers.some(o=>o.bot&&o!==a&&o.ai.fork===b.id&&o.ai.decisionLap===a.laps&&o.ai.takeFork))ai.takeFork=true;
   if(b.surface==='alley'&&ai.takeFork){
    const queue=a.meet.racers.filter(o=>o!==a&&!o.done&&trackDelta(o.progress,a.progress,r)>0&&trackDelta(o.progress,a.progress,r)<46&&(o.line===b.id||o.ai.fork===b.id&&o.ai.takeFork));
    if(queue.length>=2||queue.some(o=>trackDelta(o.progress,a.progress,r)<9&&o.b.speed<a.b.speed+1.5))ai.takeFork=false;
   }
  }
  if(ai.takeFork&&a.progress>b.start+14){
   // A shove can carry a car past the mouth. Commit to the street it actually reached.
   const fork=b.nearest(a.b.x,a.b.z,a.progress);
   if(fork.dist>fork.w+1&&a.local?.dist<=a.local?.w)ai.takeFork=false;
  }
  if(ai.takeFork)return b.id;
 }
 return MAIN_LINE;
}
function lookAhead(r,s,metres,line){
 const b=r.topology.lines.get(line);if(!b||s>b.end||s+metres<=b.start)return r.at(s+metres);
 const entry=Math.max(s,b.start),at=b.metresAt(entry),available=b.length-at,onPath=metres-(entry-s);
 return onPath<=available?b.at(b.stationAtMetres(at+onPath)):r.at(b.end+onPath-available);
}
function botInput(a,m){
 const ai=a.ai,b=a.b,r=a.r;
 if(!ai.launched){ai.launched=true;if(m.time<.15)launchAssist(a);}
 if(m.time<ai.next)return ai.input;
 const smoke=sat(a.fog/.88),mist=cloudDensity(r,b,a.seaTime);
 const shelter=m.outages.size?passLighting(r,a,b):null;
 const dim=shelter?shelter.shade*(1-shelter.power)*.52:0;
 const blind=Math.max(sat(a.flash),smoke,mist*.72,dim),s=a.progress,legend=ai.level==='legend';
 const timing=ai.timing??=driverTuning(ai,m.difficulty);
 const easy=m.difficulty==='easy',master=m.difficulty==='master',advanced=master||m.difficulty==='hard';
 ai.next=m.time+timing.reaction+.039*blind;
 const escape=unstickDriver(a,m,timing);
 if(escape){ai.input=escape;return escape;}
 const openRoad=r.landOnly&&b.land>.65;
 ai.urgent=raceUrgency(a,m);
 const baseLead=legend?6.5+b.speed*(b.surface==='ice'?.43:lerp(.54,openRoad?.42:.30,b.land)):ai.ace?5.7+b.speed*(b.surface==='ice'?.50:lerp(.47,.40,b.land)):7+b.speed*(b.surface==='ice'?.57:.47),line=botLine(a,baseLead+24,timing);
 const branch=r.topology.lines.get(line),alley=branch?.surface==='alley',ridge=branch?.lift&&r.frozen;
 const narrowStreet=r.district&&branch?.surface==='cobbles';
 // The faster sampling cadence lets a master track a closer apex. Ice
 // needs the longer sightline because the hull keeps sliding after release.
 const sight=master&&b.surface!=='ice'?baseLead*(b.land<.50?.82:legend?.86:.91):baseLead;
 const closeBend=alley||narrowStreet||r.landOnly&&a.local.w<5.6;
 const lead=(closeBend?Math.min(baseLead,5+b.speed*.30):sight)*(1-.17*blind),q=lookAhead(r,s,lead,line);
 const usePlan=legend||ai.ace&&(b.land<.46||r.landOnly);
 if(usePlan&&(!ai.racePlan||m.time>=ai.racePlan.until||ai.racePlan.line!==line||ai.racePlan.item!==a.item||ai.racePlan.hazards!==m.fields.length+m.clouds.length))planLegend(a,m,line);
 const racing=readLine(r,q);
 const commitment=advanced?(master?.44:.35):!easy&&ai.ace&&(!legend||r.district)?.32:0;
 const inside=q.w>6?commitment*sat((Math.abs(racing.curve)-.002)/.012):0;
 let lane=lerp(easy?racing.lane*.76:racing.lane,Math.sign(racing.curve)*Math.max(0,q.w-2.4),inside)+(ai.ace?0:ai.lane*.12);
 const width=q.w*(openRoad?.60:.44)+(advanced&&q.w>8&&!r.district?(master?1.25:1.0):0);
 lane=aimForFeatures(a,m,q,clamp(lane,-width,width),lead);
 if(m.rule.grid>1&&m.time<4&&a.laps===0&&a.lapDistance<54){
  const merge=smooth01((a.lapDistance-12)/42);lane=lerp(ai.gridLane*q.w,lane,merge);
 }
 const hazards=m.fields.length+m.clouds.length;
 if(!ai.senses||m.time>=ai.senses.until||ai.senses.item!==a.item||ai.senses.hazards!==hazards){
  const contest=usePlan&&ai.racePlan.at===m.time?ai.racePlan.contest:readContest(a,m);
  ai.senses={contest,item:a.item,hazards,until:m.time+timing.scan};
 }
 const pass=raceTraffic(a,m,q,lane,ai.senses.contest);lane=pass.lane;
 const followLimit=Math.min(pass.limit,ai.obstacleLimit);ai.queued=pass.limit<2.5;
 for(const f of m.fields)if(f.kind==='snare'&&f.owner!==a.slot&&Math.abs(f.y-b.y)<3){
  const dx=f.x-b.x,dz=f.z-b.z,along=dx*q.fx+dz*q.fz;if(along>0&&along<25&&Math.abs(-dx*q.fz+dz*q.fx)<6)lane+=(-dx*q.fz+dz*q.fx)>0?-4.5:4.5;
 }
 // Contact with the upper deck is momentarily lost in the gap. Keep
 // steering at the landing strip until the wheels have settled again.
 const onFlyway=b.highLane||b.flight&&s>flyway.lip;
 const lineUp=r.id===8&&s>flyway.start-45&&s<flyway.end&&(onFlyway||(legend?a.turbo>.55:a.slot%2));
 if(ai.ace&&q.line===MAIN_LINE)for(const rock of r.world.apexRocks){
  const distance=trackDelta(rock.s,s,r);
  if(distance< -4||distance>lead+38)continue;
  const side=Math.sign(rock.side),clear=rock.radius+2.6*a.model.width+2.4,weight=smooth01((lead+38-distance)/20);
  lane-=side*Math.max(0,side*(lane-rock.side)+clear)*weight;
 }
 if(m.time<ai.escapeUntil&&q.kind!=='alley')lane+=ai.escapeSide*Math.min(4.5,q.w*.42)*sat((ai.escapeUntil-m.time)/.45);
 // Aim against the lateral speed already carried into the takeoff.
 const sideways=b.vz*a.local.fx-b.vx*a.local.fz;
 if(lineUp)lane=q.w*flyway.lane-clamp(sideways*.65,-2.8,2.8);
 const narrowing=q.w<6&&q.w+1<a.local.w;
 if(b.surface==='ice'&&q.line===MAIN_LINE&&(narrowing||master&&a.local.w<6))
  lane-=clamp(sideways*.33,-2.4,2.4);
 lane=deviceLine(a,q,lane);
 lane=rampApproach(a,q,lane,lead);
 // Commit before the ramp. The look-ahead point leaves the gap before
 // the rear wheels do, so release the line using actual vehicle position.
 for(const jump of r.flights)if(s>jump.ramp-112&&s<jump.end+20){
  const fly=!a.relocations&&a.slot%3===1&&b.speed>25;
  if(s<jump.ramp-54)ai.jumpLane=fly;
  // If traffic or a slide spoiled the approach, the through lane is still
  // available. Never cut across the hole after passing the takeoff.
  if(ai.jumpLane&&s>=jump.ramp-24&&s<jump.ramp-14&&
   a.local.side+sideways*(jump.ramp-s)/Math.max(15,b.speed)<jump.lane-3.8)ai.jumpLane=false;
  const target=ai.jumpLane?jump.lane:-q.w*(a.slot%2?.22:.48);
  lane=lerp(lane,target,smooth01((s-jump.ramp+112)/31));
 }
 lane=q.kind==='alley'?clamp(lane,-.36,.36):clamp(lane,-q.w*(legend?.86:.75),q.w*(legend?.86:.75));
 const iceFork=branch?.surface==='ice'&&!branch.lift;
 // Brake before a narrow ice channel splits. The car still carries the
 // previous turn's lateral velocity across the mouth.
 if(iceFork&&s<branch.start+62)lane=clamp(lane,-.95,.95);
 const wanted=Math.atan2(q.x-q.fz*lane-b.x,b.z-q.z-q.fx*lane),err=wrap(wanted-b.yaw);
 const crossing=(alley||narrowStreet)&&s<branch.start+32;
 // On ice check the whole car against the approaching road edge before
 // spending nitro. A small heading error can hide a large lateral drift.
 const slidingWide=b.surface==='ice'&&Math.abs(a.local.side+sideways*.36)>q.w-a.model.halfWidth;
 const precision=q.w<4||a.offTime>.05||crossing||slidingWide||ridge&&Math.abs(a.local.side+sideways*.35)>Math.min(q.w,a.local.w)-2.4*a.model.width;
 const plan=aceApproach(a,line,lead);
 if(easy)plan.limit*=.76;
 else if(advanced&&!precision&&!narrowStreet&&b.surface!=='ice')plan.limit*=master?1.05:1.025;
 if(r.landOnly&&q.grade<-.045&&Math.abs(racing.curve)>.013){
  // A steep descent keeps accelerating through the apex even off throttle.
  plan.limit=Math.min(plan.limit,plan.close.speed,Math.sqrt(racing.speed**2+2*10*lead));
 }
 if(alley||ridge||narrowStreet){
  // The safe racing-line speed includes the braking distance to the next corner.
  const scale=alley?.92:narrowStreet?1.04:.99;
  plan.limit=Math.min(plan.limit,plan.close.speed*scale,Math.sqrt((racing.speed*scale)**2+2*15*lead));
  if(crossing)plan.limit=Math.min(plan.limit,Math.sqrt((alley?20:31)**2+2*19*Math.max(0,branch.start-s-5)));
 }
 ai.input=usePlan?legendControls(a,m,q,racing,plan,err,followLimit,precision,lineUp,blind):
  ai.ace||master&&ai.level==='pro'?aceControls(a,m,q,racing,plan,err,followLimit,precision,lineUp,blind):
  clubControls(a,m,q,racing,plan,err,followLimit,precision,lineUp,blind);
 manageDrift(a,m,q,racing,plan,err,followLimit,precision,lineUp,timing);
 if(easy||advanced)paceDriver(a,m,plan,err,followLimit,precision,lineUp,blind);
 // The landing leads straight into a downhill bend. Once the jump is
 // covered, leave the remaining nitro for the exit.
 if(lineUp&&b.flight&&s>flyway.lip&&b.speed>55)ai.input.boost=false;
 // In a narrow downhill lane an earlier nitro pad still pushes the car
 // beyond the sight line. Reserve some grip for the blind apex.
 if(!b.flight&&!b.reverse){
  const cmd=ai.input;
  if(r.summit&&q.w<4.1&&q.grade<-.065){
   const excess=b.speed-(32+2*q.w);
   if(excess>0){
    cmd.boost=cmd.drift=false;
    cmd.brake=Math.max(cmd.brake||0,clamp(excess/9,.16,.9));
   }
  }
  // Do not launch broadside out of a water hairpin. A compulsory jump
  // has its own speed and line constraints, so leave those alone.
  if(r.coastal&&b.surface==='water'&&b.speed>24){
   for(const f of r.world.ramps){
    const distance=f.s-s;
    if(distance<0||distance>43||f.jump||Math.abs(wrap(b.travel-f.yaw))<.29)continue;
    cmd.boost=false;
    cmd.brake=Math.max(cmd.brake||0,clamp((b.speed-25)/11,.15,.76));
   }
  }
  if(iceFork&&s<branch.start+56){
   const safe=Math.sqrt(34**2+2*14*Math.max(0,branch.start-s-4));
   cmd.boost=false;
   if(b.speed>safe){
    cmd.drift=false;
    cmd.brake=Math.max(cmd.brake||0,sat((b.speed-safe)/6));
    cmd.gas=0;
   }
  }
 }
 if(r.district&&!b.flight&&!b.reverse&&!alley&&!narrowStreet&&!precision&&!easy&&!ai.queued&&!ai.obstacleAhead&&blind<.32&&followLimit>b.speed+2&&m.time>1.5){
  // Read through a broad city corner. Chasing the near lane offset
  // changes the target too abruptly at short left-right transitions.
  const exit=lookAhead(r,s,8+b.speed*(ai.ace?.57:.625),line);
  const angle=wrap(Math.atan2(exit.x-b.x,b.z-exit.z)-b.yaw);
  const key=ai.input,limit=ai.ace?.35:.40;
  key.steer=clamp(angle*2.52-b.omega*.21,-1,1);
  key.drift=Math.abs(angle)>limit;
  key.gas=1;key.brake=0;
  key.boost=Math.abs(angle)<.18&&(a.nitroOn||a.energy>=nitroIgnition);
 }
 if(r.district&&!b.flight){
  // Predict the body edge a quarter second ahead, including sideslip.
  // A nudge at a fork may otherwise send the car into the end of a house.
  const n=a.local,sideSpeed=b.vz*n.fx-b.vx*n.fz;
  const danger=Math.abs(n.side+.24*sideSpeed)>n.w-a.model.halfWidth&&n.side*sideSpeed>0;
  if(danger&&b.speed>18){
   ai.input.boost=ai.input.drift=false;
   ai.input.brake=Math.max(ai.input.brake||0,.62);
   ai.input.gas=.1;
  }
 }
 if(b.driveBlend!==b.driveTarget){
  ai.input.drift=false;
  if(!b.reverse&&!b.flight&&!ai.input.brake&&Math.abs(err)<.55&&followLimit>b.speed+1&&a.energy>.10&&a.turbo<.05)ai.input.boost=true;
 }
 if(m.rule.id==='drift'&&m.deadline-m.time<.42)ai.input.drift=false;
 if(!a.nitroOn&&a.energy<nitroIgnition)ai.input.boost=false;
 // Visibility affects all driving tiers, including the planned racing line.
 if(blind>.12&&!b.reverse&&!b.flight){
  const cmd=ai.input,limit=lerp(52,advanced?22:18,Math.sqrt(blind));
  if(blind>.34)cmd.boost=false;
  if(b.speed>limit){
   cmd.drift=false;cmd.boost=false;cmd.gas=0;
   cmd.brake=Math.max(cmd.brake||0,Math.min(.74,(b.speed-limit)*.065));
  }
 }
 if(blind<.42&&a.item&&m.time>=ai.itemAt&&m.time>=a.nextItemAt){
  const straight=!ai.input.brake&&!b.reverse&&!b.flight&&Math.abs(err)<.48&&plan.exit>b.speed-4;
  if(tacticalItem(a,ai.senses.contest,straight,ai.input.boost,plan.exit>b.speed-1.5)&&useItem(m,a)){
   ai.itemAt=m.time+Math.max(itemSwapDuration,timing.scan);
  }
 }
 return ai.input;
}
