// Anchor stone fans on the existing shore profile, independent of the layout RNG.
function shoreOutcrop(m,p,size,base,rand){
 const phase=rand()*TAU,rx=size*(1+rand()*.57),rz=size*.86;
 const rim=[],cap=[];
 for(let i=0;i<5;i++){
  const a=phase+i*TAU/5,dx=Math.cos(a)*rx,dz=Math.sin(a)*rz;
  rim.push(add(p,[dx,-size*.49,dz]));
  cap.push(add(p,[dx*.68+size*.14,size*(.28+.55*rand()),dz*.72]));
 }
 for(let i=0;i<5;i++){
  const j=(i+1)%5;
  m.quad(rim[i],rim[j],cap[j],cap[i],tone(base,.67+rand()*.25));
  m.tri(cap[i],cap[j],add(p,[0,size*.74,0]),tone(base,1.05+rand()*.20));
 }
}
function island(site,k,id,lite,lot){
 const {x,z,h,radius,rings,seed,rock}=site,m=new Mesh(),N=rings.length;
 const rand=rng(seed+5037),cold=id===2||id===6,dry=id===1||id===4;
 const stone=blend(k[4],NAVY,id===6?.10:.24),sand=cold?col(0xdbeaed):dry?col(0xedbd78):id===7?col(0x564d59):col(0xf5d49a);
 const grass=cold?blend(k[5],CHALK,.21):blend(k[5],k[6],.32);
 const mid=(p,q,t)=>p.map((v,i)=>lerp(v,q[i],t));
 // Stagger the rock strata and move the tide shelf independently of the
 // collision edge. Each section shares its end vertices with the next one.
 const landing=!rock&&lot?shoreSettlement(m,site,k,id,lite,lot):null;
 const beach=!cold&&!rock&&!site.hero&&!lot?.pier&&seed%3===0;
 const quay=cold&&!rock&&!lot?.floe,basalt=col(0x455360);
 const profile=rings.map((r,i)=>{
  const a=i*TAU/N,crag=.44+.21*Math.sin(seed+a*3)+.15*Math.cos(a*5)+.12*rand();
  const landingEnd=landing===i||landing===(i+N-1)%N;
  // Drop the bank behind the net shed and move its toe clear of the doors.
  const foot=landingEnd?mid(r[2],r[3],.29):r[2].slice();
  if(beach&&!landingEnd){
   const tongue=smooth01(.5+.67*Math.cos(a+seed));
   foot[1]*=1-.82*tongue;
   foot[0]=lerp(foot[0],r[3][0],.51*tongue);
   foot[2]=lerp(foot[2],r[3][2],.51*tongue);
  }
  const shelf=landingEnd?mid(r[1],foot,.42):mid(r[1],foot,.28+.13*Math.sin(seed+a*4));
  if(landingEnd)shelf[1]=.39;
  const brow=mid(foot,r[3],crag);
  brow[0]=lerp(brow[0],foot[0],.68);brow[2]=lerp(brow[2],foot[2],.68);
  const lip=mid(brow,r[3],.36+.41*rand());
  const foam=mid(r[0],r[1],.55);foam[1]=.064;
  return [r[0],foam,r[1],shelf,foot,brow,lip,r[3]];
 });
 for(let j=0;j<N;j++){
  const a=profile[j],b=profile[(j+1)%N],shade=.86+rand()*.27;
  const band=(i,c)=>m.quad(a[i],b[i],b[i+1],a[i+1],c);
  band(0,blend(k[7],k[9],.33));band(1,blend(k[7],k[9],.63));
  band(2,tone(quay?basalt:rock?stone:blend(k[4],sand,.75),shade));
  band(3,tone(quay?blend(basalt,NAVY,.25):rock?stone:blend(k[4],sand,rand()*.57),shade));
  band(4,tone(quay?basalt:cold?blend(k[4],col(0x86c2d2),.6):k[4],shade*(dry?1.08:.93)));
  band(5,tone(k[4],shade*1.15));band(6,tone(rock?stone:grass,shade));
  m.tri(a[7],b[7],[x,h,z],tone(rock?stone:k[5],shade*1.05));
  if(rock||lite||j===landing)continue;
  if(lot?.near&&!lot.floe&&radius>7&&j!==landing&&Math.sin(j*4.18+seed)>.12){
   const root=mid(a[5],b[5],.42);
   const d=mid(a[6],b[6],.59),tile=dry?foliageTiles.reeds:cold?foliageTiles.fern:foliageTiles.grass;
   for(let i=0;i<3;i++){
    const pos=mid(root,d,i*.35),h=.88+.35*Math.cos(i*5+j);
    plantClump(m,add(pos,[0,-.17,0]),.77,h,tile,cold?[1.45,1.26,2.35]:[1,.96,.85],i+j+seed,i);
   }
  }
  if(rand()<.55){
   const u=.11+rand()*.49,size=Math.min(radius*.075,1.42)*(.58+.53*rand());
   for(let i=0;i<3;i++){
    const v=u+.11*i,base=mid(a[2],b[2],v);base[1]=.094;
    shoreOutcrop(m,base,size*(1-i*.23),stone,rand);
   }
  }
  // Narrow vertical seams break up the broad horizontal shelves.
  if(radius>9&&rand()<.56){
   const u=rand()*.57,root=mid(a[3],b[3],u),crown=mid(a[5],b[5],u);
   const push=v=>[v[0]+(v[0]-x)*.064,v[1],v[2]+(v[2]-z)*.064];
   const high=push(crown),low=push(root),c=blend(stone,k[4],.42*rand());
   m.quad(low,mid(a[3],b[3],u-.13),mid(a[5],b[5],u-.15),high,tone(c,.94));
   m.quad(low,high,mid(a[5],b[5],u+.22),mid(a[3],b[3],u+.31),tone(c,1.16));
   m.tri(high,mid(a[5],b[5],u-.15),mid(a[5],b[5],u+.22),tone(sand,.87));
  }
  if(rand()<.43&&radius>8){
   const base=mid(a[6],b[6],.25+rand()*.48);
   for(let i=0;i<2;i++){
    const pos=mid(base,a[7],i*.22);
    shoreOutcrop(m,pos,(.50+rand()*.85)*Math.min(1,radius/13),tone(grass,.73+rand()*.35),rand);
   }
  }
 }
 return m.seal();
}
function pierMesh(d,id,lite=false){
 const m=new Mesh(),plank=col(id===2?0x8c9fa4:0xc68959),post=col(0x6a493a);
 const p=(f,l,y)=>add(add(d.start,add(mul(d.dir,f),mul(d.side,l))),[0,y,0]);
 const decks=Math.ceil(d.length/.52),step=d.length/decks,end=d.length,w=d.width;
 for(let i=0;i<decks;i++){
  const f=i*step+.008;
  m.quad(p(f,-w,1.08),p(f+step-.016,-w,1.08),p(f+step-.016,w,1.08),p(f,w,1.08),tone(plank,.92+.12*Math.sin(i*11.7)));
 }
 for(const s of [-1,1]){
  const l=w*s;
  m.quad(p(0,l,.68),p(end,l,.68),p(end,l,1.06),p(0,l,1.06),tone(plank,.69));
  for(let f=end-.18;f>0;f-=2.4){
   tube(m,p(f,l,-.85),p(f,l,1.55),.18,.156,post,6);
   tube(m,p(f,l,1.36),p(f,l,1.56),.17,.166,CHALK,6);
  }
  if(!lite)for(const f of [end-.64,end-3.37]){
   const tire=(a,r)=>p(f+Math.cos(a)*r,l+s*.08,.86+Math.sin(a)*r);
   for(let j=0;j<10;j++){
    const a=TAU*j/10,b=TAU*(j+1)/10;
    m.quad(tire(a,.35),tire(b,.35),tire(b,.177),tire(a,.177),NAVY);
   }
  }
 }
 m.quad(p(end,-w,.68),p(end,w,.68),p(end,w,1.08),p(end,-w,1.08),post);
 const rail=(a,b,r,c=post)=>tube(m,a,b,r,r,c,5);
 rail(p(end-1.4,-w+.12,1.07),p(end-1.4,-w+.12,4.25),.074,NAVY);
 for(const l of [-w+.23,w-.23]){
  rail(p(end-4.52,l,1.05),p(end-4.52,l,4.05),.089);
  rail(p(end-2.34,l,1.05),p(end-2.34,l,3.55),.089);
 }
 const canvas=col(id===2||id===6?0xc14537:id===4?0xdb5932:0x267977);
 for(let j=0;j<7;j++){
  const a=lerp(-w,w,j/7),b=lerp(-w,w,(j+1)/7),c=j%2?CHALK:canvas;
  m.quad(p(end-4.65,a,4.07),p(end-4.65,b,4.07),p(end-2.22,b,3.53),p(end-2.22,a,3.53),c);
  m.quad(p(end-2.22,a,3.53),p(end-2.22,b,3.53),p(end-2.22,b,3.18),p(end-2.22,a,3.18),c);
 }
 const crate=(f,l,y)=>{
  const a=p(f,l,y);
  box(m,...a,.39,.65,.36,plank);
  for(const h of [.04,.46])box(m,...p(f,l,y+h),.41,.10,.38,post);
 };
 crate(end-3.83,-.53,1.08);crate(end-3,-.53,1.08);
 if(!lite){
  crate(end-3.66,-.56,1.73);
  const ring=(angle,r)=>p(end-1.24,1.05+Math.cos(angle)*r,1.84+Math.sin(angle)*r);
  rail(p(end-1.33,.97,1.08),p(end-1.33,.97,2.31),.093);
  for(let j=0;j<12;j++){
   const a=TAU*j/12,b=TAU*(j+1)/12;
   m.quad(ring(a,.46),ring(b,.46),ring(b,.245),ring(a,.245),j%3?RED:CHALK);
  }
  rail(p(end-2.34,.86,3.47),p(end-2.34,.86,3.02),.044,NAVY);
  tube(m,p(end-2.34,.86,2.69),p(end-2.34,.86,3.02),.18,.16,col(0xffd975),6);
 }
 return m.seal();
}
function mooredBoat(s,id){
 const m=new Mesh(),fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw),p=(f,l,y)=>[s.x+fx*f-fz*l,y,s.z+fz*f+fx*l];
 const stations=[[-2.6,.31],[-1.55,.86],[.6,.91],[1.7,.65],[2.7,.02]];
 const accent=s.variant?col(0x288c91):RED,paint=col(0x224361);
 for(let i=1;i<stations.length;i++){
  const [a,wa]=stations[i-1],[b,wb]=stations[i];
  for(const l of [-1,1]){
   m.quad(p(a,l*wa*.68,-.24),p(b,l*wb*.68,-.24),p(b,l*wb,.38),p(a,l*wa,.38),paint);
   m.quad(p(a,l*wa,.38),p(b,l*wb,.38),p(b,l*wb,.52),p(a,l*wa,.52),accent);
  }
  m.quad(p(a,-wa,.52),p(b,-wb,.52),p(b,wb,.52),p(a,wa,.52),CHALK);
 }
 m.quad(p(-2.6,-.31,.52),p(-2.6,.31,.52),p(-2.6,.21,-.22),p(-2.6,-.21,-.22),paint);
 const top=(id===2?5.3:6.9)*clamp(s.scale??1,.88,1.08);
 tube(m,p(.24,0,.50),p(.24,0,top),.072,.035,NAVY,6);
 for(const j of [-1,1]){
  const f=j===1?2.22:-1.98,l=j===1?-.21:.38;
  const sail=(u,v)=>p(lerp(.24,f,v*(1-u)),l*v*(1-u)+.28*Math.sin(v*PI)*(1-u),lerp(1.2,top-(j===1?.75:.24),u));
  for(let row=0;row<6;row++)for(let col=0;col<3;col++){
   const a=row/6,b=(row+1)/6,c=col/3,d=(col+1)/3;
   const cloth=tone(row===(j>0?1:3)?accent:CHALK,.93+.045*col);
   if(row===5)m.tri(sail(a,c),sail(a,d),sail(1,.5),cloth);
   else m.quad(sail(a,c),sail(a,d),sail(b,d),sail(b,c),cloth);
  }
  tube(m,sail(0,1),p(j*2.46,0,.54),.022,.022,NAVY,3);
 }
 tube(m,p(-2.11,.38,1.2),p(.24,0,1.2),.049,.049,NAVY,5);
 m.tri(p(.24,0,top),p(.24,0,top-.43),p(-.74,.22,top-.32),accent);
 for(const l of [-.46,.46]){
  m.quad(p(-1.24,l,.52),p(.53,l,.52),p(.33,l,.86),p(-1.08,l,.86),paint);
  m.quad(p(-1.05,l*1.02,.65),p(.25,l*1.02,.65),p(.25,l*1.02,.78),p(-1.05,l*1.02,.78),MINT);
 }
 m.quad(p(-1.11,-.49,.86),p(.36,-.49,.86),p(.36,.49,.86),p(-1.11,.49,.86),CHALK);
 return m.seal();
}
function buoyMesh(style,id){
 const m=new Mesh(),c=style%2?CHALK:RED;
 cyl(m,0,-.22,0,.43,.40,.52,NAVY,7);cyl(m,0,.20,0,.67,.51,.18,c,7);
 cyl(m,0,.52,0,.14,.37,.31,style%2?col(0x438f87):CHALK,7);
 if(style<2){
  cyl(m,0,.8,0,1.16,.055,.04,NAVY,5);
  const flag=style%2?col(0x16bda3):RED;
  m.quad([0,1.94,0],[.74,1.83,.19],[.74,1.55,.19],[0,1.48,0],flag);
  m.tri([.74,1.83,.19],[1.01,1.69,.12],[.74,1.55,.19],CHALK);
 }
 if(style>=2){cyl(m,0,.81,0,.60,.072,.045,NAVY,6);cyl(m,0,1.35,0,.16,.105,.08,id===2?MINT:GOLD,6);}
 return m.seal();
}
function buoyPose(o,g,t){
 const motion=g.buoyMotion.get(o.id),x=o.x+(motion?.x||0),z=o.z+(motion?.z||0),w=seaAt(x,z,t,g.r.id);
 if(o.base>.3)return [x,o.base+.03,z,0];
 const wake=motion?Math.min(.24,.095*Math.hypot(motion.vx,motion.vz)):0;
 return [x,w.h+.045+wake,z,clamp(w.dx*.7+(motion?.vx||0)*.09,-.43,.43)];
}
function finishLineMesh(r){
 const a=r.at(0),m=new Mesh(),h=6.25,bright=col(0xe78852);
 const p=(side,y,along=0)=>[a.x-a.fz*side+a.fx*along,Math.max(0,a.h+a.bank*side)+y,a.z+a.fx*side+a.fz*along];
 for(const sign of [-1,1]){const w=a.w*sign,base=p(w,0);
  const tier=(y,dh,ra,rb,c)=>cyl(m,base[0],base[1]+y,base[2],dh,ra,rb,c,8);tier(h,.18,.16,.12,NIGHT(r.id)?MINT:GOLD);
  tier(0,.42,1.08,1.03,NAVY);tier(.41,.52,1.04,.76,bright);tier(.91,h-.91,.22,.12,CHALK);tier(2.1,.69,.245,.23,bright);
  m.quad(p(w,h),p(w-sign*1.66,h),p(w-sign*1.66,h-1.8),p(w,h-2.3),bright);
  m.quad(p(w,h-.34,.02),p(w-sign*1.66,h-.34,.02),p(w-sign*1.66,h-.55,.02),p(w,h-.55,.02),CHALK);}
 if(r.landOnly||r.district){
  const stripe=(side,along)=>{const [x,,z]=p(side,0,along);return [x,surfaceAt(r,a,x,z)+.055,z];};
  const tile=1.12,half=Math.floor(a.w/tile);
  for(let j=-half;j<half;j++)for(let row=0;row<2;row++){
   const x=j*tile,z=row*tile;
   m.quad(stripe(x,z),stripe(x+tile,z),stripe(x+tile,z+tile),stripe(x,z+tile),(j+row)%2?CHALK:NAVY);
  }
 }
 for(let j=0;j<26;j++)for(let t=0;t<2;t++){const w=-a.w+j*2*a.w/26,v=w+2*a.w/26,y=h-t*.34;m.quad(p(w,y),p(v,y),p(v,y-.34),p(w,y-.34),(j+t)%2?CHALK:NAVY);}
 return m.seal();
}
function ridgeMeshes(r,world,lite){
 if(r.summit)return summitMeshes(r,world,lite);
 const k=PALETTES[r.id],result=[],[x0,z0,x1,z1]=r.bounds,step=r.frozen||r.id===8&&r.tour?14:26,tile=step*6;
 const vertex=(x,z)=>[x,terrainHeight(r,x,z),z];
 const joined=pinePartner(r);
 for(let x=Math.floor((x0-(joined?400:180))/tile)*tile;x<x1+(joined?690:180);x+=tile)for(let z=joined?-1092:Math.floor((z0-180)/tile)*tile;z<z1+180;z+=tile){
  const m=new Mesh();for(let i=0;i<6;i++)for(let j=0;j<6;j++){
   const ax=x+i*step,az=z+j*step,shade=.96+.039*Math.sin(ax*.018+az*.022)+.031*Math.cos(az*.034);
   let dye=tone(k[5],shade);
   if(joined&&springTile(ax,az)){springBedTile(m,r,ax,az,dye);continue;}
   if(joined&&z< -924){
    const ground=alpineDye(ax+7,terrainHeight(r,ax+7,az+7),az+7,1);
    dye=blend(ground,dye,smooth01((az+1099)/168));
   }
   if(joined&&Math.abs(az+945)<76){
    const channel=smooth01((ax-426)/84)*smooth01((1426-ax)/84);
    dye=blend(dye,[.45,.39,.34],channel*smooth01(gorgeDepth(ax+7,az+7)*6));
   }
   if(joined&&lite&&az> -896){
    // Software mode shades one face at a time. Bake a few broad fields
    // into the existing tiles rather than introducing another draw layer.
    const row=Math.floor(az/84),strip=Math.floor((ax+row*29)/(112+28*(row&1)));
    const patch=blend([.30,.48,.27],[.81,.73,.38],.5+.5*Math.sin(strip*13.27+row*8.17));
    dye=blend(dye,patch,.69*smooth01((az+896)/196));
   }
   m.quad(vertex(ax,az),vertex(ax,az+step),vertex(ax+step,az+step),vertex(ax+step,az),dye);
  }
  if(joined){
   if(z< -924)markAlpine(m,0);
   else m.farmland=true;
  }
  result.push(m.seal());
 }
 if(joined)polishHills(result);
 const woods=new Map(),batch=(x,z)=>{const key=Math.floor(x/105)+','+Math.floor(z/105);if(!woods.has(key))woods.set(key,new Mesh());return woods.get(key);};
 for(const s of world.trees){const m=batch(s.x,s.z);
  if(r.frozen){iceSpur(m,s,lite);continue;}
  tree(m,s.x,s.base,s.z,s.height,k,8,lite);
  if(!lite&&s.height>9)tree(m,s.x+2.4,s.base-.05,s.z+1.5,s.height*.44,k,8,lite);}
 const hut=r.at(r.length*.34),hx=hut.x-hut.fz*(hut.w+23),hz=hut.z+hut.fx*(hut.w+23);
 if(!r.frozen)house(batch(hx,hz),hx,ridgeSurface(hx,hz).h-.47,hz,2.8,col(0x9f644a));
 if(!lite&&r.id===8&&r.tour)woodlandEdge(r,batch);
 for(const m of woods.values())result.push(m.seal());return result;
}
function environment(r,lite=false,mechanisms=true,secondary=false){
 const partner=pinePartner(r);
 const k=PALETTES[r.id],parts=secondary?[]:distantLandmarks(r,lite);
 const world=r.world||(r.world=makeChart(r));
 // Unmarked scenery participates in body queries. These groups have
 // independent collision/height solvers, including moving mechanisms.
 const physical=(m,kind='chart')=>{m.collision=kind;return m;};
 if(!secondary)parts.push(...fixtureMeshes(r));
 if(r.tour?.narrows)parts.push(physical(narrowScenery(r,lite)));
 if(r.coastal&&r.id===3)parts.push(...saltVillage(r,lite));
 if(r.district)parts.push(...townMeshes(r,world,lite));
 if(r.landOnly)parts.push(...ridgeMeshes(r,world,lite));
 if(r.id===8){if(r.tour)parts.push(...gorgeMeshes(r,lite));parts.push(quarryMesh(r));if(mechanisms)parts.push(physical(flywayMesh(r),'deck'));}
 if(r.caves){parts.push(...world.glaciers.map(m=>physical(m)));for(const [start,end] of r.caves)parts.push(iceCavern(r,start,end));}
 if(world.headlands)for(const site of world.headlands)parts.push(headlandMesh(site,r.id,lite));
 const harbor=harborPlan(r,world);
 for(const site of [...world.islands,...world.rocks])parts.push(island(site,k,r.id,lite,harbor.get(site)));
 for(const pier of world.piers)parts.push(pierMesh(pier,r.id,lite));
 for(const sail of world.sails)parts.push(mooredBoat(sail,r.id));
 if(!secondary)parts.push(finishLineMesh(r),...timingMesh(r));
 parts.push(...venueMeshes(r,lite||secondary,!secondary).map(m=>physical(m)));
 parts.push(...world.signMeshes);
 for(const jump of r.flights)parts.push(physical(flightDeck(r,jump),'deck'));
 for(const run of pavementChunks(r))parts.push(physical(roadMesh(r,run,lite),'road'));
 parts.push(...guardrailMeshes(world.rails.concat(world.cornerRails)));
 if(mechanisms)for(const f of world.features)if(['ramp','pad','boom','lock'].includes(f.kind))parts.push(physical(mechanismBase(f),'device'));
 if(r.id>=3&&!r.landOnly&&!r.district)parts.push(circuitLandmark(r));
 if(partner&&!secondary)parts.push(...environment(partner,lite,false,true),loggingRoadMesh());
 return parts;
}

