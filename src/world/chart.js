function makeChart(r){
 const rand=rng(70531+r.id*197),world={cells:new Map(),islands:[],rocks:[],floats:[],piers:[],sails:[],flags:[],flocks:[]};
 let nextId=0;
 function solid(kind,x,z,radius,outline=null){
  const o={kind,x,z,radius,outline,id:nextId++},margin=radius+7;
  for(let i=Math.floor((x-margin)/24);i<=Math.floor((x+margin)/24);i++)for(let j=Math.floor((z-margin)/24);j<=Math.floor((z+margin)/24);j++){
   const key=i+','+j;if(!world.cells.has(key))world.cells.set(key,[]);world.cells.get(key).push(o);
  }
  return o;
 }
 function shore(x,z,radius,h,hero,rock){
  const seed=Math.floor(rand()*2147483600),shape=rng(seed),rings=[],N=rock?8:11;
  for(let i=0;i<N;i++){
   const a=TAU*i/N,rr=radius*(.87+.23*shape()),dx=rr*Math.cos(a),dz=rr*.85*Math.sin(a);
   rings.push([[x+dx*1.12,.02,z+dz*1.12],[x+dx,-.35,z+dz],
    [x+dx*.88,h*(.32+.18*shape()),z+dz*.88],[x+dx*.53,h*(.76+.19*shape()),z+dz*.53]]);
  }
  const outline=rings.map(a=>[a[1][0],a[1][2]]);
  solid('rock',x,z,Math.max(...outline.map(a=>Math.hypot(x-a[0],z-a[1]))),outline).top=h+1;
  const site={x,z,radius,h,rings,seed,hero,rock};
  (rock?world.rocks:world.islands).push(site);return site;
 }
 world.rails=buildGuardrails(r,solid);
 if(r.district){townFurniture(r,world,solid);return indexFurniture(r,world,solid);}
 if(r.landOnly){
  world.trees=[];world.cameraSolids=[];
  if(r.id===8){
   const obstacle=(kind,points,height)=>{
    const x=points.reduce((sum,p)=>sum+p[0],0)/points.length,z=points.reduce((sum,p)=>sum+p[2],0)/points.length;
    const radius=Math.max(...points.map(p=>Math.hypot(p[0]-x,p[2]-z))),base=Math.min(...points.map(p=>p[1]));
    const o=solid(kind,x,z,radius,points.map(p=>[p[0],p[2]]));o.base=base;o.top=height+Math.max(...points.map(p=>p[1]))-base;
    world.cameraSolids.push({x,z,radius:radius*.70,top:base+o.top});
   };
   for(let s=1550;s<1667;s+=9){const q=r.at(s),p=r.at(s+9);
    obstacle('quarry',[quarryPoint(r,s,q.w+8),quarryPoint(r,s+9,p.w+8),quarryPoint(r,s+9,p.w+22),quarryPoint(r,s,q.w+22)],10);}
   for(const [s,sign] of [[445,-1],[496,1],[552,1]]){
    const d=sign*(r.at(s).w+8.5);obstacle('timber',[quarryPoint(r,s-5.2,d-1.8),quarryPoint(r,s+5.2,d-1.8),quarryPoint(r,s+5.2,d+1.8),quarryPoint(r,s-5.2,d+1.8)],2.0);}
  }
  const treeSpacing=pinePartner(r)?6.7:9;
  for(let i=0;i<Math.ceil(r.length/treeSpacing);i++){
   const q=r.at(r.length*rand()),side=(i%2?1:-1)*(q.w+8+rand()*76),x=q.x-q.fz*side,z=q.z+q.fx*side,n=r.nearestCorridor(x,z);
   if(n.dist<n.w+6)continue;
   if(pinePartner(r)){
    if(z< -1030&&z> -1200&&x>790&&x<1055)continue;
    if(r.summit&&(r.tunnels.some(([a,b])=>n.s>a-13&&n.s<b+13&&n.dist<n.w+38)||cutSide(r,n.s)*n.side>0&&n.dist<n.w+24))continue;
    if(r.id===8&&z< -1092||r.summit&&(z> -1092||summitRavine(x,z)>3))continue;
    if(summitReserves(courses[11],x,z))continue;
   }
   const height=4.5+rand()*8.2,base=terrainHeight(r,x,z);
   if(pinePartner(r)&&pineForkPlot(r,x,z))continue;
   if(r.summit&&(base>383||Math.abs(hillsideFace(r,x+3,z)-base)>3.6||Math.abs(hillsideFace(r,x,z+3)-base)>3.6))continue;
   if(r.id===8&&r.tour&&gorgeDepth(x,z)>.04)continue;
   world.trees.push({x,z,base,height});
   const trunk=solid('tree',x,z,.38);trunk.base=base;world.cameraSolids.push({x,z,radius:.68,top:base+height*.81});
  }
  if(r.summit){summitSolids(r,solid,world);summitCliffs(r,solid);}
  return indexFurniture(r,world,solid);
 }
 const heroFrame=r.at(68);
 const hero=shore(heroFrame.x+heroFrame.fz*(heroFrame.w+23),heroFrame.z-heroFrame.fx*(heroFrame.w+23),16,5,true,false);
 const islandCount=Math.min(180,Math.ceil(r.length/19));
 for(let i=0;i<islandCount;i++){
  const q=r.at(r.length*(i+rand())/islandCount),radius=6+rand()*21,offset=(i%2?1:-1)*(q.w+radius+5+rand()*66);
  const x=q.x-q.fz*offset,z=q.z+q.fx*offset,n=r.nearestCorridor(x,z);
  if(n.dist<n.w+radius+4||landUnderIsland(r,n,radius)||world.islands.some(s=>Math.hypot(x-s.x,z-s.z)<radius+s.radius+8))continue;
  shore(x,z,radius,radius*(.24+.38*rand()),false,false);
 }
 {
  // Open-water archipelago: clustered islands spread over the whole chart, not just a ribbon along the course.
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let s=0;s<r.length;s+=12){const q=r.at(s);minX=Math.min(minX,q.x);maxX=Math.max(maxX,q.x);minZ=Math.min(minZ,q.z);maxZ=Math.max(maxZ,q.z);}
  const pad=210,free=(x,z,radius,gap)=>{const n=r.nearestCorridor(x,z);if(n.dist<n.w+radius+gap||landUnderIsland(r,n,radius))return false;
   if(r.topology.branches.some(b=>{const m=b.nearest(x,z);return m.dist<m.w+radius+gap;}))return false;
   return !world.islands.some(s=>Math.hypot(x-s.x,z-s.z)<radius+s.radius+6);};
  const clusters=Math.min(22,Math.ceil((maxX-minX+2*pad)*(maxZ-minZ+2*pad)/26000));
  let placed=0;
  for(let c=0;c<clusters*4&&placed<clusters;c++){
   const cx=lerp(minX-pad,maxX+pad,rand()),cz=lerp(minZ-pad,maxZ+pad,rand()),big=rand()<.45;
   const main=big?28+rand()*34:14+rand()*16;
   if(!free(cx,cz,main,14))continue;placed++;
   shore(cx,cz,main,main*(big?.30+.30*rand():.26+.34*rand()),false,false);
   for(let k=0,boats=big?1+Math.floor(rand()*3):rand()<.5?1:0;k<boats;k++){
    const a=rand()*TAU,d=main*1.08+3+rand()*4,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d*.85,yaw=rand()*TAU;
    if(!free(x,z,3,10))continue;
    world.sails.push({x,z,yaw,scale:.75+rand()*.4,variant:k%2});
    const f=[Math.sin(yaw),0,-Math.cos(yaw)],rt=[-f[2],0,f[0]];
    solid('mooring',x,z,2.7,[[-2.5,0],[-1.65,-.83],[1.2,-.84],[2.6,0],[1.2,.84],[-1.65,.83]].map(([s,l])=>[x+f[0]*s+rt[0]*l,z+f[2]*s+rt[2]*l]));
   }
   const kids=2+Math.floor(rand()*5);
   for(let k=0;k<kids;k++){
    const a=rand()*TAU,d=main+8+rand()*38,radius=4+rand()*13,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d*.85;
    if(free(x,z,radius,8))shore(x,z,radius,radius*(.25+.4*rand()),false,false);
   }
  }
 }
 // Divider reefs use world metres, like the harbour walls. Reserve the
 // widest tidal shelf plus clearance for the buoys on either passage.
 for(const fork of r.topology.branches)for(const [x,z,radius,h] of fork.islets||[]){
  const near=r.nearestCorridor(x,z);
  if(near.dist<near.w+radius*1.24+3||world.islands.some(s=>Math.hypot(x-s.x,z-s.z)<radius+s.radius+3))continue;
  shore(x,z,radius,h,false,radius<7);
 }
 const sites=[hero,...world.islands.filter(s=>!s.hero&&s.radius>13).slice(0,r.id===1?1:3)];
 for(const [i,s] of sites.entries()){
  const near=r.nearestCorridor(s.x,s.z),dir=unit([near.x-s.x,0,near.z-s.z]),side=[-dir[2],0,dir[0]];
  const start=add([s.x,0,s.z],mul(dir,s.radius*.72)),length=s.radius*.39+3.4,width=1.35;
  const p=(f,a)=>add(start,add(mul(dir,f),mul(side,a)));
  const center=p(length*.5,0),outline=[[0,-width],[length,-width],[length,width],[0,width]].map(([f,a])=>{const q=p(f,a);return [q[0],q[2]];});
  solid('pier',center[0],center[2],Math.hypot(length*.5,width),outline);
  world.piers.push({start,dir,side,length,width});
  const mast=p(length-1.4,-width+.12);world.flags.push({p:add(mast,[0,4.25,0]),phase:rand()*TAU});
  if(r.id===0||r.id===2&&i===1){
   const q=p(length*.7,width+2.0),yaw=Math.atan2(dir[0],-dir[2])+.12;
   if(r.nearestCorridor(q[0],q[2]).dist>near.w+3){
    world.sails.push({x:q[0],z:q[2],yaw,scale:r.id===0?1:.82,variant:i%2});
    const f=[Math.sin(yaw),0,-Math.cos(yaw)],rt=[-f[2],0,f[0]];
    const hull=[[-2.5,0],[-1.65,-.83],[1.2,-.84],[2.6,0],[1.2,.84],[-1.65,.83]].map(([s,l])=>{const v=add(q,add(mul(f,s),mul(rt,l)));return [v[0],v[2]];});
    solid('mooring',q[0],q[2],2.7,hull);
   }
  }
 }
 const fractions=[[.23,.61],[.135,.365,.585,.82],[.18,.425,.745]][r.id%3];
 for(let i=0;i<fractions.length;i++){
  const s=fractions[i]*r.length;
  if(r.revision>=5&&r.at(s).h>.1)continue;
  if(r.revision>=8&&r.at(s).w<11)continue;
  const p=r.at(s),curvature=wrap(r.at(s+12).yaw-r.at(s-12).yaw),side=(curvature>=0?1:-1)*(p.w-(r.id===1?3.6:2.2));
  const x=p.x-p.fz*side,z=p.z+p.fx*side;if(r.topology.branches.some(b=>{const n=b.nearest(x,z);return n.dist<n.w+3;}))continue;
  shore(x,z,r.id===1?2.6:2.05,r.id===2?.88:1.65,false,true);
 }
 function lineMarkers(start,end,length,line=MAIN_LINE){
  const count=Math.floor(length/15);
  for(let i=0;i<count;i++){
   const s=lerp(start,end,(i+(line===MAIN_LINE?0:.5))/count);
   if(Math.min(s,r.length-s)<4.8)continue;
   const p=r.at(s,line);
   // Once the deck emerges, the kerb and rail replace collision buoys.
   if(r.revision>=5&&p.kind!=='water'&&p.h>.35)continue;
   for(const sign of [-1,1]){
    const side=p.w*sign,x=p.x-p.fz*side,z=p.z+p.fx*side;
    if(r.openSide(p,side)||world.rocks.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+1))continue;
    if(line!==MAIN_LINE&&world.floats.some(o=>Math.hypot(x-o.x,z-o.z)<5&&Math.abs(o.base-Math.max(0,p.h+p.bank*side))<2))continue;
    const o=solid('buoy',x,z,.51);o.base=Math.max(0,p.h+p.bank*side);o.style=(sign===1?1:0)+(i%4===0?2:0);world.floats.push(o);
   }
  }
 }
 lineMarkers(0,r.length,r.length);for(const b of r.topology.branches)lineMarkers(b.start,b.end,b.length,b.id);

 for(const s of [hero,...world.islands.filter((v,i)=>i%8===3)])world.flocks.push({x:s.x,z:s.z,h:s.h+7+rand()*7,phase:rand()*TAU});
 world.cameraSolids=[...world.islands,...world.rocks].map(s=>({x:s.x,z:s.z,radius:s.radius*.92,top:s.h+1}));
 if(r.tour&&[1,4,5,7].includes(r.id))placeHeadlands(r,world,solid);
 return indexFurniture(r,world,solid);
}
function indexFurniture(r,world,solid){
 if(r.tour?.narrows)narrowSolids(r,solid,world);
 if(r.caves)buildGlacierGround(r,world);
 if(pinePartner(r))world.rockCells=summitCover(r.summit?r:courses[11]).cells;
 world.apexRocks=world.rocks.map(rock=>{const q=r.nearest(rock.x,rock.z);return {s:q.s,side:q.side,radius:rock.radius};});
 world.features=makeFeatures(r);world.whirls=world.features.filter(f=>f.kind==='vortex');
 courseWhirls[r.id]=world.whirls;world.ramps=world.features.filter(f=>f.kind==='ramp');
 const n=Math.max(3,Math.floor(r.length/90)),bins=Array.from({length:n},()=>[]);
 for(const f of world.features)bins[Math.floor(mod(f.s,r.length)*n/r.length)].push(f);
 world.featureBins=bins.map((b,i)=>[...bins[(i+n-1)%n],...b,...bins[(i+1)%n]]);
 world.cornerRails=bendBarriers(r,world,solid);
 world.posts=timingPosts(r,solid);
 venueSolids(r,world,solid);
 surveyLamps(r,world,solid);
 furniturePlan(r,world,solid);
 world.railCatalog=new Map([...world.rails,...world.cornerRails,...world.posts,...(world.roadProps||[])].map(o=>[o.railKey,o]));
 return world;
}

