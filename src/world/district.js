// A single paving grid supplies both the visible block faces and tyre support.
// Entries are indexed by their upper corner, with zero reserved for bare ground.
function townPaving(r,world){
 if(world.paving)return world.paving;
 const edges=world.streets, xs=new Set(),zs=new Set();
 const grid=(set,a,b)=>{const n=Math.max(1,Math.ceil((b-a)/18));for(let i=0;i<=n;i++)set.add(lerp(a,b,i/n));set.add(a-1.5);set.add(b+1.5);};
 const rects=edges.map(s=>{
  const l=Math.min(s.x,s.endX)-Math.abs(s.fz)*s.w,h=Math.max(s.x,s.endX)+Math.abs(s.fz)*s.w;
  const a=Math.min(s.z,s.endZ)-Math.abs(s.fx)*s.w,b=Math.max(s.z,s.endZ)+Math.abs(s.fx)*s.w;
  grid(xs,l,h);grid(zs,a,b);return [l,h,a,b];
 });
 const X=[...xs].sort((a,b)=>a-b),Z=[...zs].sort((a,b)=>a-b);
 const stride=Z.length,level=new Uint8Array(X.length*stride);
 for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
  const l=X[i-1],h=X[i],a=Z[j-1],b=Z[j],x=(l+h)/2,z=(a+b)/2;
  if(h-l<.01||b-a<.01)continue;
  let surface=0;
  for(const [x0,x1,z0,z1] of rects){if(x<x0-1.5||x>x1+1.5||z<z0-1.5||z>z1+1.5)continue;
   surface=1;if(x>x0&&x<x1&&z>z0&&z<z1){surface=2;break;}}
  if(!surface||terrainHeight(r,x,z)<townSurface(x,z).h-.95)continue;
  level[i*stride+j]=surface;
 }
 return world.paving={X,Z,stride,level};
}
function pavingCell(axis,p){
 let lo=0,hi=axis.length-1;
 if(p<axis[0]||p>axis[hi])return 0;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(p<axis[mid])hi=mid;else lo=mid;}
 return hi;
}
function pavedHeight(x,z,level){return townSurface(x,z).h-(level===2?.16:.06);}
function townPavingHeight(r,x,z,ground){
 if(!r.world?.streets)return ground;
 const {X,Z,stride,level}=townPaving(r,r.world);
 const surface=level[pavingCell(X,x)*stride+pavingCell(Z,z)];
 return surface?Math.max(ground,pavedHeight(x,z,surface)):ground;
}
// One cross-section for the tyre solver and the visible kerb. Trim both
// the sidewalk and its outer bevel before a neighbouring lane cuts in.
function townKerb(r,q,side,w,base){
 const alley=q.kind==='alley',walk=alley?.36:2.15;
 const branch=q.line&&q.line!==MAIN_LINE;
 const bridge=!branch&&r.topology.crossings.some(c=>Math.abs(c.upper.s-q.s)<34);
 let clear=q.kind==='creek'||q.kind==='water'||q.kind==='slipway'?0:Infinity;
 for(const f of r.topology.branches){
  if(branch&&q.line!==f.id||Math.min(Math.abs(q.s-f.start),Math.abs(q.s-f.end))>145)continue;
  const p=branch?r.nearest(base[0],base[2],q.s,true):f.nearest(base[0],base[2],q.s);
  if(Math.abs(p.h+p.bank*p.side-base[1])<1.6)clear=Math.min(clear,Math.max(0,p.dist-drivingWidth(p)-.34));
 }
 const width=Math.min(walk,clear),rise=(alley?.09:.29)*smooth01(width/walk);
 const bevel=Math.min(width*.6,alley?.16:.56);
 const d=side*(w+width),x=q.x-q.fz*d,z=q.z+q.fx*d;
 const ground=terrainHeight(r,x,z);
 const run=bridge||base[1]-ground>1.05?0:Math.min(clear-width,alley?.82:1.52);
 const u=x-q.fz*side*run,v=z+q.fx*side*run;
 const outer=run?townPavingHeight(r,u,v,terrainHeight(r,u,v)):base[1]+q.bank*side*width+rise;
 return {width,rise,bevel,bridge,run,outer,ground};
}

