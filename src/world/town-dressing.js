// Street dressing: trees, parked cars, planters, cafe parasols and festival bunting over the racing line.
function orientedBox(m,x,y,z,fx,fz,hl,hw,h,c){
 const p=(a,b,u)=>[x+fx*a-fz*b,y+u,z+fz*a+fx*b];
 const A=p(-hl,-hw,0),B=p(hl,-hw,0),C=p(hl,hw,0),D=p(-hl,hw,0),up=q=>[q[0],q[1]+h,q[2]];
 m.quad(A,B,up(B),up(A),tone(c,.86));m.quad(B,C,up(C),up(B),tone(c,.97));m.quad(C,D,up(D),up(C),tone(c,.78));m.quad(D,A,up(A),up(D),tone(c,.92));
 m.quad(up(A),up(B),up(C),up(D),tone(c,1.1));
}
const townCarPaints=[0xd9503f,0x2f6f9e,0xf0c75a,0xeeeeea,0x4b8a63,0x333f48,0xe48a3c,0x8b5fa0].map(col);
function townCar(m,x,y,z,fx,fz,paint,scale=1){
 const s=scale;
 orientedBox(m,x,y+.32*s,z,fx,fz,2.05*s,.9*s,.62*s,paint);
 orientedBox(m,x-fx*.25*s,y+.94*s,z-fz*.25*s,fx,fz,1.1*s,.8*s,.52*s,col(0x5a7a86));
 orientedBox(m,x-fx*.25*s,y+1.44*s,z-fz*.25*s,fx,fz,1.05*s,.78*s,.06*s,paint);
 for(const a of [-1.3,1.3])for(const b of [-.86,.86]){const cx=x+fx*a*s-fz*b*s,cz=z+fz*a*s+fx*b*s;orientedBox(m,cx,y,cz,fx,fz,.34*s,.12*s,.5*s,col(0x22282c));}
 orientedBox(m,x+fx*2.04*s,y+.55*s,z+fz*2.04*s,fx,fz,.03,.7*s,.16*s,col(0xfff0b8));
}
function townDressing(r,world,batch,lite){
 const rand=rng(9127),greens=[0x5f8f4e,0x76a35a,0x4e7d4c,0x8aa860].map(col);
 const clearTrack=(x,z,margin)=>{const n=r.nearestCorridor(x,z);return n.dist>n.w+margin;};
 const clearHouses=(x,z,rad)=>world.houses.every(h=>Math.hypot(h.x-x,h.z-z)>Math.hypot(h.front,h.depth)+rad);
 for(const b of world.streets){
  for(let d=5;d<b.len-3;d+=lite?16:9){
   for(const side of [-1,1]){
    const off=side*(b.w+1.9),x=b.x+b.fx*d-b.fz*off,z=b.z+b.fz*d+b.fx*off;
    if(!clearTrack(x,z,2)||!clearHouses(x,z,1.2))continue;
    const y=townSurface(x,z).h,m=batch(x,z),roll=rand();
    if(roll<.5){const k=[0,0,0,0,0,0,greens[Math.floor(rand()*4)]];k[4]=col(0x6b5440);tree(m,x,y,z,4.5+rand()*3,k,0);
     orientedBox(m,x,y,z,b.fx,b.fz,.7,.7,.18,col(0x8d7d68));}
    else if(roll<.68){orientedBox(m,x,y,z,b.fx,b.fz,1.1,.38,.5,col(0x8a6e55));
     for(let i=-2;i<=2;i++){const fx=x+b.fx*i*.4,fz=z+b.fz*i*.4;box(m,fx,y+.5,fz,.17,.22,.17,[col(0xf06a7a),col(0xffd25e),col(0xf7f2e8),col(0xb06ad8)][(i+5)%4]);}}
    else if(roll<.8&&!lite){cyl(m,x,y,z,2.3,.05,.05,col(0xdddddd),4);cyl(m,x,y+2.1,z,.55,1.5,.05,[col(0xe5534b),col(0x3d8fb5),col(0xf2c14e)][Math.floor(rand()*3)],8);
     box(m,x,y,z,.45,.75,.45,col(0xf3efe6));}
   }
   const park=((Math.floor(d/9))%2?1:-1)*(b.w-1.25),px=b.x+b.fx*d-b.fz*park,pz=b.z+b.fz*d+b.fx*park;
   if(rand()<.42&&clearTrack(px,pz,2.4))townCar(batch(px,pz),px,townSurface(px,pz).h,pz,b.fx,b.fz,townCarPaints[Math.floor(rand()*townCarPaints.length)]);
  }
 }
 if(lite)return;
 // Festival bunting over the circuit every ~45 m.
 const flagColors=[0xe8473e,0xf4c34f,0x3a8fc4,0x4bb07a,0xf7f0e2,0xe37ac0].map(col);
 for(let s=30;s<r.length-20;s+=45){
  const q=r.at(s),hw=q.w+2.4;
  if((world.bridges||[]).some(p=>Math.hypot(p.x-q.x,p.z-q.z)<55))continue;
  const L=[q.x+q.fz*hw,q.z-q.fx*hw],R=[q.x-q.fz*hw,q.z+q.fx*hw];
  if(!clearHouses(L[0],L[1],.6)||!clearHouses(R[0],R[1],.6))continue;
  const yl=townSurface(L[0],L[1]).h,yr=townSurface(R[0],R[1]).h,top=Math.max(yl,yr,q.h)+7.2,m=batch(q.x,q.z);
  cyl(m,L[0],yl-.2,L[1],top-yl+.4,.11,.09,col(0x46565e),5);cyl(m,R[0],yr-.2,R[1],top-yr+.4,.11,.09,col(0x46565e),5);
  const N=Math.ceil(hw*2/1.1),at=t=>[lerp(L[0],R[0],t),top-1.1*Math.sin(Math.PI*t),lerp(L[1],R[1],t)];
  for(let i=0;i<N;i++){const a=at(i/N),b=at((i+1)/N),mid=at((i+.5)/N);
   tube(m,a,b,.025,.025,col(0x30383c),3);
   const c=flagColors[(i+Math.floor(s))%flagColors.length],tip=[mid[0],mid[1]-.85,mid[2]];
   m.tri(a,b,tip,c);m.tri(b,a,tip,tone(c,.82));}
 }
}
