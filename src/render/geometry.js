const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.sqrt(dot3(a,a))||1));
const col=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255],tone=(c,t)=>mul(c,t),blend=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const PALETTES=ROUTES.map(r=>r.colors.map(hex=>col(parseInt(hex.slice(1),16))));
const CHALK=col(0xffecc9),RED=col(0xfa6344),NAVY=col(0x233947),MINT=col(0x9ff7db),GOLD=col(0xffac45);

const STRIDE=9;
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
function tree(m,x,y,z,h,k,id){
 cyl(m,x,y,z,h*.48,h*.045,h*.03,tone(k[4],.63),5);
 if(id===1){cyl(m,x-h*.1,y+h*.37,z,h*.24,h*.31,h*.19,k[6],7);cyl(m,x+h*.07,y+h*.54,z,h*.23,h*.27,h*.1,tone(k[6],1.12),7);}
 else for(let j=0;j<3;j++)tube(m,[x,y+h*(.17+j*.20),z],[x-h*.055,y+h*(.70+j*.17),z],h*(.25-j*.045),0,tone(k[6],.87+j*.12),6);
}
function house(m,x,y,z,s,roof){
 box(m,x,y,z,s*1.32,s*1.36,s*.92,CHALK);
 const a=[x-s*1.47,y+s*1.34,z-s*1.06],b=add(a,[s*2.94,0,0]),d=add(a,[0,0,s*2.12]),e=add(b,[0,0,s*2.12]),p=[a[0],y+s*2.02,z],q=[b[0],p[1],z];
 m.quad(a,b,q,p,tone(roof,1.08));m.quad(p,q,e,d,tone(roof,.85));m.tri(d,a,p,CHALK);m.tri(b,e,q,CHALK);
 box(m,x+.52*s,y,z+.923*s,.17*s,.93*s,.015*s,NAVY);box(m,x-.52*s,y+.57*s,z+.924*s,.31*s,.41*s,.015*s,NAVY);
}
function landmark(m,x,y,z,id){
 if(id===0){
  const tier=(h,dh,r,u,k)=>cyl(m,x,y+h*1.24,z,dh*1.24,r*1.24,u*1.24,k,12);
  tier(0,1,2.65,2.4,CHALK);
  for(let j=0;j<5;j++)tier(1+j*2.55,2.55,2.2-j*.17,2.03-j*.17,j%2?RED:CHALK);
  tier(13.74,.57,1.95,2.12,NAVY);tier(14.3,1.85,1.22,1.22,col(0xffcf74));
  for(let i=0;i<8;i++){const a=TAU*i/8,b=TAU*(i+1)/8,u=Math.cos(a),v=Math.sin(a);
   cyl(m,x+u*1.52,y+17.7,z+v*1.52,2.4,.10,.10,NAVY,4);
   const p=[x+u*2.42,y+18.5,z+v*2.42];cyl(m,p[0],p[1]-.75,p[2],.75,.065,.055,NAVY,4);
   tube(m,p,[x+2.42*Math.cos(b),p[1],z+2.42*Math.sin(b)],.065,.065,NAVY,4);}
  tier(16.14,1.55,2,.18,RED);tier(17.65,1.3,.10,.05,NAVY);
  for(let j=0;j<3;j++)box(m,x-.27,y+3.8+j*5.1,z+2.54-j*.31,.23,.86,.085,NAVY);
  house(m,x-4.7,y,z+3.3,1.65,RED);
 }else if(id===1){
  tube(m,[x-7,y-1,z],[x-4,y+15,z],5.4,3.9,col(0xb66b53),7);
  tube(m,[x+7,y-1,z],[x+5.5,y+16,z],5.1,4.1,col(0xc17655),7);
  tube(m,[x-4,y+15,z],[x+5.8,y+16,z],4,3.7,col(0xdb8a61),7);
 }else{
  house(m,x+4,y,z+1,2,col(0x5a7c91));cyl(m,x,y,z,8,1.9,.78,NAVY,8);
  const a=[x,y+7.5,z],dir=unit([-.64,.68,.33]),u=unit(cross(dir,[0,1,0])),v=cross(dir,u);
  let rim=[];for(let i=0;i<12;i++)rim.push(add(add(a,mul(dir,2.5)),add(mul(u,5.8*Math.cos(TAU*i/12)),mul(v,5.8*Math.sin(TAU*i/12)))));
  for(let i=0;i<12;i++)m.tri(a,rim[i],rim[(i+1)%12],tone(CHALK,.86+.12*Math.cos(i*.55)));
  tube(m,a,add(a,mul(dir,5.6)),.19,.10,NAVY,6);cyl(m,x-7,y,z,14,.19,.06,CHALK,6);
 }
}
