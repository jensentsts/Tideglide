// A shared, seeded survey keeps the road edge, the visible footprint and
// contact geometry in agreement, including in replays and software mode.
function narrowSolids(r,solid,world){
 const sites=world.narrowSites=[],rand=rng(771971+r.id*953);
 const coastalRocks=world.coastalRocks=world.rocks.slice();
 const street=r.district,ice=[2,6,9].includes(r.id),port=[0,3,5].includes(r.id);
 const signs=[...r.chicanes.flatMap(c=>c.apex),...r.corners.filter(c=>c.radius<=38).map(c=>c.s),
  ...r.features.filter(f=>f[0]==='apex').map(f=>f[1]*r.length)];
 const freeWalk=(x,z)=>!world.lamps.some(([a,,b])=>(x-a)**2+(z-b)**2<2.6)
  &&!world.signals.some(b=>(x-b.x)**2+(z-b.z)**2<3)
  &&!world.residents.some(p=>{
   const dx=x-p.x,dz=z-p.z;
   return Math.abs(dx*p.fx+dz*p.fz)<1.52+p.length&&Math.abs(-dx*p.fz+dz*p.fx)<.93;
  });
 for(const [a,b,c,d] of r.tour.narrows)for(const side of [-1,1]){
  // Stagger individual outcrops and leave long gaps for recovery.
  for(let s=lerp(a,b,.4)+rand()*14+(side>0?7:0);s<lerp(c,d,.38);s+=14+rand()*19){
   if(signs.some(t=>Math.abs(s-t)<7)||r.flights.some(f=>Math.abs(f.upper-s)<48)||
    r.caves?.some(([u,v])=>s>u-4&&s<v+4)||r.topology.branches.some(f=>Math.min(Math.abs(f.start-s),Math.abs(f.end-s))<12))continue;
   const q=r.at(s),{fx,fz}=q,w=drivingWidth(q);
   if(r.openSide(q,side*q.w))continue;
   const wet=q.kind==='water'||(!street&&!r.landOnly&&q.h<-.45);
   if(!wet&&(q.kind==='bridge'||q.kind==='dock'||q.h<.25))continue;
   const raft=wet&&port&&rand()<(r.id===5?.46:.22),post=r.id===8&&rand()<.24;
   const shape=street?'planter':raft?'raft':post?'milestone':ice?'ice':'stone';
   const length=street?.98:post?.33:raft?2.68:wet?1.45+rand()*2.5:1.02+rand()*1.42;
   const width=street?.39:post?.33:raft?1.19:wet?1.15+rand()*1.73:r.landOnly?.88+rand():.56+.39*rand();
   const gap=street?.46:wet?.98+rand()*1.84:r.landOnly?.61+rand()*.97:.36+rand()*.23;
   const offset=side*(w+gap+width),x=q.x-fz*offset,z=q.z+fx*offset;
   const radius=Math.hypot(length,width),near=r.nearestCorridor(x,z);
   if(pinePartner(r)&&(loggingRoad(x,z)?.dist??Infinity)<radius+7)continue;
   if(r.tunnels?.some(([a,b])=>s>=a-6&&s<=b+6))continue;
   if(near.line!==MAIN_LINE||Math.abs(near.s-s)>7||r.id===8&&gorgeDepth(x,z)>.015)continue;
   const local=world.cells.get(Math.floor(x/24)+','+Math.floor(z/24))||[];
   if(local.some(o=>(o.x-x)**2+(o.z-z)**2<(radius+o.radius+.36)**2))continue;
   if(street&&(!freeWalk(x,z)||terrainHeight(r,x,z)<townSurface(x,z).h-.9))continue;
   const point=(u,v)=>[x+u*fx-v*fz,z+u*fz+v*fx];
   let outline;
   if(street||raft||post)outline=[point(-length,-width),point(length,-width),point(length,width),point(-length,width)];
   else outline=Array.from({length:6},(_,j)=>{
    const angle=TAU*(j+.09+rand()*.27)/6,scale=.86+rand()*.14;
    return point(length*scale*Math.cos(angle),width*scale*Math.sin(angle));
   });
   // Check both edges on tight turns. The nearest line can change across
   // a single footprint where an alternate route rejoins the main line.
   if(outline.some(([u,v])=>{
    const n=r.nearestCorridor(u,v);
    return n.dist<drivingWidth(n)+(street?.29:wet?.64:.25);
   }))continue;
   const y=wet?0:street?q.h+q.bank*offset+.29:r.landOnly?terrainHeight(r,x,z):surfaceAt(r,q,x,z);
   const h=street?.95:post?1.64:raft?1.43:ice?1.28+rand()*1.86:wet?1.24+rand()*1.44:.94+rand()*1.22;
   const base=wet?-1.35:y-(street?.34:.59+Math.abs(q.grade)*length);
   const hit=solid(street?'house':raft?'pier':'rock',x,z,radius,outline);
   hit.base=base;hit.top=y+h-base;
   const seed=Math.floor(rand()*100000);
   const site={shape,x,y,z,side,fx,fz,base,h,outline,seed,wet};
   sites.push(site);
   looseOutcrop(r,world,hit,site,length,width);
   // livingCoast only needs the waterline ring. Keep these clear of the
   // separate world.rocks list which is used when steering through an apex.
   if(wet&&!raft)coastalRocks.push({x,z,seed,propKey:site.propKey,rings:outline.map(([a,b])=>[[a,0,b]])});
   if(h>1.7&&!hit.prop)world.cameraSolids.push({x,z,radius:width,top:y+h});
  }
 }
}

