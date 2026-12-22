function waterEffects(g,dt){
 const b=g.b,rand=g.sprayRandom,yaw=motionHeading(b),fx=Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
 const sp=sat((b.speed-2)/27),skid=sat(Math.abs(b.slip)/.47),surge=Math.max(sat((b.reverse?-b.forwardAccel:b.forwardAccel)/15),b.jet);
 const snap=b.jet*sat(1-(g.seaTime-g.boostAt)/.24);
 const viewer=g.meet?.viewSlot,full=viewer==null?!g.bot:g.slot===viewer,target=g.meet?.spectatorEye||g.meet?.racers[viewer??0]?.b;
 const wet=(1-b.land)*b.contact,near=full||target&&Math.hypot(b.x-target.x,b.z-target.z)<65;
 if(near&&!b.flight){
  const detail=full?1:.19;
  // Short bursts break off the moving crest. Keep the coarse drops low and
  // let the fine ones hang above them as the vehicle moves away.
  const slam=sat(b.slam||0),bow=sat(b.bowLoad??1);
  const burst=.95+.14*Math.sin(21*g.seaTime)+.11*Math.sin(43*g.seaTime);
  const sprayRate=full?1:detail+.075*surge;
  g.sprayDebt+=dt*sprayRate*wet*(sp*(433+254*skid+481*surge+224*slam)*burst*(.68+.32*bow)+snap*138);
  let portFlow,starboardFlow;
  while(g.sprayDebt>=1){
   g.sprayDebt--;
   const side=skid>.12&&rand()<.56*skid?-Math.sign(b.slip):rand()<.5?-1:1;
   const mist=rand()<.24+.043*skid+.052*slam,stern=rand()<.20+.11*surge;
   let x,y,z,vx,vy,vz;
   if(!stern){
    const flow=side<0?(portFlow??=bowFlow(b,g.model,side,g.seaTime)):(starboardFlow??=bowFlow(b,g.model,side,g.seaTime));
    if(!flow)continue;
    const u=.17+rand()*.44,s=bowSection(flow,u),lip=.24+.46*rand();
    x=s.x+s.dx*lip;z=s.z+s.dz*lip;
    y=waterHeight(x,z,g.seaTime,g.r.id)+pressureLift(b,g.model,x,z)+.024+s.height*(.24+.63*rand());
    const carry=(.65+.23*rand())*(1-.61*smooth01((u-.28)/.45));
    const out=side*(2.15+rand()*(2.63+2.64*flow.fan))*sp;
    const aft=1.2+rand()*1.9+u*3.7;
    vx=b.vx*carry+rx*out-fx*aft;vz=b.vz*carry+rz*out-fz*aft;
    vy=(.66+rand()**1.72*(2.64+flow.lift*3.5+1.32*slam))*sp;
   }else{
    const along=-2.12*g.model.length,d=side*g.model.width*(.43+.44*rand());
    x=b.x+fx*along+rx*d;z=b.z+fz*along+rz*d;
    y=waterHeight(x,z,g.seaTime,g.r.id)+.12;
    const out=side*(.8+rand()*3.1)*(1+surge*.56),aft=4.2+6.2*surge+rand()*3;
    vx=rx*out-fx*aft;vz=rz*out-fz*aft;
    vy=sp*(1.5+rand()**1.45*(2.6+2.6*surge));
   }
   const radius=mist?.073+.115*rand():stern?.011+.023*rand():.008+.017*rand()**1.6;
   drop(g,x,y,z,vx,vy,vz,radius*(.64+.36*sp),mist?.12+.16*rand():.16+.20*rand(),mist);
  }
  // Surface wash directly over the engaged stern screw, including from a standing start.
  const shaft=Math.abs(b.shaftRate||0)/38,immersed=wet*(1-b.driveBlend);
  g.propWashDebt+=dt*detail*immersed*shaft*(8+9*(1-sp));
  while(g.propWashDebt>=1){
   g.propWashDebt--;const forwardX=Math.sin(b.yaw),forwardZ=-Math.cos(b.yaw),side=(rand()-.5)*.72;
   const stern=2.23*g.model.length+.65+(rand()*.44),x=b.x-forwardX*stern-forwardZ*side,z=b.z-forwardZ*stern+forwardX*side;
   const direction=b.shaftRate<0?1:-1,flow=(2.1+3.7*shaft)*direction;
   drop(g,x,waterHeight(x,z,g.seaTime,g.r.id)+.025,z,b.vx*.14+forwardX*flow-forwardZ*side*2.1,.60+rand()*.90,b.vz*.14+forwardZ*flow+forwardX*side*2.1,.042+rand()*.035,.28+rand()*.18);
   if(rand()<.22)splashRing(g,x,z,.32+.31*shaft);
  }
  throwTireDebris(g,dt,detail,full);
 }
 let count=0;
 for(const p of g.spray){
  p.age+=dt;
  const drag=Math.exp(-dt*(p.mist?4.1:.59));
  p.vy=p.vy*drag-dt*(p.mist?3.4:9.81);p.vx*=drag;p.vz*=drag;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
  if(p.age>p.life)continue;
  if(p.vy<0&&p.y<waterHeight(p.x,p.z,g.seaTime,g.r.id)){if(full&&!p.mist&&p.phase>.979)splashRing(g,p.x,p.z,.28+p.r*2.8);continue;}
  g.spray[count++]=p;
 }
 g.spray.length=count;stepTireDebris(g,dt);
 while(g.ripples.length&&g.seaTime-g.ripples[0].t>1.25)g.ripples.shift();
 const interval=full?1/30:.072;g.foam+=dt;if(g.foam>=interval){g.foam%=interval;g.wake.push(wakeSample(b,g.seaTime,g.wetness,tireMaterial(g)));if(g.wake.length>(full?78:31))g.wake.shift();}
}
function wakeSample(b,t,wetTire=0,trackSurface=b.surface){
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 return {x:b.x,z:b.z,y:b.floor,yaw:b.yaw,reverse:b.reverse,travel:b.travel,accel:sat((b.reverse?-b.forwardAccel:b.forwardAccel)/16),slip:clamp(b.slip/.63,-1,1),jet:b.jet,slide:b.slide||0,speed:b.speed,wet:b.flight?0:b.contact*(1-b.land),land:b.land,surface:trackSurface,sideAccel:b.sideAccel||0,
  bodyY:b.y,pitch:b.pitch,roll:b.roll,nitroLoad:b.nitroLoad,vx:b.vx,vz:b.vz,vy:b.vy,flight:b.flight,
  grip:b.flight?0:b.contact,tireGrip:b.flight?0:b.contact*sat((Math.cos(b.roll)-.14)/.65)*smooth01(((b.driveBlend??b.land)-.60)/.37),tire:wetTire,brake:b.brake,grade:b.floorX*fx+b.floorZ*fz,bankSlope:-b.floorX*fz+b.floorZ*fx,t};
}
