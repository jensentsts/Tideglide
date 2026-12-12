function tireMaterial(a){
 return a.seaTime<a.powderUntil?'snow':a.seaTime<a.gravelUntil?'gravel':a.b.surface;
}
function tirePoint(b,model,wheel,edge=0,height=.045){
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),side=wheel[0]*model.width+edge,along=-wheel[1]*model.length;
 const dx=fx*along-fz*side,dz=fz*along+fx*side;
 const y=b.floor!=null?b.floor+b.floorX*dx+b.floorZ*dz:b.y+b.grade*along+b.bankSlope*side;
 return [b.x+dx,y+height,b.z+dz];
}
function throwTireDebris(a,dt,detail,full){
 const b=a.b,speed=sat((b.speed-4)/31);
 if(!speed||b.flight||Math.cos(b.roll)<.6||b.land*b.contact*smooth01((b.driveBlend-.60)/.37)<.54){a.gritDebt=0;return;}
 const rand=a.sprayRandom,surface=tireMaterial(a),ice=surface==='ice',snow=surface==='snow';
 const loose=snow||['grass','sand','gravel','basalt'].includes(surface);
 const lateral=sat(Math.abs(b.slip)/.49+Math.abs(b.sideAccel||0)/58),brake=b.brake||0,wet=a.wetness*b.land;
 const intensity=speed*(.12*speed+lateral*.83+brake*.81+(loose?.88:ice?.38:0)+wet*.85+.28*b.jet);
 a.gritDebt+=dt*detail*intensity*51;
 const wheels=wheelLayouts[a.vehicle],wheelCount=wheels.length,turn=Math.sign(b.sideAccel||b.slip);
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),rx=-fz,rz=fx,back=b.reverse?-1:1;
 while(a.gritDebt>=1){
  a.gritDebt--;if(a.grit.length>=(full?85:33))break;
  let wheel=wheels[Math.floor(rand()*wheelCount)];
  if(turn&&lateral>.18&&turn*wheel[0]>0&&rand()<.65)wheel=wheels.find(w=>w[0]*turn<0&&w[1]===wheel[1])||wheel;
  const side=Math.sign(wheel[0])||(rand()<.5?-1:1),pt=tirePoint(b,a.model,wheel,(rand()-.5)*.22,.072);
  const water=wet>.12&&rand()<wet,hard=water||ice||loose&&!snow&&rand()<.36;
  const kind=water?'wet':ice?'ice':hard?'stone':loose?surface:'rubber';
  const outward=side*(.46+rand()*2.9+lateral*2.4),aft=(1.3+rand()*2.4+b.speed*(hard?.14:.09))*back;
  const lift=(hard?.85:.32)+rand()*(snow?3.9:hard?3.1:1.8)+lateral*.78;
  a.grit.push({x:pt[0],y:pt[1],z:pt[2],vx:b.vx*.21-fx*aft+rx*outward,vz:b.vz*.21-fz*aft+rz*outward,vy:lift,
   age:0,life:hard?.45+rand()*.33:.42+rand()*.56,r:(hard?.056:.105)+rand()*(snow?.26:hard?.11:.15),kind,hard,
   ground:pt[1]-.072,gx:b.floorX,gz:b.floorZ,bounced:false});
 }
 a.gritDebt=Math.min(1,a.gritDebt);
}
function stepTireDebris(a,dt){
 let count=0;
 for(const p of a.grit){
  p.age+=dt;if(p.age>=p.life)continue;
  const dx=p.vx*dt,dz=p.vz*dt;p.x+=dx;p.z+=dz;p.y+=p.vy*dt;p.ground+=dx*p.gx+dz*p.gz;
  if(p.hard){
   p.vy-=9.81*dt;
   if(p.y<p.ground+.036){
    if(p.bounced||p.kind==='wet')continue;
    p.y=p.ground+.037;p.vy=Math.abs(p.vy)*.27;p.vx*=.59;p.vz*=.59;p.bounced=true;
   }
  }else {const drag=Math.exp(-dt*2.3);p.vx*=drag;p.vz*=drag;p.vy*=Math.exp(-2*dt);}
  a.grit[count++]=p;
 }
 a.grit.length=count;
}