function narrowOutcrop(m,r,o,lite){
 const {x,y,z,h,base,outline,seed}=o,n=outline.length,ice=o.shape==='ice';
 // Near the shipyards, cut stones are reused as striped loading aprons.
 // Their chamfered feet retain the surveyed outline of the natural blocks.
 if(!o.wet&&(r.id===5&&seed%3!==0||r.id===3&&seed%4===1)){
  const rim=(i,k,v)=>[lerp(x,outline[i][0],k),v,lerp(z,outline[i][1],k)];
  const stone=col(0x838687),paint=seed%2?GOLD:col(0xf46b32);
  for(let i=0;i<n;i++){
   const j=(i+1)%n,a=rim(i,1,base),b=rim(j,1,base),c=rim(j,.74,y+h),d=rim(i,.74,y+h);
   if(lite)m.quad(a,b,c,d,tone(stone,.74+.22*(i%2)));
   else{
    const e=rim(i,.83,y+h*.57),f=rim(j,.83,y+h*.57);
    m.quad(a,b,f,e,tone(stone,.73+.21*(i%2)));
    m.quad(e,f,c,d,NAVY);
    const mark=(p,q,t)=>{
     const v=blend(p,q,t);
     return [x+(v[0]-x)*1.026,v[1],z+(v[2]-z)*1.026];
    };
    m.quad(mark(e,f,.04),mark(e,f,.51),mark(d,c,.96),mark(d,c,.49),paint);
   }
   m.tri(d,c,[x,y+h,z],stone);
  }
  return;
 }
 const basalt=r.id===7,red=r.id===1||r.id===4,rand=rng(seed);
 const color=ice?col(0x559ac0):basalt?col(0x534658):red?col(r.id===1?0xba6143:0xc8804e):col(r.id===8?0x887965:0x685c5b);
 const cap=ice?col(0xe1faff):basalt?col(0x867181):red?col(r.id===4?0xffebc4:0xffc57b):col(seed%3?0xa5ad69:0xc4b296);
 const vein=ice?col(0x83dce8):basalt?col(0xff7146):col(0xe89856);
 const foot=[],ledge=[],band=[],striped=!lite&&(basalt||ice||red&&seed%3!==1);
 const shift=seed%n;
 for(let j=0;j<n;j++){
  const [a,b]=outline[(j+shift)%n],height=(o.wet?.23:.083)+.21*rand();
  const point=(k,v)=>[x+(a-x)*k,y+h*v,z+(b-z)*k];
  foot.push([a,base,b]);ledge.push(point(.954,height));
  band.push(striped?point(.894,height+(basalt?.055:.095)):ledge[j]);
 }
 for(let j=0;j<n;j++){
  const k=(j+1)%n;
  m.quad(foot[j],foot[k],ledge[k],ledge[j],tone(color,.61+.27*rand()));
  if(striped)m.quad(ledge[j],ledge[k],band[k],band[j],tone(vein,.79+rand()*.35));
 }
 // Split the shelf into unequal, leaning crowns. Each cleft and tip stays
 // inside the original polygon so the ice teeth share its collision hull.
 const count=ice?(seed%3?2:3):seed%5<2?1:2;
 const size=n/count,core=[x,y+h*.32,z];
 for(let i=0;i<count;i++){
  const boundary=j=>band[(i*size+j)%n],ring=Array.from({length:size},(_,j)=>boundary(j));
  if(count>1)ring.push(boundary(size),core);
  const rock=ring.length,focus=boundary(1),lean=count===1?.12:.42+.29*rand();
  const peak=[lerp(x,focus[0],lean),y+h*(i?.62+.29*rand():1),lerp(z,focus[2],lean)];
  const crown=ring.map(v=>{
   const top=blend(v,peak,(ice?.52:.17)+.28*rand());
   if(!ice)top[1]=lerp(v[1],peak[1],.61+.29*rand());
   return top;
  });
  for(let j=0;j<rock;j++){
   const k=(j+1)%rock,tint=tone(color,.74+.44*rand());
   if(lite||ice&&j%2===0){
    m.tri(ring[j],ring[k],peak,ice?blend(tint,cap,.54):tint);continue;
   }
   m.quad(ring[j],ring[k],crown[k],crown[j],ice?blend(tint,MINT,.23):tint);
   m.tri(crown[j],crown[k],peak,tone(cap,.78+.30*rand()));
  }
 }
 if(!lite&&r.id===8&&seed%2){
  for(let j=0;j<5;j++){
   const a=band[1],b=band[2],p=blend(a,b,j/5),tip=add(p,[.37*rand()-.20,.15+.34*rand(),.36*rand()-.18]);
   m.tri(p,blend(a,b,(j+1)/5),tip,col(j%2?0x7c9b40:0xb5bf52));
  }
 }
}

