function cameraView(eye,aim,fov,w,h,bank=0){
 const f=unit(sub(aim,eye)),right=unit(cross(f,[0,1,0])),top=cross(right,f);
 const rt=add(mul(right,Math.cos(bank)),mul(top,Math.sin(bank))),u=cross(rt,f);
 const ty=Math.tan(fov*PI/360);return {eye,f,rt,u,tx:ty*w/h,ty,w,h};
}
function project(v,p){
 const d=sub(p,v.eye),z=dot3(d,v.f);
 return {x:(.5+.5*dot3(d,v.rt)/(v.tx*Math.max(.0001,z)))*v.w,y:(.5-.5*dot3(d,v.u)/(v.ty*Math.max(.0001,z)))*v.h,z};
}

function cameraClearance(world,start,end){
 if(!world)return 1;
 const dx=end[0]-start[0],dz=end[2]-start[2],dd=dx*dx+dz*dz;
 if(dd<.01)return 1;
 let fraction=1;
 for(const o of world.cameraSolids){
  const px=start[0]-o.x,pz=start[2]-o.z,t=-(px*dx+pz*dz)/dd,range=o.radius+.50;
  if(t<=0)continue;
  const dist=(px+t*dx)**2+(pz+t*dz)**2;
  if(dist>=range*range)continue;
  const entry=t-Math.sqrt((range*range-dist)/dd);
  if(entry<1&&lerp(start[1],end[1],sat(entry))<o.top+.7)fraction=Math.min(fraction,clamp(entry-.055,.24,1));
 }
 return fraction;
}
function placeRaceCamera(r,b,g,pivot,wanted,side,dt,state){
 const grid=typeof cameraIndex==='function'?cameraIndex(r.world):null;
 if(!r.landOnly&&b.land<.55)wanted[1]=Math.max(wanted[1],waterHeight(wanted[0],wanted[2],g.seaTime,r.id)+.56);
 const fraction=eye=>grid?grid.sweep(pivot,eye,.34).t:cameraClearance(r.world,pivot,eye);
 const base=fraction(wanted);
 let offset=0,lift=0;
 if(base<.81&&grid){
  let best=base;
  // Lower the boom under a lintel, or slide a shoulder around the inside of a turn.
  for(const [dx,dy] of [[0,-1.55],[1.65,-.55],[-1.65,-.55],[0,.85]]){
   const candidate=add(wanted,add(mul(side,dx),[0,dy,0]));
   const score=fraction(candidate)-.032*Math.abs(dx)-.020*Math.abs(dy)+(Math.sign(dx)===Math.sign(state.shoulder)?.035:0);
   if(score>best+.045){best=score;offset=dx;lift=dy;}
  }
 }
 state.shoulder=lerp(state.shoulder||0,offset,ease(base<.81?20:4,dt));
 state.lift=lerp(state.lift||0,lift,ease(base<.81?22:4,dt));
 const shifted=add(wanted,add(mul(side,state.shoulder),[0,state.lift,0]));
 const along=sub(shifted,pivot),length=Math.max(.01,Math.hypot(...along));
 const hit=state.shoulder===0&&state.lift===0?base:Math.min(1,fraction(shifted)),limit=hit<1?Math.max(0,hit-.06/length):1;
 state.clear=limit<state.clear?limit:lerp(state.clear,limit,ease(5,dt));
 let eye=add(pivot,mul(along,state.clear));
 if(grid&&state.lastEye&&state.lastPivot&&Math.hypot(...sub(state.lastPivot,pivot))<8){
  const reachable=cameraSlide(grid,state.lastEye,eye,.30);
  const visible=grid.sweep(pivot,reachable,.31).t;
  if(visible<1)eye=add(pivot,mul(sub(reachable,pivot),Math.max(0,visible-.008)));
  else eye=reachable;
 }
 state.lastEye=eye;state.lastPivot=pivot;return eye;
}
// Critically damped mounts reject rapid steering reversals without a
// frame-dependent delay or a recoil overshoot when the driver lets go.
function cameraMount(s,key,goal,omega,dt){
 const v=key+'Rate',x=(s[key]??0)-goal,rate=s[v]||0,m=rate+omega*x,f=Math.exp(-omega*dt);
 s[v]=(rate-omega*m*dt)*f;
 return s[key]=goal+(x+m*dt)*f;
}
function shot(r,b,phase,t,dt,w,h,cs,g,intro=1,outro=0){
 const menu=phase==='menu',isGrid=menu||phase==='countdown',narrow=w/h<1.15;
 const onTrip=g.excursion&&g.local?.remote!==undefined;
 const q=onTrip?g.local:r.at(g.progress,g.line);
 if(isGrid&&q.h<.35){
  const water=seaAt(b.x,b.z,t,r.id);
  b={...b,y:water.h-waterline(g.vehicle),yaw:q.yaw,travel:q.yaw,pitch:Math.atan(water.dx*q.fx+water.dz*q.fz)*.85,roll:Math.atan(-water.dx*q.fz+water.dz*q.fx)*.7};
 }
 const u=menu?0:phase==='countdown'?smooth01(intro):1;
 const pull=phase==='finish'||phase==='result'?smooth01(outro/2.0):0;
 const baseYaw=turn(b.yaw,b.travel,(!b.reverse?smooth01((b.speed-1.7)/6):0)*lerp(.28,.57,b.slide||0));
 if(!cs.ready)Object.assign(cs,{ready:true,yaw:baseYaw,ax:b.x,az:b.z,level:b.y,bank:0,sway:0,surge:0,heave:0,fov:53+5.6*sat(b.speed/38),clear:1,lastEye:null,lastPivot:null,shoulder:0,lift:0,bend:0,pan:0,panRate:0,lead:0,leadRate:0,grade:0,gradeRate:0,pullback:0,pullbackRate:0,fovRate:0,swayRate:0});
 const speed=sat(b.speed/38),rush=smooth01((b.speed-38)/33),fxMotion=g.reduced?.26:1;
 const rate=cameraMount(cs,'lead',clamp(b.omega||0,-1.65,1.65),14,dt);
 const yawGoal=baseYaw+rate*.084*fxMotion;
 const pan=cameraMount(cs,'pan',clamp(.55*(b.steer||0)+.45*rate,-1,1)*speed,13,dt);
 cs.yaw=turn(cs.yaw,yawGoal,ease(10.3,dt));
 cs.ax=lerp(cs.ax,b.x+(b.vx||0)*.077,ease(11,dt));cs.az=lerp(cs.az,b.z+(b.vz||0)*.077,ease(11,dt));
 cs.level=lerp(cs.level,b.y,ease(3.4,dt));
 cameraMount(cs,'sway',clamp(-b.sideAccel/40,-1,1)*.57*fxMotion,10.5,dt);
 cs.surge=lerp(cs.surge,clamp(b.forwardAccel/20,-1,1)*.85,ease(4.1,dt));
 cs.heave=lerp(cs.heave,clamp(-b.vy*.055,-.13,.13)+b.slam*.09,ease(4.8,dt));
 cs.bank=lerp(cs.bank,clamp(-b.sideAccel*.00068,-.026,.026)*fxMotion,ease(3.5,dt));
 // The physical thrust and the lens have separate time constants. The
 // surge is bounded, including a third drift kick under a turbo item.
 const turbo=g.boostSource===3,mini=!g.boosting,air=b.flight&&!mini;
 const onset=phase==='race'?Math.exp(-Math.max(0,t-g.boostAt)*4.5)*sat(b.jet*2):0;
 const action=turbo?1.37:air?1.14:mini?.46:g.boostSource===2?.76:1;
 const zoom=action*(6.2*b.jet+3.5*onset);
 const recoil=cameraMount(cs,'pullback',Math.min(1.92,action*(.81*b.jet+.72*onset)+.45*rush)*fxMotion,14,dt);
 const lens=53+5.6*speed+Math.min(14,zoom+3.9*rush)*fxMotion;
 cameraMount(cs,'fov',lens,lens>cs.fov?12:7.2,dt);
 const f=[Math.sin(cs.yaw),0,-Math.cos(cs.yaw)],rt=[-f[2],0,f[0]];
 const arc=(1-u)*(2.25+.085*Math.sin(t*.16))-.93*pull;
 const modelScale=Math.max(1,.54*g.model.width+.46*g.model.length);
 const showroomDistance=(narrow?Math.max(10.2,7.5*h/w):Math.max(8.9,16*h/w))*modelScale;
 const distance=lerp(showroomDistance,9.25+.67*speed+recoil+(1.25*(1-b.land)*b.slide+cs.surge*.77)*fxMotion,u)+pull*1.75;
 const kick=(g.impact||0)*fxMotion*1.48,p=[cs.ax,0,cs.az];
 const hit=g.hitSpot,age=hit?t-hit.t:Infinity;
 // Damped response in impact coordinates. Derive the displacement from
 // time, not frame count, so a replay seek gives the same kick.
 const impulse=age>=0&&age<.75?hit.strength*u*(g.reduced?.09:1)*(hit.scrape?.19:1):0;
 const sway=impulse?impulse*Math.exp(-age*6.8)*Math.sin(age*19):0;
 const plunge=sway?-(hit.nx*f[0]+hit.nz*f[2])*sway:0;
 const lateral=sway?-(hit.nx*rt[0]+hit.nz*rt[2])*sway:0;
 let eye=add(add(p,mul(f,-distance*Math.cos(arc)-kick*.27)),mul(rt,distance*Math.sin(arc)+u*cs.sway+(g.impactSide||0)*kick*.12));
 const deck=b.flight?b.y-.40:b.land>.5?b.floor:Math.max(b.y-.8,0);
 eye[1]=lerp(narrow?4.4:3.45,3.40+.34*speed+.70*(1-b.land)*b.slide+cs.heave-.21*recoil,u)+cs.level*.44+deck*.56+pull*1.25+kick*.11;
 // Lift the chase view while airborne so the near lip and landing marks
 // stay visible behind the car. Blend back after tyre contact.
 cs.jump=lerp(cs.jump??0,b.jump&&b.flight&&!b.missedDeck?1:0,ease(5,dt));
 if(cs.jump>.001){
  const rise=cs.jump*fxMotion;
  eye[1]+=3.3*rise;eye[0]-=f[0]*2.15*rise;eye[2]-=f[2]*2.15*rise;
 }
 const viewSide=unit(cross(unit(sub([b.x,.8,b.z],eye)),[0,1,0]));
 const heroAim=add([b.x,deck+(narrow?-.64:1.50),b.z],mul(viewSide,narrow?.14:-Math.min(2.35,1.23*w/h)));
 const next=onTrip?q:lookAhead(r,g.progress,12+11*speed,g.line),nearBend=onTrip?q:lookAhead(r,g.progress,6+4*speed,g.line);
 const heading=g.excursion?baseYaw:turn(nearBend.yaw,next.yaw,.58);
 // Gain a little height over the clefts and on steep downhill entries.
 // Keep the road centred and blend back before each tunnel portal.
 const summit=onTrip?q.remote===11:r.summit;
 if(summit&&u>0){
  const pass=onTrip?courses[11]:r;
  const span=pass.tour.bridges.reduce((v,[a,b])=>Math.max(v,smooth01(Math.min(q.s-a+87,b+65-q.s)/86)),0);
  const open=pass.tunnels.reduce((v,[a,b])=>Math.min(v,smooth01(Math.max(a-q.s,q.s-b)/68)),1);
  const lift=u*open*fxMotion*Math.max(1.95*span,1.22*smooth01(-q.grade/.17));
  eye[1]+=lift;eye[0]-=.47*lift*f[0];eye[2]-=.47*lift*f[2];
 }
 cs.bend=lerp(cs.bend,clamp(wrap(heading-cs.yaw),-.87,.87),ease(6.6,dt));
 const anticipation=cs.bend,grade=cameraMount(cs,'grade',clamp(next.grade||0,-.38,.38),12,dt);
 const aim=add(add([b.x,1.01+cs.level*.41+deck*.59+grade*3+pull*.12,b.z],mul(f,6.65-pull*5.5)),mul(rt,(anticipation*1.5+pan*.47*fxMotion)*(1-pull)));
 const look=heroAim.map((v,i)=>lerp(v,aim[i],u)),pivot=[b.x,b.y+1.25,b.z];
 eye[0]+=lateral*rt[0]*1.34+plunge*f[0]*1.62;
 eye[2]+=lateral*rt[2]*1.34+plunge*f[2]*1.62;
 eye[1]-=.39*sway;look[1]+=.31*sway;
 eye=placeRaceCamera(r,b,g,pivot,eye,rt,dt,cs);
 const fov=lerp(narrow?55:46,cs.fov+(narrow?6:0)-pull*3,u)+5.5*(1-cs.clear);
 return {cam:cameraView(eye,look,fov-2.65*plunge,w,h,cs.bank*u*(1-pull)+.086*lateral),boat:b};
}
