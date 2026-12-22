// Stations are on open stretches of the main waterway. Keep the new sites
// after the old mechanisms and before the supply rows, which avoid hazards.
const extraWhirls=[
 [[2200,.42],[4370,-.37]],[[2770,-.38]],[[3420,-.32],[5550,.36]],
 [[2370,-.41]],[[6240,-.34]],[[3130,.38]],[[1430,-.40]],[[7310,.35]]
];
// Old stations on the approach to a jump or above a submerged deck cannot
// host a working funnel. Keep the feature order, change only its station.
const openWaterWhirls={3:[4150,.36],5:[4450,-.38],6:[7350,.40],7:[135,-.37]};
function makeFeatures(r){
 const features=[];
 const whirlSite=([s,lane])=>place('vortex',r.station?.(s)??s,lane);
 function place(kind,s,lane,line=MAIN_LINE){
  let q=r.at(s,line);
  if(kind==='vortex')for(let i=0;i<90&&q.h>-.4;i++){s=mod(s+7,r.length);q=r.at(s,line);}
  const side=lane*q.w,id=features.length;
  const site={...q,terrain:q.kind,kind,id,s,x:q.x-q.fz*side,z:q.z+q.fx*side,h:Math.max(.05,q.h+q.bank*side),lane:side,phase:id*1.271+r.id*.83};
  if(kind==='ramp'&&r.revision>=9&&r.tour.rampYawDegrees){
   // Aim the cargo ramp into the bend. Rotate the road slope into its
   // new frame as well, so both corners of the lip meet the tarmac.
   const angle=(r.tour.rampYawDegrees[features.filter(f=>f.kind==='ramp').length]||0)*Math.PI/180;
   site.yaw+=angle;site.fx=Math.sin(site.yaw);site.fz=-Math.cos(site.yaw);
   site.grade=q.grade*Math.cos(angle)+q.bank*Math.sin(angle);
   site.bank=q.bank*Math.cos(angle)-q.grade*Math.sin(angle);
  }
  if(kind==='vortex'&&r.revision>=8){
   // The inshore shoulder always runs with the course. Oscillation stops
   // short of the centre line so the safe side does not swap on approach.
   site.orbit={id:r.id,spin:Math.sign(side)||1,amplitude:Math.min(5.1,Math.abs(side)*.67),
    rate:.73+.08*Math.cos(site.phase),scale:clamp((q.w-1.2)/12,.46,1)};
  }
  features.push(site);
 }
 for(const [kind,fraction,lane] of r.features){
  const move=r.design.featureMoves?.[kind],site=kind==='vortex'&&r.revision>=8&&openWaterWhirls[r.id];
  // Put the first basalt boom on the wide uphill apron, outside the
  // blind turn. A driver lining up the apex can see the moving arm.
  const apron=r.id===7&&r.revision>=11&&kind==='boom'&&lane<0?32:0;
  // Keep the post-hairpin jump out of the racing line. A driver must
  // climb the outer shoulder on purpose to accept the long landing.
  const outer=r.id===3&&r.revision>=11&&kind==='ramp'&&fraction>.5;
  if(site)whirlSite(site);else place(kind,(move?.[0]??fraction)*r.length+apron,outer?.65:move?.[1]??lane);
 }

 for(const jump of r.flights){
  const ramp=features.find(f=>f.kind==='ramp'&&Math.abs(f.s-jump.ramp)<.1);
  if(!ramp)continue;
  // Lane width can vary along a straight. Anchor the ramp to the opening.
  const p=r.at(jump.ramp);ramp.lane=jump.lane;
  ramp.x=p.x-p.fz*jump.lane;ramp.z=p.z+p.fx*jump.lane;
  ramp.h=p.h+p.bank*jump.lane;ramp.jump=jump;
 }
 const water=q=>q.kind==='water'&&q.h<-.6,ice=q=>q.kind==='ice'&&q.h>.65,dry=q=>q.kind!=='water'&&q.h>.55;
 function onSurface(kind,fraction,lane,accept,cushion=38){
  for(let step=0;step<Math.ceil(r.length/7);step++){
   const delta=Math.ceil(step/2)*7*(step%2?1:-1),s=mod(fraction*r.length+delta,r.length);
   if(Math.min(s,r.length-s)<35||!accept(r.at(s))||!accept(r.at(s-9))||!accept(r.at(s+9)))continue;
   if(features.some(f=>f.line===MAIN_LINE&&Math.abs(trackDelta(f.s,s,r))<cushion))continue;
   place(kind,s,lane);return;
  }
 }
 const waterRuns=r.landOnly||r.district?[]:r.id<3?[.08,.24,.41,.56,.71,.91]:[.059,.38,.66,.88];
 waterRuns.forEach((u,i)=>onSurface('current',u,i%2?.27:-.30,water));
 if(r.id===6){
  for(const [kind,u,lane] of [['floe',.11,.12],['floe',.39,-.18],['floe',.78,.14],['blueIce',.23,-.15],['powder',.31,.27],['blueIce',.57,.16],['powder',.68,-.29],['blueIce',.85,-.18]])onSurface(kind,u,lane,kind==='floe'?water:ice);
 }
 if(r.id===4&&r.tour){
  // The salt flats offer a shorter dry line with sand and a swinging boom.
  const entry=Math.round(r.topology.branches[0].start);
  onSurface('sandbed',(entry+268)/r.length,-.26,dry);
 }
 if(r.id===4||r.id===8)for(const [i,u] of [.18,.42,.71,.85].entries())onSurface('sandbed',u,i%2?.30:-.26,
  q=>dry(q)&&!(r.id===8&&r.tour&&r.gorges.some(([a,b])=>q.s>a-15&&q.s<b+15)));
 if(r.id===4&&r.tour)place('boom',Math.round(r.topology.branches[0].start)+469,-.43);
 if(r.frozen)for(const [i,u] of [.17,.32,.54,.69,.80].entries())onSurface(i%2?'powder':'blueIce',u,i%2?.43:-.40,ice);
 if(r.id===7)for(const [i,u] of [.12,.28,.51,.78,.89].entries())onSurface('vent',u,i%2?.32:-.31,dry);
 if(r.revision>=8)for(const site of extraWhirls[r.id]||[])whirlSite(site);
 const rows=Math.max(8,Math.round(r.length/225));
 for(let i=0;i<rows;i++){
  const initial=(i+.5)*r.length/rows;
  for(let sideStep=0;sideStep<26;sideStep++){
   const s=mod(initial+Math.ceil(sideStep/2)*5*(sideStep%2?1:-1),r.length);
   if(Math.min(s,r.length-s)<30||r.flights.some(f=>Math.abs(f.upper-s)<70)||features.some(f=>Math.abs(trackDelta(f.s,s,r))<18))continue;
   if(r.tour?.devices?.some(d=>Math.abs(s-d.s)<14||d.kind==='yard'&&yardRows.some(([off])=>Math.abs(s-d.at-off)<10)))continue;
   const shift=(i%3-1)*.08;place('box',s,shift-.32);place('box',s,shift+.32);break;
  }
 }
 for(const b of r.topology.branches){
  const role=forkStrategy(b);place('box',lerp(b.start,b.end,.56),.10,b.id);
  if(b.option){
   // Each route has its own reason to take it. Avoid a chain of free boosts.
   const at=(kind,u,lane=0)=>{place(kind,b.stationAtMetres(b.length*u),lane,b.id);return features.at(-1);};
   if(b.option==='outside'){
    for(const u of (b.id==='terrace'?[.25,.70]:[.35]))at('pad',u).express=true;
   }else if(b.option==='ridge'){
    at('pad',.4).supply=true;
   }else if(b.option==='flow'){
    // In the creek the two slipways occupy the ends. Put the currents
    // in the wet bends where a hull can actually catch them under power.
    if(b.surface==='creek'){
     for(const u of [.42,.64])at('current',u).creek=true;
    }else for(const u of [.29,.73])at('current',u);
   }
   continue;
  }
  if(b.id==='inlet' ||b.surface==='creek')for(const u of [.12,.31,.51,.70,.88]){place('current',lerp(b.start,b.end,u),0,b.id);features.at(-1).tailwater=true;}
  if(role==='express'){
   for(let d=52;d<b.length-23;d+=91){place('pad',b.stationAtMetres(d),0,b.id);features.at(-1).express=true;}
  }else if(role==='supply'){for(const u of [.22,.68]){place('pad',lerp(b.start,b.end,u),0,b.id);features.at(-1).supply=true;}}
 }
 if(r.id===8){
  for(const [type,s] of [['pad',flyway.landing+18],['box',flyway.landing+49]]){
   place(type,s,flyway.lane);const f=features.at(-1);f.h=ridgeSurface(f.x,f.z).h+flywayProfile(s).h;f.upper=true;
  }
 }
 // Hand-picked stations inside the main bends, clear of ramps and junctions.
 // Append them after the other objects so their ids and timing stay deterministic.
 for(const s of r.design.chargeBends||[]){
  const turn=Math.sign(wrap(r.at(s+22).yaw-r.at(s-22).yaw));
  const w=r.at(s).w;
  if(r.revision>=8&&w<3.25)continue;
  place('apex',s,turn*(r.revision>=8?Math.min(.45,1-3.24/w):.45));
 }
 return features;
}
function floeLane(f,t){return Math.sin(t*.36+f.phase)*Math.min(6.8,f.w*.35);}
function whirlPass(f,seaTime,distance,speed){
 const crossing=whirlAt(f,seaTime+Math.max(0,distance)/Math.max(10,speed));
 return crossing.lane-crossing.spin*crossing.radius*.79;
}
function pullWhirl(a,f,dt){
 const b=a.b;
 if(b.flight||b.surface!=='water')return;
 const v=whirlAt(f,a.seaTime),x=b.x-v.x,z=b.z-v.z,d=Math.hypot(x,z),r=d/v.radius;
 if(r>=1)return;
 const len=Math.max(d,1.4),rx=x/len,rz=z/len,tx=-rz*v.spin,tz=rx*v.spin;
 const speed=Math.hypot(b.vx,b.vz),along=b.vx*tx+b.vz*tz;
 const rim=smooth01((r-.54)/.14)*(1-smooth01((r-.85)/.15));
 // Let the outer current add speed only to a hull already travelling
 // with it. A head-on crossing never receives a free launch.
 const carry=rim*smooth01((along-3)/10)*smooth01((along/Math.max(1,speed)-.37)/.52);
 const scale=clamp(11/v.radius,.94,1.55);
 if(carry>.01&&!b.reverse){
  const gain=carry*scale*(32+27*v.power)*sat((a.model.water*1.48-speed)/7)*dt;
  // Most energy follows the hull. Keep the sideways tug small on the exit.
  b.vx+=lerp(tx,b.vx/speed,.68)*gain;b.vz+=lerp(tz,b.vz/speed,.68)*gain;
  if(carry>.44){a.currentUntil=Math.max(a.currentUntil,a.seaTime+.64);showSurface(a,'借流');}
 }
 const core=1-smooth01((r-.24)/.44),flow=1-smooth01((r-.46)/.43);
 if(flow>0){
  // A slow hull must still be able to leave from rest. Turning against
  // the spin restores rudder authority before the engine winds back up.
  const counter=sat(-v.spin*b.steer),jet=a.boosting?1:sat(b.jet);
  const grip=(.085+.915*smooth01((speed-5)/14))*(1-.93*jet);
  const drag=Math.exp(-core*dt*scale*(1.2+2.24*v.power)*grip*(1-.83*counter));
  const pull=flow*(18+23*v.power)*grip*(1-.81*counter),spin=flow*(15+21*v.power)*grip*(1-.78*counter);
  b.vx=b.vx*drag+dt*(tx*spin-rx*pull);b.vz=b.vz*drag+dt*(tz*spin-rz*pull);
  b.omega+=dt*v.spin*core*grip*(9+14*v.power)*(1-.95*counter);
  if(core>.18)showSurface(a,jet>.65||counter>.55?'脱离':'涡心');
 }
 b.speed=Math.hypot(b.vx,b.vz);
 if(b.speed>.10){b.travel=Math.atan2(b.vx,-b.vz);b.slip=wrap(motionHeading(b)-b.travel);}
}
function ventPower(f,t){const phase=mod(t+f.phase,5.8);return smooth01((phase-2.5)/.60)*(1-smooth01((phase-4.9)/.65));}
function featuresNear(r,s){const bins=r.world.featureBins;return bins[Math.floor(mod(s,r.length)*bins.length/r.length)];}
const trackDelta=(a,b,r)=>mod(a-b+r.length/2,r.length)-r.length/2;
function featureCoords(f,x,z){const dx=x-f.x,dz=z-f.z;return {along:dx*f.fx+dz*f.fz,side:-dx*f.fz+dz*f.fx};}
function featurePoint(f,along,side,y){
 return [f.x+f.fx*along-f.fz*side,Math.max(.05,f.h+f.grade*along+f.bank*side)+y,f.z+f.fz*along+f.fx*side];
}
// The lock operator holds the current opening for all racers. Ease back to the
// regular cycle after release, keeping both the position and velocity continuous.
const lockHold=2.6,lockRelease=2.2;
function lockBlend(f,t,m){
 const call=m?.lockSignal;
 if(call?.id!==f.id||t<call.start||t>=call.start+lockHold+lockRelease)return 1;
 return smooth01((t-call.start-lockHold)/lockRelease);
}
// The opening has to travel across the carriageway even on a narrow
// lock. The same two dimensions place the moving posts and their hitboxes.
function lockGap(f){return f.lanes?clamp(f.w*.4,3.6,5.7):5.7;}
function lockTravel(f){return Math.max(0,f.w-lockGap(f)-.9);}
function lockCenter(f,t,m){
 const p=Math.sin(t*.78+f.phase)*lockTravel(f),u=lockBlend(f,t,m);
 return u===1?p:lerp(m.lockSignal.side,p,u);
}
function lockVelocity(f,t,m){
 if(lockBlend(f,t,m)===1)return .78*lockTravel(f)*Math.cos(t*.78+f.phase);
 return (lockCenter(f,t+.002,m)-lockCenter(f,t,m))/.002;
}
function upcomingLock(a){
 if(!a.mechanisms||a.offTime||a.b.reverse||a.done)return null;
 return featuresNear(a.r,a.progress).find(f=>{
  if(f.kind!=='lock'||f.line!==a.line||a.lockLaps?.get(f.id)===a.laps)return false;
  const d=trackDelta(f.s,a.progress,a.r);
  return d>4&&d<90;
 });
}
function callLock(a){
 const f=upcomingLock(a);if(!f)return false;
 const m=a.meet;
 (a.lockLaps??=new Map()).set(f.id,a.laps);
 m.lockSignal={id:f.id,start:m.time,side:lockCenter(f,m.time,m)};
 a.lastEvent='闸口已固定';a.eventAt=a.t;
 return true;
}
const rampRun=16,rampRise=3.05;
