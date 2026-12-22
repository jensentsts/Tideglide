// Times are seconds; distances and closing speeds are in course metres and metres per second.
const driverTiming={
 rookie:{reaction:.12,scan:.38,stalled:1.25,forkMargin:.85,charge:.705,bank:.083,carve:.66,pause:1.05},
 pro:{reaction:.073,scan:.26,stalled:1.02,forkMargin:.32,charge:.775,bank:.095,carve:.74,pause:.63},
 ace:{reaction:.048,scan:.19,stalled:.88,forkMargin:.08,charge:.81,bank:.105,carve:.81,pause:.38},
 legend:{reaction:.044,scan:.14,stalled:.78,forkMargin:0,charge:.83,bank:.092,carve:.85,pause:.24}
};
function raceUrgency(a,m){
 if(a.goalLaps===a.laps+1&&a.r.length-a.lapDistance<110)return true;
 if(m.rule.id==='knockout'){
  if(m.nextCut-m.time>4)return false;
  const position=distanceScore(a);
  for(const o of m.racers)if(o!==a&&!o.done&&distanceScore(o)<position-32)return false;
  return true;
 }
 return Number.isFinite(m.deadline)&&m.deadline-m.time<4;
}
function raceTraffic(a,m,q,lane,contest){
 const b=a.b,ai=a.ai,axis=a.local??q,rx=-axis.fz,rz=axis.fx,side=axis.side??0;
 const width=Math.max(0,q.w-1.6*a.model.width);
 if(m.time<1.05&&a.laps===0&&a.lapDistance<12)return {lane,limit:Infinity};
 if(contest.intent==='defend'&&q.w>6&&contest.eta>.50){
  const inside=Math.sign(readLine(a.r,q).curve)||Math.sign(contest.side-side);
  lane=clamp(lane+inside*Math.min(1.8,q.w*.13),-width,width);
 }
 let lead=null,gap=Infinity,leadSide=0;
 for(const o of m.racers){
  if(o===a||o.done||Math.abs(b.y-o.b.y)>2.8)continue;
  const dx=o.b.x-b.x,dz=o.b.z-b.z,d=dx*axis.fx+dz*axis.fz;
  if(d<1||d>Math.min(38,14+Math.max(0,b.speed-o.b.speed)*1.45)||d>=gap)continue;
  const t=clamp(d/Math.max(10,b.speed),0,.55);
  const at=side+dx*rx+dz*rz+(o.b.vx*rx+o.b.vz*rz)*t;
  if(Math.abs(at-lerp(side,lane,.48))>1.6*(a.model.width+o.model.width))continue;
  lead=o;gap=d;leadSide=at;
 }
 let limit=Infinity;
 if(lead){
  const aligned=Math.abs(wrap(b.yaw-lead.b.yaw))<.24&&Math.abs(wrap(b.yaw-axis.yaw))<.23;
  const ram=b.jet>.58&&b.speed>lead.b.speed+4&&gap<12&&aligned&&lead.shield<=0&&
   lead.seaTime>=lead.respawnUntil&&m.time>=lead.bumpUntil&&q.w>7.5&&Math.abs(leadSide-side)<1.25&&Math.abs(leadSide)<q.w*.54;
  if(ram){ai.passUntil=0;return {lane:leadSide,limit:Infinity};}
  const clearance=1.53*(a.model.width+lead.model.width)+.55;
  const eta=clamp((gap-3)/Math.max(6,b.speed-lead.b.speed),.12,.72);
  const option=sign=>{
   const at=clamp(leadSide+sign*clearance,-width,width);
   if((at-leadSide)*sign<clearance-.28)return Infinity;
   // Check the whole move across a lane, including a faster car arriving from behind.
   for(const o of m.racers){
    if(o===a||o===lead||o.done||Math.abs(o.b.y-b.y)>2.8)continue;
    const dx=o.b.x-b.x,dz=o.b.z-b.z,along=dx*axis.fx+dz*axis.fz,otherSide=side+dx*rx+dz*rz;
    const dv=(o.b.vx-b.vx)*axis.fx+(o.b.vz-b.vz)*axis.fz;
    for(const t of [.25,.65,1]){
     if(Math.abs(along+dv*t*eta)>5.3+(a.model.length+o.model.length)*.55)continue;
     const across=otherSide+(o.b.vx*rx+o.b.vz*rz)*t*eta;
     const separation=across-lerp(side,at,t),initial=otherSide-side;
     const opening=separation*initial>0&&Math.abs(separation)>Math.abs(initial)+.1;
     if(!opening&&Math.abs(separation)<1.35*(a.model.width+o.model.width)+.33)return Infinity;
    }
   }
   const keep=ai.passSlot===lead.slot&&m.time<ai.passUntil&&sign===ai.passSide?2.2:0;
   return .55*Math.abs(at-side)+.45*Math.abs(at-lane)-keep;
  };
  const single=q.kind==='alley'||width<3.3,left=single?Infinity:option(-1),right=single?Infinity:option(1);
  if(left===Infinity&&right===Infinity){
   ai.passUntil=0;
   limit=Math.max(0,lead.b.speed+(gap-6.5)*1.45);
  }else{
   ai.passSide=left<right?-1:1;ai.passSlot=lead.slot;ai.passUntil=m.time+.48;
   ai.passLane=clamp(leadSide+ai.passSide*clearance,-width,width);
  }
 }
 if(m.time<(ai.passUntil??0)&&q.kind!=='alley')lane=ai.passLane;
 return {lane,limit};
}

