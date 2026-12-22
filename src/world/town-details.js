const townWood=col(0xa57553),townMetal=col(0x354f55);
function townStreetPaving(r,world,batch){
 const {X,Z,stride,level}=townPaving(r,world);
 // Seal only exposed edges. A street junction shares its paving, while a
 // kerb against asphalt has a short riser and a kerb against soil has a plinth.
 for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
  const index=i*stride+j,surface=level[index];
  if(!surface)continue;
  const l=X[i-1],h=X[i],a=Z[j-1],b=Z[j],m=batch((l+h)/2,(a+b)/2);
  const p=(x,z)=>[x,pavedHeight(x,z,surface),z];
  const corners=[p(l,a),p(l,b),p(h,b),p(h,a)];
  m.quad(...corners,surface===2?col(0x78827e):col(0xcabda5));
  for(const [k,offset] of [-stride,1,stride,-1].entries()){
   const other=level[index+offset];
   if(other&&(surface===2||other===1))continue;
   const u=corners[k],v=corners[(k+1)%4];
   const foot=([x,y,z])=>[x,other?y-.10:terrainHeight(r,x,z)-.24,z];
   m.quad(u,v,foot(v),foot(u),surface===2?col(0x586761):col(0x9a907c));
  }
 }
}
function streetDetails(r,world,batch,lite){
 for(const s of world.signals){
  const m=batch(s.x,s.z),p=(u,h,d)=>[s.x+s.fx*u-s.fz*d,s.y+h,s.z+s.fz*u+s.fx*d];
  tube(m,p(0,0,0),p(0,5.88,0),.14,.093,townMetal,7);
  tube(m,p(0,5.38,0),p(0,5.83,-s.side*3.5),.11,.08,townMetal,6);
  for(const face of [0,1]){const base=signalLamp(s,face,1);box(m,base[0],base[1]-.77,base[2],.32,1.54,.32,NAVY);}
 }
 for(const f of world.facilities)townFacility(batch(f.x,f.z),f,lite);
}
function signalLamp(s,face,index){
 const d=face?0:-s.side*3.45;
 return [s.x-s.fz*d,s.y+(face?3.1:5.03)+(1-index)*.47,s.z+s.fx*d];
}
function townFacility(mesh,f,lite){
 const {x,z,rx,rz,fx,fz,kind}=f,base=townSurface(x,z).h-.14;
 const p=(u,h,d)=>[x+fx*u+rx*d,base+h,z+fz*u+rz*d];
 const block=(u,y,d,w,h,b,c)=>box(mesh,...p(u,y,d),Math.abs(fx)*w+Math.abs(rx)*b,h,Math.abs(fz)*w+Math.abs(rz)*b,c);
 if(kind==='pavilion'){
  const tile=col(0x397573),redwood=col(0x8c432d);
  block(0,-.56,0,3.55,.73,3.55,col(0xc8b99f));
  block(0,.17,0,3.2,.12,3.2,townWood);
  for(const side of [-1,1]){
   for(const end of [-1,1]){
    block(2.7*side,.28,2.7*end,.15,3.36,.15,redwood);
    block(2.7*side,.27,2.7*end,.26,.43,.26,townMetal);
    block(2.7*side,3.2,2.7*end,.36,.43,.36,redwood);
   }
   block(2.64*side,.29,0,.16,.44,2.4,redwood);
   block(2.64*side,.72,0,.36,.14,2.5,townWood);
   block(0,3.47,2.7*side,3.48,.26,.18,redwood);
   block(2.7*side,3.47,0,.18,.26,3.48,redwood);
   for(const along of [true,false]){
    const a=(u,h,v)=>along?p(u,h,side*v):p(side*v,h,u);
    const c=tone(tile,along?1.1:.82);
    for(const end of [-1,1]){
     mesh.quad(a(0,3.58,3.95),a(end*3.95,3.98,3.95),a(end*2.21,4.31,2.21),a(0,4.09,2.21),c);
     mesh.tri(a(0,4.09,2.21),a(end*2.21,4.31,2.21),p(0,5.72,0),tone(c,1.07));
    }
   }
  }
  cyl(mesh,x,base+5.66,z,.45,.19,.04,GOLD,6);
  return;
 }
 if(kind==='post'){
  block(0,0,0,.76,1.56,.51,col(0xb24d3b));block(0,1.52,0,.84,.17,.57,col(0xe48760));block(0,1.10,-.52,.48,.16,.012,NAVY);return;
 }
 if(kind==='bus'){
  for(const u of [-3.3,0,3.3])tube(mesh,p(u,0,1),p(u,3.06,1),.10,.09,townMetal,6);
  mesh.quad(p(-3.3,.47,1),p(3.3,.47,1),p(3.3,2.65,1),p(-3.3,2.65,1),col(0x95b4a8));
  block(0,2.97,0,3.85,.23,1.6,col(0x327971));block(0,3.18,0,3.92,.09,1.64,CHALK);
  block(-.3,.52,0,2.1,.16,.40,townWood);for(const u of [-1.86,1.36])block(u,0,0,.12,.52,.36,townMetal);
  block(4,0,-1,.07,3,.07,townMetal);block(4,2.2,-1,.49,.82,.12,GOLD);
  for(const u of [-1.8,1.8]){
   block(u,.92,.92,1.13,1.56,.055,townMetal);
   block(u,1.01,.85,1.03,1.37,.02,u<0?CHALK:col(0x6fbed6));
  }
  for(const h of [1.24,1.57,1.90,2.22])block(-1.8,h,.82,.86,.07,.025,townMetal);
  mesh.tri(p(.89,1.03,.82),p(1.68,1.95,.82),p(2.82,1.03,.82),col(0x467880));
  block(2.16,1.81,.81,.28,.40,.03,GOLD);
  block(4,2.33,-1.13,.36,.53,.025,townMetal);
  block(4,2.56,-1.19,.27,.19,.025,CHALK);return;
 }
 if(kind==='depot'){
  block(0,0,1.5,6.7,4.65,2.8,col(0xb6b7a6));block(0,4.55,1.3,7.1,.47,3.45,col(0x487873));
  for(const u of [-3.2,2.8]){block(u,.45,-1.34,2.2,3.44,.07,townMetal);
   for(let j=0;j<7;j++)block(u,.68+j*.44,-1.43,2.13,.06,.04,col(0x98a59a));}
  block(0,0,-2.48,7,.45,1.2,col(0xbbab90));
  for(const [u,y] of [[-4,.46],[-2.5,.46],[-3.3,1.56],[4.7,.46]]){block(u,y,-2.45,.69,1.06,.53,townWood);block(u,y+.77,-2.45,.73,.11,.56,col(0xcda271));}
  tube(mesh,p(5,.45,-1.72),p(5,3.8,-1.72),.14,.12,townMetal,5);tube(mesh,p(5,3.8,-1.72),p(5,3.8,-3),.11,.09,townMetal,5);tube(mesh,p(5,3.8,-3),p(5,2.14,-3),.045,.045,NAVY,4);return;
 }
 for(const u of [-3.45,3.45])for(const d of [-1.6,1.6])tube(mesh,p(u,0,d),p(u,3.2,d),.09,.09,townWood,5);
 for(let j=0;j<8;j++)for(const d of [-2.05,2.05])mesh.quad(p(j-4,3.66,0),p(j-3,3.66,0),p(j-3,2.94,d),p(j-4,2.94,d),j%2?CHALK:col(0xce7654));
 block(0,0,-.48,3.34,.91,.8,townWood);
 for(let j=0;j<6;j++){block(j-2.5,.91,-.48,.45,.17,.57,col(0xc5a06c));for(let k=0;k<(lite?2:4);k++)cyl(mesh,...p(j-2.7+(k%2)*.35,1.07,-.68+Math.floor(k/2)*.39),.29,.20,.15,[GOLD,RED,col(0x88a45c)][j%3],5);}
}
// Projecting emblems face drivers along the street. Fish, café, bakery and sails
// use geometry on both sides of the sign, so they also work in the software renderer.
// Small in-world enamel lettering. The paths run across the local shop
// front, so both renderers see the same signs without a font atlas.
const townLettering={
 小:'404938 231607 7397',中:'1393961613 4049',学:'1122 4052 8172 04039394 2575464939 0787',
 花:'0191 3032 6062 4306 2529 5358789987 9476',店:'4041 92121609 5356 5494 3686893936',
 面:'0090 5032 1292991912 3239 6269 3464 3666',
 馆:'2003 113122 232947 6061 43429293 5383855559 5787895957',
 商:'4041 0191 2243 6273 13939989 4425 6485 3666683836',
 诊:'0011 03131937 336093 6445 7657 9849',所:'30111409 14343616 906169 6393 7379',
 警:'0151 1012 3032 13535444 14343515 7062 6191 8264 6294 4555 0595 2686 2787 1888891918',
 局:'117173131709 15959989 3666683836'
};
function townSign(m,b,p,name,y,depth,height,c){
 const unit=height/14,half=(name.length*13+4)*unit/2;
 const at=(x,v,d)=>p(-b.side*x,y+v,depth+d);
 m.quad(at(-half,-height*.5,0),at(half,-height*.5,0),at(half,height*.5,0),at(-half,height*.5,0),c);
 for(let i=0;i<name.length;i++){
  const start=(i-(name.length-1)*.5)*13-4.5;
  for(const path of townLettering[name[i]].split(' '))for(let j=2;j<path.length;j+=2){
   const x=start+Number(path[j-2]),v=4.5-Number(path[j-1]),dx=path[j]-path[j-2],dy=path[j-1]-path[j+1];
   const r=.5/Math.hypot(dx,dy);
   const q=(a,k)=>at((x+a*dx+k*r*dy)*unit,(v+a*dy-k*r*dx)*unit,.045);
   m.quad(q(-r,1),q(1+r,1),q(1+r,-1),q(-r,-1),CHALK);
  }
 }
}
function townCivic(m,b,p,lite){
 const w=b.front,h=b.h,d=b.depth,school=w>12,primary=b.civic==='primary',medical=b.civic==='clinic';
 const accent=col(school?(primary?0xd66a38:0x237975):medical?0x167e67:0x224c86);
 const brick=col(school?0xffd591:0xe5eee8),glass=col(0x406275);
 const slab=(a,y,z,half,t,deep,c)=>orientedBox(m,...p(a,y,z),b.fx,b.fz,half,deep,t,c);
 const face=(x,y,half,t,z,c)=>m.quad(p(x-half,y,z),p(x+half,y,z),p(x+half,y+t,z),p(x-half,y+t,z),c);
 slab(0,-2,-d,w,h+2,d,brick);
 slab(0,h,-d,w+.35,.42,d+.45,accent);
 slab(0,h+.42,-d,w+.34,.15,d+.44,CHALK);
 slab(0,-1,2.81,w,1.79,2.81,col(0xbfb8a5));
 for(const dir of [-1,1]){
  const span=w-3.1,mid=dir*(3.1+span/2);
  for(let y=1.55;y<h-1;y+=3.46){
   face(mid,y,span*.45,1.83,.07,glass);
   face(mid,y+1.31,span*.45,.09,.11,CHALK);
   for(let i=1;i<(school?6:3);i++)face(mid+span*.9*(i/(school?6:3)-.5),y,.08,1.84,.12,CHALK);
   face(mid,y-.23,span*.47,.21,.12,accent);
   const a=-d+dir*d*.5;
   for(const end of [-1,1])m.quad(p(end*(w+.04),y,a-2),p(end*(w+.04),y,a+2),p(end*(w+.04),y+1.84,a+2),p(end*(w+.04),y+1.84,a-2),glass);
  }
  slab(dir*2.68,.78,.34,.24,3.12,.31,accent);
 }
 face(0,.79,2.43,3.1,.11,glass);
 for(const x of [-1.5,0,1.5])face(x,.8,.053,3.1,.14,CHALK);
 slab(0,3.76,1.16,3.35,.21,1.17,accent);
 townSign(m,b,p,{clinic:'诊所',police:'警局',primary:'小学',secondary:'中学'}[b.civic],4.79,2.3,1.71,accent);
 if(school){
  slab(0,h,-d*.5,2.18,1.7,d*.5,brick);
  slab(0,h+1.61,-d*.5,2.52,.31,d*.5+.47,accent);
  const centre=h-.32;
  tube(m,p(0,centre,.04),p(0,centre,.31),1.49,1.49,accent,16);
  tube(m,p(0,centre,.32),p(0,centre,.37),1.29,1.29,CHALK,16);
  tube(m,p(0,centre,.41),p(-.52,centre+.45,.41),.09,.09,NAVY,5);
  tube(m,p(0,centre,.41),p(.85,centre+.52,.41),.07,.07,NAVY,5);
  for(const sign of [-1,1])for(let j=0;j<4;j++){
   const x=(w-1-j*1.18)*sign;
   slab(x,.78,5.06,.47,1.34,.14,primary?[GOLD,accent,MINT,RED][j]:accent);
  }
 }else{
  if(medical){
   face(0,6.25,1.13,.65,.13,accent);face(0,5.49,.33,2.15,.14,accent);
  }else{
   face(0,6.36,.89,1.25,.14,accent);
   m.tri(p(-.89,6.37,.14),p(.89,6.37,.14),p(0,5.65,.14),accent);
   face(0,6.69,.6,.19,.2,GOLD);
  }
  townCar(m,...p(5.56,.79,3.67),b.fx,b.fz,CHALK);
  slab(5.56,1.3,4.59,1.96,.23,.045,accent);
  for(const dir of [-1,1])slab(5.3+dir*.31,2.3,3.67,.31,.15,.17,dir<0?RED:col(0x417dff));
 }
}
function tradeSign(m,b,p,theme,accent){
 const u=-b.front*.81,h=4.06,at=(a,y,d=0)=>p(u+d,h+y,1.14+a);
 m.quad(at(-1.14,.61),at(.72,.61),at(.72,.72),at(-1.14,.72),townMetal);
 for(const sign of [-1,1]){
  const f=(a,y)=>at(a,y,.074*sign);
  m.quad(at(-.70,-.60,.025*sign),at(.70,-.60,.025*sign),at(.70,.61,.025*sign),at(-.70,.61,.025*sign),NAVY);
  m.quad(at(-.63,-.53,.052*sign),at(.63,-.53,.052*sign),at(.63,.54,.052*sign),at(-.63,.54,.052*sign),accent);
  if(theme===0){
   m.quad(f(-.47,.18),f(.27,.18),f(.18,-.24),f(-.37,-.24),CHALK);
   m.quad(f(.17,.13),f(.46,.13),f(.4,-.10),f(.16,-.12),CHALK);
   m.quad(f(-.43,-.29),f(.32,-.29),f(.26,-.36),f(-.38,-.36),CHALK);
  }else if(theme===1){
   m.quad(f(-.52,.02),f(-.12,.29),f(.30,.02),f(-.12,-.27),CHALK);
   m.tri(f(.22,.02),f(.51,.29),f(.51,-.27),CHALK);
  }else if(theme===2){
   m.quad(f(-.52,-.21),f(-.34,.30),f(.32,.30),f(.51,-.21),NAVY);
   for(const u of [-.19,.06])m.tri(at(u,.32,.09*sign),at(u+.14,.32,.09*sign),at(u+.11,.02,.09*sign),accent);
  }else{
   m.tri(f(-.44,-.09),f(.02,.46),f(.02,-.09),CHALK);
   m.tri(f(.10,-.09),f(.10,.27),f(.39,-.09),CHALK);
   m.quad(f(-.51,-.16),f(.49,-.16),f(.29,-.34),f(-.32,-.34),CHALK);
  }
 }
 m.quad(at(-.70,-.60,-.025),at(-.70,.61,-.025),at(-.70,.61,.025),at(-.70,-.60,.025),NAVY);
}
function shopfront(m,b,p,lite){
 const w=b.front,theme=({florist:3,noodles:0,grocer:2})[b.trade]??b.style%4;
 const accent=b.trade==='florist'?col(0xc44d73):shopAccents[theme],reach=b.apron?1.40:.49;
 const face=(a,c,y,hi,d,color)=>m.quad(p(a,y,d),p(c,y,d),p(c,hi,d),p(a,hi,d),color);
 face(-w*.91,w*.91,.31,3.61,.071,townMetal);
 face(-w*.91,w*.91,3.21,3.70,.105,tone(accent,.75));
 for(const u of [-1,0,1]){
  const mid=u*w*.56,pan=w*(u?.245:.164);
  face(mid-pan,mid+pan,u?1.10:.62,3.18,.10,u?col(0x55787b):tone(accent,.81));
  face(mid-pan,mid+pan,2.62,2.77,.124,CHALK);
  if(lite)continue;
  if(u){
   face(mid-.072,mid+.072,1.11,2.65,.13,townMetal);
   m.tri(p(mid-pan,1.63,.122),p(mid-pan,2.61,.122),p(mid+.17,2.61,.122),col(0x93b0a5));
   face(mid-pan,mid+pan,1.03,1.19,.18,accent);
   // A low row of goods seen through the glass.
   for(let j=-1;j<=1;j++){
    const a=mid+j*pan*.56;
    face(a-.24,a+.24,1.21,1.68+(u*j+1)*.16,.15,[CHALK,GOLD,RED][j+1]);
   }
  }else{
   face(mid-pan+.15,mid+pan-.15,1.40,2.49,.138,NAVY);
   face(mid+pan-.29,mid+pan-.18,1.65,1.99,.161,GOLD);
  }
 }
 const stripes=lite||b.ward?5:9;
 for(let i=0;i<stripes;i++){
  const a=w*(-.92+i*1.84/stripes),c=a+w*1.84/stripes,color=i%2?CHALK:accent;
  m.quad(p(a,3.50,.13),p(c,3.50,.13),p(c,3.04,reach),p(a,3.04,reach),color);
  face(a,c,2.77,3.04,reach,tone(color,.85));
 }
 if(b.trade)townSign(m,b,p,{florist:'花店',noodles:'面馆',grocer:'商店'}[b.trade],3.38,reach+.03,1.21,tone(accent,.65));
 if(b.apron&&!lite){
  if(!b.trade)tradeSign(m,b,p,theme,accent);
  shopDisplay(m,b,p,theme);
 }
}
function townBalcony(m,b,p,lite){
 const hw=b.front*.51,y=b.windows[0]-.98,c=col(0x37555a);
 const panel=(u,v,h,k,d,color)=>m.quad(p(u,y+h,d),p(v,y+h,d),p(v,y+k,d),p(u,y+k,d),color);
 m.quad(p(-hw,y,.04),p(hw,y,.04),p(hw,y,1.14),p(-hw,y,1.14),townWood);
 panel(-hw,hw,-.21,0,1.14,tone(townWood,.79));panel(-hw,hw,.84,.94,1.14,c);
 for(let i=0;i<=10;i++){
  const u=hw*(i/5-1);panel(u-.048,u+.048,0,.84,1.14,c);
 }
 for(const u of [-hw,hw])m.quad(p(u,y+.84,0),p(u,y+.84,1.13),p(u,y+.94,1.13),p(u,y+.94,0),c);
 if(lite||b.style%2)return;
 panel(-hw,-.24,.47,.84,1.28,townWood);
 for(let j=0;j<8;j++){
  const a=-hw+j*(hw-.24)/8,top=1.08+.12*Math.sin(87*j);
  plantClump(m,p(a+.16,y+.75,1.22),.36,top-.55,j%3?foliageTiles.rose:foliageTiles.peach,[1,.86,.8],a+j);
 }
}