// Break the skyline along exposed stretches without closing the runoff or
// the lower water lanes. Both the collision index and renderer use these sites.
function placeHeadlands(r,world,solid){
 const rand=rng(7709+r.id),port=r.id===5,sites=world.headlands=[];
 for(const stage of r.stages){
  let n=0;
  for(let s=stage.start+41;s<stage.end-25;s+=port?57:34){
   const q=r.at(s);if(q.h<6)continue;
   const side=Math.floor(s/140)%2?1:-1;
   for(const sign of [side,-side]){
    if(sign!==side&&(port||rand()>.38))continue;
    const radius=port?13:8+rand()*8,margin=q.w+radius+(port?8:10+rand()*10);
    const x=q.x-q.fz*margin*sign,z=q.z+q.fx*margin*sign,other=r.nearestCorridor(x,z);
    if(other.dist<other.w+radius+7||world.islands.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+radius+2)||
      sites.some(o=>Math.hypot(o.x-x,o.z-z)<(port?radius*2.45:radius+o.radius-2)))continue;
    const crane=port&&n++%3===0,h=q.h+(port?-.28:4+rand()*(r.id===4?14:34));
    const top=h+(port?crane?23:8:0);
    sites.push({x,z,h,radius,crane,sign,fx:q.fx,fz:q.fz});
    const o=solid(port?'pier':'rock',x,z,radius);o.base=-.4;o.top=top+.4;
    world.cameraSolids.push({x,z,radius,top});
   }
  }
 }
}
