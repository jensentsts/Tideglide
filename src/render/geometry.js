const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.sqrt(dot3(a,a))||1));
const col=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255],tone=(c,t)=>mul(c,t),blend=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const PALETTES=ROUTES.map(r=>r.colors.map(hex=>col(parseInt(hex.slice(1),16))));
const CHALK=col(0xffecc9),RED=col(0xfa6344),NAVY=col(0x233947),MINT=col(0x9ff7db),GOLD=col(0xffac45);

const STRIDE=9;
// Tag only the faces wired to a breaker. Each active landscape has at
// most four circuits. The shared pine landscape gets its four from 11.
// 4..7 are receivers, 8..11 diffusers and 12 independently lit windows.
function lightBand(m,first,tag){
 if(m.data.length>first)(m.lightBands??=[]).push([first,m.data.length,tag]);
}
function faceLamps(m){
 if(!m.lightBands)return null;
 if(!m.lightFaces){
  const tags=m.lightFaces=new Uint8Array(m.data.length/(3*STRIDE));
  for(const [a,b,tag] of m.lightBands)tags.fill(tag,a/(3*STRIDE),b/(3*STRIDE));
 }
 return m.lightFaces;
}
class Mesh{
 constructor(){this.data=[];this.bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];}
 tri(a,b,c,k){
  const n=unit(cross(sub(b,a),sub(c,a)));
  for(const p of [a,b,c]){
   this.data.push(p[0],p[1],p[2],k[0],k[1],k[2],n[0],n[1],n[2]);
   for(let j=0;j<3;j++){if(p[j]<this.bounds[j])this.bounds[j]=p[j];if(p[j]>this.bounds[j+3])this.bounds[j+3]=p[j];}
  }
 }
 quad(a,b,c,d,k){this.tri(a,b,c,k);this.tri(a,c,d,k);}
 seal(){this.data=new Float32Array(this.data);return this;}
}
// The dynamic pass only changes vertex contents. Keep its backing storage between frames.
class FrameVertices{
 constructor(){this.array=new Float32Array(32768);this.length=0;}
 push(x,y,z,r,g,b,nx,ny,nz){
  const i=this.length;if(i+9>this.array.length){const grown=new Float32Array(this.array.length*2);grown.set(this.array);this.array=grown;}
  const a=this.array;a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=r;a[i+4]=g;a[i+5]=b;a[i+6]=nx;a[i+7]=ny;a[i+8]=nz;this.length=i+9;
 }
}
class FrameMesh extends Mesh{
 constructor(){super();this.vertices=new FrameVertices();}
 reset(){this.vertices.length=0;this.data=this.vertices;this.bounds.fill(Infinity,0,3);this.bounds.fill(-Infinity,3);return this;}
 seal(){this.data=this.vertices.array.subarray(0,this.vertices.length);return this;}
}
function tube(m,a,b,ra,rb,c,sides=8){
 const d=unit(sub(b,a)),x=unit(cross(d,Math.abs(d[1])>.85?[0,0,1]:[0,1,0])),z=cross(d,x);
 const ring=(i)=>add(mul(x,Math.cos(TAU*i/sides)),mul(z,Math.sin(TAU*i/sides)));
 for(let i=0;i<sides;i++){const u=ring(i),v=ring(i+1),a1=add(a,mul(u,ra)),a2=add(a,mul(v,ra)),b1=add(b,mul(u,rb)),b2=add(b,mul(v,rb));
  const shade=.86+.14*(-u[0]*.6+u[1]*.6-u[2]*.45);m.quad(a1,a2,b2,b1,tone(c,shade));if(rb>.015)m.tri(b,b1,b2,tone(c,1.05));}
}
function cyl(m,x,y,z,h,r,s,c,n=8){tube(m,[x,y,z],[x,y+h,z],r,s,c,n);}
function box(m,x,y,z,w,h,d,c){
 let a=[x-w,y,z-d],b=[x+w,y,z-d],e=[x+w,y,z+d],f=[x-w,y,z+d],u=[0,h,0];
 for(const [l,r,i] of [[a,b,.9],[b,e,.67],[e,f,.82],[f,a,.98]])m.quad(l,r,add(r,u),add(l,u),tone(c,i));
 m.quad(add(a,u),add(b,u),add(e,u),add(f,u),tone(c,1.10));
}
function tree(m,x,y,z,h,k,id,lite=false){
 if(!lite){
  if(id===1||id===4)return orchardCrown(m,x,y,z,h,k[6],true);
  const phase=stemSeed(x,z)();
  const species=id===6||id===2&&phase<.61?foliageTiles.snow:phase>.46?foliageTiles.spruce:foliageTiles.fir;
  return plantFir(m,x,y,z,h,phase,species,true);
 }
 // Canvas rendering has no alpha-tested atlas. Keep solid branches
 // instead of exposing rectangular fans on the software path.
 cyl(m,x,y,z,h*.48,h*.045,h*.03,tone(k[4],.63),5);
 if(id===1){cyl(m,x-h*.1,y+h*.37,z,h*.24,h*.31,h*.19,k[6],7);cyl(m,x+h*.07,y+h*.54,z,h*.23,h*.27,h*.1,tone(k[6],1.12),7);}
 else {
  const phase=x*1.7+z*.73,spread=.24+.054*Math.sin(phase);
  for(let j=0;j<4;j++){
   const tip=[x+h*.038*Math.cos(phase),y+h*(.55+j*.16),z+h*.033*Math.sin(phase)];
   const point=i=>{
    const a=i*TAU/8+j*.74+phase,d=h*spread*(1-j*.166)*(i%2?.74:1.08);
    return [x+d*Math.cos(a),y+h*(.17+j*.173+(i%2?.088:0)),z+d*Math.sin(a)];
   };
   const leaf=tone(k[6],.68+j*.17);
   for(let i=0;i<8;i++)m.tri(point(i),point((i+1)%8),tip,id===6&&j>=2?blend(leaf,CHALK,.65):tone(leaf,i%2?.88:1.07));
  }
 }
}
// The eaves shelter the windows. A foundation extends down the slope under
// each cabin, so its downhill wall never hangs above the rocks.
function house(m,x,y,z,s,roof,options={}){
 const {fx=0,fz=1,wall=CHALK,light=false,lite=false,base=.46}=options;
 const p=(a,h,d)=>[x+s*(-fz*a+fx*d),y+s*h,z+s*(fx*a+fz*d)];
 const pane=(a,b,c,d,ink)=>{
  const first=m.data.length;m.quad(a,b,c,d,ink);
  if(options.luminous&&ink===glass)lightBand(m,first,12);
 };
 const panel=(a,b,h,k,d,c)=>pane(p(a,h,d),p(b,h,d),p(b,k,d),p(a,k,d),c);
 const end=(a,b,h,k,u,c)=>pane(p(u,h,a),p(u,h,b),p(u,k,b),p(u,k,a),c);
 const trim=blend(roof,NAVY,.49),stone=blend(col(0x857e74),NAVY,.24);
 const glass=light?col(0xffcc69):col(0x416677);
 for(const side of [-1,1]){
  const e=side*.94,w=side*1.32;
  panel(-1.32,1.32,-base,.10,e,stone);
  panel(-1.32,1.32,.1,1.38,e,wall);
  end(-.94,.94,-base,.10,w,stone);
  end(-.94,.94,.10,1.38,w,tone(wall,.85));
  m.tri(p(w,1.38,-.94),p(w,1.38,.94),p(w,2.10,0),tone(wall,.9));
  m.quad(p(-1.48,1.34,1.08*side),p(1.48,1.34,1.08*side),p(1.48,2.11,0),p(-1.48,2.11,0),tone(roof,1+side*.08));
  panel(-1.48,1.48,1.25,1.34,1.08*side,trim);
  end(-.29,.29,.39,.99,side*1.337,trim);
  end(-.24,.24,.44,.94,side*1.35,glass);
  if(!lite){
   end(-.36,.36,.36,.42,side*1.37,CHALK);
   end(-.027,.027,.43,.98,side*1.37,CHALK);
   panel(-1.32,1.32,1.07,1.26,e*1.012,tone(wall,.77));
   for(const u of [-.61,.61])panel(u-.22,u+.22,.42,.98,-.965,glass);
  }
 }
 panel(-.22,.22,.10,1.01,.96,trim);
 panel(-.155,.155,.58,.88,.97,glass);
 for(const u of [-.81,.81]){
  panel(u-.31,u+.31,.42,1.0,.96,trim);panel(u-.24,u+.24,.47,.95,.97,glass);
  if(!lite){
   panel(u-.36,u+.36,.35,.43,1.01,CHALK);
   panel(u-.03,u+.03,.45,.98,.98,CHALK);panel(u-.25,u+.25,.72,.77,.98,CHALK);
   for(const l of [-.39,.39])panel(u+l-.07,u+l+.07,.43,.99,.967,roof);
  }
 }
 if(!lite){
  m.quad(p(-.37,1.07,.95),p(.37,1.07,.95),p(.37,.95,1.33),p(-.37,.95,1.33),roof);
  m.quad(p(-.36,.12,.94),p(.36,.12,.94),p(.36,.12,1.24),p(-.36,.12,1.24),stone);
  panel(-.36,.36,-.16,.12,1.24,stone);
  tube(m,p(-1.50,2.1,0),p(1.50,2.1,0),.054*s,.054*s,trim,4);
 }
 box(m,...p(-.87,1.54,-.33),s*.14,s*.81,s*.14,tone(roof,.61));
 box(m,...p(-.87,2.31,-.33),s*.18,s*.11,s*.18,stone);
 return p(-.87,2.42,-.33);
}
// A different skyline identifies each start cove even from the water.
function landmark(m,x,y,z,id,fx=0,fz=1){
 const p=(side,h,d=0)=>[x-fz*side+fx*d,y+h,z+fx*side+fz*d];
 const spar=(a,b,r,c=NAVY)=>tube(m,a,b,r,r,c,5);
 const tier=(h,dh,r,u,k)=>cyl(m,x,y+h,z,dh,r,u,k,12);
 if(id===0){
  tier(-1.5,2.7,3.1,2.4,col(0x796c64));
  for(let j=0;j<5;j++){
   const r=2.31-j*.17,h=1.2+j*3.16;
   tier(h,3.16,r,r-.17,j%2?RED:CHALK);
   if(j>0){
    const window=(w,u)=>p(w,h+u,r+.02-u*.057);
    m.quad(window(-.27,.65),window(.27,.65),window(.27,1.65),window(-.27,1.65),NAVY);
    spar(window(-.34,.63),window(.34,.63),.059,CHALK);
   }
  }
  m.quad(p(-.57,.1,2.87),p(.57,.1,2.87),p(.57,3,2.31),p(-.57,3,2.31),NAVY);
  tier(17,.71,2.34,2.56,NAVY);tier(17.7,2.32,1.37,1.37,col(0xffd27c));
  for(let i=0;i<12;i++){
   const ring=(j,h,r)=>p(Math.sin(TAU*j/12)*r,h,Math.cos(TAU*j/12)*r);
   spar(ring(i,17.7,1.4),ring(i,20,1.4),.073);
   spar(ring(i,17.7,2.48),ring(i,18.63,2.48),.06);
   spar(ring(i,18.63,2.48),ring(i+1,18.63,2.48),.068);
  }
  tier(20,1.87,2,.18,RED);tier(21.87,1.52,.10,.05,NAVY);
 }else if(id===1){
  for(const s of [-1,1]){
   const base=p(s*6.8,-2),cap=p(s*4.8,14+s);
   tube(m,base,cap,5.1,3.8,col(0xc17655),7);
   for(const u of [.28,.75])tube(m,add(base,mul(sub(cap,base),u)),add(base,mul(sub(cap,base),u+.07)),5.32-u*1.3,5.18-u*1.3,col(0xf6ad75),7);
  }
  tube(m,p(-5.3,13),p(5.7,15),4,3.7,col(0xd88a61),7);
 }else if(id===4){
  tier(-1.3,11,3.8,2.54,CHALK);tier(9.65,3.6,3.29,.19,col(0xbd5341));
  tier(-1.3,1.92,3.95,3.69,col(0x84675c));tier(9.4,.25,3.23,3.23,NAVY);
  spar(p(0,8.52),p(0,8.52,4.36),.32);
  for(let i=0;i<6;i++){
   const a=TAU*i/6,c=Math.cos(a),s=Math.sin(a);
   const pt=(u,h)=>{const v=3.78-.115*h;return p(v*c-u*s,h,v*s+u*c);};
   m.quad(pt(-.45,4.5),pt(.45,4.5),pt(.45,5.85),pt(-.45,5.85),NAVY);
   spar(pt(-.53,4.46),pt(.53,4.46),.092,col(0xaa4d34));
  }
  m.quad(p(-.83,.3,3.91),p(.83,.3,3.91),p(.83,3,3.49),p(-.83,3,3.49),col(0x88432c));
 }else if(id===5||id===3){
  const steel=id===5?col(0xea9444):col(0x3a8b90),h=id===5?14:11;
  for(const j of [-1,1]){
   for(const d of [-1,1])spar(p(j*3,-1,d*2),p(j*1.14,h,d*1.35),.34,steel);
   for(let k=0;k<3;k++)spar(p(j*(3-k*.62),k*h/3,1.51),p(-j*(2.38-k*.62),(k+1)*h/3,1.5),.16,steel);
  }
  // Four legs carry the revolving platform and its operator cabin.
  tier(h-.37,.56,2.3,2.3,NAVY);tier(h+.18,1.47,1.14,1.16,steel);
  box(m,...p(0,h+.11,1.61),.98,1.63,.98,steel);
  box(m,...p(0,h+.65,1.61),1.01,.83,1.01,NAVY);
  box(m,...p(0,h+1.53,1.61),1.11,.18,1.11,CHALK);
  spar(p(-6,h),p(10,h+4),.54,steel);spar(p(0,h),p(0,h+5.5),.39,steel);
  for(const end of [-6,10])spar(p(end,h+(end+6)*.25),p(0,h+5.5),.115);
  box(m,...p(-4,h-1.4),1.25,2.1,1.4,NAVY);
  spar(p(9,h+3.75),p(9,h-2),.071);tube(m,p(9,h-2.7),p(9,h-2),.4,.27,RED,6);
 }else if(id===7){
  for(let j=-2;j<=2;j++){
   const h=15-Math.abs(j)*2.1+2.9*Math.sin(j*2.1+.7),base=p(j*3.34,-2),top=p(j*3.06,h);
   tube(m,base,top,2.84,1.87,col(0x554756),6);
   for(const s of [-1,1]){
    const q=p(j*3.34+s*.7,1.8,2.78);
    const edge=add(top,[-fz*s*.68+fx*1.59,-h*(.26+.14*s),fx*s*.68+fz*1.59]);
    const mid=add(mul(add(q,edge),.5),[.5*fx,.31,.5*fz]);
    tube(m,q,mid,.15,.054,col(0xed8643),4);
    tube(m,mid,edge,.051,.124,col(0xfda675),4);
   }
   tube(m,top,add(top,[0,.51,0]),1.86,1.62,col(0xff9650),6);
  }
 }else{
  tier(-1,9,1.9,.78,NAVY);
  const a=p(0,7.5),dir=unit([-.64,.68,.33]),u=unit(cross(dir,[0,1,0])),v=cross(dir,u);
  const rim=[];for(let i=0;i<12;i++)rim.push(add(add(a,mul(dir,2.5)),add(mul(u,5.8*Math.cos(TAU*i/12)),mul(v,5.8*Math.sin(TAU*i/12)))));
  for(let i=0;i<12;i++)m.tri(a,rim[i],rim[(i+1)%12],tone(CHALK,.86+.12*Math.cos(i*.55)));
  tube(m,a,add(a,mul(dir,5.6)),.19,.10,NAVY,6);spar([x-7,y-1,z],[x-7,y+14,z],.13,CHALK);
 }
}
