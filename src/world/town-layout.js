// Footprints and facades use the same street frame so a visible wall also blocks the hull.
function townFurniture(r,world,solid){
 const houses=[],lamps=[],rand=rng(33311),available=districtBlocks(r,world);
 world.cameraSolids=[];world.houses=houses;world.lamps=lamps;
 function place(q,side,depth,front,h,seed,alley,backstreet=false,civic=null){
  const lane=side*(q.w+(alley?.55:4.3)),x=q.x-q.fz*(lane+side*depth),z=q.z+q.fx*(lane+side*depth);
  const point=(along,offset)=>[x+q.fx*along-q.fz*offset,z+q.fz*along+q.fx*offset];
  const footprint=[point(-front,-depth),point(front,-depth),point(front,depth),point(-front,depth)];
  for(const pt of [...footprint,point(-front*.5,-side*depth),point(front*.5,-side*depth),point(0,-side*depth)]){
   const near=r.nearestCorridor(...pt);
   if(near.dist<near.w+(alley?.03:1.6)||!available(...pt)||terrainHeight(r,...pt)<townSurface(...pt).h-1.6)return;
  }
  if(houses.some(t=>{
   if(Math.abs(t.x-x)>front+depth+t.front+t.depth||Math.abs(t.z-z)>front+depth+t.front+t.depth)return false;
   return [[q.fx,q.fz],[-q.fz,q.fx],[t.fx,t.fz],[-t.fz,t.fx]].every(([u,v])=>Math.abs((x-t.x)*u+(z-t.z)*v)<front*Math.abs(q.fx*u+q.fz*v)+depth*Math.abs(-q.fz*u+q.fx*v)+t.front*Math.abs(t.fx*u+t.fz*v)+t.depth*Math.abs(-t.fz*u+t.fx*v)+.35);
  }))return;
  const base=townSurface(x,z).h-.53,rad=Math.hypot(front,depth),building={x,z,fx:q.fx,fz:q.fz,depth,front,h,side,base,seed,alley,backstreet};
  // Keep all street-level additions outside the racing corridor, including at forks.
  const style=Math.floor(Math.abs(Math.sin(x*3.177+z*1.569+seed*.377)*48271)%97);
  const apron=!alley&&!backstreet&&[-front,0,front].every(u=>{
   const pt=point(u,-side*(depth+1.6)),q=r.nearestCorridor(...pt);
   return q.dist>drivingWidth(q)+.16&&terrainHeight(r,...pt)>townSurface(...pt).h-1;
  });
  const windows=h>9.35?[5.08,h-1.86]:[Math.max(4.58,(h+3.36)*.5)];
  const ward=alley||backstreet?0:1+(r.stages||[]).findIndex(stage=>q.s>stage.start&&q.s<stage.end);
  const loadingBay=ward===2&&style%3!==0;
  const balcony=!civic&&!loadingBay&&apron&&h>7.1&&style%3!==2;
  const shop=!civic&&!alley&&!backstreet&&!loadingBay&&style%5!==4;
  // The retail threshold follows the kerb, independently of the collision
  // footprint. A hillside can change by over a metre across a storefront.
  const threshold=apron?q.h+q.bank*(lane-1.56*side)+.31:base+.79;
  Object.assign(building,{style,apron,windows,balcony,shop,ward,loadingBay,threshold,grade:apron?q.grade:0,civic});
  houses.push(building);const o=solid('house',x,z,rad,footprint);o.base=base;o.top=h+1.9;
  world.cameraSolids.push({x,z,radius:Math.min(front,depth),top:base+h+1});
  return building;
 }
 // Reserve civic lots before the ordinary shop row is subdivided. Each has
 // a forecourt for vehicles or school entrances outside the public footpath.
 if(r.revision>=11)for(const [kind,s,side,width,h] of [
  ['police',123,-1,10,8],['primary',802,-1,16,8.7],
  ['secondary',3633,-1,18,12.2],['clinic',5824,1,10,8]
 ]){
  for(const offset of [0,-19,19,-38,38,-57,57]){
   const q=r.at(s+offset);
   if(Math.abs(q.grade)>.023||Math.abs(q.bank)>.023)continue;
   if(place({...q,w:q.w+3.5},side,7,width,h,s,false,false,kind))break;
  }
 }
 for(const b of r.topology.branches.filter(b=>b.surface==='alley'||b.surface==='cobbles')){
  for(let m=22,i=0;m<b.length-18;m+=13,i++){const q=b.at(b.stationAtMetres(m));
   for(const side of [-1,1])place(q,side,4.7+rand()*2,5.9,6.0+4.0*rand(),i+(side+1)*3,true);}
 }
 for(let s=13,i=0;s<r.length;s+=19,i++){
  const q=r.at(s);for(const side of [-1,1]){
   if(rand()<.13)continue;place(q,side,5+rand()*2.3,5.1+rand()*3.6,5.9+rand()*6.2,i+(side+1)*5,false);}
  if(i%2===0){const d=(i%4?1:-1)*(q.w+3.0),x=q.x-q.fz*d,z=q.z+q.fx*d,near=r.nearestCorridor(x,z);
   if(near.dist>near.w+1&&terrainHeight(r,x,z)>3.4)lamps.push([x,townSurface(x,z).h,z]);}
 }
 for(const [j,street] of world.streets.entries())for(let d=14,k=0;d<street.len-9;d+=25,k++){
  const q={...street,x:street.x+street.fx*d,z:street.z+street.fz*d};
  for(const side of [-1,1])place(q,side,4.6,5+rand()*2,5.3+rand()*4.3,j*13+k*3+(side+1)*5,false,true);
 }
 if(r.revision>=11){
  // A few named businesses per neighbourhood, on level sites with a shop apron.
  const trades=['florist','noodles','grocer'];
  const named=[];
  for(const h of houses){
   if(!h.shop||!h.apron||Math.abs(h.grade)>.03||h.h<7.6||named.some(b=>(b.x-h.x)**2+(b.z-h.z)**2<145**2))continue;
   h.trade=trades[named.length%trades.length];named.push(h);
  }
 }
 townPeople(r,world);
 for(let s=100;s<r.length;s+=430){
  const q=r.at(s);
  world.flocks.push({x:q.x,z:q.z,h:q.h+17,phase:s*.008});
 }
 world.bridges=r.topology.crossings.map(c=>{
  const p=r.at(c.upper.s,c.upper.line),lower=r.topology.lines.get(c.lower.line),m=lower.metresAt(c.lower.s);
  const sides=[-1,1].map(sign=>{
   const lateral=sign*(drivingWidth(p)+2.19),along=[];
   for(let t=Math.max(0,m-90);t<=Math.min(lower.length,m+90);t+=1.5){
    const q=lower.at(lower.stationAtMetres(t)),x=q.x-p.x,z=q.z-p.z,centre=-x*p.fz+z*p.fx;
    // Sweep the navigable creek width through this face of the skew bridge.
    const sideAlong=-q.fz*p.fx+q.fx*p.fz,sideAcross=q.fx*p.fx+q.fz*p.fz;
    for(const edge of [-q.w-2,0,q.w+2])if(Math.abs(centre+sideAcross*edge-lateral)<2.8)along.push(x*p.fx+z*p.fz+edge*sideAlong);
   }
   const min=along.length?Math.min(...along):-14,max=along.length?Math.max(...along):14;
   return {lateral,mid:(min+max)/2,half:Math.max(16,(max-min)*.62+4)};
  });
  return {...p,spans:sides};
 });
}
