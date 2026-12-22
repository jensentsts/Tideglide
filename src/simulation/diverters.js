// A valve belongs to the course. The sign is the favourable side, shared
// by the two outside pumps, the racing line and the contact solver.
function valveDirection(d,s,power){
 const swap=d.weave?1-2*smooth01((s-d.at-16)/28):1;
 return d.side*(2*power-1)*swap;
}
function valveLane(d,q,power){
 return valveDirection(d,q.s,power)*Math.min(q.w*.54,6.5);
}
function valveDrive(a,d,dt){
 const {local:n,b,meet:m}=a,water=d.kind==='tide',snow=d.kind==='snow';
 if((b.surface==='water')!==water||b.reverse||b.contact<.5||a.seaTime<a.respawnUntil)return 0;
 const span=smooth01(Math.min(n.s-d.at,d.end-n.s)/6);
 const sign=valveDirection(d,n.s,devicePower(m,d,m.time));
 const lane=clamp(n.side/(n.w*.24),-1,1);
 const v=n.fx*b.vx+n.fz*b.vz,weight=1/Math.sqrt(a.model.mass);
 if(water){
  // Split the channel. A boat on the seam still has one float in the eddy.
  const rate=(sign*lane-.14)*span,thrust=Math.max(0,rate),drag=Math.max(0,-rate);
  const head=thrust*16,cap=a.model.water*(1+.69*b.jet)+head;
  const drive=thrust*24*sat((cap-v)/7)-drag*20*smooth01((v-6)/17)*(1-.68*b.jet);
  const side=span*Math.sin((n.s-d.at)*.14)*sign*(1+drag*10);
  b.vx+=dt*weight*(n.fx*drive-n.fz*side);b.vz+=dt*weight*(n.fz*drive+n.fx*side);
  if(Math.abs(rate)>.23)showSurface(a,rate>0?'顺流':'逆流',.15);
  return head;
 }
 // Each pair of cannons covers one half of the road. Cross the gap
 // between banks, or spend nitro to punch through the spray.
 const lobe=Math.max(0,1-Math.abs(mod(n.s-d.at,30)-15)/13);
 const load=span*(1-sign*lane)*.5*smooth01((v-3)/13)*(.18+.82*lobe)*(1-.61*b.jet);
 if(load<=.01||a.shield>0)return 0;
 const cross=sign*load*(snow?14:23)*weight,slow=load*(snow?19:14)*weight;
 b.vx-=dt*(n.fx*slow+n.fz*cross);b.vz-=dt*(n.fz*slow-n.fx*cross);
 b.omega+=dt*cross*.058;
 if(load>.17){
  if(snow){a.iceUntil=Math.max(a.iceUntil,a.seaTime+.42);a.powderUntil=a.seaTime+.24;}
  else a.wetUntil=a.seaTime+.32;
  a.fog=Math.max(a.fog,load*(snow?.49:.30));
  showSurface(a,snow?'吹雪':'湿滑',.24);
 }
 return 0;
}

// Two offset timing beams. A driver's first read is individual, while
// the second energises the exit for the pack. Keys also survive film seeks.
function branchRelay(r){
 if(r.revision<11||!r.relay)return;
 const b=r.topology.lines.get(r.relay);
 const gates=[.37,.68].map((fraction,i)=>{
  const u=b.length*fraction,q=b.at(b.stationAtMetres(u)),narrow=q.w<4;
  const turn=wrap(b.at(b.stationAtMetres(u+17)).yaw-b.at(b.stationAtMetres(u-17)).yaw);
  const side=Math.abs(turn)>.08?Math.sign(turn):i?-1:1;
  return {q,u,lane:side*(narrow?.44:q.w*.39),half:narrow?1.28:Math.min(2.35,q.w*.34)};
 });
 return {b,gates,window:Math.min(7.3,1.05+b.length*.31/27)};
}
function relayReady(m,relay,a){
 const sig=m?.signals.get('beam'+a.slot);
 return !!sig&&m.time-sig.start<relay.window&&sig.lap===a.laps&&sig.atSea>=a.respawnUntil;
}
function passRelay(m,a,relay){
 const b=a.b;
 if(a.offTime||b.flight||b.tumbling||b.reverse||b.contact<.6||a.seaTime<a.respawnUntil)return;
 for(const [i,{q,lane,half}] of relay.gates.entries()){
  if(Math.abs(a.local.s-q.s)>6||!crossedStripe(a,q,lane,half,12))continue;
  const key=i?'exit':'beam'+a.slot;
  if(!i&&relayReady(m,relay,a))continue;
  if(i){
   const charged=relayReady(m,relay,a),trail=m.time-(m.signals.get(key)?.start??-Infinity)<1.65;
   if((!charged&&!trail)||(a.cool.get('relay')??0)>m.time)continue;
   a.cool.set('relay',m.time+8);
   a.energy=sat(a.energy+(charged?.24:.08));
   if(a.seaTime>=a.nitroCutUntil){
    a.miniTimer=Math.max(a.miniTimer,charged?.73:.32);
    a.kickScale=charged?.78:.5;a.boostAt=a.seaTime;
   }
   showSurface(a,charged?'连锁':'借力',.48);
   if(!charged)continue;
  }
  m.signals.set(key,{s:key,start:m.time,owner:a.slot,lap:a.laps,atSea:a.seaTime});
 }
}
function relayAim(relay,q,lane){
 const u=relay.b.metresAt(q.s);
 for(const gate of relay.gates){
  const dist=u-gate.u;
  if(dist>=-43&&dist<=17)return lerp(lane,gate.lane,smooth01(Math.min((dist+43)/32,(17-dist)/19)));
 }
 return lane;
}
