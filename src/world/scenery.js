function island(site,k,id,lite){
 const {x,z,h,radius,rings,seed,hero,rock}=site,m=new Mesh(),rand=rng(seed+913),N=rings.length;
 for(let j=0;j<N;j++){
  const a=rings[j],b=rings[(j+1)%N],shade=.94+.09*Math.cos(j*TAU/N+.6);
  const mid=(p,q,t)=>p.map((v,i)=>lerp(v,q[i],t));
  m.quad(a[0],b[0],b[1],a[1],blend(k[7],k[9],.42));
  m.tri(a[1],b[1],b[2],tone(rock?k[4]:blend(k[4],id===6?col(0xeef4f2):col(0xf0d9a4),.62),shade*.92));m.tri(a[1],b[2],a[2],tone(rock?k[4]:blend(k[4],id===6?col(0xeef4f2):col(0xf0d9a4),.48),shade*.98));
  const ledgeA=mid(a[2],a[3],.34),ledgeB=mid(b[2],b[3],.34);
  m.quad(a[2],b[2],ledgeB,ledgeA,id===6?blend(k[4],col(0x8bccd6),.6):tone(k[4],id===1?1.19:1.03));
  m.tri(ledgeA,ledgeB,b[3],tone(k[4],shade*1.12));m.tri(ledgeA,b[3],a[3],tone(k[4],shade));
  const top=id===6?col(0xe5efeb):rock&&id!==2?blend(k[4],CHALK,.12):k[5];
  m.tri(a[3],b[3],[x,h,z],tone(top,shade*1.06));
 }
 if(hero)landmark(m,x,h,z,id);
 if(rock)return m.seal();
 const trees=hero?5:Math.floor(radius*(lite?.16:.42));
 for(let i=0;i<trees;i++){
  const a=rand()*TAU,dist=(hero?.38:.46)*radius*Math.sqrt(rand());
  if(hero&&dist<5)continue;
  const tint=[tone(k[6],.82+rand()*.3),blend(k[6],k[5],.35+rand()*.3),blend(k[6],col(id===6?0xdfeef0:0x3f6b3a),.4)][Math.floor(rand()*3)];
  const kk=k.slice();kk[6]=tint;
  tree(m,x+Math.cos(a)*dist,h*(.98-.5*(dist/radius)),z+Math.sin(a)*dist*.8,2.6+rand()*6.4,kk,id);
 }
 if(!hero&&!lite){
  for(let i=0,n=Math.floor(radius*.18);i<n;i++){const a=rand()*TAU,d=radius*(.62+rand()*.3),s=.5+rand()*1.3;
   box(m,x+Math.cos(a)*d,h*.14,z+Math.sin(a)*d*.85,s,s*.9,s*.8,tone(k[4],.75+rand()*.35));}
 }
 if(!hero&&radius>14&&rand()<.8){
  const roofs=[RED,col(0x3d6f8c),col(0xe0a048),col(0x5b8a5a),col(0x9a4b6a)],homes=Math.min(6,1+Math.floor(radius/9));
  for(let i=0;i<homes;i++){const a=rand()*TAU,d=i?radius*(.15+rand()*.2):0,hx=x+Math.cos(a)*d,hz=z+Math.sin(a)*d*.8;
   house(m,hx,h*(.97-.45*d/radius)-.2,hz,1.1+rand()*.7,id===2?col(0x6291a0):roofs[Math.floor(rand()*roofs.length)]);
   if(id===2||id===6)box(m,hx-.8,h*(.97-.45*d/radius)+.7,hz+1.5,.40,.54,.04,col(0xffcd7c));}
 }
 if(id===1&&radius>12&&!hero){
  for(let i=0;i<3;i++){const xx=x+(rand()-.5)*radius*.7,zz=z+(rand()-.5)*radius*.52,top=h*(.28+rand()*.4);
   tube(m,[xx,h*.82,zz],[xx+.5,h*.82+top,zz-.3],2.1+rand()*1.0,1.15,k[4],6);}
 }
 return m.seal();
}
function pierMesh(d,id){
 const m=new Mesh(),plank=col(id===2?0x8c9fa4:0xb7825e),post=col(0x644f47);
 const p=(f,l,y)=>add(add(d.start,add(mul(d.dir,f),mul(d.side,l))),[0,y,0]);
 const decks=Math.ceil(d.length/.58),step=d.length/decks;
 for(let i=0;i<decks;i++){let f=i*step+.017,end=(i+1)*step-.017;
  m.quad(p(f,-d.width,1.08),p(end,-d.width,1.08),p(end,d.width,1.08),p(f,d.width,1.08),tone(plank,.91+.09*Math.sin(i*12)));}
 for(const l of [-d.width,d.width]){
  m.quad(p(0,l,.78),p(d.length,l,.78),p(d.length,l,1.06),p(0,l,1.06),tone(plank,.69));
  for(let f=.35;f<d.length;f+=2.9){tube(m,p(f,l,-.55),p(f,l,1.48),.15,.13,post,6);}
 }
 const q=p(d.length-1.4,-d.width+.12,1.07);cyl(m,q[0],q[1],q[2],3.18,.074,.046,NAVY,6);
 for(const [f,l] of [[1.6,.22],[2.7,.4]]){const a=p(f,l,1.08);box(m,a[0],a[1],a[2],.43,.62,.40,plank);}
 return m.seal();
}
function mooredBoat(s,id){
 const m=new Mesh(),fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw),p=(f,l,y)=>[s.x+fx*f-fz*l,y,s.z+fz*f+fx*l];
 const stations=[[-2.6,.31],[-1.55,.86],[.6,.91],[1.7,.65],[2.7,.02]];
 for(let i=1;i<stations.length;i++){const [a,wa]=stations[i-1],[b,wb]=stations[i];
  for(const l of [-1,1])m.quad(p(a,l*wa*.68,-.24),p(b,l*wb*.68,-.24),p(b,l*wb,.51),p(a,l*wa,.51),l>0?NAVY:col(0x416576));
  m.quad(p(a,-wa,.52),p(b,-wb,.52),p(b,wb,.52),p(a,wa,.52),CHALK);}
 const mH=id===2?4.6:6.7;tube(m,p(.24,0,.50),p(.24,0,mH),.076,.036,NAVY,6);
 const accent=s.variant?col(0x439f9c):RED;
 m.tri(p(.21,.02,mH-.18),p(-1.97,.39,1.27),p(.20,.03,1.18),CHALK);
 m.tri(p(.21,.05,mH-.18),p(.63,.03,mH-1.7),p(.19,.05,mH-1.7),accent);
 m.tri(p(.24,0,mH-.72),p(2.23,-.23,1.03),p(.51,0,1.27),tone(CHALK,.87));
 tube(m,p(-1.9,.39,1.23),p(.22,0,1.14),.045,.045,NAVY,5);return m.seal();
}
function buoyMesh(style,id){
 const m=new Mesh(),c=style%2?CHALK:RED;
 cyl(m,0,-.22,0,.43,.40,.52,NAVY,7);cyl(m,0,.20,0,.67,.51,.18,c,7);
 cyl(m,0,.52,0,.14,.37,.31,style%2?col(0x438f87):CHALK,7);
 if(style>=2){cyl(m,0,.81,0,.60,.072,.045,NAVY,6);cyl(m,0,1.35,0,.16,.105,.08,id===2?MINT:GOLD,6);}
 return m.seal();
}
function buoyPose(o,g,t){
 const motion=g.buoyMotion.get(o.id),x=o.x+(motion?.x||0),z=o.z+(motion?.z||0),w=seaAt(x,z,t,g.r.id);
 if(o.base>.3)return [x,o.base+.03,z,0];
 return [x,w.h+.045,z,clamp(w.dx*.7+(motion?.vx||0)*.066,-.43,.43)];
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
function forkSign(r,b){
 const m=new Mesh(),p=r.at(b.start-12),lateral=q=>(q.x-p.x)*(-p.fz)+(q.z-p.z)*p.fx;
 const split=Math.sign(lateral(b.at(b.start+24))-lateral(r.at(b.start+24)))||1;
 const where=(along,side,y)=>[p.x+p.fx*along-p.fz*side,Math.max(0,p.h)+y,p.z+p.fz*along+p.fx*side];
 const outer=-split*(p.w+1.9),pt=(x,y)=>where(0,outer+x,y);
 tube(m,pt(0,0),pt(0,4.0),.13,.1,NAVY,5);
 m.quad(pt(-1.75,2.45),pt(1.75,2.45),pt(1.75,4.75),pt(-1.75,4.75),NAVY);
 const mark=(x,y)=>where(-.04,outer+x,y);
 for(const [sgn,hue] of [[-1,split===-1?MINT:CHALK],[1,split===1?MINT:CHALK]]){
  const d=sgn;m.quad(mark(-.11,2.72),mark(.11,2.72),mark(.11+d*.90,3.79),mark(-.11+d*.90,3.79),hue);
  m.tri(mark(d*.46,3.81),mark(d*1.32,4.38),mark(d*1.19,3.36),hue);
 }
 const role=forkStrategy(b),decal=role==='express'?GOLD:role==='supply'?MINT:CHALK;
 m.quad(pt(-1.45,1.22),pt(1.45,1.22),pt(1.45,2.40),pt(-1.45,2.40),NAVY);
 if(role==='supply'){
  m.quad(mark(-.76,1.52),mark(.61,1.52),mark(.61,2.10),mark(-.76,2.10),decal);
  m.quad(mark(.60,1.68),mark(.82,1.68),mark(.82,1.94),mark(.60,1.94),decal);
 }else for(const dx of role==='express'?[-.59,.36]:[-.15]){
  m.quad(mark(dx-.47,1.47),mark(dx-.16,1.47),mark(dx+.46,1.82),mark(dx+.09,1.82),decal);
  m.quad(mark(dx+.09,1.82),mark(dx+.46,1.82),mark(dx-.16,2.18),mark(dx-.47,2.18),decal);
 }return m.seal();
}
function ridgeMeshes(r,world,lite){
 const k=PALETTES[r.id],result=[],[x0,z0,x1,z1]=r.bounds,step=r.frozen?14:26,tile=step*6;
 const vertex=(x,z)=>[x,terrainHeight(r,x,z),z];
 for(let x=Math.floor((x0-180)/tile)*tile;x<x1+180;x+=tile)for(let z=Math.floor((z0-180)/tile)*tile;z<z1+180;z+=tile){
  const m=new Mesh();for(let i=0;i<6;i++)for(let j=0;j<6;j++){
   const ax=x+i*step,az=z+j*step,shade=.96+.039*Math.sin(ax*.018+az*.022)+.031*Math.cos(az*.034);
   m.quad(vertex(ax,az),vertex(ax,az+step),vertex(ax+step,az+step),vertex(ax+step,az),tone(k[5],shade));
  }result.push(m.seal());
 }
 const woods=new Map(),batch=(x,z)=>{const key=Math.floor(x/105)+','+Math.floor(z/105);if(!woods.has(key))woods.set(key,new Mesh());return woods.get(key);};
 for(const s of world.trees){const m=batch(s.x,s.z);
  if(r.frozen){const y=s.base,h=s.height,rock=col(0x73a7ba);
   tube(m,[s.x,y-.5,s.z],[s.x+h*.12,y+.62*h,s.z],h*.29,h*.23,rock,5);
   tube(m,[s.x+h*.12,y+.62*h,s.z],[s.x+h*.23,y+h,s.z+.12*h],h*.23,0,col(0xc7e9ec),5);continue;}
  tree(m,s.x,s.base,s.z,s.height,k,8);
  if(!lite&&s.height>9)tree(m,s.x+2.4,s.base-.05,s.z+1.5,s.height*.44,k,8);}
 const hut=r.at(r.length*.34),hx=hut.x-hut.fz*(hut.w+23),hz=hut.z+hut.fx*(hut.w+23);
 if(!r.frozen)house(batch(hx,hz),hx,ridgeSurface(hx,hz).h-.47,hz,2.8,col(0x9f644a));
 for(const [i,u] of [.073,.124,.227,.334,.410,.555,.676,.760,.871].entries()){
  const q=r.at(r.length*u),dir=Math.sign(wrap(r.at(q.s+18).yaw-r.at(q.s-18).yaw))||1;
  for(let j=0;j<3;j++){const p=r.at(q.s+j*8),l=-dir*(p.w+2.7),x=p.x-p.fz*l,z=p.z+p.fx*l,y=terrainHeight(r,x,z)+.47,mesh=batch(x,z);
   const edge=(s,h)=>[x-p.fz*s,y+h,z+p.fx*s];tube(mesh,edge(0,-.4),edge(0,2.25),.12,.085,NAVY,5);
   mesh.quad(edge(-1.5,1.0),edge(1.5,1),edge(1.5,2.38),edge(-1.5,2.38),CHALK);
   const point=(s,h)=>{const a=edge(s*dir,h);a[0]-=p.fx*.035;a[2]-=p.fz*.035;return a;};
   mesh.quad(point(-.85,2.28),point(-.10,2.28),point(.7,1.67),point(-.05,1.67),RED);mesh.quad(point(-.05,1.67),point(.7,1.67),point(-.12,1.10),point(-.87,1.10),RED);
  }
 }
 for(const m of woods.values())result.push(m.seal());return result;
}
function environment(r,lite=false,mechanisms=true){
 const k=PALETTES[r.id],parts=distantLandmarks(r);
 const world=r.world||(r.world=makeChart(r));
 if(r.district)parts.push(...townMeshes(r,world,lite));
 if(r.landOnly)parts.push(...ridgeMeshes(r,world,lite));
 if(r.id===8){parts.push(quarryMesh(r));if(mechanisms)parts.push(flywayMesh(r));}
 if(r.caves){parts.push(...world.glaciers);for(const [start,end] of r.caves)parts.push(iceCavern(r,start,end));}
 for(const site of [...world.islands,...world.rocks])parts.push(island(site,k,r.id,lite));
 for(const pier of world.piers)parts.push(pierMesh(pier,r.id));
 for(const sail of world.sails)parts.push(mooredBoat(sail,r.id));
 parts.push(finishLineMesh(r));
 for(const b of r.topology.branches)parts.push(forkSign(r,b));
 const pave=(road,start,end)=>{
  const chunks=Math.ceil((end-start)/140);
  for(let i=0;i<chunks;i++)parts.push(roadMesh(r,{kind:road.kind,line:road.line,start:lerp(start,end,i/chunks),end:lerp(start,end,(i+1)/chunks)},lite));
 };
 for(const run of pavedRuns(r)){
  if(run.junction)parts.push(junctionMesh(r,run.junction));
  else pave(run,run.start,run.end);
 }
 parts.push(...guardrailMeshes(world.rails));
 for(const bend of r.chicanes)parts.push(chicaneSigns(r,bend));
 if(mechanisms)for(const f of world.features)if(['ramp','pad','boom','lock'].includes(f.kind))parts.push(mechanismBase(f));
 if(r.id>=3&&!r.landOnly&&!r.district)parts.push(circuitLandmark(r));
 return parts;
}