function districtBlocks(r,world){
 const blocks=[];
 // Link the school quarter and residential blocks to the older street grid.
 // Keep this part of the grid on the river's western bank.
 const streets=r.districtStreets.slice();
 if(r.revision>=11)streets.push(
  [3.6,[[-116,-31],[0,-31]]],
  [3.6,[[54,-322],[54,-90]]],
  [4,[[218,-90],[218,52]]],
  [3.6,[[315,-90],[315,52]]],
  [3.8,[[105,-20],[315,-20],[380,-20],[380,52],[315,52]]],
  [4,[[380,52],[507,52],[565,52]]],
  [3.5,[[507,52],[507,128]]],
  [4,[[-160,-486],[-160,-607],[-13,-607]]],
  [3.7,[[-83,-607],[-83,-743]]],
  [3.7,[[54,-245],[0,-245]]],
  [3.6,[[175,-270],[309,-270],[309,-205]]]
 );
 for(const [width,path] of streets){
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[endX,endZ]=path[i],dx=endX-x,dz=endZ-z,len=Math.hypot(dx,dz);
   blocks.push({x,z,endX,endZ,fx:dx/len,fz:dz/len,len,w:width});
  }
 }
 world.streets=blocks;
 const channel=r.topology.lines.get('millstream'),bank=channel.at(channel.stationAtMetres(channel.length*.34));
 const x=bank.x-bank.fz*(bank.w+6),z=bank.z+bank.fx*(bank.w+6);
 world.mill={x,z,fx:bank.fx,fz:bank.fz,hub:[x+bank.fz*5,3.6,z-bank.fx*5]};
 const clearStreet=(x,z,margin)=>blocks.every(b=>{
  const dx=x-b.x,dz=z-b.z,along=dx*b.fx+dz*b.fz;
  return Math.abs(-dx*b.fz+dz*b.fx)>b.w+margin||along < -margin||along>b.len+margin;
 });
 world.facilities=r.facilities.map(([kind,x,z,rx,rz])=>{
  const q=r.nearestCorridor(x,z),dist=q.dist<q.w+1?q.w+7.1:10;
  return {kind,x:x+rx*dist,z:z+rz*dist,rx,rz,fx:-rz,fz:rx};
 });
 if(r.revision>=11)for(const [x,z] of [[-52,9],[168,18],[262,-52],[-121,-552],[455,9]]){
  if(!clearStreet(x,z,7))continue;
  const q=r.nearestCorridor(x,z);
  if(q.dist<drivingWidth(q)+9||terrainHeight(r,x,z)<townSurface(x,z).h-.45)continue;
  world.facilities.push({kind:'pavilion',x,z,fx:1,fz:0,rx:0,rz:1});
 }
 const clearLot=(x,z)=>world.facilities.every(f=>Math.abs((x-f.x)*f.fx+(z-f.z)*f.fz)>9||Math.abs((x-f.x)*f.rx+(z-f.z)*f.rz)>4.7);
 return (x,z)=>clearStreet(x,z,2.1)&&clearLot(x,z);
}
// A fixed market lot can land inside a widened carriageway. Move only the
// stall after the solid buildings are placed, preserving the collision map.
function fitTownMarkets(r,world){
 for(const f of world.facilities){
  if(f.kind!=='market')continue;
  const near=r.nearestCorridor(f.x,f.z);
  if(near.dist>drivingWidth(near)+5)continue;
  search:for(let d=5;d<=38;d+=2)for(const u of [0,5,-5,10,-10]){
   const x=f.x+f.rx*d+f.fx*u,z=f.z+f.rz*d+f.fz*u;
   const clear=r.nearestCorridor(x,z);
   if(clear.dist<drivingWidth(clear)+6||terrainHeight(r,x,z)<townSurface(x,z).h-.75)continue;
   if(world.houses.some(h=>Math.abs((x-h.x)*h.fx+(z-h.z)*h.fz)<h.front+4.8&&Math.abs((z-h.z)*h.fx-(x-h.x)*h.fz)<h.depth+6))continue;
   if(world.streets.some(b=>Math.abs((x-b.x)*b.fz-(z-b.z)*b.fx)<b.w+4.8&&Math.abs((x-b.x)*b.fx+(z-b.z)*b.fz-b.len/2)<b.len/2+4.8))continue;
   f.x=x;f.z=z;break search;
  }
 }
}
function townPeople(r,world){
 fitTownMarkets(r,world);
 const residents=world.residents=[];
 world.signals=[];
 for(const [j,[s,side]] of r.signalPosts.entries()){
  if(!Number.isFinite(r.streetCorners[s]))continue;
  const q=r.at(r.streetCorners[s]-22),offset=side*(drivingWidth(q)+1.45);
  const x=q.x-q.fz*offset,z=q.z+q.fx*offset;
  world.signals.push({x,z,y:q.h+q.bank*offset+.28,fx:q.fx,fz:q.fz,phase:j*3.7,side});
 }
 const clear=(x,z)=>!world.lamps.some(([lx,,lz])=>(lx-x)**2+(lz-z)**2<.69)
  &&!world.signals.some(s=>(s.x-x)**2+(s.z-z)**2<.64)
  &&!world.houses.some(b=>{
   const dx=x-b.x,dz=z-b.z;
   return Math.abs(dx*b.fx+dz*b.fz)<b.front+.38&&Math.abs(-dx*b.fz+dz*b.fx)<b.depth+(b.apron?1.65:.40);
  });
 function place(p,sign,length,role,seed){
  if(!p)return;
  if(length&&[-length,length].some(u=>{
   const x=p.x+p.fx*u,z=p.z+p.fz*u,q=r.nearestCorridor(x,z);
   return q.dist<drivingWidth(q)+.27||!clear(x,z);
  }))return;
  residents.push({...p,sign,length,role,phase:seed*2.37,color:seed%8});
 }
 // Race spectators stand on the actual kerb, including its bank. Walking paths
 // follow three sampled points rather than a tangent that cuts across corners.
 function pavement(s,sign,edge){
  const q=r.at(s),d=sign*(drivingWidth(q)+edge),x=q.x-q.fz*d,z=q.z+q.fx*d;
  if(q.kind!=='street'||r.openSide(q,d)||!clear(x,z))return null;
  const near=r.nearestCorridor(x,z);
  if(near.dist<drivingWidth(near)+.28||terrainHeight(r,x,z)<townSurface(x,z).h-.90)return null;
  return {x,z,fx:q.fx,fz:q.fz,y:q.h+q.bank*d+.29};
 }
 for(let s=6,i=0;s<r.length;s+=11.7,i++){
  for(const sign of [-1,1]){
   const seed=i*19+8+(sign+1)*7,group=(seed%5<2||s<68);
   if(group){
    const count=2+seed%3;
    for(let k=0;k<count;k++){
     const spot=pavement(s+(k-(count-1)/2)*1.29,sign,.56+(k%2)*.18);
     place(spot,sign,0,k===0?'flag':k===1&&seed%2?'photo':'fan',seed+k*3);
    }
   }else{
    const length=2.8,step=u=>pavement(s+u,sign,.71),center=step(0),a=step(-length),b=step(length);
    if(center&&a&&b)place({...center,a,b},sign,length,'walk',seed);
    else place(center,sign,0,'fan',seed);
   }
  }
 }
 // The quieter back streets have their own footpaths. Their paving sits
 // below the racing surface. Keep walkers off the roadway at intersections.
 for(const [j,b] of world.streets.entries())for(let d=6,k=0;d<b.len-4;d+=10,k++){
  const sign=(j+k)%2?1:-1,off=sign*(b.w+.67),x=b.x+b.fx*d-b.fz*off,z=b.z+b.fz*d+b.fx*off;
  const n=r.nearestCorridor(x,z);
  if(n.dist<drivingWidth(n)+3||terrainHeight(r,x,z)<townSurface(x,z).h-.80||!clear(x,z))continue;
  const length=k%3===1?0:2.35;
  place({x,z,fx:b.fx,fz:b.fz,y:townSurface(x,z).h-.06,sidewalk:true},sign,length,length?'walk':'fan',j*23+k*7);
 }
 // Windows, shop entrances and shelters have fixed local floors.
 for(const b of world.houses){
  if(!b.apron)continue;
  const {x,z,fx,fz,side,front:w,style}=b;
  if(b.civic){
   const school=b.civic==='primary'||b.civic==='secondary';
   for(const [i,u] of (school?[-4.6,-3.3,-1.6,.35,2.7]:[-3.7,-2.5,.6]).entries()){
    const v=-side*(b.depth+2.75+(i%2)*.84);
    place({x:x+fx*u-fz*v,z:z+fz*u+fx*v,fx,fz,y:b.threshold},side,0,school&&i?'pupil':b.civic==='clinic'?'medic':b.civic==='police'?'officer':'teacher',i+style);
   }
   continue;
  }
  const home=(along,off,h,role,seed)=>{
   const v=-side*(b.depth+off);
   const px=x+fx*along-fz*v,pz=z+fz*along+fx*v,q=r.nearestCorridor(px,pz);
   if(q.dist<=drivingWidth(q)+.24)return;
   place({x:px,z:pz,fx,fz,y:role==='vendor'?b.threshold+b.grade*along:b.base+h},side,0,role,seed);
  };
  if(b.shop)home(-w*.44,.64,.79,'vendor',style+5);
  if(b.balcony){
   home(w*.19,.59,b.windows[0]-.98,style%4?'fan':'flag',style+1);
   if(style%3===1)home(-w*.15,.50,b.windows[0]-.98,'photo',style+6);
  }
 }
 for(const s of world.facilities){
  if(s.kind==='pavilion'){
   for(const i of [-1,1])place({x:s.x+i*.72,z:s.z,fx:0,fz:1,y:townSurface(s.x,s.z).h+.15},-i,0,'neighbour',i+3);
   continue;
  }
  if(s.kind!=='bus'&&s.kind!=='market')continue;
  const sign=-s.fz*s.rx+s.fx*s.rz,at=(u,v)=>[s.x+u*s.fx+v*s.rx,s.z+u*s.fz+v*s.rz];
  for(const u of [-2.5,2.5]){
   const [x,z]=at(u,s.kind==='bus'?-.55:.68),q=r.nearestCorridor(x,z);
   if(q.dist<=drivingWidth(q)+.36)continue;
   place({x,z,fx:s.fx,fz:s.fz,y:townSurface(s.x,s.z).h-.14},sign,0,s.kind==='bus'?'fan':'vendor',u<0?14:25);
  }
 }
}