function narrowRaft(m,o,lite){
 const {x,z,fx,fz,side,seed}=o;
 const p=(u,h,v)=>[x+fx*u-side*fz*v,h,z+fz*u+side*fx*v];
 const beam=(u,y,v,length,width,h,c)=>orientedBox(m,...p(u,y,v),fx,fz,length,width,h,c);
 const timber=col(0xaf7544),bamboo=col(0xffc674),paint=seed%2?RED:col(0x14bcb7);
 // Piles extend below the swell. Nets and crates sit on a raised, lashed deck.
 beam(0,.62,0,2.68,1.19,.18,timber);
 for(const u of [-2.47,2.47]){
  beam(u,.44,0,.14,1.18,.21,NAVY);
  for(const v of [-.94,.94])beam(u,-1.36,v,.14,.14,2.48,timber);
 }
 beam(-.93,.8,.36,.88,.53,.63,paint);
 beam(1.15,.8,.18,.86,.72,.35,col(0x3c7668));
 if(lite)return;
 for(const v of [-1.04,1.04]){
  tube(m,p(-2.64,.46,v),p(2.64,.46,v),.18,.18,bamboo,5);
  for(const u of [-2.47,2.47])beam(u,.92,v*.90,.16,.16,.12,CHALK);
 }
 for(let j=0;j<6;j++){
  const v=-1+j*.35;
  m.quad(p(-2.68,.812,v),p(2.68,.812,v),p(2.68,.812,v+.14),p(-2.68,.812,v+.14),bamboo);
 }
 for(const u of [-1.46,-.43])beam(u,.79,.36,.069,.54,.66,CHALK);
 for(let i=0;i<5;i++)beam(.43+i*.36,1.14,-.42,.10,.12,.16,i%2?CHALK:GOLD);
}

function narrowMilestone(m,o,lite){
 const {x,y,z,fx,fz}=o;
 const p=(along,h,across)=>[x+fx*along-fz*across,y+h,z+fz*along+fx*across];
 orientedBox(m,x,y-.6,z,fx,fz,.33,.33,1.92,CHALK);
 orientedBox(m,x,y+1.32,z,fx,fz,.33,.33,.32,RED);
 if(lite)return;
 for(const face of [-.336,.336]){
  m.quad(p(face,.70,-.33),p(face,.70,.33),p(face,1.20,.33),p(face,1.20,-.33),NAVY);
  const at=(u,v)=>p(face*1.02,v,u);
  m.quad(at(-.09,.96),at(0,1.13),at(.09,.96),at(0,.78),GOLD);
 }
}