function headlandMesh(site,id,lite){
 const m=new Mesh(),{x,z,h,radius,fx,fz,sign,crane}=site;
 if(id===5){
  const p=(a,b,y)=>[x+a*fx-b*fz*sign,h+y,z+a*fz+b*fx*sign];
  const beam=(a,b,r,c)=>tube(m,p(...a),p(...b),r,r,c,4);
  const block=(a,b,y,l,w,rise,c)=>{
   const corners=[p(a-l,b-w,y),p(a+l,b-w,y),p(a+l,b+w,y),p(a-l,b+w,y)],top=corners.map(v=>add(v,[0,rise,0]));
   for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(corners[i],corners[j],top[j],top[i],tone(c,i%2?.81:1));}
   m.quad(...top,tone(c,1.09));
  };
  for(const a of [-9,9])for(const b of [-6,6])beam([a,b,-h-2],[a,b,-1],1.42,NAVY);
  block(0,0,-1.5,11,8,1.5,col(0x655854));
  const crates=[0xab4c38,0x3e808a,0xd28d3e,0x536578,0x2d596f];
  for(const a of [-5,5])for(const b of [-3.8,3.8]){
   const count=crane?1:1+Math.floor(2.9*(.5+.49*Math.sin(x+a*3+b)));
   for(let j=0;j<count;j++){
    const k=col(crates[Math.floor(Math.abs(x+2*a+b+j))%crates.length]);
    block(a,b,j*2.67,4.65,1.56,2.60,k);
    if(!lite)for(let i=-4;i<=4;i++)beam([a+i,b-1.58,j*2.67+.1],[a+i,b-1.58,j*2.67+2.53],.085,tone(k,.7));
   }
  }
  if(crane){
   const amber=col(0xe99031);
   for(const a of [-2.5,2.5])for(const b of [-1,1]){
    beam([a*1.55,b*6,0],[a,b*2,15],.65,amber);
    beam([a,b*2,15],[a,2,24],.28,amber);
   }
   block(0,0,14,3.8,4,1.6,amber);block(0,-2,15.6,2.3,2,2.7,CHALK);block(0,-2,16.3,2.4,2.1,1.45,NAVY);
   block(0,0,18.5,1.2,15,.94,amber);
   for(const b of [-14.4,14.4])for(const a of [-1,1])beam([a,2,24],[a,b,19],.11,NAVY);
   for(const a of [-1,1])beam([a,-12,19],[a,-12,10],.067,NAVY);
   block(0,-12,9.5,1.45,.77,.63,GOLD);
  }
 }else{
  const a=col(id===7?0x343442:id===4?0xc37f5a:0xab5944);
  const b=col(id===7?0x58414e:id===4?0xf8deae:0xe59460);
  const r=rng(Math.floor((x+2000)*344+(z+2000)*59)),n=lite?7:11;
  const bands=[[0,1],[.34,.84],[.35,.88],[.62,.79],[.68,.78],[.82,.65],[.85,.71],[.97,.52],[1,.44]];
  const cliff=(cx,cz,height,w)=>{
   const angles=Array.from({length:n},(_,i)=>(i+r()*.46)*TAU/n);
   const left=r()*.24-.12,lean=r()*.24-.12,pitch=r()*.17-.085,cap=r()*.37+.48;
   let prev;
   for(const [j,[t,reach]] of bands.entries()){
    const color=id===4&&j>=7?CHALK:j===2||j===4||j===7?b:tone(a,.81+.29*r());
    const ring=angles.map((theta,i)=>{
     const erosion=1-.21*t*(.5+.5*Math.sin(i*4+cx))+r()*.06;
     const d=w*reach*erosion;
     return [cx+d*Math.sin(theta)+left*t*w,-1+t*(height+1)*(1+pitch*Math.cos(theta)+.019*Math.sin(i*2)),cz+d*Math.cos(theta)+lean*t*w];
    });
    for(let i=0;i<n;i++){
     const k=(i+1)%n;
     if(prev)m.quad(prev[i],prev[k],ring[k],ring[i],tone(color,.82+.21*r()));
     if(j===bands.length-1)m.tri(ring[i],ring[k],[cx+left*w,height,cz+lean*w],tone(color,cap+.28));
    }
    prev=ring;
   }
  };
  cliff(x,z,h,radius);
  for(let i=0;i<(lite?1:3);i++){
   const theta=i*2.094+x,d=radius*.71;
   cliff(x+Math.sin(theta)*d,z+Math.cos(theta)*d,h*(.39+.5*r()),radius*(.26+r()*.15));
  }
  if(id===7){
   for(let i=0;i<3;i++){
    const z0=z+Math.cos(i+x)*radius*.28;
    tube(m,[x,h-3,z0],[x+radius*.34,h+.32,z0+1],.63,.17,col(0xf96237),5);
   }
  }
 }
 return m.seal();
}
