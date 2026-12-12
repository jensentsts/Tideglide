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
 const hit=Math.min(1,fraction(shifted)),limit=hit<1?Math.max(0,hit-.06/length):1;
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
function shot(r,b,phase,t,dt,w,h,cs,g,intro=1,outro=0){
 const menu=phase==='menu',isGrid=menu||phase==='countdown',narrow=w/h<1.15,q=r.at(g.progress,g.line);
 if(isGrid&&q.h<.35){
  const water=seaAt(b.x,b.z,t,r.id);
  b={...b,y:water.h-waterline(g.vehicle),yaw:q.yaw,travel:q.yaw,pitch:Math.atan(water.dx*q.fx+water.dz*q.fz)*.85,roll:Math.atan(-water.dx*q.fz+water.dz*q.fx)*.7};
 }
 const u=menu?0:phase==='countdown'?smooth01(intro):1;
 const pull=phase==='finish'||phase==='result'?smooth01(outro/2.0):0;
 const baseYaw=b.speed>2&&!b.reverse?turn(b.travel,b.yaw,lerp(.72,.43,b.slide||0)):b.yaw;
 if(!cs.ready)Object.assign(cs,{ready:true,yaw:baseYaw,ax:b.x,az:b.z,level:b.y,bank:0,sway:0,surge:0,heave:0,fov:53,clear:1,lastEye:null,lastPivot:null,shoulder:0,lift:0,bend:0});
 const speed=sat(b.speed/38),yawGoal=baseYaw+clamp(b.omega||0,-1.65,1.65)*.105;
 cs.yaw=turn(cs.yaw,yawGoal,ease(10.3,dt));
 cs.ax=lerp(cs.ax,b.x+(b.vx||0)*.077,ease(11,dt));cs.az=lerp(cs.az,b.z+(b.vz||0)*.077,ease(11,dt));
 cs.level=lerp(cs.level,b.y,ease(3.4,dt));
 cs.sway=lerp(cs.sway,clamp(-b.sideAccel/40,-1,1)*.68,ease(4.6,dt));
 cs.surge=lerp(cs.surge,clamp(b.forwardAccel/20,-1,1)*.85,ease(4.1,dt));
 cs.heave=lerp(cs.heave,clamp(-b.vy*.055,-.13,.13)+b.slam*.09,ease(4.8,dt));
 cs.bank=lerp(cs.bank,clamp(-b.sideAccel*.00068,-.026,.026),ease(3.5,dt));
 const onset=phase==='race'?Math.exp(-Math.max(0,t-g.boostAt)*6.4)*(g.kickScale??1):0,fxMotion=g.reduced?.30:1;
 cs.fov=lerp(cs.fov,53+5.6*speed+(9.0*b.jet+3.8*onset)*fxMotion,ease(b.jet>.3||onset>.25?16:5,dt));
 const f=[Math.sin(cs.yaw),0,-Math.cos(cs.yaw)],rt=[-f[2],0,f[0]];
 const arc=(1-u)*(2.25+.085*Math.sin(t*.16))-.93*pull;
 const modelScale=Math.max(1,.54*g.model.width+.46*g.model.length);
 const showroomDistance=(narrow?Math.max(10.2,7.5*h/w):Math.max(8.9,16*h/w))*modelScale;
 const distance=lerp(showroomDistance,9.25+.67*speed+(.75*b.jet+.51*onset)*fxMotion+1.25*(1-b.land)*b.slide+cs.surge*.77,u)+pull*1.75;
 const kick=g.impact||0,p=[cs.ax,0,cs.az];
 let eye=add(add(p,mul(f,-distance*Math.cos(arc)-kick*.27)),mul(rt,distance*Math.sin(arc)+u*cs.sway+(g.impactSide||0)*kick*.12));
 const deck=b.flight?b.y-.40:b.land>.5?b.floor:Math.max(b.y-.8,0);
 eye[1]=lerp(narrow?4.4:3.45,3.40+.34*speed+.70*(1-b.land)*b.slide+cs.heave-(.20*b.jet+.18*onset)*fxMotion,u)+cs.level*.44+deck*.56+pull*1.25+kick*.11;
 const viewSide=unit(cross(unit(sub([b.x,.8,b.z],eye)),[0,1,0]));
 const heroAim=add([b.x,deck+(narrow?-.64:1.50),b.z],mul(viewSide,narrow?.14:-Math.min(2.35,1.23*w/h)));
 const next=lookAhead(r,g.progress,12+11*speed,g.line),nearBend=lookAhead(r,g.progress,6+4*speed,g.line);
 const heading=turn(nearBend.yaw,next.yaw,.58);
 cs.bend=lerp(cs.bend,clamp(wrap(heading-cs.yaw),-.87,.87),ease(6.6,dt));
 const anticipation=cs.bend;
 const aim=add(add([b.x,1.01+cs.level*.41+deck*.59+(next.grade||0)*3+pull*.12,b.z],mul(f,6.65-pull*5.5)),mul(rt,(anticipation*1.5+b.steer*.59)*(1-pull)));
 const look=heroAim.map((v,i)=>lerp(v,aim[i],u)),pivot=[b.x,b.y+1.25,b.z];
 eye=placeRaceCamera(r,b,g,pivot,eye,rt,dt,cs);
 const fov=lerp(narrow?55:46,cs.fov+(narrow?6:0)-pull*3,u)+5.5*(1-cs.clear);
 return {cam:cameraView(eye,look,fov,w,h,cs.bank*u*(1-pull)),boat:b};
}
