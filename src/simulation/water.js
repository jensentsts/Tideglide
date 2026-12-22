// Preserve stable route IDs and object identity for replays and linked maps.
// A host can supply another synchronous reader for preloaded track data.
function courseSlots(count,readSpec,build){
 const slots=new Array(count);
 for(let id=0;id<count;id++)Object.defineProperty(slots,id,{
  enumerable:true,configurable:true,get(){
   const value=build(readSpec(id),id);
   Object.defineProperty(slots,id,{value,writable:true,configurable:true,enumerable:true});
   return value;
  }
 });
 return slots;
}
const courses=courseSlots(ROUTES.length,id=>ROUTES[id],course);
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
const courseWhirls=Array.from(ROUTES,()=>[]),whirlSamples=new WeakMap();
// A single sea-clock sample drives the racing line, draw calls and all three
// hull supports. Seeking a recording never integrates from the previous frame.
function whirlAt(f,t){
 if(!f.orbit)return f;
 const prev=whirlSamples.get(f);
 // Two recordings can show the same timestamp with different sea phases.
 if(prev?.t===t&&prev.phase0===wavePhase[0]&&prev.phase1===wavePhase[1]&&prev.phase2===wavePhase[2])return prev;
 const {amplitude,rate,spin}=f.orbit,phase=t*rate+f.phase,beat=t*1.24+f.phase;
 const power=.5+.5*Math.sin(beat),pulseRate=.62*Math.cos(beat);
 const along=2.1*Math.sin(phase*.77+.6),lane=f.lane-spin*amplitude*(.40+.92*Math.sin(phase));
 const speed=2.1*.77*rate*Math.cos(phase*.77+.6),drift=-spin*amplitude*.92*rate*Math.cos(phase);
 const x=f.x+f.fx*along-f.fz*(lane-f.lane),z=f.z+f.fz*along+f.fx*(lane-f.lane);
 const vx=f.fx*speed-f.fz*drift,vz=f.fz*speed+f.fx*drift;
 // Allow for the incoming swell: the pit must stay above the submerged
 // road contact plane, even when the tide is at its lowest.
 let depth=1.33+.39*power,depthRate=.39*pulseRate;
 for(let i=0;i<SWELLS.length;i++){
  const w=SWELLS[i],angle=x*w.x+z*w.z-t*w.rate+w.phase+wavePhase[i],scale=.86*w.amp*seaStrength[f.orbit.id];
  depth+=scale*Math.sin(angle);depthRate+=scale*Math.cos(angle)*(vx*w.x+vz*w.z-w.rate);
 }
 const radius=(10.25+1.8*power)*f.orbit.scale,angle=1.94*t-.54*Math.cos(beat)+f.phase;
 const sample={x,z,t,vx,vz,lane,along,spin,power,angle,fx:f.fx,fz:f.fz,depth,depthRate,radius,radiusRate:1.8*f.orbit.scale*pulseRate,
  phase0:wavePhase[0],phase1:wavePhase[1],phase2:wavePhase[2]};
 whirlSamples.set(f,sample);
 return sample;
}
function nearbyWhirl(x,z,t,id,range=20){
 const sites=courseWhirls[id];
 if(!sites?.length)return null;
 for(let i=0;i<sites.length;i++){
  const f=sites[i];
  if(Math.abs(f.x-x)>range+8||Math.abs(f.z-z)>range+8)continue;
  const v=whirlAt(f,t);
  if((v.x-x)**2+(v.z-z)**2<range*range)return v;
 }
 return null;
}
function vortexDepth(f,x,z){
 if(!f)return 0;
 const radius=f.radius??whirlRadius,dx=x-f.x,dz=z-f.z,rr=(dx*dx+dz*dz)/(radius*radius);
 return rr>=1?0:-(f.depth??whirlDepth)*(1-rr)**3/(1+4*rr);
}
function seaAt(x,z,t,id){
 let h=0,dx=0,dz=0,vertical=0;
 for(let i=0;i<SWELLS.length;i++){
  const w=SWELLS[i],phase=x*w.x+z*w.z-t*w.rate+w.phase+wavePhase[i],slope=w.amp*Math.cos(phase);
  h+=w.amp*Math.sin(phase);dx+=slope*w.x;dz+=slope*w.z;vertical-=slope*w.rate;
 }
 const scale=seaStrength[id],f=nearbyWhirl(x,z,t,id);h*=scale;dx*=scale;dz*=scale;vertical*=scale;
 if(f){
  const radius=f.radius??whirlRadius,depth=f.depth??whirlDepth;
  const x0=x-f.x,z0=z-f.z,rr=(x0*x0+z0*z0)/(radius*radius);
  if(rr<1){
   const u=1-rr,k=1+4*rr,v=u*u/k,slope=2*depth/(radius*radius)*v*(3+4*u/k);
   h-=depth*v*u;dx+=x0*slope;dz+=z0*slope;
   if(f.radiusRate!==undefined)vertical-=f.depthRate*v*u+slope*(x0*f.vx+z0*f.vz+rr*radius*f.radiusRate);
  }
 }
 return {h,dx,dz,vertical};
}
function waterHeight(x,z,t,id){
 let y=0;
 for(let i=0;i<SWELLS.length;i++){const w=SWELLS[i];y+=w.amp*Math.sin(x*w.x+z*w.z-t*w.rate+w.phase+wavePhase[i]);}
 return y*seaStrength[id]+vortexDepth(nearbyWhirl(x,z,t,id),x,z);
}
