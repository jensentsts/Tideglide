// Spring water spills over the rim of the gorge. The source and the
// falling curtain share their edge and the strata join the playable bank.
function cascadePoint(f,u,v){
 const {x,side,width,lip}=f;
 const ripple=(1-u*u)*Math.sin(v*PI)*(.54*Math.sin(11*u+v*5)+.24*Math.cos(19*u-v*4));
 return [x+u*width*(1+.13*v),lip*(1-v*v)+.04*v,-938+side*(61-40*v+ripple)];
}
function springBedTile(m,r,ax,az,dye){
 // A 7 m step can bridge over an entire upstream reach in software
 // mode. Keep the 3.5 m cross sections in both levels of detail.
 const count=4,shingle=col(0x977f5b),slate=col(0x52535a);
 const row=j=>Array.from({length:count+1},(_,i)=>{
  const x=ax+i*14/count,z=az+j*14/count;
  return [x,springNode(r,x,z),z];
 });
 let last=row(0);
 for(let j=1;j<=count;j++){
  const next=row(j);
  for(let i=1;i<=count;i++){
   const p=last[i-1],q=next[i],bank=gorgeReach((p[0]+q[0])*.5,(p[2]+q[2])*.5);
   const rock=blend(shingle,slate,smooth01(Math.abs(p[1]-q[1])*.22));
   m.quad(p,next[i-1],q,last[i],blend(rock,dye,smooth01((bank?.bank??15)/7)));
  }
  last=next;
 }
}
function springPoint(q,u,lift=0){
 const d=u*(q.width+1.1*smooth01(q.s/13));
 const ripple=.085*(1-u*u)*smooth01(q.s/6)*Math.sin(q.s*.68+u*3.2);
 return [q.x+q.rx*d,q.h+ripple+lift,q.z+q.rz*d];
}
function springSeep(f,u,j){
 const a=f.rows.at(-1),p=springPoint(a,u*(1-j*.24)),d=f.side*j*1.65;
 return [p[0]-a.rz*d,a.h+.095*j*j,p[2]+a.rx*d];
}
// Stones are rooted in the cut bank. They bracket the springs in pairs,
// but leave a continuous wet centre even at the narrowest riffle.
function springBanks(m,r,f,lite){
 const rand=rng(3899+f.x),slate=col(0x49494a),sand=col(0xb09b7e),fern=col(0x75994f);
 const stone=(p,d,h)=>summitStreamStone(m,p,d,h,blend(slate,sand,.18+rand()*.58),rand);
 const root=(p,margin)=>{
  const [x,,z]=p,q=r.nearestCorridor(x,z),lane=loggingRoad(x,z);
  if(q.dist-drivingWidth(q)<margin||lane&&lane.dist-drivingWidth(lane)<margin)return null;
  return [x,hillsideFace(r,x,z),z];
 };
 // The river wears a notch in the rim. These buttresses run from the
 // surveyed lip all the way down into the canyon floor under the drop.
 for(const sign of [-1,1]){
  for(let j=0;j<4;j++){
   const x=f.x+(f.width+1.8+rand()*2.3)*sign,z=-938+f.side*(59-j*6.3);
   const height=f.lip*(1-.062*j*j)+rand()*3.5+1;
   stone([x,-1,z],5.1+rand()*2.3,height);
  }
  const start=f.rows.at(-1),p=springPoint(start,sign);
  stone([p[0]-start.rz*f.side*2.5,start.h-1,p[2]+start.rx*f.side*2.5],3+rand()*1.7,3.6+rand()*3);
  let next=6+rand()*5;
  for(const q of f.rows){
   if(q.s<next)continue;
   next=q.s+(lite?11:6)+rand()*6;
   const out=springPoint(q,sign*(.77+rand()*.41)),size=Math.min(q.width*.39,.52+rand()**2*3.2);
   const p=root(out,size+3);
   if(p){
    p[1]=Math.min(p[1],q.h)-.17;
    stone(p,size,Math.max(.34,q.h-p[1])+size*(.42+.47*rand()));
    if(!lite)stone([p[0]+q.rx*size,q.h-.44,p[2]+q.rz*size],size*.6,size*.53+.4);
   }
   const edge=root(springPoint(q,sign*(1+(2+rand()*4)/q.width)),8);
   if(!edge||edge[1]<q.h+.4)continue;
   if(!lite)summitStreamFern(m,edge,1+rand()*1.8,fern,rand);
   if(rand()<.38){
    const [x,y,z]=edge;
    tree(m,x,y-.6,z,4.6+rand()*7,PALETTES[8],8,lite);
   }
  }
 }
}
// Normal magnitude stores regime + downstream bearing, never a texture.
// 1.16..1.42 is reserved for water in both obstacle filtering and MESH_VS.
function markStream(m,first,regime,dx,dz,smooth=false){
 const data=m.data;
 if(smooth)polishHills([{data,alpine:[first,data.length]}]);
 for(let i=first;i<data.length;i+=STRIDE){
  const flow=typeof dx==='function'?dx(data[i],data[i+2]):null;
  const angle=flow?flow.bearing:Math.atan2(dz,typeof dx==='function'?0:dx);
  const tag=1.16+.09*(flow?.regime??regime)+.08*mod(angle/TAU,1);
  // Two opposing faces of a closed curtain may cancel at the lower rim.
  const norm=Math.hypot(data[i+6],data[i+7],data[i+8]);
  if(norm<.01)data[i+7]=tag;
  else for(let j=6;j<9;j++)data[i+j]*=tag/norm;
 }
}
function springMesh(r,f,lite){
 const m=new Mesh(),bands=lite?6:10,steps=lite?9:15;
 const sea=col(0x0c6370),aqua=col(0x58b4ad),foam=col(0xd6f5ef);
 for(let i=1;i<f.rows.length;i++){
  const a=f.rows[i-1],b=f.rows[i];
  for(let k=0;k<bands;k++){
   const u=2*k/bands-1,v=2*(k+1)/bands-1;
   const tint=blend(sea,aqua,.19+.55*Math.abs((u+v)*.5)+(b.pool?0:.12*Math.sin(a.s*.67+k)));
   const p=springPoint(a,u),q=springPoint(b,u),t=springPoint(b,v),h=springPoint(a,v);
   if(f.side>0)m.quad(p,q,t,h,tint);else m.quad(h,t,q,p,tint);
  }
 }
 // A spring seeps through a cleft above the pond, then widens over
 // three submerged steps. The last cross section is shared with the run.
 for(let j=0;j<3;j++){
  const row=(k,i)=>springSeep(f,2*k/bands-1,i);
  for(let k=0;k<bands;k++){
   const dye=blend(sea,aqua,.22+.16*j+.29*Math.abs((2*k+1)/bands-1));
   m.quad(row(k,j),row(k+1,j),row(k+1,j+1),row(k,j+1),dye);
  }
 }
 markStream(m,0,1,(x,z)=>{
  const q=gorgeReach(x,z);
  return q?{regime:q.pool?0:1,bearing:q.bearing}:null;
 },-f.side,true);
 const curtain=m.data.length;
 const back=(u,t)=>add(cascadePoint(f,u,t),[0,-(.7+.9*t),f.side*(.7+t*.8)]);
 for(let j=0;j<steps;j++){
  const a=j/steps,b=(j+1)/steps;
  for(let k=0;k<bands;k++){
   const u=2*k/bands-1,v=2*(k+1)/bands-1;
   const tint=blend(aqua,foam,.39+.22*Math.sin(k*7.2)+.32*b);
   m.quad(cascadePoint(f,u,a),cascadePoint(f,u,b),cascadePoint(f,v,b),cascadePoint(f,v,a),tint);
   m.quad(back(v,a),back(v,b),back(u,b),back(u,a),tone(aqua,.76));
  }
  for(const u of [-1,1])m.quad(cascadePoint(f,u,a),back(u,a),back(u,b),cascadePoint(f,u,b),foam);
 }
 markStream(m,curtain,2,0,-f.side,true);
 // A turbulent standing wave at the toe fans into the lower river.
 const toe=m.data.length,crests=bands*2;
 for(let i=0;i<crests;i++){
  const edge=(k,d)=>{
   const u=2*k/crests-1,p=cascadePoint(f,u,1),run=6.2-3.1*u*u+1.1*Math.cos(k*1.3)+.55*Math.sin(k*3.7);
   const y=[0,1.29,1.6,.91,.55,.26,.12][d]*(1-u**6)*(.97+.23*Math.cos(k*1.5+d));
   return [p[0]+u*d*.47,y,p[2]-f.side*run*d*.27];
  };
  for(let d=0;d<6;d++){
   const mix=smooth01((d+.68*Math.cos(i*1.8+d)-1)*.22);
   m.quad(edge(i,d),edge(i,d+1),edge(i+1,d+1),edge(i+1,d),blend(foam,aqua,mix));
  }
 }
 markStream(m,toe,1,0,-f.side,true);
 springBanks(m,r,f,lite);
 return m.seal();
}
// The lower gorge is a broad plunge basin. Its thalweg stays dark,
// with lighter shoals beside the rock and at each fan of incoming water.
function plungeBasin(m,x,lite){
 const band=[-47,-28,-21,-13,-6,0,6,13,21,28,47],step=lite?20:10;
 const point=(x,d)=>{
  const y=.04+.065*Math.sin(.21*x+.52*d)*Math.sin(.13*x-.26*d)*smooth01(Math.abs(21-Math.abs(d))/7);
  return [x,y,-938+d];
 };
 const sea=col(0x135967),aqua=col(0x58b4ad);
 for(let i=x;i<x+100;i+=step)for(let j=1;j<band.length;j++){
  const a=band[j-1],b=band[j],side=(a+b)*.5-Math.sin(i*.053)*4;
  const color=blend(sea,aqua,.08+.73*smooth01(Math.abs(side)/24)+.13*Math.cos(i*.081+.18*side));
  m.quad(point(i,a),point(i,b),point(i+step,b),point(i+step,a),color);
 }
 markStream(m,0,0,1,0,true);
}
function gorgeMeshes(r,lite){
 const parts=[],rand=rng(2631),pine=PALETTES[8],red=col(0xdd5132),steel=col(0x374958);
 const shale=col(0x55545c),stone=col(0x967862),moss=col(0x788452);
 const slope=[-.06,.11,.37,.66,.89,1,1],relief=[-2,3,8,7,6,4,1.5,1,-2];
 // Ribs wrap back into the grass on both lips. Adjacent tiles reproduce
 // the same profile at each seam, including the four inlet notches.
 function bankSection(x,bank){
  const f=mountainFalls.find(a=>bank===a.side&&Math.abs(a.x-x)<a.width*2.24);
  const inlet=f?smooth01(2.35-1.05*Math.abs(x-f.x)/f.width):0;
  const vein=3*Math.sin(x*.097+bank)+1.6*Math.cos(x*.276);
  return [20,31,40,46,55,63,72,84,96].map((offset,i)=>{
   const d=offset+(vein+1.3*Math.cos(x*.35+i*2.2))*(1-inlet);
   const z=-938+bank*d,bed=terrainHeight(r,x,z),q=r.nearestCorridor(x,z);
   const clear=smooth01((q.dist-drivingWidth(q)-3)/11);
   const join=smooth01((x-426)/65)*smooth01((1426-x)/65)*clear;
   let top=bed+relief[i]+(i===0||i===8?0:vein*.42);
   if(f){
    const rim=f.lip;
    top=lerp(top,i===8?bed-2:i===7?rim+2.2:rim*slope[i]-.48,inlet);
   }
   const feed=gorgeReach(x,z);
   if(feed)top=lerp(top,bed-5,smooth01((18-feed.bank)/11)*smooth01((d-47)/10));
   return [x,lerp(bed-2,top,join),z];
  });
 }
 for(let x=426;x<1426;x+=100){
  const m=new Mesh();
  plungeBasin(m,x,lite);
  for(const bank of [-1,1]){
   let prev=bankSection(x,bank);
   const step=lite?10:5;
   for(let a=x+step;a<=x+100;a+=step){
    const next=bankSection(a,bank),from=m.data.length;
    for(let j=1;j<next.length;j++){
     const ground=j>6?moss:j===6?blend(moss,stone,rand()):blend(shale,stone,j*.15);
     const tint=tone(ground,.87+.22*rand());
     m.tri(prev[j-1],next[j-1],next[j],tint);
     m.tri(prev[j-1],next[j],prev[j],tone(tint,.91+.15*rand()));
    }
    markAlpine(m,from);prev=next;
    if((a-x)%10!==0)continue;
    const [px,h,pz]=next[6],q=r.nearestCorridor(px,pz);
    const nearFall=mountainFalls.some(f=>f.side===bank&&Math.abs(px-f.x)<f.width*1.3)||(gorgeReach(px,pz)?.bank??99)<13;
    if(q.dist-drivingWidth(q)<12||nearFall)continue;
    if(rand()<.6)tree(m,px,h-.52,pz,5+10*rand(),pine,8,lite);
    if(rand()<.58)cyl(m,px,-2,-938+bank*(21+rand()*10),2.3+3*rand(),4+5*rand(),1+2*rand(),shale,5);
   }
  }
  parts.push(m.seal());
 }
 for(const f of mountainFalls)parts.push(springMesh(r,f,lite));
 // Earlier films had a painted skyline where the summit road now runs.
 if(!pinePartner(r))for(let i=0;i<20;i++){
  const m=new Mesh(),x=220+i*75,z=-1250-rand()*143,peak=168+rand()*136,rad=80+rand()*80;
  cyl(m,x,-15,z,peak*.68+15,rad,rad*.59,tone(shale,.78+rand()*.64),7);
  tube(m,[x,peak*.68,z],[x+rand()*38,peak,z+8],rad*.59,rad*.05,blend(shale,stone,rand()),7);
  for(let k=0;k<10;k++){
   const tx=x+rand()*68,tz=-1135+rand()*62;
   tree(m,tx,terrainHeight(r,tx,tz)-.9,tz,9+rand()*18,pine,8,lite);
  }
  parts.push(m.seal());
 }
 for(const [start,end] of r.gorges){
  const m=new Mesh(),count=32;
  function point(i,side,h=0){
   const q=r.at(lerp(start,end,i/count));
   return pavedPoint(r,q,side*(drivingWidth(q)+.65),0,h);
  }
  for(let i=0;i<count;i++){
   // The deck, fascia and underside are one shell in roadMesh. Only the
   // supporting arch uses this coarser spacing.
   for(const s of [-1,1]){
    const arch=n=>point(n,s,-4-26*Math.pow(n/count*2-1,2));
    tube(m,arch(i),arch(i+1),.73,.73,red,5);
    if(i%2===0)tube(m,arch(i),point(i,s,-.5),.34,.34,steel,4);
    if(!lite&&i%4===0)tube(m,arch(i),point(i+4,s,-1),.25,.25,red,4);
    // The pitched red portals can be seen through the preceding bend.
    if(i===5||i===26){
     const a=point(i,s,-2),b=point(i,s,10),tip=point(i,0,13.2);
     tube(m,a,b,.64,.51,red,6);tube(m,b,tip,.52,.48,red,6);
     tube(m,point(i,s,6.4),point(i,.59*s,11.4),.22,.22,steel,5);
     for(const dir of [-1,1])for(let j=2;j<=8;j+=2){
      tube(m,b,point(i+j*dir,s,-1),.069,.069,CHALK,4);
     }
    }
   }
  }
  parts.push(m.seal());
 }
 polishHills(parts);
 return parts;
}
function springCurrent(m,f,focus,t,lite,white,spray,surf){
 const gap=lite?9:4,reach=lite?145:238;
 // Measured upstream. A moving ridge of water travels towards station
 // zero, spreading across the pond and narrowing into the chutes.
 const rows=f.rows,at=(station,u,y)=>{
  const i=Math.min(rows.length-2,Math.floor(station)),a=springPoint(rows[i],u,y),b=springPoint(rows[i+1],u,y);
  return add(a,mul(sub(b,a),station-i));
 };
 for(let i=0;i<f.length/gap;i++){
  const s=mod(i*gap-t*(4.7+i%5*.41),f.length)/f.length*(rows.length-1);
  const q=rows[Math.floor(s)];
  if((q.x-focus.x)**2+(q.z-focus.z)**2>reach*reach||s<.8||s>rows.length-2)continue;
  const u=.66*Math.sin(i*7.947)+.056*Math.sin(s*1.2),width=(q.pool?.82:.17+.094*Math.sin(i*8))/q.width;
  const pulse=.58+.41*Math.sin(t*3+i),dy=q.pool?.12:.14+pulse*.21,d=q.pool?.12:.49+.24*pulse;
  const p=at(s+d,u-.013,.015),a=at(s+.097,u-width,.09),b=at(s,u+width,.08),tip=at(s-d,u+.012,.055);
  const peak=at(s-.09,u,dy),color=i%4?surf:spray;
  m.tri(a,p,peak,color);m.tri(p,b,peak,surf);
  m.tri(b,tip,peak,i%6||q.pool?color:white);m.tri(tip,a,peak,spray);
 }
}
function gorgeFlow(m,focus,t,lite){
 if(Math.abs(focus.z+938)>358)return;
 const white=col(0xeaffff),spray=col(0xa9efe2),surf=col(0x5cc5bf);
 for(const f of mountainFalls){
  if(Math.abs(focus.x-f.x)>436)continue;
  springCurrent(m,f,focus,t,lite,white,spray,surf);
  if((focus.x-f.x)**2+(focus.z+938-f.side*48)**2>(lite?192:300)**2)continue;
  const stream=(u,v,lift)=>add(cascadePoint(f,u,v),[0,lift,-f.side*lift]);
  for(let i=0;i<(lite?14:39);i++){
   const u=mod(i*.618,1)*1.84-.92,v=mod(t*(.29+.017*(i%6))+i*.723,1);
   const span=Math.min(1-v,.045+.013*(i%6)),mid=v+span*.52,w=(.073+.042*(i%4))*(.84+v*.53)/f.width;
   const a=stream(u,v,.18),b=stream(u-w,mid,.21),c=stream(u+.013,v+span,.19),d=stream(u+w*.7,mid,.22);
   const crest=stream(u,mid,.29+.16*Math.sin(i+t*6));
   m.tri(a,b,crest,spray);m.tri(crest,b,c,i%5?spray:white);m.tri(crest,c,d,i%3?spray:white);m.tri(d,a,crest,spray);
   // Plumes follow a ballistic arc. Spray falls back into the travelling
   // bow of foam instead of jumping back to the top of the waterfall.
   const p=cascadePoint(f,u,1),age=mod(i*.53+t*(.68+i%5*.071),1);
   const x=p[0]+Math.sin(i)*age*7,z=p[2]-f.side*age*(5+i%8),y=.18+4*age*(1-age)*(2+i%5);
   const size=(1-age)*(.092+.068*(i%4)),h=size*(1-2*age);
   const dx=size*Math.sin(i),dz=-size*f.side;
   m.quad([x-dx,y-2*h,z-dz],[x-size*.7,y,z],[x+dx,y+2*h,z+dz],[x+size*.7,y,z],i%3?white:spray);
   if(i%3===0){
    const life=mod(t*.49+i*.093,1),run=3+life*(9+i%6),r=1.3+life*1.7;
    const wave=(dir,lift)=>[p[0]+dir*r,.12+lift,p[2]-f.side*(run-.5*dir*dir+lift*1.2)];
    const peak=wave(0,.27*(1-life)),base=wave(0,0);
    m.tri(wave(-1,0),peak,base,i%2?spray:surf);m.tri(base,peak,wave(1,0),surf);
   }
  }
 }
}