function narrowFlowers(m,o,lite){
 const {x,y,z,fx,fz,seed}=o;
 const p=(u,h,v)=>[x+fx*u-fz*v,y+h,z+fz*u+fx*v];
 const bowl=seed%2?col(0xc46a49):col(0x407e87);
 orientedBox(m,x,y-.33,z,fx,fz,.97,.38,.82,bowl);
 if(!lite)orientedBox(m,x,y+.38,z,fx,fz,.98,.39,.12,CHALK);
 const bloom=[0xff7664,0xffcc42,0xfe649d,0xfff6d3];
 for(let j=0;j<4;j++){
  const a=-.7+j*.46,v=.082*Math.sin(seed+j*5),h=.68+.13*Math.sin(j*9+seed);
  if(!lite){
   plantClump(m,p(a,.44,v),.46,h+.08,(j+seed)%3?foliageTiles.rose:foliageTiles.peach,[1,.92,.89],seed+j);
   continue;
  }
  const tip=p(a,h,v),f=p(a-.31,.47,-.31),g=p(a+.31,.47,-.31),k=p(a+.31,.47,.31),l=p(a-.31,.47,.31);
  m.tri(f,g,tip,col(0x588e43));m.tri(g,k,tip,col(0x3d7042));m.tri(k,l,tip,col(0x589844));m.tri(l,f,tip,col(0x418454));
  m.tri(p(a-.14,h+.18,v),p(a+.13,h+.14,v),tip,col(bloom[(seed+j)%4]));
 }
}

// Tie cotton shirts and striped towels to actual opposing upper storeys.
// Leave the centre of each line open so a driver can read the next corner.
function narrowLaundry(m,r,lite){
 const colors=[0xef6b55,0xffda6c,0x309fa1,0x5286c7,0xffedce,0xd882ab].map(col);
 for(const [,start,end] of r.tour.narrows){
  for(let s=start-13;s<end+7;s+=42){
   if(Math.abs(mod(s-67+61.5,123)-61.5)<13)continue;
   const q=r.at(s),pair=[];
   if(Math.abs(wrap(r.at(s+11).yaw-r.at(s-11).yaw))>.41)continue;
   for(const sign of [-1,1]){
    let best=9,anchor;
    for(const b of r.world.houses){
     if(b.side!==sign||b.backstreet||b.alley||b.fx*q.fx+b.fz*q.fz<.95)continue;
     const u=clamp((q.x-b.x)*b.fx+(q.z-b.z)*b.fz,-b.front+.36,b.front-.36);
     const x=b.x+u*b.fx+sign*b.depth*b.fz,z=b.z+u*b.fz-sign*b.depth*b.fx;
     const d=sign*(q.w+4.3),err=Math.hypot(q.x-q.fz*d-x,q.z+q.fx*d-z),h=Math.min(q.h+8.58,b.base+b.h-.26);
     if(err<best&&h>q.h+7.26){best=err;anchor=[x,h,z];}
    }
    if(anchor)pair.push(anchor);
   }
   if(pair.length!==2)continue;
   const [A,B]=pair,len=Math.hypot(A[0]-B[0],A[2]-B[2]);if(len<10||len>25)continue;
   const p=(u,v=0,w=0)=>[lerp(A[0],B[0],u/len)+w*q.fx,lerp(A[1],B[1],u/len)-.53*Math.sin(Math.PI*u/len)-v,lerp(A[2],B[2],u/len)+w*q.fz];
   for(let j=0;j<10;j++){
    const a=len*j/10,b=len*(j+1)/10;
    m.quad(p(a),p(b),p(b,.045),p(a,.045),NAVY);
   }
   for(const sign of [-1,1])for(let i=0;i<3;i++){
    const x=sign<0?1.98+i*1.36:len-1.98-i*1.36,seed=Math.floor(s)+i+sign;
    const tint=colors[seed%colors.length],shirt=seed%3===1,width=shirt?.395:.52,height=shirt?.96:1.08+(seed%3)*.12;
    const at=(u,v)=>p(x+u,v,.18*v/height+(u===0?.075:0)*v);
    if(shirt)for(const a of [-1,1]){
     m.quad(at(a*.31,0),at(a*.67,.14),at(a*.60,.43),at(a*.31,.40),tint);
    }
    for(let j=0;j<2;j++){
     const a=(j-1)*width,b=j*width,cloth=tone(tint,j?.87:1.08);
     m.quad(at(a,.01),at(b,.01),at(b,height),at(a,height),cloth);
     if(!lite&&!shirt){
      const edge=(u,v)=>add(at(u,height-v),[-q.fx*.018,0,-q.fz*.018]);
      m.quad(edge(a,.14),edge(b,.14),edge(b,.24),edge(a,.24),CHALK);
     }
    }
   }
  }
 }
}