function unstickDriver(a,m,timing){
 const ai=a.ai,b=a.b,now=m.time;
 if(b.flight||a.seaTime<a.respawnUntil){
  ai.escape=null;ai.probe=null;return null;
 }
 const probe=ai.probe??={at:now,station:a.progress,stalled:0,tries:0};
 const escape=ai.escape;
 if(escape){
  const moved=Math.hypot(b.x-escape.x,b.z-escape.z);
  if(moved<escape.distance&&now<escape.until&&rearIsClear(a,m)){
   return {gas:0,reverse:1,steer:-escape.turn};
  }
  ai.escape=null;ai.escapeUntil=now+1.55;ai.escapeSide=escape.turn;
  ai.racePlan=null;ai.senses=null;ai.passUntil=0;ai.fork=null;ai.pulseEnd=0;
  probe.at=now;probe.station=a.progress;probe.stalled=0;
  return null;
 }
 if(now-probe.at<.36)return null;
 const elapsed=now-probe.at,gain=trackDelta(a.progress,probe.station,a.r);
 probe.at=now;probe.station=a.progress;
 if(gain>3){probe.tries=0;probe.stalled=0;return null;}
 // A missed alley entrance can put the nose against a shop front. Back
 // out while there is still room on the five-second return clock.
 const stranded=a.offTime>.32&&b.speed<2.5&&!b.reverse&&now>(ai.escapeUntil??0)-.7;
 const trying=stranded||ai.input.gas>.24&&!(ai.queued&&b.speed<2.5);
 if(now<2||now<(ai.escapeUntil??0)&&!stranded||!trying||b.speed>5||gain>1){
  probe.stalled=0;return null;
 }
 probe.stalled+=elapsed;
 if(probe.stalled<(stranded?.28:timing.stalled))return null;
 if(probe.tries>=2){recover(a);ai.probe=null;ai.racePlan=null;ai.senses=null;ai.passUntil=0;return null;}
 if(!rearIsClear(a,m)){
  if(probe.stalled>3.4&&recover(a)){ai.probe=null;ai.racePlan=null;ai.senses=null;ai.passUntil=0;}
  return null;
 }
 const q=lookAhead(a.r,a.progress,12,a.line),err=wrap(Math.atan2(q.x-b.x,b.z-q.z)-b.yaw);
 const side=a.local?.side??0;
 const hit=a.seaTime-a.lastImpact<2.2&&a.hitSpot;
 const impactSide=hit?(hit.x-b.x)*Math.cos(b.yaw)+(hit.z-b.z)*Math.sin(b.yaw):0;
 const turn=Math.abs(err)>.32?Math.sign(err):Math.abs(impactSide)>.35?-Math.sign(impactSide):side>0?-1:1;
 probe.tries++;ai.escape={x:b.x,z:b.z,distance:3.8+.75*probe.tries,until:now+1.65,turn};
 return {gas:0,reverse:1,steer:-turn};
}
function rearIsClear(a,m){
 const b=a.b,fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 for(const o of m.racers){
  if(o===a||o.done||Math.abs(o.b.y-b.y)>2.8)continue;
  const dx=o.b.x-b.x,dz=o.b.z-b.z,along=dx*fx+dz*fz;
  if(along<0&&along> -7.2&&Math.abs(dz*fx-dx*fz)<1.40*(a.model.width+o.model.width))return false;
 }
 return true;
}

