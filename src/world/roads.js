const roadPaint={street:0x626c6b,alley:0xb6a58d,cobbles:0xa79783,creek:0x969c90,slipway:0xa29b87,asphalt:0x596366,bridge:0x51636a,dock:0x7e837e,sand:0xca9767,ice:0x84c4d4,basalt:0x6e6469};
function junctionMesh(r,b){
 const m=new Mesh(),surface=col(roadPaint[b.surface]),bridge=b.surface==='bridge'||b.surface==='dock',n=Math.ceil(Math.max(b.end-b.start,b.length)/2.6);
 let prev=null;
 for(let i=0;i<=n;i++){
  const s=lerp(b.start,b.end,i/n),row=junctionRow(r,b,s),q=row.q;
  const pos=(row,d,y=0)=>{const x=row.q.x-row.q.fz*d,z=row.q.z+row.q.fx*d;return [x,(r.landOnly?ridgeSurface(x,z).h:row.q.h+row.q.bank*d)+y,z];};
  if(prev)for(let j=0;j<2;j++){
   const a=prev.lanes[j],z=row.lanes[j],band=(l1,r1,l2,r2,color,up=0)=>m.quad(pos(prev,l1,up),pos(row,l2,up),pos(row,r2,up),pos(prev,r1,up),color);
   band(a.left,a.right,z.left,z.right,surface);
   if(bridge)band(a.left,a.right,z.left,z.right,NAVY,-.85);
   if((j===0||Math.min(row.gap,prev.gap)>1)&&i%8<4&&a.center>a.left+.25&&a.center<a.right-.25&&z.center>z.left+.25&&z.center<z.right-.25)band(a.center-.15,a.center+.15,z.center-.15,z.center+.15,blend(surface,CHALK,.64),.024);
   for(const side of [-1,1]){
    const inward=side===(j===0?row.sign:-row.sign),clear=Math.min(row.gap,prev.gap);
    if(inward&&clear<1.2)continue;
    const da=side<0?a.left:a.right,dz=side<0?z.left:z.right;
    band(da,da-side*.64,dz,dz-side*.64,i%7<4?GOLD:NAVY,.025);
    if(bridge){m.quad(pos(prev,da),pos(row,dz),pos(row,dz,-.85),pos(prev,da,-.85),NAVY);
     if((!inward||clear>3)&&i%17===0){const post=pos(row,dz);cyl(m,post[0],-.7,post[2],Math.max(.2,post[1]-.14),.48,.42,NAVY,6);}
    }else if(r.landOnly){const reach=Math.min(1.9,inward?clear*.45:1.9);m.quad(pos(prev,da),pos(row,dz),pos(row,dz+side*reach,-.47),pos(prev,da+side*reach,-.47),col(0xb39b76));
    }else{
     const reach=Math.min(6+Math.max(0,q.h)*.4,inward?clear*.45:Infinity),p=pos(prev,da+side*reach),k=pos(row,dz+side*reach);p[1]=k[1]=-.7;
     m.quad(pos(prev,da),pos(row,dz),k,p,tone(surface,.76));
    }
   }
  }prev=row;
 }
 return m.seal();
}
function roadMesh(r,road,lite){
 const m=new Mesh(),surface=col(roadPaint[road.kind]),bridge=road.kind==='bridge'||road.kind==='dock';
 const quarry=r.id===8&&road.start<1705&&road.end>1500;
 const count=Math.ceil((road.end-road.start)/(quarry?1.65:lite?6:4)),sections=[];
 for(let j=0;j<=count;j++){
  const s=lerp(road.start,road.end,j/count),q=r.at(s,road.line),w=drivingWidth(q);
  const bend=wrap(r.at(s+1,road.line).yaw-r.at(s-1,road.line).yaw)/2;
  const p=(side,up=0)=>pavedPoint(r,q,side,bend,up);
  sections.push({q,w,p});
  if(j===0)continue;
  const a=sections[j-1],band=(l0,l1,c,up=0)=>m.quad(a.p(l0*a.w,up),p(l0*w,up),p(l1*w,up),a.p(l1*a.w,up),c);
  const mark=Math.floor((a.q.s+(road.end-road.start)/count*.5)/4.8);
  if(road.kind==='creek'&&q.kind==='water'&&a.q.kind==='water')continue;
  const shade=q.line===MAIN_LINE&&r.caves?r.caves.reduce((v,[a,b])=>v-.33*smooth01(Math.min(q.s-a,b-q.s)/32),1):1;
  band(-1,1,tone(surface,shade*(.985+.015*Math.cos(mark*1.7))));
  if(road.kind==='ice'){
   if(mark%5===1){const lane=.77*Math.sin(mark*2.22),split=p(w*(lane+.12),.052);
    m.tri(a.p(lane*a.w,.049),split,p((lane+.104)*w,.052),col(0x477f9e));
    m.tri(a.p(lane*a.w,.055),split,a.p((lane+.012)*a.w,.055),col(0xd8f7f3));
    m.tri(p((lane+.097)*w,.056),p((lane+.23)*w,.056),a.p((lane+.30)*a.w,.056),col(0xb8eaf0));}
   for(const sign of [-1,1])band(sign*.92,sign*.95,mark%4<2?col(0x75b2cb):CHALK,.038);
  }else if(road.kind==='alley'||road.kind==='cobbles'){if(mark%3===1)m.quad(a.p(-a.w,.021),a.p(a.w,.021),p(w,.021),p(-w,.021),tone(surface,.958));}
  else if(mark%5<3)band(-.014,.014,blend(surface,CHALK,.64),.024);
  for(const sign of [-1,1]){
   if(r.openSide(q,sign*q.w))continue;
   if(r.district){
    if(q.kind==='water'||q.kind==='slipway')continue;
    const da=sign*a.w,d=sign*w,kerb=road.kind==='alley'?.09:.29,path=road.kind==='alley'?.36:2.15;
    m.quad(a.p(da),p(d),p(d,kerb),a.p(da,kerb),col(0xa39684));m.quad(a.p(da,kerb),p(d,kerb),p(d+sign*path,kerb),a.p(da+sign*path,kerb),col(mark%4?0xd0c2a9:0xc4b8a2));continue;
   }
   if(road.kind!=='ice'){band(sign*.86,sign*.89,CHALK,.022);band(sign*.95,sign,tone(r.landOnly?(mark%4<2?RED:CHALK):(mark%4<2?GOLD:NAVY),.90),.029);}
   if(bridge){
    m.quad(a.p(sign*a.w),p(sign*w),p(sign*w,-.85),a.p(sign*a.w,-.85),tone(NAVY,1.23));
    if(q.h>1.2&&j%8===0){const hi=p(sign*w,.86);cyl(m,hi[0],-.65,hi[2],Math.max(.2,hi[1]-.16),.51,.42,blend(NAVY,surface,.28),6);}
   }else if(r.topology.lines.get(road.line)?.lift){
    const da=sign*a.w,d=sign*w,depth=Math.min(3.6,Math.max(.6,q.h-r.at(q.s).h));
    m.quad(a.p(da),p(d),p(d+sign*1.8,-depth),a.p(da+sign*1.8,-depth),col(0x879fae));
   }else if(r.landOnly){
    m.quad(a.p(sign*a.w),p(sign*w),p(sign*(w+1.9),-.47),a.p(sign*(a.w+1.9),-.47),r.frozen?col(0xd9eff0):col(0xb39b76));
   }else{
    const edge=p(sign*(w+2.6)),prev=a.p(sign*(a.w+2.6)),margin=4.1+Math.max(0,q.h)*.43;
    const toe=p(sign*(w+margin)),old=a.p(sign*(a.w+margin));toe[1]=old[1]=-.7;
    m.quad(a.p(sign*a.w),p(sign*w),edge,prev,blend(surface,r.id===6?CHALK:GOLD,.18));m.quad(prev,edge,toe,old,tone(surface,.72));
   }
  }
  if(bridge)m.quad(a.p(-a.w,-.85),a.p(a.w,-.85),p(w,-.85),p(-w,-.85),NAVY);
 }
 return m.seal();
}
function guardrailMeshes(rails){
 const batches=new Map();
 for(const rail of rails){
  const key=Math.floor(rail.x/90)+','+Math.floor(rail.z/90);
  let mesh=batches.get(key);if(!mesh){mesh=new Mesh();batches.set(key,mesh);}
  const {a,b}=rail,at=(point,up)=>[point[0],point[1]+up,point[2]];
  const normal=.055*Math.sqrt(rail.invLength2),edge=(v,h,d)=>[v[0]-d*rail.dz*normal,v[1]+h,v[2]+d*rail.dx*normal];
  for(const face of [-1,1])mesh.quad(edge(a,.86,face),edge(b,.86,face),edge(b,.63,face),edge(a,.63,face),face<0?CHALK:tone(CHALK,.88));
  mesh.quad(edge(a,.86,-1),edge(b,.86,-1),edge(b,.86,1),edge(a,.86,1),CHALK);
  if(rail.post)tube(mesh,b,at(b,.86),.08,.07,NAVY,4);
 }
 return [...batches.values()].map(mesh=>mesh.seal());
}
function circuitLandmark(r){
 const m=new Mesh(),q=r.at(r.length*.08),side=q.w+17,p=(l,s,y)=>[q.x+q.fx*l-q.fz*s,y,q.z+q.fz*l+q.fx*s];
 if(r.id===5||r.id===3){
  const height=r.id===5?24:21;
  for(const l of [-9,9]){
   tube(m,p(l,-side,-.6),p(l,-side+1,height),.82,.59,CHALK,6);
   tube(m,p(l,side,-.6),p(l,side-1,height),.82,.59,CHALK,6);
   tube(m,p(l,-side+1,height),p(l,side-1,height),.58,.58,GOLD,5);
   for(let i=-3;i<3;i++)tube(m,p(l,i*side/3,height),p(-l,(i+1)*side/3,height),.15,.15,NAVY,4);
  }
 }else{
  for(let i=0;i<4;i++){const pos=p(i*8,side+3+i*2,0),h=6+i*1.85;
   cyl(m,pos[0],-.6,pos[2],h,.26,.18,NAVY,6);m.quad([pos[0],h-.8,pos[2]],[pos[0]+4,h-1.0,pos[2]+1],[pos[0]+3.5,h-2.2,pos[2]+1],[pos[0],h-2.6,pos[2]],i%2?GOLD:MINT);}
 }
 return m.seal();
}
function mechanismBase(f){
 const m=new Mesh(),p=(l,s,h)=>featurePoint(f,l,s,h);
 if(f.kind==='ramp'||f.kind==='pad'){
  const jump=f.kind==='ramp',half=jump?rampRun*.5:4.6,w=jump?4.3:f.express?.79*f.w:4.5,height=l=>(jump?(l+half)*rampRise/rampRun:0)+.15;
  const top=(l,s,up=0)=>p(l,s,height(l)+up);
  m.quad(top(-half,-w),top(half,-w),top(half,w),top(-half,w),jump?col(0x536974):col(0x25796d));
  for(const side of [-w,w]){m.quad(p(-half,side,-.2),p(half,side,-.2),top(half,side),top(-half,side),NAVY);
   m.quad(top(-half,side,.021),top(half,side,.021),top(half,side*.92,.021),top(-half,side*.92,.021),jump?GOLD:MINT);}
  if(jump)m.quad(top(half,-w),top(half,w),p(half,w,-.18),p(half,-w,-.18),NAVY);
  for(const u of [-.56,0,.54])for(const sign of [-1,1]){
   const l=u*half;m.quad(top(l+1.45,0,.035),top(l+.62,0,.035),top(l-1.1,sign*w*.75,.035),top(l-.26,sign*w*.75,.035),jump?GOLD:MINT);
  }
 }else if(f.kind==='lock'){
  for(const sign of [-1,1]){const pos=p(0,sign*f.w,0);cyl(m,pos[0],pos[1]-.20,pos[2],3.6,.68,.46,NAVY,7);cyl(m,pos[0],pos[1]+2.85,pos[2],.6,.48,.43,GOLD,7);}
 }else{const pos=p(0,0,0);cyl(m,pos[0],pos[1]-.2,pos[2],1.45,1.0,.60,NAVY,8);cyl(m,pos[0],pos[1]+1.18,pos[2],.46,.64,.32,GOLD,8);}
 return m.seal();
}

function chicaneSigns(r,bend){
 const mesh=new Mesh();
 for(const s of bend.apex){
  const q=r.at(s),angle=wrap(r.at(s+9).yaw-r.at(s-9).yaw),turnSide=Math.sign(angle);
  if(!turnSide)continue;
  const edge=-turnSide*(q.w+2.5),base=surfaceAt(r,q,q.x-q.fz*edge,q.z+q.fx*edge);
  const p=(side,up,along=0)=>[q.x-q.fz*(edge+side)+q.fx*along,base+up,q.z+q.fx*(edge+side)+q.fz*along];
  tube(mesh,p(0,0),p(0,2.2),.10,.085,NAVY,5);
  mesh.quad(p(-1.8,1.36),p(1.8,1.36),p(1.8,2.6),p(-1.8,2.6),NAVY);
  for(const c of [-.83,.62]){const f=(across,up)=>p(c+turnSide*across,up,-.032);
   mesh.quad(f(-.55,2.45),f(-.02,2.45),f(.56,1.99),f(.03,1.99),GOLD);
   mesh.quad(f(.03,1.99),f(.56,1.99),f(-.02,1.51),f(-.55,1.51),GOLD);}
 }
 return mesh.seal();
}
