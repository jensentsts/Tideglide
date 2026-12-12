function makeFeatures(r){
 const features=[];
 function place(kind,s,lane,line=MAIN_LINE){
  let q=r.at(s,line);
  if(kind==='vortex')for(let i=0;i<90&&q.h>-.4;i++){s=mod(s+7,r.length);q=r.at(s,line);}
  const side=lane*q.w,id=features.length;
  features.push({...q,terrain:q.kind,kind,id,s,x:q.x-q.fz*side,z:q.z+q.fx*side,h:Math.max(.05,q.h+q.bank*side),lane:side,phase:id*1.271+r.id*.83});
 }
 for(const [kind,fraction,lane] of r.features){const move=r.design.featureMoves?.[kind];place(kind,(move?.[0]??fraction)*r.length,move?.[1]??lane);}

 const water=q=>q.kind==='water'&&q.h<-.6,ice=q=>q.kind==='ice'&&q.h>.65,dry=q=>q.kind!=='water'&&q.h>.55;
 function onSurface(kind,fraction,lane,accept,cushion=38){
  for(let step=0;step<Math.ceil(r.length/7);step++){
   const delta=Math.ceil(step/2)*7*(step%2?1:-1),s=mod(fraction*r.length+delta,r.length);
   if(Math.min(s,r.length-s)<35||!accept(r.at(s))||!accept(r.at(s-9))||!accept(r.at(s+9)))continue;
   if(features.some(f=>f.line===MAIN_LINE&&Math.abs(trackDelta(f.s,s,r))<cushion))continue;
   place(kind,s,lane);return;
  }
 }
 const waterRuns=r.landOnly||r.district?[]:r.id<3?[.08,.24,.41,.56,.71,.91]:[.059,.38,.66,.88];
 waterRuns.forEach((u,i)=>onSurface('current',u,i%2?.27:-.30,water));
 if(r.id===6){
  for(const [kind,u,lane] of [['floe',.11,.12],['floe',.39,-.18],['floe',.78,.14],['blueIce',.23,-.15],['powder',.31,.27],['blueIce',.57,.16],['powder',.68,-.29],['blueIce',.85,-.18]])onSurface(kind,u,lane,kind==='floe'?water:ice);
 }
 if(r.id===4||r.id===8)for(const [i,u] of [.18,.42,.71,.85].entries())onSurface('sandbed',u,i%2?.30:-.26,dry);
 if(r.frozen)for(const [i,u] of [.17,.32,.54,.69,.80].entries())onSurface(i%2?'powder':'blueIce',u,i%2?.43:-.40,ice);
 if(r.id===7)for(const [i,u] of [.12,.28,.51,.78,.89].entries())onSurface('vent',u,i%2?.32:-.31,dry);
 const rows=Math.max(8,Math.round(r.length/225));
 for(let i=0;i<rows;i++){
  const initial=(i+.5)*r.length/rows;
  for(let sideStep=0;sideStep<26;sideStep++){
   const s=mod(initial+Math.ceil(sideStep/2)*5*(sideStep%2?1:-1),r.length);
   if(Math.min(s,r.length-s)<30||features.some(f=>Math.abs(trackDelta(f.s,s,r))<18))continue;
   const shift=(i%3-1)*.08;place('box',s,shift-.32);place('box',s,shift+.32);break;
  }
 }
 for(const b of r.topology.branches){
  const role=forkStrategy(b);place('box',lerp(b.start,b.end,.56),.10,b.id);
  if(b.id==='inlet'||b.surface==='creek')for(const u of [.12,.31,.51,.70,.88]){place('current',lerp(b.start,b.end,u),0,b.id);features.at(-1).tailwater=true;}
  if(role==='express'){
   for(let d=52;d<b.length-23;d+=91){place('pad',b.stationAtMetres(d),0,b.id);features.at(-1).express=true;}
  }else if(role==='supply'){for(const u of [.22,.68]){place('pad',lerp(b.start,b.end,u),0,b.id);features.at(-1).supply=true;}}
 }
 if(r.id===8){
  for(const [type,s] of [['pad',flyway.landing+18],['box',flyway.landing+49]]){
   place(type,s,flyway.lane);const f=features.at(-1);f.h=ridgeSurface(f.x,f.z).h+flywayProfile(s).h;f.upper=true;
  }
 }
 return features;
}
function floeLane(f,t){return Math.sin(t*.36+f.phase)*Math.min(6.8,f.w*.35);}
function ventPower(f,t){const phase=mod(t+f.phase,5.8);return smooth01((phase-2.5)/.60)*(1-smooth01((phase-4.9)/.65));}
function featuresNear(r,s){const bins=r.world.featureBins;return bins[Math.floor(mod(s,r.length)*bins.length/r.length)];}
const trackDelta=(a,b,r)=>mod(a-b+r.length/2,r.length)-r.length/2;
function featureCoords(f,x,z){const dx=x-f.x,dz=z-f.z;return {along:dx*f.fx+dz*f.fz,side:-dx*f.fz+dz*f.fx};}
function featurePoint(f,along,side,y){
 return [f.x+f.fx*along-f.fz*side,Math.max(.05,f.h+f.grade*along+f.bank*side)+y,f.z+f.fz*along+f.fx*side];
}
function lockCenter(f,t){return Math.sin(t*.78+f.phase)*(f.w-6.6);}
const lockGap=5.7,rampRun=16,rampRise=3.05;
