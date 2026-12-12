// The inner flame is drawn with the vehicle. These optically thin layers share its moving nozzles.
function thrustPlumes(a,car,t,quad,coarse){
 const load=car.jet;if(load<.045)return;
 const tr=transformBoat(car,t,false,a.r.id),m=tr.m;
 const age=Number.isFinite(a.boostAt)?Math.max(0,t-a.boostAt):t+1,kick=(1-smooth01(age/.31))*load,rate=a.reduced?4.8:7.4;
 const wave=mod(age*rate,1),travel=sat(car.speed/42),sides=coarse?5:8,rows=coarse?4:8;
 const vertex=(x,y,z,alpha,phase,kind,u,v)=>[tr.o[0]+m[0]*x+m[3]*y+m[6]*z,
  tr.o[1]+m[1]*x+m[4]*y+m[7]*z,tr.o[2]+m[2]*x+m[5]*y+m[8]*z,alpha,phase,kind,u,v];
 for(const sign of [-1,1]){
  const [x,y,z]=exhaustPort(a.vehicle,sign);
  const length=(2.15+1.55*travel+1.35*kick)*load*(.31+.69*smooth01(age/.11));
  let last;
  for(let j=0;j<=rows;j++){
   const u=j/rows,phase=TAU*(u*2.7-wave+.06*sign);
   const radius=(.18+.20*u+.085*(1-Math.cos(phase))*(1-u)+.18*kick)*(.80+.20*load);
   const axisX=x+car.slip*u*u*.46,axisY=y+.06*u*u,axisZ=z+length*u;
   const envelope=load*(.65+.35*kick)*(1-smooth01((u-.64)/.36));
   const ring=[];
   for(let k=0;k<=sides;k++){
    const ang=k*TAU/sides,xx=axisX+radius*Math.cos(ang),yy=axisY+radius*Math.sin(ang);
    ring.push(vertex(xx,yy,axisZ,envelope,wave+(car.land<.5&&!car.flight?2:0),6,u,k/sides));
   }
   if(last)for(let k=0;k<sides;k++)quad(last[k],last[k+1],ring[k+1],ring[k]);
   last=ring;
  }
  if(age<.33){
   // A single conical compression front opens up from the lip at ignition.
   const u=age/.33,front=.14+age*12.5,rim=.18+.55*smooth01(u);
   const strength=load*smooth01(age/.032)*(1-smooth01((u-.47)/.53))*(a.reduced?.57:1);
   const pressure=(k,scale,depth,across,ink)=>{
    const angle=k*TAU/sides,radius=rim*scale*(1+.08*Math.sin(angle*3+sign));
    return vertex(x+Math.cos(angle)*radius+car.slip*u*u*.30,y+Math.sin(angle)*radius,z+depth,strength*ink,across,10,u,k/sides);
   };
   for(let k=0;k<sides;k++){
    const left=pressure(k,1,front,0,1),right=pressure(k+1,1,front,0,1);
    const tail=front-(.13+.44*u),nose=front+.075+.10*u;
    quad(pressure(k,.52,tail,-1,.04),pressure(k+1,.52,tail,-1,.04),right,left);
    quad(left,right,pressure(k+1,.87,nose,1,.08),pressure(k,.87,nose,1,.08));
   }
  }
 }
}
// Exhaust pushes two streaks of mist or dust down onto the local surface. Old samples stay in world space.
function thrustSurface(a,history,t,id,quad){
 for(const sign of [-1,1]){
  let last;
  for(const s of history){
   const age=t-s.t,thrust=s.jet*s.grip;
   if(age<0||age>.46||thrust<.16){last=null;continue;}
   const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw),nozzle=exhaustPort(a.vehicle,sign);
   const curl=Math.sin(s.t*22+sign)*Math.cos(age*9-sign);
   const d=-nozzle[2]-.36-age*(5.5+6.5*thrust),out=nozzle[0]+sign*age*(1.1+3.1*thrust+1.6*curl);
   const x=s.x+fx*d-fz*out,z=s.z+fz*d+fx*out;
   const wet=s.wet>.46,v=.23+age*(1.08+thrust+.46*curl),fade=thrust*(1-smooth01(age/.46));
   const floor=wet?waterHeight(x,z,t,id):s.y+s.grade*d+s.bankSlope*out;
   const rise=.065+Math.sin(PI*age/.46)*(.16+.35*thrust);
   const snow=s.surface==='ice'||s.surface==='snow',loose=s.surface==='grass'||s.surface==='sand'||s.surface==='basalt';
   const dye=wet?sign:sign*(snow?2:loose?1:.45);
   const row=[-1,0,1].map(n=>[x-fz*n*v,floor+rise*(1-.65*Math.abs(n)),z+fx*n*v,fade,n,wet?7:8,age*2.17,dye]);
   if(last&&last[0][5]===row[0][5])for(let i=0;i<2;i++)quad(last[i],last[i+1],row[i+1],row[i]);
   last=row;
  }
 }
}