// Reflective inlays follow the surface bank. On a bridge the small amber
// blocks mount on existing posts, never on the driving side of the rail.
function narrowReflectors(m,r,lite){
 const ink=col(0x283c4b),amber=col(0xffaf30),cold=[2,6,9].includes(r.id);
 const paint=r.district?col(0xffdb86):cold?col(0xff773f):r.id===7?col(0xff7148):amber;
 const posts=new Set();
 for(const [a,b,c,d] of r.tour.narrows){
  for(let s=lerp(a,b,.26);s<lerp(c,d,.42);s+=r.district?29:19){
   const q=r.at(s);
   if(q.kind==='water'||q.h<.38||r.decks.some(f=>Math.abs(s-f.upper)<62))continue;
   const bend=wrap(r.at(s+3).yaw-q.yaw)/3;
   for(const sign of [-1,1]){
    if(r.openSide(q,sign*q.w)||pineRailGap(r,s,sign))continue;
    const w=drivingWidth(q),flat=q.kind==='bridge'||q.kind==='dock';
    if(flat&&q.h>1.3&&!lite){
     const [x,y,z]=pavedPoint(r,q,sign*w);
     const local=r.world.cells.get(Math.floor(x/24)+','+Math.floor(z/24))||[];
     const rail=local.find(o=>o.kind==='rail'&&o.post&&Math.abs(o.b[1]-y)<2&&(x-o.b[0])**2+(z-o.b[2])**2<20);
     if(rail&&!posts.has(rail)){
      posts.add(rail);
      const [u,h,v]=rail.b,t=Math.sqrt(rail.invLength2),fx=rail.dx*t,fz=rail.dz*t;
      const point=(along,across,up)=>[u+fx*along-sign*fz*across,h+up,v+fz*along+sign*fx*across];
      // Short steel bracket under the existing lip, flush with the edge.
      orientedBox(m,...point(0,.2,-.56),fx,fz,.26,.24,1.42,ink);
      const corner=(a,b)=>point(a,b,.875);
      m.quad(corner(-.26,-.04),corner(.26,-.04),corner(.26,.44),corner(-.26,.44),paint);
      for(const face of [-1,1]){
       const at=(a,h)=>point(face*.266,a,h);
       m.quad(at(-.04,.42),at(.44,.42),at(.44,.84),at(-.04,.84),paint);
       const mark=(a,h)=>point(face*.274,a,h);
       m.quad(mark(-.02,.42),mark(.14,.42),mark(.43,.84),mark(.27,.84),CHALK);
      }
     }
    }
    const line=(u,inset)=>{
     const p=r.at(s+u);
     return pavedPoint(r,p,sign*drivingWidth(p)*(1-inset),bend,.067);
    };
    const start=r.district?.028:q.kind==='ice'?.102:.157,outer=start+Math.min(.105,.86/w);
    for(let i=0;i<(lite?2:3);i++){
     const u=i*1.26,color=i%2?CHALK:paint;
     m.quad(line(u,start),line(u+.46,start),line(u+1.02,outer),line(u+.56,outer),color);
    }
   }
  }
 }
}
function narrowScenery(r,lite){
 const m=new Mesh();
 for(const o of r.world.narrowSites){
  const first=m.data.length;
  if(o.shape==='raft')narrowRaft(m,o,lite);
  else if(o.shape==='milestone')narrowMilestone(m,o,lite);
  else if(o.shape==='planter')narrowFlowers(m,o,lite);
  else if(o.shape==='ice'&&!o.wet)iceSpur(m,o,lite);
  else{
   narrowOutcrop(m,r,o,lite);
   if(pinePartner(r))markAlpine(m,first);
  }
  breakableSpan(m,first,o);
 }
 if(m.alpine)polishHills([m]);
 if(r.district)narrowLaundry(m,r,lite);
 narrowReflectors(m,r,lite);
 if(!m.data.length)m.bounds.fill(0);
 return m.seal();
}
