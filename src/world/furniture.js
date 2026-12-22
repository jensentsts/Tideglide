// Keep the site, contact shape and detachable drawing together. The
// board starts above the post, so a low nose can pass under its edge.
function furniturePlan(r,world,solid){
 const signs=world.signs=[],meshes=world.signMeshes=[];
 const register=(m,start,q,foot,panel,style)=>{
  const [x,y,z]=foot,span=m.data.length;
  if(!Number.isFinite(y)||span<=start)return;
  let reach=0,top=0;
  for(let i=start;i<span;i+=STRIDE){
   reach=Math.max(reach,Math.abs(-(m.data[i]-x)*q.fz+(m.data[i+2]-z)*q.fx));
   top=Math.max(top,m.data[i+1]-y);
  }
  // Don't plant a sign on a different fork or on a cross street.
  const n=r.nearestCorridor(x,z);
  if(n.dist<drivingWidth(n)+.57){m.data.length=start;return;}
  const outline=(w,d)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x-q.fz*u+q.fx*v,z+q.fx*u+q.fz*v]);
  const wide=style==='county',weight=wide?76:style==='fork'?46:26;
  const post=outline(wide?.21:.12,wide?.19:.11),face=outline(reach,wide?.205:.065);
  for(const [vx,vz] of post.concat(face)){
   const near=r.nearestCorridor(vx,vz);
   if(near.dist<drivingWidth(near)+.24){m.data.length=start;return;}
  }
  const o=solid('sign',x,z,reach+.1,post);
  Object.assign(o,{base:y-.36,ground:y,top:top+.36,height:top,style,fx:q.fx,fz:q.fz,
   board:panel,face,width:reach,signPart:{mesh:m,start,end:span}});
  const site={};
  attachRoadProp(r,world,o,site,'sign',weight,wide?10:6,.4+reach*reach/3);
  signs.push(o);breakableSpan(m,start,site);
 };
 const keep=m=>{if(m?.data.length)meshes.push(m);};
 if(r.id===8){
  const f=flyway,count=Math.ceil((f.end-f.landing)/3);
  for(let j=1;j<count;j+=7){
   const s=lerp(f.landing,f.end,j/count);if(s>=f.descent)break;
   const q=r.at(s),d=drivingWidth(q)+1.55,x=q.x-d*q.fz,z=q.z+d*q.fx;
   const post=solid('pier',x,z,.46);post.base=ridgeSurface(x,z).h-.34;post.top=flywayProfile(s).h;
  }
 }
 for(const b of r.topology.branches)keep(forkSign(r,b,register));
 for(const bend of r.chicanes)keep(chicaneSigns(r,bend,register));
 const turns=world.features.filter(f=>f.kind==='apex'&&!r.chicanes.some(b=>b.start-25<f.s&&b.end+25>f.s));
 const signed=turns.map(f=>f.s);
 for(const c of r.corners){
  if(c.radius>38||Math.abs(c.angle)<1.16)continue;
  if(!signed.some(s=>Math.abs(s-c.s)<24))signed.push(c.s);
 }
 if(signed.length)keep(chicaneSigns(r,{apex:signed},register));
 if(r.id===8||r.frozen){
  const batch=()=>new Mesh();
 for(const [i,u] of [.073,.124,.227,.334,.410,.555,.676,.760,.871].entries()){
  const q=r.at(r.length*u),dir=Math.sign(wrap(r.at(q.s+18).yaw-r.at(q.s-18).yaw))||1;
  for(let j=0;j<3;j++){const p=r.at(q.s+j*8),l=-dir*(p.w+2.7),x=p.x-p.fz*l,z=p.z+p.fx*l,y=terrainHeight(r,x,z)+.47,mesh=batch(x,z);
   const edge=(s,h)=>[x-p.fz*s,y+h,z+p.fx*s];tube(mesh,edge(0,-.4),edge(0,2.25),.12,.085,NAVY,5);
   mesh.quad(edge(-1.5,1.0),edge(1.5,1),edge(1.5,2.38),edge(-1.5,2.38),CHALK);
   const point=(s,h)=>{const a=edge(s*dir,h);a[0]-=p.fx*.035;a[2]-=p.fz*.035;return a;};
   mesh.quad(point(-.85,2.28),point(-.10,2.28),point(.7,1.67),point(-.05,1.67),RED);mesh.quad(point(-.05,1.67),point(.7,1.67),point(-.12,1.10),point(-.87,1.10),RED);
   register(mesh,0,p,[x,y,z],1,'bend');keep(mesh.seal());
  }
 }
 }
 if(pinePartner(r)){
  const m=new Mesh(),s=r.summit?143:3596,side=r.summit?1:-1,q=r.at(s);
  pineWaymark(m,r,s,side);register(m,0,q,pavedPoint(r,q,side*(drivingWidth(q)+3.35)),2.54,'county');keep(m.seal());
 }
}
function forkSign(r,b,register){
 const forkTint=col(0xd7afff),guideTint=col(0x78ffe1);
 const m=new Mesh(),p=r.at(b.start-12),lateral=q=>(q.x-p.x)*(-p.fz)+(q.z-p.z)*p.fx;
 const split=Math.sign(lateral(b.at(b.start+24))-lateral(r.at(b.start+24)))||1;
 const where=(along,side,y)=>[p.x+p.fx*along-p.fz*side,Math.max(0,p.h)+y,p.z+p.fz*along+p.fx*side];
 const outer=-split*(drivingWidth(p)+2.28),pt=(x,y)=>where(0,outer+x,y);
 tube(m,pt(0,0),pt(0,4.0),.13,.1,NAVY,5);
 m.quad(pt(-1.75,2.45),pt(1.75,2.45),pt(1.75,4.75),pt(-1.75,4.75),NAVY);
 const mark=(x,y)=>where(-.04,outer+x,y);
 for(const [sgn,hue] of [[-1,split===-1?forkTint:guideTint],[1,split===1?forkTint:guideTint]]){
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
 }
 register(m,0,p,pt(0,0),1.22,'fork');return m.seal();
}

