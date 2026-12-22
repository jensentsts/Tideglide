// The two roads share a mountain skyline, a paved pass and the same
// cableway. Keep patches local so a switchback doesn't draw the whole pass.
function summitMeshes(r,world,lite){
 const parts=[],groups=new Map(),k=PALETTES[r.id];
 const group=(x,z)=>{
  const id=Math.floor(x/112)*4096+Math.floor(z/112);
  if(!groups.has(id))groups.set(id,new Mesh());
  return groups.get(id);
 };
 const step=14;
 const row=z=>Array.from({length:193},(_,i)=>{
  const x=-588+i*step;
  return [x,ridgeMountainHeight(x,z,r),z];
 });
 let prev=row(-1092);
 for(let z=-1106;z>=-2954;z-=step){
  const cur=row(z);
  for(let i=1;i<cur.length;i++){
   const a=cur[i-1],b=cur[i],c=prev[i],d=prev[i-1],x=a[0],h=a[1],m=group(x,z);
   const flat=step/Math.hypot(step,h-b[1],h-d[1]);
   const ink=alpineDye(x+7,(h+b[1]+c[1]+d[1])*.25,z+7,flat);
   if(summitChannelTile(m,a,b,c,d,ink,lite))continue;
   const from=m.data.length;
   if(lite||!cirqueTile(m,r,a,b,c,d,ink)){
    m.tri(a,d,b,ink);m.tri(b,d,c,ink);
   }
   markAlpine(m,from);
  }
  prev=cur;
 }
 polishHills(groups.values());
 for(const m of groups.values())m.groundEnd=m.data.length;
 for(const site of world.trees){
  const {x,z,height}=site,m=group(x,z),base=hillsideFace(r,x,z);
  tree(m,x,base-.78,z,height,k,8,lite);
  if(!lite&&height>8.7){
   const nearby=hillsideFace(r,x-2.5,z+1.5);
   if(Math.abs(nearby-base)<2.5)tree(m,x-2.5,nearby-.65,z+1.5,height*.53,k,8,lite);
  }
 }
 summitStands(r,group,lite);
 if(!lite)woodlandEdge(r,group);
 for(const mesh of groups.values())parts.push(mesh.seal());
 if(r.viaduct)parts.push(pineLoopBridge(r));
 for(const [i,span] of r.tour.bridges.slice(r.viaduct?1:0).entries())parts.push(summitBridge(r,span,i));
 return parts.concat(summitVillage(r,lite),summitStreams(r,lite),mountainPasses(r,lite));
}
function summitBridge(r,[start,end],id){
 const m=new Mesh(),run=end-start,iron=col(0x303e46),paint=col(id?0xb44529:0x22676e),light=col(0xe2b572);
 const point=(u,x,h)=>{
  const q=r.at(lerp(start,end,u));
  return [q.x-q.fz*x,q.h+q.bank*x+h,q.z+q.fx*x];
 };
 const beam=(a,b,radius,ink)=>tube(m,a,b,radius,radius,ink,6);
 const width=drivingWidth(r.at((start+end)*.5))+1.55;
 for(const side of [-1,1]){
  const p=(u,h)=>point(u,width*side,h);
  if(id){
   // Suspenders run down to the deck. Anchor the main cables in the rock.
   const cable=u=>u<.14?lerp(.8,26,(u+.1)/.24):u>.86?lerp(26,.8,(u-.86)/.24):5+21*((u-.5)/.36)**2;
   for(let j=0;j<40;j++){
    const u=lerp(-.10,1.10,j/40),v=lerp(-.10,1.10,(j+1)/40);
    beam(p(u,cable(u)),p(v,cable(v)),.36,iron);
    if(u>0&&u<1)beam(p(u,-1.4),p(u,cable(u)),.111,light);
   }
   for(const u of [.14,.86]){
    const foot=p(u,0);foot[1]=ridgeMountainHeight(foot[0],foot[2],r)-9;
    beam(foot,p(u,27.8),1.53,paint);
    beam(p(u,26.1),p(u,26.6),1.74,CHALK);
    if(side<0){
     beam(p(u,22),point(u,width,22),1.55,paint);
     beam(p(u,13.6),point(u,0,22),.74,paint);
     beam(point(u,width,13.6),point(u,0,22),.74,paint);
    }
   }
  }else{
   // An arch in the lower cleft keeps the stream bed clear of piers.
   const h=u=>-2.3-29*(2*u-1)**2;
   for(let j=0;j<22;j++){
    const u=j/22,v=(j+1)/22;
    beam(p(u,h(u)),p(v,h(v)),1.45,paint);
    beam(p(u,h(u)),p(u,-1),.51,iron);
    beam(p(u,h(u)),p(v,-1.2),.32,light);
   }
  }
  for(let j=0;j<20;j++){
   const u=j/20,v=u+.05;
   beam(p(u,-1),p(v,-1),.82,iron);
   if(side<0)beam(p(u,-1.2),point(u,width,-1.2),.68,iron);
   if(j%2===0)beam(p(u,-.85),p(u,1.52),.19,light);
  }
 }
 return m.seal();
}
function loggingRoadMesh(){
 return pineJunctionMesh();
}
