function botLine(a,lead){
 const {r,ai}=a;if(a.line!==MAIN_LINE)return a.line;
 for(const b of r.topology.branches){
  if(a.progress<b.start-lead-10||a.progress>b.start+Math.min(58,(b.end-b.start)*.25))continue;
  if(ai.fork!==b.id||ai.decisionLap!==a.laps){
   const timing=driverTiming[ai.level]??driverTiming.pro;
   const supply=forkStrategy(b)==='supply'?1.45*sat((.62-a.energy)/.48):0;
   ai.fork=b.id;ai.decisionLap=a.laps;ai.takeFork=aceForkTime(a,b)+supply>timing.forkMargin;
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
 const blind=Math.max(a.flash,a.fog),s=a.progress,legend=ai.level==='legend',timing=driverTiming[ai.level]??driverTiming.pro;
 ai.next=m.time+timing.reaction+.12*blind;
 const escape=unstickDriver(a,m,timing);
 if(escape){ai.input=escape;return escape;}
 const openRoad=r.landOnly&&b.land>.65;
 ai.urgent=raceUrgency(a,m);
 const baseLead=legend?6.5+b.speed*(b.surface==='ice'?.43:lerp(.54,openRoad?.42:.30,b.land)):ai.ace?5.7+b.speed*(b.surface==='ice'?.50:lerp(.47,.40,b.land)):7+b.speed*(b.surface==='ice'?.57:.47),line=botLine(a,baseLead+24);
 const branch=r.topology.lines.get(line),alley=branch?.surface==='alley',ridge=branch?.lift&&r.frozen;
 const lead=alley?Math.min(baseLead,5+b.speed*.30):baseLead,q=lookAhead(r,s,lead,line);
 const usePlan=legend||ai.ace&&(b.land<.46||r.landOnly);
 if(usePlan&&(!ai.racePlan||m.time>=ai.racePlan.until||ai.racePlan.line!==line||ai.racePlan.item!==a.item||ai.racePlan.hazards!==m.fields.length+m.clouds.length))planLegend(a,m,line);
 const racing=readLine(r,q);
 const inside=ai.ace&&(!legend||r.district)&&q.w>6?.32*sat((Math.abs(racing.curve)-.002)/.012):0;
 let lane=lerp(racing.lane,Math.sign(racing.curve)*Math.max(0,q.w-2.4),inside)+(ai.ace?0:ai.lane*.12);
 const width=q.w*(openRoad?.60:.44);lane=aimForFeatures(a,m,q,clamp(lane,-width,width),lead);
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
 const lineUp=r.id===8&&s>flyway.start-45&&s<flyway.end&&(legend?b.highLane||a.turbo>.55:a.slot%2||b.highLane);
 if(ai.ace&&q.line===MAIN_LINE)for(const rock of r.world.apexRocks){
  const distance=trackDelta(rock.s,s,r);
  if(distance< -4||distance>lead+38)continue;
  const side=Math.sign(rock.side),clear=rock.radius+2.6*a.model.width+2.4,weight=smooth01((lead+38-distance)/20);
  lane-=side*Math.max(0,side*(lane-rock.side)+clear)*weight;
 }
 if(m.time<ai.escapeUntil&&q.kind!=='alley')lane+=ai.escapeSide*Math.min(4.5,q.w*.42)*sat((ai.escapeUntil-m.time)/.45);
 if(lineUp)lane=q.w*flyway.lane;
 lane=q.kind==='alley'?clamp(lane,-.36,.36):clamp(lane,-q.w*(legend?.86:.75),q.w*(legend?.86:.75));
 const wanted=Math.atan2(q.x-q.fz*lane-b.x,b.z-q.z-q.fx*lane),err=wrap(wanted-b.yaw);
 const crossing=alley&&s<branch.start+32;
 const precision=q.w<4||a.offTime>.05||crossing||ridge&&Math.abs(a.local.side+(b.vz*a.local.fx-b.vx*a.local.fz)*.35)>Math.min(q.w,a.local.w)-2.4*a.model.width;
 const plan=aceApproach(a,line,lead);
 if(alley||ridge){
  // The safe racing-line speed includes the braking distance to the next corner.
  const scale=alley?.92:.99;
  plan.limit=Math.min(plan.limit,plan.close.speed*scale,Math.sqrt((racing.speed*scale)**2+2*15*lead));
  if(crossing)plan.limit=Math.min(plan.limit,Math.sqrt(20**2+2*19*Math.max(0,branch.start-s-5)));
 }
 ai.input=usePlan?legendControls(a,m,q,racing,plan,err,followLimit,precision,lineUp,blind):
  ai.ace?aceControls(a,m,q,racing,plan,err,followLimit,precision,lineUp,blind):
  clubControls(a,m,q,racing,plan,err,followLimit,precision,lineUp,blind);
 manageDrift(a,m,q,racing,plan,err,followLimit,precision,lineUp,timing);
 if(b.driveBlend!==b.driveTarget){
  ai.input.drift=false;
  if(!b.reverse&&!b.flight&&!ai.input.brake&&Math.abs(err)<.55&&followLimit>b.speed+1&&a.energy>.10&&a.turbo<.05)ai.input.boost=true;
 }
 if(m.rule.id==='drift'&&m.deadline-m.time<.42)ai.input.drift=false;
 if(a.item&&m.time>=ai.itemAt&&m.time>=a.nextItemAt){
  const straight=!ai.input.brake&&!b.reverse&&!b.flight&&Math.abs(err)<.48&&plan.exit>b.speed-4;
  if(tacticalItem(a,ai.senses.contest,straight,ai.input.boost,plan.exit>b.speed-1.5)&&useItem(m,a)){
   ai.itemAt=m.time+Math.max(itemSwapDuration,timing.scan);
  }
 }
 return ai.input;
}