function shopDisplay(mesh,b,p,theme){
 // Merchants stand behind the earlier table, produce and flowers face the street.
 const u=b.front*.54;
 const table=(x,y,z,half,h,d,c)=>{
  const row=v=>[p(x-half,v,z-d),p(x+half,v,z-d),p(x+half,v,z+d),p(x-half,v,z+d)];
  const bottom=row(y),top=row(y+h);
  for(let i=0;i<4;i++)mesh.quad(bottom[i],bottom[(i+1)%4],top[(i+1)%4],top[i],tone(c,i%2?.79:.94));
  mesh.quad(...top,c);
 };
 table(-b.front*.44,.79,1.15,1.04,.74,.28,townWood);
 table(-b.front*.44,1.50,1.15,1.11,.09,.32,CHALK);
 if(theme===0){
  table(u,.80,.68,.87,1.16,.18,townWood);
  const line=(w,y,h,c)=>mesh.quad(p(u-w,y,.88),p(u+w,y,.88),p(u+w,y+h,.88),p(u-w,y+h,.88),c);
  line(.76,.91,.96,townMetal);
  for(const y of [1.11,1.33,1.56]){
   mesh.quad(p(u-.5,y,.907),p(u+.5,y,.907),p(u+.5,y+.06,.907),p(u-.5,y+.06,.907),CHALK);
  }
 }else{
  table(u,.79,.62,1.36,.53,.38,tone(townWood,.8));
  for(let i=0;i<7;i++){
   const v=u+(i-3)*.37,high=1.45+.30*Math.sin(i*13.4)**2;
   if(theme!==2){
    plantClump(mesh,p(v,1.25,.83),.34,high-.79,i%2?foliageTiles.peach:foliageTiles.rose,[1.05,.91,.96],v+i);
    continue;
   }
   const color=theme===1?col(0x2c8c66):theme===2?GOLD:col(0x5ba260);
   const at=(x,y)=>p(v+x,y,.92);
   mesh.quad(at(-.18,1.27),at(.18,1.27),at(.24,high),at(-.23,high+.12),tone(color,.85+.06*(i%4)));
   mesh.tri(at(-.13,high+.04),at(.15,high+.04),at(0,high+.23),theme===2?CHALK:i%2?GOLD:RED);
  }
 }
}
function dockWorkshop(mesh,b,p,lite){
 const {h,front:w,style}=b,trim=style%2?RED:col(0x267079),header=Math.min(4.9,h-1.95);
 const face=(a,c,y,z,v,k)=>mesh.quad(p(w*a,y,v),p(w*c,y,v),p(w*c,z,v),p(w*a,z,v),k);
 face(-.87,.87,.36,header,.06,NAVY);
 face(-.80,.32,.76,header-.25,.095,col(0x64868d));
 face(.45,.79,.71,header-.30,.086,trim);
 face(.50,.74,1.95,header-.54,.106,col(0x244059));
 face(-.90,.90,header-.22,header+.10,.13,trim);
 face(-.87,.87,h-1.59,h-.71,.07,col(0x334f59));
 for(let i=-3;i<=3;i++)face(i*.22-.012,i*.22+.012,h-1.59,h-.71,.11,CHALK);
 if(lite)return;
 for(let y=.95;y<header-.32;y+=.43)face(-.79,.31,y,y+.062,.13,col(0xa3b2ae));
 mesh.quad(p(-w*.89,header+.08,.08),p(w*.90,header+.08,.08),p(w*.90,header-.17,1.08),p(-w*.89,header-.17,1.08),trim);
 if(b.apron)for(const [s,y] of [[-.67,.79],[-.48,.79],[-.59,1.59]]){
  const base=p(s*w,.79,.70);base[1]+=y-.79;
  orientedBox(mesh,...base,b.fx,b.fz,.48,.42,.80,townWood);
  base[1]+=.63;orientedBox(mesh,...base,b.fx,b.fz,.50,.45,.076,CHALK);
 }
}
