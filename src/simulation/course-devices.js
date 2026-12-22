const deviceCycle=7.4;
const deviceNames={fan:'风机',jet:'水闸',kicker:'弹板',crane:'吊机',yard:'货场',tide:'换流泵',spray:'分水阀',snow:'造雪机'};
const switchHalf=3.12,shoeRun=13,shoeRise=2.55,shoeHalf=3.48;
function gustStrength(d,t){return .7+.3*Math.sin(t*2.3+d.s);}
function devicePower(m,d,t){
 const age=t-(m?.signals?.get(d.s)?.start??-Infinity);
 return smooth01(Math.min(age/.3,(deviceCycle-age)/.8));
}
function crossedStripe(a,q,lane,half,minSpeed){
 const b=a.b;
 if(b.vx*q.fx+b.vz*q.fz<minSpeed||Math.abs(b.y-Math.max(0,q.h+q.bank*a.local.side))>2.4)return false;
 const from=featureCoords(q,a.prev.x,a.prev.z),to=featureCoords(q,b.x,b.z);
 return from.along<=0&&to.along>=0&&to.along>from.along&&
  Math.abs(lerp(from.side,to.side,-from.along/(to.along-from.along))-lane)<=half;
}
function switchWidth(d){return d.side?Math.min(switchHalf,Math.abs(d.lane)*.67):switchHalf;}
// No random timer. Only a forward crossing of the coloured pad starts a
// cycle. The switch belongs to the race, so another car can use the opening.
function crossSwitches(m,a){
 const n=a.local,b=a.b;
 if(!a.mechanisms||a.line!==MAIN_LINE||a.offTime||b.flight||b.reverse||b.tumbling||
   a.seaTime<a.respawnUntil||!n||b.contact<.6)return;
 for(const d of m.r.tour.devices){
  if(Math.abs(n.s-d.s)>5||
    m.time-(m.signals.get(d.s)?.start??-Infinity)<deviceCycle)continue;
  const q=m.r.at(d.s);
  // On the outside of a bend the projected station can jump at a
  // segment seam. Intersect the swept motion with the painted line.
  if(!crossedStripe(a,q,d.lane,switchWidth(d),1))continue;
  m.signals.set(d.s,{s:d.s,start:m.time,owner:a.slot});
 }
}
// Pressure is measured in the course frame, not the vehicle frame. A jet
// always flows downstream, even if a driver turns around or slides across it.
function flowDrive(a,dt){
 const b=a.b,m=a.meet,n=a.local;
 if(!n||n.remote!==undefined||!a.mechanisms||!m||b.flight||b.tumbling||a.line!==MAIN_LINE||a.offTime)return 0;
 for(const d of a.r.tour.devices){
  if(n.s<d.at||n.s>d.end)continue;
  if(d.side)return valveDrive(a,d,dt);
  if(d.kind!=='jet'&&d.kind!=='fan')continue;
  const water=d.kind==='jet';
  if(water!==(b.surface==='water'))continue;
  const power=devicePower(m,d,m.time),edge=smooth01(Math.min(n.s-d.at,d.end-n.s)/8);
  const reach=smooth01(((water?5.9:6.8)-Math.abs(n.side-d.lane))/1.65);
  const push=power*edge*reach,forward=n.fx*b.vx+n.fz*b.vz;
  const gust=water?0:gustStrength(d,a.seaTime)*edge;
  const cross=-Math.sign(d.lane)*(1-power)*gust*17.5*smooth01(b.speed/8);
  const headroom=(water?20:17)*push;
  const target=(water?a.model.water:a.model.land)*(1+.69*b.jet)+headroom;
  const force=(water?25:21)*push*sat((target-forward)/6);
  const impulse=dt/Math.sqrt(a.model.mass);
  b.vx+=(n.fx*force-n.fz*cross)*impulse;b.vz+=(n.fz*force+n.fx*cross)*impulse;
  if(!water)b.omega+=cross*dt*.086;
  if(push>.2)showSurface(a,water?'激流':'顺风',.18);
  else if(Math.abs(cross)>3)showSurface(a,'侧风',.18);
  return headroom;
 }
 return 0;
}
function rideKicker(a,n){
 const b=a.b,m=a.meet,prior=b.onShoe;b.onShoe=0;
 if(!m||b.flight||b.reverse||n.line!==MAIN_LINE||b.surface==='water')return;
 for(const d of a.r.tour.devices){
  if(d.kind!=='kicker'||Math.abs(n.side-d.lane)>shoeHalf||n.s<d.at-shoeRun||n.s>d.at+2)continue;
  const speed=n.fx*b.vx+n.fz*b.vz,power=devicePower(m,d,m.time);
  if(power<.02||speed<=0)continue;
  const atToe=n.s<=d.at-shoeRun+1.6;
  if(prior!==d.s&&!atToe)continue;
  if(n.s>d.at){
   if(prior===d.s&&speed>10&&power>.28){
    b.flight=true;b.vy=speed*n.grade+Math.min(6.12,(speed*.145+1.56)*power);
    if(d.bed==='void')b.jump=a.r.viaduct;
    b.pitchRate+=.15;
   }
   return;
  }
  b.onShoe=d.s;b.surface='ramp';
  const slope=shoeRise*power/shoeRun;
  b.floor+=(n.s-d.at+shoeRun)*slope;b.floorX+=n.fx*slope;b.floorZ+=n.fz*slope;
 }
}
// Opposed hoists lift the first load before lowering the other. A driver
// already underneath gets clearance until the whole hull has passed.
function cargoLift(m,d,sign,t){
 const age=t-(m?.signals?.get(d.s)?.start??-Infinity),positive=sign===Math.sign(d.lane);
 const rise=positive?smooth01(Math.min(age/.84,(deviceCycle-age)/.93)):
  1-smooth01(Math.min((age-.94)/.97,(deviceCycle-1.14-age)/.86));
 return .22+rise*7.15;
}
function cargoClearance(m,d,sign){
 const lift=cargoLift(m,d,sign,m.time);
 if(lift>=3.6)return lift;
 for(const other of m.racers){
  if(other.done||other.line!==MAIN_LINE||Math.abs(other.progress-d.at)>4.0)continue;
  if((other.local?.side??0)*sign>1.55&&!other.b.flight)return 3.6;
 }
 return lift;
}
function cargoContact(m,a,d){
 const b=a.b,q=m.r.at(d.at),{side,along}=featureCoords(q,b.x,b.z),sign=Math.sign(side)||1;
 const inward=2.42-a.model.halfWidth;
 if(Math.abs(side)<inward||Math.abs(side)>q.w+1.6||Math.abs(along)>5.05||
  b.y+1.4<q.h+q.bank*side+cargoClearance(m,d,sign)||b.y>q.h+4.2)return;
 if(a.shield>0){shieldImpact(a,b.x,b.z,true);a.cool.set('cargo',m.time+.7);}
 if((a.cool.get('cargo')??0)>m.time)return;
 const end=Math.sign(along)||-1,normal=-(b.vx*q.fx+b.vz*q.fz)*end;
 if(normal<=0)return;
 const rx=-q.fz*sign,rz=q.fx*sign;
 // Rubber fenders deflect the car into the opening instead of pinning it.
 const push=Math.max(0,b.vx*rx+b.vz*rz+Math.min(10,normal*.46+3));
 b.vx+=q.fx*end*normal*1.13-rx*push;b.vz+=q.fz*end*normal*1.13-rz*push;
 b.speed=Math.hypot(b.vx,b.vz);b.travel=Math.atan2(b.vx,-b.vz);
 contactFeedback(a,b.x+q.fx*2,b.z+q.fz*2,q.fx*end,q.fz*end,normal);
}
// The freight yard is one short slalom on dry ground. The two fixed
// stacks frame the moving loads. Folding the bollards clears a fast line.
const yardRows=[
 [0,1,'stack'],[21,1,'posts'],[48,-1,'slide'],[74,-1,'posts'],
 [102,1,'slide'],[128,1,'posts'],[152,-1,'stack'],[173,-1,'posts']
];
function yardLayout(m,d,row,time){
 const [offset,side,type]=row,s=d.at+offset,q=m.r.at(s);
 const power=devicePower(m,d,time),edge=drivingWidth(q);
 const inner=type==='slide'?lerp(-1.25+1.65*Math.sin(time*1.63+offset),edge-2.5,power):
  type==='posts'?-1.08:2.44;
 const age=time-(m.signals.get(-s)?.start??-Infinity);
 const folded=age<0?0:smooth01(Math.min(age/.10,(1.95-age)/.65));
 return {s,q,inner,edge,side,type,height:type==='posts'?.04+1.65*(1-Math.max(folded,power)):type==='slide'?.8+power*4.5:0};
}
function yardLane(a,d,q,time){
 if(q.s<d.s+3)return d.lane;
 const power=devicePower(a.meet,d,time);
 let target=0;
 for(const [offset,side,kind] of yardRows){
  const metres=d.at+offset-q.s;
  const clearance=kind==='stack'?1.55:kind==='slide'?5.9:4.5;
  const weight=smooth01((42-Math.abs(metres))/36);
  target-=weight*side*clearance*(kind==='stack'?1:1-power);
 }
 return clamp(target,-q.w*.64,q.w*.64);
}
function passYard(m,a,d){
 const b=a.b;
 if(b.flight||b.tumbling||a.seaTime<a.respawnUntil)return;
 for(const row of yardRows){
  const s=d.at+row[0];
  if(Math.abs(s-a.progress)>6)continue;
  const {q,inner,edge,side,type,height}=yardLayout(m,d,row,m.time);
  if(type==='posts'&&height<.38||type==='slide'&&height>2.3)continue;
  const p=featureCoords(q,b.x,b.z),x=side*p.side;
  const post=type==='posts',reach=post?2.12:3.87,overlap=x+a.model.halfWidth-inner;
  if(Math.abs(p.along)>reach||overlap<=0||x>edge+.8||(a.cool.get(s)??0)>m.time)continue;
  // A linked row of breakaway posts stays down for the following cars.
  if(post){m.signals.set(-s,{s:-s,start:m.time,owner:a.slot});a.cool.set(s,m.time+.3);}
  if(a.shield>0){shieldImpact(a,b.x,b.z,true);a.cool.set(s,m.time+.86);return;}
  const rx=q.fz*side,rz=-q.fx*side,end=Math.sign(p.along)||-1;
  const moving=-end*(b.vx*q.fx+b.vz*q.fz);
  if(post){
   b.vx*=.67;b.vz*=.67;
   contactFeedback(a,b.x+q.fx*1.9,b.z+q.fz*1.9,rx,rz,Math.abs(moving)*.33);
  }else{
   // Keep the hull outside the box even while the driver holds the gas.
   // Resolve a graze on the short side separately from a frontal impact.
   const frontal=reach-Math.abs(p.along)<overlap;
   const nx=frontal?q.fx*end:rx,nz=frontal?q.fz*end:rz;
   const depth=frontal?reach-Math.abs(p.along):overlap;
   b.x+=nx*(depth+.008);b.z+=nz*(depth+.008);
   const normal=-(nx*b.vx+nz*b.vz);
   if(normal<=0)return;
   const kick=frontal?Math.max(0,Math.min(11,normal*.38+1.5)-b.vx*rx-b.vz*rz):0;
   b.vx+=nx*normal*1.13+rx*kick;b.vz+=nz*normal*1.13+rz*kick;
   if(normal>1.8)contactFeedback(a,b.x-nx*1.9,b.z-nz*1.9,nx,nz,normal);
   if(normal>13)rollImpact(a,b.x-nx*2,b.y+.52,b.z-nz*2,nx*normal+rx*kick,0,nz*normal+rz*kick);
  }
  b.speed=Math.hypot(b.vx,b.vz);b.travel=Math.atan2(b.vx,-b.vz);
 }
}
function deviceContacts(m,a,dt){
 if(!a.mechanisms)return;
 const relay=m.r.relaySite;
 if(a.line!==MAIN_LINE){
  if(relay?.b.id===a.line)passRelay(m,a,relay);
  return;
 }
 crossSwitches(m,a);
 for(const d of m.r.tour.devices){
  if(d.kind==='crane'&&Math.abs(a.progress-d.at)<7)cargoContact(m,a,d);
  if(d.kind==='yard'&&a.progress>d.at-6&&a.progress<d.end+6)passYard(m,a,d);
  if(d.kind!=='kicker'||a.b.flight||Math.abs(a.progress-d.at-29)>9||
    Math.abs(a.local.side-d.lane)>shoeHalf+.4||d.bed==='blueIce'||d.bed==='vent'||d.bed==='void')continue;
  const drag=Math.exp(-dt*.97),b=a.b;
  b.vx*=drag;b.vz*=drag;b.speed*=drag;
  if(d.bed==='powder')a.powderUntil=a.seaTime+.22;
  else a.gravelUntil=a.seaTime+.22;
  showSurface(a,d.bed==='powder'?'积雪':a.r.landOnly?'碎石':'沙地');
 }
}
function deviceLine(a,q,lane){
 const m=a.meet;
 if(!m||!a.mechanisms)return lane;
 if(q.line!==MAIN_LINE)return a.r.relaySite?.b.id===q.line?relayAim(a.r.relaySite,q,lane):lane;
 for(const d of a.r.tour?.devices||[]){
  if(a.progress<d.s-78||a.progress>d.end+8)continue;
  const active=devicePower(m,d,m.time)>.15;
  const tryIt=(a.slot+a.laps)%3!==0;
  let aim=d.lane;
  if(d.side){
   const eta=m.time+Math.max(0,q.s-a.progress)/Math.max(12,a.b.speed);
   // Experienced crews set the favourable flow on the inside of the
   // coming bend. A late change of lane for a live switch is too risky.
   const corner=wrap(a.r.at(d.at+15).yaw-a.r.at(d.s).yaw);
   const hit=a.ai.level==='rookie'||Math.abs(corner)<.16?tryIt:Math.sign(corner)===d.side;
   if(a.progress>d.s||active)aim=valveLane(d,q,devicePower(m,d,eta));
   else if(!hit)aim=-d.lane;
   if(a.progress>d.s-32)a.ai.obstacleAhead=true;
   return lerp(lane,aim,smooth01(Math.min((a.progress-d.s+78)/40,(d.end+9-a.progress)/25)));
  }
  if(d.bed==='void'){
   // Choose a lane on the approach. Joining another car's launch late
   // sends both cars sideways through the opening, especially in a pack.
   const s=a.progress,b=a.b,slot=(a.slot+a.laps)%3;
   if(s>d.s-43)a.ai.obstacleAhead=true;
   const lateral=a.local.fx*b.vz-a.local.fz*b.vx;
   if(s<d.s)a.ai.pineLeap=slot===1&&b.speed>24;
   else if(s<d.at-28){
    const lip=m.time+(d.at-s)/Math.max(15,b.speed);
    if(devicePower(m,d,lip)<.6||a.local.side<2||b.speed<24)a.ai.pineLeap=false;
   }
   const through=slot===0?-lanePitch:-.3;
   const target=a.ai.pineLeap?d.lane-clamp(lateral*.19,-1.1,1.1):through;
   return lerp(lane,target,smooth01(Math.min((s-d.s+73)/42,(d.end+8-s)/20)));
  }
  if(d.kind==='yard')return yardLane(a,d,q,m.time+Math.max(0,q.s-a.progress)/Math.max(12,a.b.speed));
  if(d.kind==='crane'&&a.progress>d.s-2){
   const eta=m.time+Math.max(0,d.at-a.progress)/Math.max(10,a.b.speed);
   aim=cargoLift(m,d,1,eta)>cargoLift(m,d,-1,eta)?6.3:-6.3;
  }else if(!tryIt&&!active||d.kind==='kicker'&&a.progress>d.s+2&&!active&&a.progress>d.at-26){
   aim=-.48*d.lane;
  }
  const w=smooth01(Math.min((a.progress-d.s+78)/40,(d.end+8-a.progress)/29));
  return lerp(lane,aim,w);
 }
 return lane;
}
