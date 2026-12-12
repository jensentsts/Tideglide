function districtBlocks(r,world){
 const blocks=[];
 for(const [width,path] of r.districtStreets){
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
 const clearLot=(x,z)=>world.facilities.every(f=>Math.abs((x-f.x)*f.fx+(z-f.z)*f.fz)>9||Math.abs((x-f.x)*f.rx+(z-f.z)*f.rz)>4.7);
 return (x,z)=>clearStreet(x,z,2.1)&&clearLot(x,z);
}
function townPeople(r,world){
 world.residents=[];world.signals=[];
 for(let s=14,i=0;s<r.length;s+=8.5,i++){
  const q=r.at(s),sign=(i*7)%5<2?-1:1,d=sign*(drivingWidth(q)+1.12+((i*13)%7)*.18),x=q.x-q.fz*d,z=q.z+q.fx*d;
  const near=r.nearestCorridor(x,z);
  if(near.dist<drivingWidth(near)+.26||terrainHeight(r,x,z)<townSurface(x,z).h-.85)continue;
  const length=i%3===0?0:3.4;
  if(length&&[-length,length].some(k=>{const p=r.nearestCorridor(x+k*q.fx,z+k*q.fz);return p.dist<drivingWidth(p)+.34;}))continue;
  world.residents.push({x,z,fx:q.fx,fz:q.fz,y:q.h+q.bank*d+.29,sign,length,phase:i*2.37,color:i%6});
 }
 // Side streets get their own pedestrians so the town reads as inhabited away from the racing line.
 for(const [j,b] of (world.streets||[]).entries())for(let d=6,k=0;d<b.len-4;d+=7,k++){
  const sign=(j+k)%2?1:-1,off=sign*(b.w+1.1),x=b.x+b.fx*d-b.fz*off,z=b.z+b.fz*d+b.fx*off;
  const len=k%3===1?0:2.6;if([-len,0,len].some(t=>{const n=r.nearestCorridor(x+t*b.fx,z+t*b.fz);return n.dist<n.w+1.2;}))continue;
  world.residents.push({x,z,fx:b.fx,fz:b.fz,y:townSurface(x,z).h+.02,sign,length:len,phase:j*1.7+k*2.9,color:(j*3+k)%6});
 }
 for(const [j,[s,side]] of r.signalPosts.entries()){
  const q=r.at(r.streetCorners[s]-22),offset=side*(drivingWidth(q)+1.45);
  const x=q.x-q.fz*offset,z=q.z+q.fx*offset;
  world.signals.push({x,z,y:q.h+q.bank*offset+.28,fx:q.fx,fz:q.fz,phase:j*3.7,side});
 }
}