function clubControls(a,m,q,guide,plan,err,follow,precision,lineUp,blind){
 const ai=a.ai,b=a.b,rookie=ai.level==='rookie',now=m.time,ice=b.surface==='ice';
 const bend=Math.abs(guide.curve),turn=Math.sign(guide.curve),angle=Math.abs(err),score=m.rule.id==='drift';
 const limit=Math.min(follow,plan.limit*(rookie?.87:.96)),exit=plan.exit;
 const brake=b.speed<5?0:angle>(precision?.86:1.1)?.49:b.speed>limit+2.2?clamp((b.speed-limit-1)/14,0,.86):0;
 let drift=!!ai.input.drift;
 if(drift){
  if(precision||brake||b.speed<14||ai.driftSide!==turn||bend<.0034||angle>.93||Math.abs(b.slip)>(rookie?.65:.81)||a.bank>(score?.23:rookie?.16:.105)){
   drift=false;ai.release=now+(rookie?.28:.15);
  }
 }else if(!precision&&!brake&&b.speed>(rookie?17:15)&&now>=(ai.release??0)&&a.miniTimer<.09&&
    bend>(score?.004:rookie?.008:.0061)&&angle<(rookie?.74:.9)){
  drift=true;ai.driftSide=turn;
 }
 const top=lerp(a.model.water,a.model.land,b.land),finish=ai.urgent;
 const straight=angle<(rookie?.40:.59)&&!brake&&!precision&&!b.flight&&blind<.48;
 const room=straight&&limit>b.speed-1&&exit>Math.min(b.speed+(rookie?2:0),top*(rookie?1.12:1.23));
 const reserve=finish?.06:rookie?.41:.16;
 if(now>(ai.pulseEnd??0)+.24&&room&&!drift&&a.energy>=Math.max(reserve,nitroIgnition)&&a.miniTimer<.08&&a.turbo<.06&&b.speed<top*(rookie?1.29:1.45)){
  ai.pulseEnd=now+Math.min(a.energy/.32-.07,rookie?.62:.93);
 }
 const boost=!brake&&blind<.50&&a.energy>.012&&(lineUp&&a.progress<flyway.landing||
   room&&!drift&&a.miniTimer<.09&&a.turbo<.06&&now<(ai.pulseEnd??0));
 const steer=err*(precision?3.03:rookie?2.63:2.84)+clamp(b.slip,-.72,.72)*(ice?.73:.43)+
   clamp(guide.curve*b.speed*.28,-.38,.38)-b.omega*.16+Math.sin(now*3+a.slot)*blind*.39;
 return {gas:brake>.20?.36:(rookie?(b.speed>top*1.08?.62:.87):1)*(1-.15*blind),steer:clamp(steer,-1,1),brake,drift,boost};
}
