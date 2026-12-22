// Full throttle, one to three linked drift releases, then airborne boost.
// The fractional part of the material code selects the hot inner jet.
const jetTones=[col(0x168aff),col(0x00cfbf),col(0xff8620),col(0xed42cf),col(0xff5022),col(0xffb134)];
function jetStage(a,b){
 if(a.boostSource===3)return 5;
 if(b.flight)return 4;
 // Film frames store the chain and kick scale but have no live miniTimer.
 const age=a.seaTime-a.boostAt;
 if(a.boosting&&a.chain>0&&age>=0&&age<.25&&Math.abs(a.kickScale-driftKick(a.chain))<.001)return a.chain;
 if(!a.boosting&&(a.miniTimer>0||a.kickScale<.995&&b.jet<.92))return clamp(a.chain||1,1,3);
 return 0;
}
// Small bright embers race through the trailing gas. Their phase follows
// race time, so pausing or scrubbing does not accumulate another burst.
function jetLights(out,a,b,t){
 if(!(b?.jet>.08))return;
 const stage=jetStage(a,b),tone=jetTones[stage],tr=transformBoat(b,t,false,a.r.id),m=tr.m;
 const load=b.jet,air=b.flight,age=Math.max(0,t-a.boostAt);
 const onset=1-smooth01(age/.25),reach=load*(air?5.4:4.0)*(1+.20*onset);
 const put=(x,y,z,r,ink,c)=>out.push([tr.o[0]+m[0]*x+m[3]*y+m[6]*z,
  tr.o[1]+m[1]*x+m[4]*y+m[7]*z,tr.o[2]+m[2]*x+m[5]*y+m[8]*z,r,ink,c]);
 for(const sign of [-1,1]){
  const [x,y,z]=exhaustPort(a.vehicle,sign);
  put(x,y,z+.14,.51,.33*load,tone);
  put(x,y,z+.20*reach,.68,.26*load,tone);
  if(a.reduced)continue;
  for(let j=0;j<(air?15:10);j++){
   const phase=mod(j*.618034+sign*.29,1),u=mod(phase+t*(3.85+.8*Math.sin(j)),1);
   const theta=j*2.4+sign*1.79,spread=(.11+.72*u)*(.72+.38*Math.cos(j));
   const drag=reach*u,alpha=load*smooth01(u/.22)*(1-smooth01((u-.47)/.53));
   put(x+Math.cos(theta)*spread+b.slip*u*u*.64,y+Math.sin(theta)*spread+.28*u*u,z+drag,
    .025+.035*phase,.94*alpha,blend(tone,CHALK,.60));
  }
 }
}
function thrustPlumes(a,car,t,quad,coarse){
 const load=car.jet;if(load<.045)return;
 const tr=transformBoat(car,t,false,a.r.id),m=tr.m,stage=jetStage(a,car);
 const age=Number.isFinite(a.boostAt)?Math.max(0,t-a.boostAt):t+1;
 // A linked kick changes the flame colour without cutting a full jet
 // down to the length of a stand-alone drift boost.
 const spark=1-smooth01(age/.29),flight=!!car.flight,mini=stage>0&&stage<4&&!a.boosting;
 const travel=sat(car.speed/44),pressure=sat(load*(mini?1.52:1.08));
 const base=(stage===5?5.22:flight?4.45:mini?1.32+.38*stage:3.33)*(.68+.32*travel)*(1+.32*spark)*pressure;
 const vertex=(x,y,z,alpha,code,kind,u,v)=>[tr.o[0]+m[0]*x+m[3]*y+m[6]*z,
  tr.o[1]+m[1]*x+m[4]*y+m[7]*z,tr.o[2]+m[2]*x+m[5]*y+m[8]*z,alpha,code,kind,u,v];
 for(const sign of [-1,1]){
  const [x,y,z]=exhaustPort(a.vehicle,sign),beat=t*(a.reduced?9:27)+sign*2.41;
  const length=base*(.94+.045*Math.sin(beat)+.055*Math.cos(.73*beat));
  for(let layer=0;layer<2;layer++){
   const sides=coarse?5:layer?6:8,rows=coarse?3:layer?4:5;
   const reach=length*(layer?.72:1),code=stage+layer*.5;
   let last;
   for(let j=0;j<=rows;j++){
    const u=j/rows,osc=Math.sin(beat-10*u),waviness=u*u;
    const lift=flight?0:car.land>.45?.065:.16;
    const cx=x+waviness*(car.slip*.51+.096*osc+.080*sign);
    const cy=y+waviness*(lift+.056*Math.cos(beat-6*u));
    const shape=layer?(.142+.044*Math.sin(PI*u))*(1-u**1.2):(.184+.142*Math.sin(PI*u**.72))*(1-u**2.7);
    const radius=shape*(1+.14*osc*u+.18*spark+.17*flight)*(.72+.28*pressure);
    const ring=[];
    for(let k=0;k<=sides;k++){
     const angle=k*TAU/sides,flicker=Math.sin(3*angle+beat-u*6)+.46*Math.sin(2*angle-1.34*beat);
     const r=radius*(1+.30*u*flicker),tip=z+reach*u*(1+.22*u*flicker);
     const alpha=pressure*(1-smooth01((u-.46)/.54))*(layer?1:.85);
     ring.push(vertex(cx+r*Math.cos(angle),cy+r*Math.sin(angle),tip,alpha,code,6,u,k/sides));
    }
    if(last)for(let k=0;k<sides;k++)quad(last[k],last[k+1],ring[k+1],ring[k]);
    last=ring;
   }
  }
  if(age<.30&&!mini){
   const sides=coarse?5:8,u=age/.30,front=.06+age*(flight?15:12),rim=.16+.32*smooth01(u);
   const strength=load*smooth01(age/.03)*(1-smooth01((u-.26)/.74))*(a.reduced?.30:.62);
   const lip=(k,scale,offset,across,ink)=>{
    const angle=k*TAU/sides,r=rim*scale*(1+.09*Math.sin(angle*3+sign));
    return vertex(x+r*Math.cos(angle),y+r*Math.sin(angle),z+front+offset,strength*ink,across,10,u,k/sides);
   };
   for(let k=0;k<sides;k++){
    const left=lip(k,1,0,0,1),right=lip(k+1,1,0,0,1);
    quad(lip(k,.63,-.22,-1,0),lip(k+1,.63,-.22,-1,0),right,left);
    quad(left,right,lip(k+1,.82,.074,1,0),lip(k,.82,.074,1,0));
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
   const drift=.12+age*(1.2+throttle*(pose.flight?3.6:2.6)),back=.12+age*(12+10*throttle+4.5*cx);
   const x=px+cx*drift,y=py+cy*drift*.70+1.04*age,z=pz+back;
   const center=[tr.o[0]+x*basis[0]+y*basis[3]+z*basis[6]+vx*age,
    tr.o[1]+x*basis[1]+y*basis[4]+z*basis[7]+vy*age-.90*age*age,
    tr.o[2]+x*basis[2]+y*basis[5]+z*basis[8]+vz*age];
   const axis=unit([basis[6]+.15*cx*basis[0],basis[7]+.09*cy,basis[8]+.15*cx*basis[2]]);
   const width=(.011+.013*throttle)*(1-.56*u),span=(.14+.28*throttle+.14*cx+.15*u);
   const transverse=mul(unit(cross(axis,sub(eye,center))),width);
   const stage=jetStage(a,{flight:pose.flight,jet:throttle});
   const vertex=(p,alpha,along)=>[p[0],p[1],p[2],glow*alpha,along,9,u,stage];
   quad(vertex(add(center,mul(axis,.28*span)),.88,1),vertex(add(center,transverse),1,.72),
    vertex(sub(center,mul(axis,span)),.04,0),vertex(sub(center,transverse),.84,.72));
  }
 }
}
