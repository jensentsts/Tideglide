function waterEffects(g,dt){
 const b=g.b,rand=g.sprayRandom,yaw=motionHeading(b),fx=Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
 const sp=sat((b.speed-2)/27),skid=sat(Math.abs(b.slip)/.47),surge=Math.max(sat((b.reverse?-b.forwardAccel:b.forwardAccel)/15),b.jet);
 const snap=b.jet*sat(1-(g.seaTime-g.boostAt)/.24);
 const viewer=g.meet?.viewSlot,full=viewer==null?!g.bot:g.slot===viewer,target=g.meet?.spectatorEye||g.meet?.racers[viewer??0]?.b;
 const wet=(1-b.land)*b.contact,near=full||target&&Math.hypot(b.x-target.x,b.z-target.z)<65;
 if(near&&!b.flight){
  const detail=full?1:.28;
  g.sprayDebt+=dt*detail*wet*(sp*(90+103*skid+120*surge)+snap*105);
  let portFlow,starboardFlow;while(g.sprayDebt>=1){
   g.sprayDebt--;const stern=rand()<.40+.08*surge+.12*snap;
   const side=b.slide>.22&&skid>.12&&rand()<.63?-Math.sign(b.slip):rand()<.5?-1:1;
   if(!stern){
    const flow=side<0?(portFlow??=bowFlow(b,g.model,side,g.seaTime)):(starboardFlow??=bowFlow(b,g.model,side,g.seaTime));if(!flow)continue;
    const s=bowSection(flow,.10+.78*rand()),lip=.78+.24*rand();
    const x=s.x+s.dx*lip,z=s.z+s.dz*lip,y=waterHeight(x,z,g.seaTime,g.r.id)+.05+s.height*(.89+.11*rand());
    const tail=smooth01((-(x-b.x)*fx-(z-b.z)*fz-.10)/1.60);
    const carry=(.32+.22*rand())*(1-.86*tail),aft=.9+sp*(1.2+2.5*rand())+tail*(2.4+.095*b.speed);
    const out=side*(1.5+rand()*(2.9+flow.fan));
    const up=.30+rand()*(1.5+flow.lift*1.38);
    drop(g,x,y,z,b.vx*carry+rx*out-fx*aft,up,b.vz*carry+rz*out-fz*aft,(.025+.094*rand()**2)*(1+.24*skid),.68+rand()*.49);
    continue;
   }
   const outside=1+.52*Math.max(0,-side*b.slip/.48);
   const station=-2.05*g.model.length;
   const across=side*g.model.width*(.62+.12*rand());
   const x=b.x+fx*station+rx*across,z=b.z+fz*station+rz*across;
   const port=side*outside*(.70+2.8*rand())*(1+surge);
   const carry=.10,aft=6.0+8.9*surge+rand()*3;
   const up=2.3+rand()*(3.6+4.6*surge);
   const y=waterHeight(x,z,g.seaTime,g.r.id)+.10;
   drop(g,x,y,z,b.vx*carry+rx*port-fx*aft,up,b.vz*carry+rz*port-fz*aft,(.044+rand()**2*.15)*(1+.44*surge),.5+rand()*.47);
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
  p.age+=dt;p.vy-=9.81*dt;p.vx*=Math.exp(-dt*.45);p.vz*=Math.exp(-dt*.45);p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
  if(p.age>p.life)continue;
  if(p.vy<0&&p.y<waterHeight(p.x,p.z,g.seaTime,g.r.id)){if(full&&p.phase>.94)splashRing(g,p.x,p.z,.28+p.r*2.8);continue;}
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
