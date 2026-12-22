function chargeBeacon(mesh,f,t,g){
 const age=g.apexFx?.id===f.id?t-g.apexFx.t:Infinity;
 const taken=g.apexLaps.get(f.id)===g.laps;
 if(taken&&(age<0||age>.48))return;
 const u=taken?sat(age/.48):0;
 const p=(forward,side,up)=>{
  const [x,y,z]=featurePoint(f,forward,side,0);
  const h=g.r.id===8?ridgeSurface(x,z).h:y;
  return [x,(f.h<.6?Math.max(h,waterHeight(x,z,t,g.r.id)):h)+up,z];
 };
 // A 6.4 m painted footprint matches the pickup width. Only the central
 // emblem floats, so it remains visible from behind the vehicle.
 for(const sign of [-1,1]){
  const x=sign*(3.2+u*1.8),edge=sign*.32*(1-u);
  for(let i=0;i<3;i++){
   const s=-2.1+1.5*i,y=.14+.75*u;
   mesh.quad(p(s,x,y),p(s,x-edge,y),p(s+1.15,x-edge,y),p(s+1.15,x,y),i===1?CHALK:GOLD);
  }
 }
 if(taken){
  for(let i=0;i<12;i++){
   const a=i*TAU/12,at=(v,h)=>p(Math.cos(a)*v,Math.sin(a)*v,.6+h+2.2*u+Math.sin(a*3)*u);
   mesh.tri(at(1+u*3.6,0),at(1+u*3.6,.22*(1-u)),at(1+u*3.6+.8*(1-u),.43*(1-u)),i%3?GOLD:CHALK);
  }
  return;
 }
 const y=1.85+(g.reduced?0:.12*Math.sin(t*3+f.phase)),at=(x,h,d)=>p(d,x,y+h);
 const diamond=(w,d,c)=>mesh.quad(at(-w,0,d),at(0,w,d),at(w,0,d),at(0,-w,d),c);
 diamond(1.33,0,GOLD);diamond(1.13,-.045,NAVY);
 const bolt=(x,h)=>at(x,h,-.078);
 mesh.quad(bolt(.11,.82),bolt(.57,.82),bolt(-.02,-.03),bolt(-.46,-.03),GOLD);
 mesh.tri(bolt(-.46,-.03),bolt(.44,.16),bolt(-.26,-.84),CHALK);
}
// Evaluate a water impact at the replay clock. A landing sends a breaker
// out from both sides. A side impact sends one along the contact normal.
function waterImpacts(a,t,draw){
 const land=a.touchdown,hit=a.hitSpot;
 if(land?.wet&&t>=land.t&&t<land.t+.58&&land.power)
  for(const sign of [-1,1])draw(land,land.yaw+sign*PI/2,land.power,sign,t-land.t,.58);
 if(hit?.wet&&t>=hit.t&&t<hit.t+.40&&hit.strength)
  draw(hit,Math.atan2(hit.nx||0,-(hit.nz||0)),hit.strength,0,t-hit.t,.40);
}
// A contact emits separate curling jets from the point of impact. They
// remain in world space even when the hull has already turned away.
function contactSpray(a,t,quad,coarse){
 if(!a.touchdown?.wet&&!a.hitSpot?.wet)return;
 waterImpacts(a,t,(event,heading,power,side,age,duration)=>{
  const u=age/duration,fade=smooth01(u/.11)*(1-smooth01((u-.30)/.70));
  const n=coarse||a.reduced?11:31,radius=side?.92:0,advance=side?Math.min(age*9,2.3):0;
  const x0=event.x+Math.sin(heading)*radius+Math.sin(event.yaw||0)*advance;
  const z0=event.z-Math.cos(heading)*radius-Math.cos(event.yaw||0)*advance;
  const random=rng(1843+side*251+Math.floor(event.t*120));
  for(let j=0;j<n;j++){
   const s=(j+random())/n,angle=heading+(s-.5)*2.79,dx=Math.sin(angle),dz=-Math.cos(angle);
   const mask=Math.sin(PI*s),breakup=.75+.47*random();
   const reach=(side?.43:.20)+u*(1+power*2.75)*breakup;
   const lift=4*u*(1-u)*(.15+power*(side?.91:.67))*mask*breakup;
   for(let i=0;i<4;i++){
    const p=(i+random())*.25,dist=reach+p*lift+.06*random();
    const x=x0+dx*dist,z=z0+dz*dist;
    const height=lift*p*(.68+.46*random()),r=(.12+.21*random())*(.62+.49*power);
    const ink=fade*(.27+.65*power)*Math.sqrt(mask)*(1-.46*p);
    const level=(x,z)=>waterHeight(x,z,t,a.r.id)+.028+height;
    foamStroke(quad,x,z,dx,dz,r,.05+.12*random(),ink,random(),level,Math.min(height*.55,r*.89));
   }
  }
 });
}
// Secondary spray breaks off the fast part of the rim. Reconstruct its
// trajectory from the contact event, including when seeking in old films.
function impactDrops(a,t,out,coarse){
 if(!a.touchdown?.wet&&!a.hitSpot?.wet)return;
 waterImpacts(a,t,(event,heading,power,side,age,duration)=>{
  if(age<=.03)return;
  const rand=rng(739+side*109+Math.floor(event.t*120)),n=Math.round((coarse||a.reduced?10:42)*power);
  const along=side?Math.sin(event.yaw):0,ahead=side?-Math.cos(event.yaw):0;
  const x0=event.x+Math.sin(heading)*(side?1.30:.20),z0=event.z-Math.cos(heading)*(side?1.30:.20);
  for(let i=0;i<n;i++){
   const s=rand(),angle=heading+2.39*(s-.5),weight=Math.sin(PI*s);
   const speed=3.8+power*(3+rand()*6.4),up=(1.65+power*(2.2+rand()*5.2))*(.6+weight*.4);
   const vx=along*7.7+Math.sin(angle)*speed,vz=ahead*7.7-Math.cos(angle)*speed;
   const phase=rand(),mist=i%5===0,life=(.58+.42*phase)*duration;
   if(age>life)continue;
   const x=x0+vx*age,z=z0+vz*age,vy=up-9.81*age;
   const rise=age*(up-4.905*age);if(rise<=0)continue;
   const y=waterHeight(x,z,t,a.r.id)+rise;
   out.push({x,y,z,vx,vy,vz,mist,life,age,r:mist?.26:.016+.051*phase*phase,phase});
  }
 });
}
function landingGrit(mesh,a,t,lite){
 const hit=a.touchdown;if(!hit||hit.wet)return;
 const age=t-hit.t;if(age<0||age>.52)return;
 const ice=hit.material==='ice'||hit.material==='snow',sand=hit.material==='sand'||hit.material==='gravel';
 const rim=hit.shore?col(0xb2ebef):ice?col(0xe8ffff):sand?col(0xe9c28c):col(0xb7c4c6);
 const fx=Math.sin(hit.yaw),fz=-Math.cos(hit.yaw),power=hit.power,n=lite||a.reduced?7:17;
 for(const sign of [-1,1])for(let i=0;i<n;i++){
  const seed=i*2.4+sign+hit.t,drift=Math.cos(seed),speed=2.8+Math.sin(seed*1.7)*1.9;
  const rise=1.3+power*(1+drift),h=age*(rise-age*4.9);
  if(h<=0)continue;
  const side=sign*(a.model.width+(1+power)*speed*age),along=drift*1.34+age*(1+speed);
  const x=hit.x+fx*along-fz*side,z=hit.z+fz*along+fx*side;
  const y=hit.y+(x-hit.x)*hit.gx+(z-hit.z)*hit.gz+h+.04;
  const w=.058*(1-age/.52)*(.4+power)*(.75+.25*drift);
  mesh.tri([x-w*fx,y,z-w*fz],[x+w*fx,y+w,z+w*fz],[x-sign*fz*3*w,y+w*2,z+sign*fx*3*w],i%6?rim:CHALK);
 }
}
function impactTint(hit){
 if(hit.kind==='floe')return col(0xb7edff);
 if(hit.wet)return col(0xd6fbff);
 if(hit.kind==='rock'||hit.kind==='house')return col(0xd5bfa5);
 if(hit.kind==='pier'||hit.kind==='mooring')return col(0xbc8a56);
 return GOLD;
}
