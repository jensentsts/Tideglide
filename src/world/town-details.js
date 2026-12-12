const townWood=col(0xa57553),townMetal=col(0x354f55);
function streetDetails(r,world,batch,lite){
 const edges=world.streets, xs=new Set(),zs=new Set();
 const grid=(set,a,b)=>{const n=Math.max(1,Math.ceil((b-a)/18));for(let i=0;i<=n;i++)set.add(lerp(a,b,i/n));set.add(a-1.5);set.add(b+1.5);};
 const rects=edges.map(s=>{
  const l=Math.min(s.x,s.endX)-Math.abs(s.fz)*s.w,h=Math.max(s.x,s.endX)+Math.abs(s.fz)*s.w;
  const a=Math.min(s.z,s.endZ)-Math.abs(s.fx)*s.w,b=Math.max(s.z,s.endZ)+Math.abs(s.fx)*s.w;
  grid(xs,l,h);grid(zs,a,b);return [l,h,a,b];
 });
 const X=[...xs].sort((a,b)=>a-b),Z=[...zs].sort((a,b)=>a-b);
 for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
  const l=X[i-1],h=X[i],a=Z[j-1],b=Z[j],x=(l+h)/2,z=(a+b)/2;
  if(h-l<.01||b-a<.01)continue;
  let surface=0;
  for(const [x0,x1,z0,z1] of rects){if(x<x0-1.5||x>x1+1.5||z<z0-1.5||z>z1+1.5)continue;
   surface=1;if(x>x0&&x<x1&&z>z0&&z<z1){surface=2;break;}}
  if(!surface||terrainHeight(r,x,z)<townSurface(x,z).h-.95)continue;
  const p=(x,z)=>[x,townSurface(x,z).h+(surface===2?-.16:-.06),z];
  batch(x,z).quad(p(l,a),p(l,b),p(h,b),p(h,a),surface===2?col(0x78827e):col(0xcabda5));
 }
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
 if(kind==='post'){
  block(0,0,0,.76,1.56,.51,col(0xb24d3b));block(0,1.52,0,.84,.17,.57,col(0xe48760));block(0,1.10,-.52,.48,.16,.012,NAVY);return;
 }
 if(kind==='bus'){
  for(const u of [-3.3,0,3.3])tube(mesh,p(u,0,1),p(u,3.06,1),.10,.09,townMetal,6);
  mesh.quad(p(-3.3,.47,1),p(3.3,.47,1),p(3.3,2.65,1),p(-3.3,2.65,1),col(0x95b4a8));
  block(0,2.97,0,3.85,.23,1.6,col(0x327971));block(0,3.18,0,3.92,.09,1.64,CHALK);
  block(-.3,.52,0,2.1,.16,.40,townWood);for(const u of [-1.86,1.36])block(u,0,0,.12,.52,.36,townMetal);
  block(4,0,-1,.07,3,.07,townMetal);block(4,2.2,-1,.49,.82,.12,GOLD);return;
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
function shopfront(m,b,p,front,lite){
 const {side,front:w,seed,h}=b,theme=seed%3,out=(a,y,d)=>p(a,y,front-side*d);
 const face=(a,c,y,hi,d,color)=>m.quad(out(a,y,d),out(c,y,d),out(c,hi,d),out(a,hi,d),color);
 const ink=col(0xfce0a0),accent=[col(0xbb5f46),col(0x4b8179),col(0xc79750)][theme];
 face(-w*.85,w*.83,.4,3.4,.062,townMetal);
 for(const u of [-.62,-.17,.46]){face(u*w,(u+.28)*w,.69,2.85,.087,col(0x7aa9a6));face(u*w,(u+.28)*w,2.63,2.72,.10,CHALK);}
 face(-w*.86,w*.83,3.20,4.03,.13,accent);
 for(let i=0;i<7;i++){const a=w*(-.85+i*.24),c=a+w*.24,color=i%2?CHALK:accent;
  m.quad(out(a,3.2,.1),out(c,3.2,.1),out(c,2.92,1.26),out(a,2.92,1.26),color);
  m.quad(out(a,2.92,1.26),out(c,2.92,1.26),out(c,2.65,1.26),out(a,2.65,1.26),color);}
 const sign=w*.62;face(sign-1.18,sign+1.18,4.12,5.47,.19,NAVY);
 const glyph=(x,y)=>out(sign+x,y,.227),line=(x,y,u,v,r=.065)=>tube(m,glyph(x,y),glyph(u,v),r,r,ink,5);
 if(theme===0){line(-.59,4.54,.58,5.04,.17);for(const u of [-.33,0,.32])line(u-.06,4.81+u*.45,u+.07,4.60+u*.45,.044);}
 if(theme===1){m.quad(glyph(-.62,4.83),glyph(.06,5.14),glyph(.57,4.83),glyph(.04,4.53),ink);m.tri(glyph(.45,4.83),glyph(.79,5.09),glyph(.79,4.60),ink);}
 if(theme===2){for(const u of [-.42,.42])for(let j=0;j<6;j++){const a=j*TAU/6,b=a+TAU/6;line(u+Math.cos(a)*.25,4.66+Math.sin(a)*.25,u+Math.cos(b)*.25,4.66+Math.sin(b)*.25,.044);}line(-.42,4.66,-.04,5.02);line(-.04,5.02,.42,4.66);}
 if(!lite&&h>7.2){face(-w*.84,-w*.24,h-3.27,h-2.71,.39,townWood);for(const u of [-.76,-.54,-.35])cyl(m,...out(w*u,h-2.71,.35),.36,.20,.13,col(0x74965d),5);}
}
