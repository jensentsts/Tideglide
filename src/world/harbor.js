// Only render data lives in the cache. Housing lots, the quay and the
// chimney sources use the same frame, with the front facing the fairway.
const harborScenes=new WeakMap();
function harborPlan(r,world){
 const scene={fires:[],mills:[],lines:[],decks:[]},lots=new Map();
 harborScenes.set(world,scene);
 for(const site of world.islands){
  const {x,z,radius}=site;
  const pier=world.piers.find(d=>Math.hypot(d.start[0]-x,d.start[2]-z)<.73*radius);
  const q=r.nearestCorridor(x,z),dir=pier?.dir||unit([q.x-x,0,q.z-z]);
  const fx=dir[0],fz=dir[2],near=q.dist-radius<92;
  const p=(a,h,d)=>[x-fz*a+fx*d,h,z+fx*a+fz*d];
  // At the polar ports, people settle on the quays cut into bedrock.
  // Unconnected floes have no building lots, gardens or moorings.
  const floe=(r.id===2||r.id===6)&&!pier&&!site.hero;
  lots.set(site,{fx,fz,p,pier,near,scene,floe});
  if(pier)scene.decks.push(pier);
 }
 return lots;
}
function harborTree(m,x,y,z,h,color,dry,lite,near){
 if(!lite)return orchardCrown(m,x,y,z,h,color,dry,false,near);
 cyl(m,x,y,z,h*.61,h*.044,h*.029,col(0x77523f),5);
 const radius=h*(dry?.29:.37),center=[x,y+h*.70,z],top=[x+h*.035,y+h,z+h*.08];
 const rim=(j,r,u)=>add(center,[Math.cos(j*TAU/7)*radius*r,h*u,Math.sin(j*TAU/7)*radius*r]);
 for(let j=0;j<7;j++){
  const a=rim(j,.96,.04*Math.sin(j*2)),b=rim(j+1,.96,.04*Math.sin((j+1)*2));
  m.tri(a,b,top,tone(color,1+.16*Math.sin(j*8)));
  m.tri(a,b,add(center,[0,-h*.33,0]),tone(color,.64+.06*Math.sin(j*8)));
 }
}
function shoreSettlement(m,site,k,id,lite,lot){
 const {h,radius:r,seed,hero}=site,{fx,fz,p,pier,near,scene}=lot;
 const rand=rng(seed+913),cold=id===2||id===6,dry=id===1||id===4;
 if(lot.floe)return null;
 const coast=hero||pier||r>13&&rand()<(id===7?.32:.74);
 const palette=cold?[0xa34738,0x397a87,0x29536b]:[0xbd4e36,0xe08a3e,0x37777b,0x455267];
 const walls=cold?[0xe0bd80,0xa84342,0xe9e0c8]:[0xffdfaa,0xf7e7c5,0xddac7b,0xa7cac1];
 const cottages=[];
 const occupied=[],free=(u,v,w)=>occupied.every(q=>Math.hypot(q[0]-u,q[1]-v)>q[2]+w);
 const reserve=(u,v,w)=>occupied.push([u,v,w]);
 const cabin=(u,v,s,index)=>{
  const foot=h*(1-.34*Math.hypot(u,v)/r)-.09;
  const roof=col(palette[(index+seed)%palette.length]),wall=col(walls[(index+(seed>>5))%walls.length]);
  const cap=house(m,...p(u,foot,v),s,hero?RED:roof,{fx,fz,wall,base:1.45,luminous:NIGHT(id),light:NIGHT(id)||!!pier||index%3===1,lite:lite||!near});
  if(near&&!lite&&(pier||index===0))scene.fires.push({cap,phase:seed%456+index});
  reserve(u,v,1.77*s);
  if(near&&!lite&&v>0)cottages.push(p(u,foot+s*1.21,v+s*1.03));
 };
 if(hero){
  landmark(m,site.x,h,site.z,id,fx,fz);
  if(id===4)scene.mills.push({p,hub:p(0,h+8.52,4.36)});
  if(id!==1&&id!==7){
   const large=id===3||id===4||id===5;
   cabin(large?6.2:5.4,large?-1.8:.45,1.63,0);
   reserve(0,0,large?5:3.35);
  }else reserve(0,0,11);
 }else if(coast){
  // Rows along the ridge, with an open approach to the stairs.
  const span=.78*r,count=clamp(Math.floor(span/4.75),2,lite?3:near?6:4);
  for(let i=0;i<count;i++){
   const u=span*((i+.5)/count-.5),front=(.05+rand()*.07)*r,s=1.43+.49*rand();
   const v=pier&&Math.abs(u)<2.45?-.14*r:front;
   if(!free(u,v,s*1.77))continue;
   cabin(u,v,s,i);
  }
  if(r>16&&!lite&&near)for(let i=1;i<count;i++){
   const u=span*(i/count-.5),v=-.23*r;
   if(free(u,v,2.9))cabin(u,v,1.62,i+count);
  }
 }
 if(!pier&&cottages.length>1&&seed%2===0){
  const a=cottages[0],b=cottages[1];
  if(Math.hypot(a[0]-b[0],a[2]-b[2])<12)scene.lines.push([a,b,true]);
 }
 if(pier){
  // The descending ramp follows a steep cliff until it meets the public pier.
  const start=r*.26,edge=r*.83,top=h*.99+.26,foot=1.08;
  const pts=[[start,top],[r*.55,h*.91+.40],[edge,h*.65+.35],[r*1.025,foot]];
  const rail=col(0x765244),timber=col(0xc99567),stone=col(cold?0x6d8390:0x946e5a);
  const half=1.11;
  for(let j=1;j<pts.length;j++){
   const [a,y]=pts[j-1],[b,z]=pts[j],steps=Math.max(2,Math.ceil((y-z)/.34));
   for(const s of [-half,half]){
    m.quad(p(s,y,a),p(s,z,b),p(s,-.3,b),p(s,-.3,a),stone);
    tube(m,p(s,y+.88,a),p(s,z+.88,b),.072,.066,rail,4);
   }
   for(let i=0;i<steps;i++){
    const x=lerp(a,b,i/steps),to=lerp(a,b,(i+1)/steps),level=lerp(y,z,i/steps),bottom=lerp(y,z,(i+1)/steps);
    m.quad(p(-half,level,x),p(half,level,x),p(half,level,to),p(-half,level,to),timber);
    m.quad(p(-half,level,to),p(half,level,to),p(half,bottom,to),p(-half,bottom,to),rail);
    if(i%3===0)for(const s of [-half,half])tube(m,p(s,level-.13,x),p(s,level+.96,x),.081,.081,rail,4);
   }
  }
  if(hero&&id!==1&&id!==7&&!lite){
   const fence=p(1.26,top-.11,start),end=p(6.73,top-.83,start-.64);
   const mix=u=>add(mul(fence,1-u),mul(end,u));
   for(let j=0;j<=7;j++){
    const at=mix(j/7);
    tube(m,add(at,[0,-1.42,0]),add(at,[0,.78,0]),.078,.078,CHALK,4);
   }
   for(const y of [.22,.61])tube(m,add(fence,[0,y,0]),add(end,[0,y,0]),.055,.055,CHALK,4);
  }
  // Bunting points down the cliff instead of cutting across the race line.
  const a=p(-3.75,top+3.14,start),b=p(-2.96,foot+4.74,r*.94);
  for(const q of [a,b])tube(m,[q[0],0,q[2]],q,.12,.084,rail,5);
  scene.lines.push([a,b]);
  for(let v=start;v<r*.64;v+=2)reserve(0,v,2);
 }
 const count=Math.floor(r*(coast?.32:.53)*(lite?.46:near?1.32:1));
 for(let i=0,n=0;i<count*4&&n<count;i++){
  const a=rand()*TAU,d=.43*r*Math.sqrt(rand()),u=d*Math.cos(a),v=d*Math.sin(a);
  const size=(.48+.54*rand())*Math.min(r*.94,10.4);
  if(!free(u,v,size*.19))continue;
  const point=p(u,h*(.98-.42*d/r)-.26,v),tint=blend(k[6],k[5],.05+rand()*.34);
  if(dry||!cold&&(rand()<.35||!near||lite))harborTree(m,...point,size,tint,dry,lite,near);
  else{const shade=k.slice();shade[6]=tint;tree(m,...point,size,shade,id,lite);}
  reserve(u,v,size*.14);n++;
 }
 if(id===1&&r>10&&!coast){
  for(const s of [-1,1])tube(m,p(s*2,h*.7,0),p(s*1.4,h*(s<0?1.4:1.6),.87),2.1,1.5,k[4],6);
 }
 if(near&&(pier||coast&&seed%4<3))return shoreLanding(m,site,id,lot,lite);
}
// A fish shed is set into a sea-facing segment of the collision polygon.
// The sill shares the segment with the rocks, outside the racing corridor.
function shoreLanding(m,site,id,lot,lite){
 const {x,z,rings,seed}=site, {fx,fz,scene}=lot;
 let edge=null,score=-Infinity;
 for(let i=0;i<rings.length;i++){
  const a=rings[i][1],b=rings[(i+1)%rings.length][1];
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
  const face=nx*fx+nz*fz;
  if(len<5.2||face<.51)continue;
  const cx=(a[0]+b[0])*.5,cz=(a[2]+b[2])*.5;
  const sideways=-(cx-x)*fz+(cz-z)*fx;
  if(lot.pier&&(sideways<len*.43+1.9||id===1))continue;
  const rank=face+.036*Math.min(len,11);
  if(rank>score){edge={cx,cz,nx,nz,len,index:i};score=rank;}
 }
 if(!edge)return;
 const {cx,cz,nx,nz,len}=edge,half=Math.min(len*.43,7.4);
 const p=(u,y,d)=>[cx-nz*u+nx*d,y,cz+nx*u+nz*d];
 const panel=(a,b,low,hi,d,c)=>m.quad(p(a,low,d),p(b,low,d),p(b,hi,d),p(a,hi,d),c);
 const count=Math.max(1,Math.floor(half/2.25)),w=half/count;
 const wood=col(0x985a43),rim=col(0x513f38),roof=col(id===2||id===6?0xd5e5e3:0x435b61);
 const colors=[col(0xc05739),col(0x297e82),col(0xdda045),col(0x477193)];
 const deck=.93,beam=-.84;
 panel(-half,half,-.3,deck,.02,rim);
 m.quad(p(-half,deck,.04),p(half,deck,.04),p(half,deck,-3.6),p(-half,deck,-3.6),wood);
 for(let i=0;i<count;i++){
  const u=-half+w*(1+2*i),c=colors[(seed+i)%colors.length];
  const eaves=deck+2.83+.22*Math.cos(seed+i),peak=eaves+w*.56;
  panel(u-w,u+w,deck,eaves,beam,c);
  m.tri(p(u-w,eaves,beam),p(u,peak,beam),p(u+w,eaves,beam),c);
  for(const s of [-1,1]){
   const side=u+s*w,back=-4.2;
   m.quad(p(side,deck,beam),p(side,deck,back),p(side,eaves,back),p(side,eaves,beam),tone(c,.67));
   m.quad(p(side,eaves,-.32),p(u,peak,-.32),p(u,peak,back),p(side,eaves,back),tone(roof,1+s*.13));
   m.quad(p(side,eaves,-.32),p(u,peak,-.32),p(u,peak-.20,-.32),p(side,eaves-.20,-.32),CHALK);
   panel(side-.082,side+.082,deck,eaves,beam+.04,CHALK);
  }
  panel(u-1.21,u+1.21,deck,deck+2.24,beam+.04,CHALK);
  panel(u-1.05,u+1.05,deck,deck+2.10,beam+.065,NAVY);
  if(!lite){
   panel(u-.04,u+.04,deck,deck+2.09,beam+.105,wood);
   for(const sign of [-1,1]){
    const win=u+sign*.51;
    panel(win-.36,win+.36,deck+1.21,deck+1.78,beam+.09,NIGHT(id)?GOLD:col(0x9fc7c5));
   }
   const sign=(x,h)=>p(u+x,eaves+h,beam+.10);
   // A white herring over the door, brass hinges and a storm lamp.
   m.quad(sign(-.76,.04),sign(-.16,.32),sign(.57,.04),sign(-.16,-.22),CHALK);
   m.tri(sign(.46,.04),sign(.82,.33),sign(.82,-.24),CHALK);
   if(w>2.75)for(const a of [-1,1]){
    panel(u+a*1.85-.29,u+a*1.85+.29,deck+1.1,deck+1.9,beam+.09,CHALK);
    panel(u+a*1.85-.22,u+a*1.85+.22,deck+1.18,deck+1.82,beam+.12,NIGHT(id)?GOLD:NAVY);
   }
   for(const a of [-1,1])for(const y of [.21,.92]){
    const xx=u+.8*a;panel(xx-.19,xx+.19,deck+y,deck+y+.074,beam+.13,wood);
   }
   if(lot.pier||NIGHT(id)){
    const lamp=p(u+1.51,deck+2.0,beam+.22);
    cyl(m,...lamp,.39,.14,.14,col(0xffce61),5);
    cyl(m,...add(lamp,[0,.39,0]),.15,.22,.05,rim,5);
   }
  }
 }
 for(const u of [-half,-half*.33,half*.33,half])tube(m,p(u,-.44,.02),p(u,1.31,.02),.139,.123,rim,5);
 if(!lite){
  const a=p(-half*.81,deck,-.48);
  box(m,...a,.36,.61,.38,col(0xc7955f));
  box(m,...add(a,[0,.41,0]),.38,.1,.40,rim);
  // A fishmonger at the seaward door can see the same racers as the pier crew.
  const start=p(-.52,deck,-.91);
  scene.decks.push({start,dir:[nx,0,nz],side:[-nz,0,nx],length:1.15,shop:true});
 }
 return edge.index;
}
// The operator looks up as cars pass. The fisherman keeps his line in the
// actual swell, whether the quay is viewed from the race or a replay.
function pierCrew(m,deck,focus,t,index,lite,id){
 const {start,dir,side,length}=deck,edge=add(start,mul(dir,length));
 const dx=focus.x-edge[0],dz=focus.z-edge[2],range=Math.hypot(dx,dz);
 if(range>(lite?50:102))return;
 const phase=t+index*2.18;
 for(const k of [-1,1]){
  if((lite||deck.shop)&&k===1)continue;
  const waving=k<0,base=add(add(edge,mul(side,.57*k)),mul(dir,waving?-.51:-.79));
  const angle=Math.atan2(-dx*dir[2]+dz*dir[0],dx*dir[0]+dz*dir[2]);
  const bearing=waving?clamp(angle,-.78,.63):.16;
  const fx=dir[0]*Math.cos(bearing)-dir[2]*Math.sin(bearing),fz=dir[2]*Math.cos(bearing)+dir[0]*Math.sin(bearing);
  const p=(u,h,v=0)=>[base[0]-fz*u+fx*v,h+(deck.shop?.93:1.08),base[2]+fx*u+fz*v];
  const oilcloth=deck.shop?col(0xcd5437):waving?GOLD:col(0x4a98a2),skin=col(0xe7b482),sleeve=(a,b,c)=>tube(m,a,b,.102,.081,c,4);
  const breath=.018*Math.sin(phase*3.17+k),neck=1.44+breath;
  for(const s of [-1,1]){
   tube(m,p(s*.17,.06,s*.094),p(s*.12,.86),.111,.135,NAVY,4);
   tube(m,p(s*.17,.09,s*.094),p(s*.17,.09,s*.094+.16),.11,.104,col(0x3e3940),4);
  }
  tube(m,p(0,.75),p(0,neck),.233,.282,oilcloth,6);
  tube(m,p(0,1.10),p(0,1.20),.269,.276,CHALK,6);
  tube(m,p(0,neck),p(0,neck+.37,.04),.158,.177,skin,6);
  tube(m,p(0,neck+.31,.06),p(0,neck+.46,.04),.212,.18,waving?RED:NAVY,6);
  if(!lite&&range<58){
   m.quad(p(-.21,neck+.34,.1),p(.21,neck+.34,.1),p(.15,neck+.3,.33),p(-.15,neck+.3,.33),waving?RED:NAVY);
   for(const s of [-.07,.07])tube(m,p(s,neck+.197,.183),p(s,neck+.197,.2),.023,.026,NAVY,4);
  }
  if(waving){
   const energy=smooth01((79-range)/40),wave=energy*Math.sin(phase*7.3);
   const a=p(-.42,1.34+.32*energy),hand=p(-.52+.185*wave,1.06+.97*energy,.17);
   sleeve(p(-.19,1.34),a,oilcloth);sleeve(a,hand,skin);sleeve(p(.19,1.34),p(.36,.93,.12),oilcloth);
   if(energy>.12){
    const tip=add(hand,[.18*wave,.68*energy,.04]),len=.56*energy;
    tube(m,hand,tip,.023,.023,NAVY,3);
    m.tri(tip,add(tip,[0,-len*.63,0]),add(tip,[fz*len+.11*wave,-len*.25,-fx*len]),RED);
   }
  }else{
   const lift=Math.sin(phase*1.34),tip=p(.21,2.41+lift*.36,2.20);
   for(const s of [-1,1])sleeve(p(s*.21,1.33),p(.11,1.04,.46),oilcloth);
   tube(m,p(.11,.88,.32),tip,.047,.024,NAVY,4);
   const bob=add(tip,[.33*fx,0,.33*fz]);bob[1]=waterHeight(bob[0],bob[2],t,id)+.06;
   tube(m,tip,bob,.012,.012,CHALK,3);cyl(m,...bob,.20,.087,.064,RED,5);
  }
 }
}
function harborLife(mesh,r,focus,t,lite){
 const scene=harborScenes.get(r.world);if(!scene)return;
 const close=(p,n)=>(p[0]-focus.x)**2+(p[2]-focus.z)**2<n*n;
 for(const [i,d] of scene.decks.entries())pierCrew(mesh,d,focus,t,i,lite,r.id);
 for(const {hub,p} of scene.mills){
  if(!close(hub,195))continue;
  for(let j=0;j<4;j++){
   const a=t*.40+j*TAU/4,c=Math.cos(a),s=Math.sin(a);
   const blade=(u,v)=>p(c*u-s*v,hub[1]+s*u+c*v,4.36);
   tube(mesh,hub,blade(6.94,0),.098,.061,NAVY,4);
   for(let i=0;i<6;i++)mesh.quad(blade(1+i,.05),blade(1.92+i,.05),blade(1.92+i,1.15),blade(1+i,1.15),i===4?RED:CHALK);
  }
 }
 for(const [a,b,laundry] of scene.lines){
  if(!close(a,123))continue;
  const color=[RED,GOLD,MINT,CHALK],at=u=>add(add(mul(a,1-u),mul(b,u)),[0,-(laundry?.31:1.14)*Math.sin(u*PI),0]);
  if(laundry){
   for(let j=0;j<6;j++){
    const l=at(j/6),h=at((j+1)/6),wind=[.12+.25*Math.sin(j-t*3),-.74-.12*(j%2),.26];
    tube(mesh,l,h,.018,.018,NAVY,3);
    if(j>0&&j<5)mesh.quad(l,at((j+.86)/6),add(at((j+.86)/6),wind),add(l,wind),color[j%4]);
   }
   continue;
  }
  for(let i=0;i<10;i++){
   const l=at(i/10),h=at((i+1)/10),tip=add(at((i+.5)/10),[.25+.23*Math.sin(i*1.3-t*4),-.78,.21]);
   tube(mesh,l,h,.027,.027,NAVY,3);
   mesh.tri(l,h,tip,color[i%4]);
  }
 }
}
// Soft sprites share the depth-sorted particle pass with the vehicle effects.
function harborSmoke(out,r,eye,t){
 const scene=harborScenes.get(r.world);
 if(!scene?.fires.length)return;
 const color=blend(PALETTES[r.id][1],CHALK,NIGHT(r.id)?.37:.64);
 for(const {cap,phase} of scene.fires){
  const distance=Math.hypot(cap[0]-eye[0],cap[2]-eye[2]);
  if(distance>134)continue;
  const fade=smooth01((134-distance)/49);
  for(let j=0;j<10;j++){
   const u=mod(j/10+t*.21+phase,1),size=.24+u*.79;
   const x=cap[0]+.45*u+u*u*2.61+.38*Math.sin(phase-u*8+t*.91)*u;
   const z=cap[2]+.71*u+.42*u*Math.cos(phase+u*11-t*.69);
   const alpha=fade*smooth01(u/.10)*(1-smooth01(u))*.52;
   out.push([x,cap[1]+u*4.8,z,size,alpha,color]);
  }
 }
}
