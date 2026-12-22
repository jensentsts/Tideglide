// Work in physical metres on both lines. A fork is chosen for the time this vehicle can save.
function aceForkTime(a,b){
 const r=a.r,cache=r.aceForkTimes??=new Map(),key=a.vehicle+'-'+b.id;
 if(cache.has(key))return cache.get(key);
 const speedOn=(line,length)=>{
  const count=Math.ceil(length/10),ds=length/count,id=line?b.id:MAIN_LINE;
  const pads=r.world.features.filter(f=>f.line===id&&(f.kind==='pad'||f.tailwater)&&f.s>=b.start-75&&f.s<=b.end);
  const boosts=pads.map(f=>({at:line?b.metresAt(f.s):f.s-b.start,type:f.tailwater?'flow':f.express?'express':f.supply?'supply':'pad'}));
  let time=0;
  for(let i=0;i<count;i++){
   const d=(i+.5)*ds,q=line?b.at(b.stationAtMetres(d)):r.at(b.start+d);
   const guide=readLine(r,q),top=q.kind==='water'?a.model.water:a.model.land;
   let speed=top*1.15;
   for(const f of boosts){
    const age=(d-f.at)/(top*1.42);
    if(age<0||age>({flow:3.4,express:3.2,supply:2.3,pad:1.25})[f.type])continue;
    speed=Math.max(speed,top*({flow:1.47,express:1.78,supply:1.49,pad:1.46})[f.type]);
   }
   time+=ds/Math.max(9,Math.min(speed,guide.speed*1.18));
  }
  return time;
 };
 const gain=speedOn(false,b.end-b.start)-speedOn(true,b.length);
 cache.set(key,gain);return gain;
}
// An optional ramp is only useful if the car can straighten out before
// the next bend. Once airborne neither braking nor drift can make that turn.
function rampApproach(a,q,lane,lead){
 const {r,b}=a;
 if(!a.mechanisms||b.flight||b.rampId>=0||q.line!==MAIN_LINE)return lane;
 for(const f of r.world.ramps){
  const d=trackDelta(f.s,a.progress,r);
  if(f.line!==q.line||d< -rampRun/2||d>lead+56||r.flights.some(j=>Math.abs(j.ramp-f.s)<2))continue;
  // A nitro exit can still arrive before the lip. Use its plausible speed
  // throughout the approach so a brief coast never cancels the avoidance.
  const v=Math.max(b.speed,1.5*lerp(a.model.water,a.model.land,b.land));
  const rise=v*rampRise/rampRun;
  const range=v*(rise+Math.sqrt(rise*rise+2*9.81*rampRise))/9.81;
  const landing=r.at(f.s+rampRun*.5+range+v*.42);
  const miss=Math.abs((landing.z-f.z)*f.fx-(landing.x-f.x)*f.fz);
  if(miss<landing.w*.58&&Math.abs(wrap(landing.yaw-f.yaw))<.32)continue;
  const side=Math.sign(f.lane),clearance=Math.min(side*lane,Math.abs(f.lane)-7.6);
  a.ai.obstacleAhead=true;
  return lerp(lane,side*clearance,smooth01((lead+56-d)/34));
 }
 return lane;
}
function aceApproach(a,line,lead){
 const b=a.b,r=a.r,s=a.progress,close=readLine(r,lookAhead(r,s,1,line));
 // Beyond the braking point a slow apex no longer caps the speed at the current station.
 const grip=b.surface==='ice'?.75:1,authority=(1+.76*(a.model.steer-1));
 let limit=Infinity,exit=Infinity,apex=0;
 for(const d of [0,lead*.68,lead+7,lead+27,lead+53]){
  const row=d?readLine(r,lookAhead(r,s,d,line)):close,k=Math.abs(row.curve);
  const corner=Math.min(75,Math.sqrt((104+19*a.model.grip)*grip/Math.max(.001,k)),(1.72*authority)/Math.max(.001,k));
  limit=Math.min(limit,Math.sqrt(corner*corner+2*20*grip*Math.max(0,d-4)));
  if(d>lead){exit=Math.min(exit,corner);if(Math.abs(row.curve)>Math.abs(apex))apex=row.curve;}
 }
 return {limit,exit,apex,close};
}
function aceControls(a,m,q,guide,plan,err,following,precision,lineUp,blind){
 const b=a.b,ai=a.ai,now=m.time,limit=Math.min(following,plan.limit),score=m.rule.id==='drift';
 const side=Math.sign(guide.curve),bend=Math.abs(guide.curve),counter=plan.apex*guide.curve<0&&bend>.003;
 let drift=!!ai.input.drift;
 if(drift&&(precision||b.speed<13||Math.abs(b.slip)>.79||a.bank>(score?.22:.12)||
    (ai.driftSide!==side||bend<.0032))){
  drift=false;ai.release=now+.12;
 }else if(!drift&&!precision&&b.speed>15&&now>=(ai.release||0)&&a.miniTimer<.12&&
    (bend>(score?.0037:.0065)||Math.abs(err)>.48)&&Math.abs(err)<1.04){
  drift=true;ai.driftSide=side;
 }
 const excess=b.speed-limit;
 const brake=precision&&Math.abs(err)>.84?.53:Math.abs(err)>1.12?.50:excess>2.4?clamp((excess-1)/12,0,.87):0;
 const modelCap=b.land>.55?a.model.land:a.model.water,heading=Math.abs(err);
 const room=!precision&&heading<.65&&!brake&&limit>b.speed-1.0&&!b.flight;
 // Short bursts exploit the real spool-up; coast at overspeed and save charge for corner exits.
 const pulse=now>(ai.pulseEnd||0)+.18&&b.speed<modelCap*(a.energy>.60?1.50:1.44);
 if(room&&blind<.5&&(pulse||ai.urgent)&&a.energy>=(a.nitroOn?.04:nitroIgnition)&&a.miniTimer<.12&&a.turbo<.04){
  ai.pulseEnd=now+Math.min(a.energy/.32-.13,b.speed<modelCap*1.15?.76:.54);
 }
 const boost=!brake&&blind<.52&&a.energy>.012&&
  (lineUp&&a.progress<flyway.landing||room&&now<(ai.pulseEnd||0));
 const slip=clamp(b.slip,-.68,.68);
 const steer=clamp(err*(precision?3.1:2.9)+slip*(b.surface==='ice'?.65:.38)+
  clamp(guide.curve*b.speed*.30,-.42,.42)-b.omega*(counter?.12:.16)+Math.sin(now*3+a.slot)*blind*.35,-1,1);
 return {gas:brake>.2?.34:1-.16*blind,steer,brake,drift:drift&&!brake,boost,sensitivity:1.17};
}