function chicaneSigns(r,bend,register){
 const mesh=new Mesh();
 for(const s of bend.apex){
  const q=r.at(s),angle=wrap(r.at(s+9).yaw-r.at(s-9).yaw),turnSide=Math.sign(angle);
  if(!turnSide)continue;
  const edge=-turnSide*(drivingWidth(q)+2.36),base=Math.max(0,surfaceAt(r,q,q.x-q.fz*edge,q.z+q.fx*edge));
  if(r.topology.branches.some(branch=>{
   if(s<branch.start-35||s>branch.end+35)return false;
   const v=branch.nearest(q.x-q.fz*edge,q.z+q.fx*edge,s);
   return v.dist<drivingWidth(v)+2.2&&Math.abs(base-v.h-v.side*v.bank)<4;
  }))continue;
  const p=(side,up,along=0)=>[q.x-q.fz*(edge+side)+q.fx*along,base+up,q.z+q.fx*(edge+side)+q.fz*along];
  const start=mesh.data.length,foot=p(0,r.landOnly&&q.kind!=='bridge'?-1.9:-.54);
  tube(mesh,foot,p(0,2.2),.10,.085,NAVY,5);
  mesh.quad(p(-1.8,1.36),p(1.8,1.36),p(1.8,2.6),p(-1.8,2.6),NAVY);
  for(const c of [-.83,.62]){const f=(across,up)=>p(c+turnSide*across,up,-.032);
   mesh.quad(f(-.55,2.45),f(-.02,2.45),f(.56,1.99),f(.03,1.99),GOLD);
   mesh.quad(f(.03,1.99),f(.56,1.99),f(-.02,1.51),f(-.55,1.51),GOLD);}
  register(mesh,start,q,p(0,0),1.36,'bend');
 }
 return mesh.seal();
}


