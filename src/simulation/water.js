const courses=ROUTES.map(course);
const SWELLS = [
 {x:.073,z:.043,rate:.92,amp:.66,phase:.42},
 {x:-.145,z:.201,rate:1.51,amp:.215,phase:1.35},
 {x:.386,z:-.265,rate:1.88,amp:.064,phase:2.18}
];
const seaStrength=ROUTES.map(r=>r.sea),restHeight=-waterline(0),gridDuration=2.4;
const wavePhase=new Float32Array(SWELLS.length);
// Each swell takes its shortest phase shift during countdown. Every timed run gets the same sea at GO.
function startWaves(t){return SWELLS.map((w,i)=>[wavePhase[i],wrap(t*w.rate-wavePhase[i])]);}
function alignWaves(plan,progress){
 const u=smooth01(progress);
 for(let i=0;i<plan.length;i++)wavePhase[i]=wrap(plan[i][0]+u*plan[i][1]);
}
const whirlRadius=10.5,whirlDepth=2.05;
const courseWhirls=new Array(courses.length).fill(null);
function vortexDepth(f,x,z){
 if(!f)return 0;
 const dx=x-f.x,dz=z-f.z,rr=(dx*dx+dz*dz)/(whirlRadius*whirlRadius);
 return rr>=1?0:-whirlDepth*(1-rr)**3/(1+4*rr);
}
function seaAt(x,z,t,id){
 let h=0,dx=0,dz=0,vertical=0;
 for(let i=0;i<SWELLS.length;i++){
  const w=SWELLS[i],phase=x*w.x+z*w.z-t*w.rate+w.phase+wavePhase[i],slope=w.amp*Math.cos(phase);
  h+=w.amp*Math.sin(phase);dx+=slope*w.x;dz+=slope*w.z;vertical-=slope*w.rate;
 }
 const scale=seaStrength[id],f=courseWhirls[id];h*=scale;dx*=scale;dz*=scale;
 if(f){
  const x0=x-f.x,z0=z-f.z,rr=(x0*x0+z0*z0)/(whirlRadius*whirlRadius);
  if(rr<1){const u=1-rr,k=1+4*rr,v=u*u/k,slope=2*whirlDepth/(whirlRadius*whirlRadius)*v*(3+4*u/k);h-=whirlDepth*v*u;dx+=x0*slope;dz+=z0*slope;}
 }
 return {h,dx,dz,vertical:vertical*scale};
}
function waterHeight(x,z,t,id){
 let y=0;
 for(let i=0;i<SWELLS.length;i++){const w=SWELLS[i];y+=w.amp*Math.sin(x*w.x+z*w.z-t*w.rate+w.phase+wavePhase[i]);}
 return y*seaStrength[id]+vortexDepth(courseWhirls[id],x,z);
}