// Short wisps leave the lip with the velocity and attitude it had at emission.
// Sampling the wake by time keeps a turning exhaust trail continuous on replay and at low frame rates.
function exhaustTracers(a,history,now,eye,quad,coarse){
 if(history.length<2)return;
 const life=.28,interval=coarse||a.reduced?.083:.057,offset=(a.slot??0)*.017;
 const latest=Math.floor((now+offset)/interval),first=Math.ceil((now-life+offset)/interval);
 let i=history.length-1;
 for(let n=latest;n>=first;n--){
  const born=n*interval-offset,age=now-born;
  while(i>0&&history[i-1].t>born)i--;
  const l=history[i-1],r=history[i];
  if(!l||born<l.t||born>r.t||r.t-l.t>.25)continue;
  const f=sat((born-l.t)/Math.max(.001,r.t-l.t)),throttle=lerp(l.jet,r.jet,f);
  if(throttle<.18)continue;
  const pose={x:lerp(l.x,r.x,f),y:lerp(l.bodyY,r.bodyY,f),z:lerp(l.z,r.z,f),yaw:turn(l.yaw,r.yaw,f),
   pitch:lerp(l.pitch,r.pitch,f),roll:turn(l.roll,r.roll,f),land:lerp(l.land,r.land,f),
   nitroLoad:lerp(l.nitroLoad,r.nitroLoad,f),flight:f<.5?l.flight:r.flight};
  const tr=transformBoat(pose,born,false,a.r.id),basis=tr.m,u=age/life;
  const glow=throttle*smooth01(age/.022)*(1-smooth01((u-.45)/.55));
  const vx=lerp(l.vx,r.vx,f),vz=lerp(l.vz,r.vz,f),vy=lerp(l.vy,r.vy,f);
  for(const side of [-1,1]){
   const [px,py,pz]=exhaustPort(a.vehicle,side);
   const theta=mod(n*2.39996+side*1.79,TAU),cx=Math.cos(theta),cy=Math.sin(theta);
   const drift=.15+age*(1.3+throttle*1.6),back=.11+age*(14+8*throttle+1.5*cx);
   const x=px+cx*drift,y=py+cy*drift*.58+.52*age,z=pz+back;
   const center=[tr.o[0]+x*basis[0]+y*basis[3]+z*basis[6]+vx*age,
    tr.o[1]+x*basis[1]+y*basis[4]+z*basis[7]+vy*age-.90*age*age,
    tr.o[2]+x*basis[2]+y*basis[5]+z*basis[8]+vz*age];
   const axis=unit([basis[6]+.15*cx*basis[0],basis[7]+.09*cy,basis[8]+.15*cx*basis[2]]);
   const width=(.023+.024*throttle)*(1-.41*u),span=(.20+.60*throttle+.36*u);
   const transverse=mul(unit(cross(axis,sub(eye,center))),width);
   const vertex=(p,alpha,along)=>[p[0],p[1],p[2],glow*alpha,along,9,u,side];
   quad(vertex(add(center,mul(axis,.28*span)),.88,1),vertex(add(center,transverse),1,.72),
    vertex(sub(center,mul(axis,span)),.04,0),vertex(sub(center,transverse),.84,.72));
  }
 }
}
