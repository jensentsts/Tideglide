const shopWalls=[0xe1c494,0xd49f82,0xb5c4ad,0xdfb88d,0xb6c4bd,0xcaa99b];
const shopRoofs=[0xa65344,0x55757b,0x936356,0xa8654d,0x59726a];
function townMeshes(r,world,lite){
 const tiles=new Map(),batch=(x,z)=>{const key=Math.floor(x/85)+','+Math.floor(z/85);if(!tiles.has(key))tiles.set(key,new Mesh());return tiles.get(key);};
 const [xmin,zmin,xmax,zmax]=r.bounds,size=14,k=PALETTES[r.id],heights=new Map();
 const vertex=(x,z)=>{const key=x+','+z;if(!heights.has(key))heights.set(key,[x,terrainHeight(r,x,z),z]);return heights.get(key);};
 for(let x=Math.floor((xmin-180)/size)*size;x<xmax+180;x+=size)for(let z=Math.floor((zmin-180)/size)*size;z<zmax+180;z+=size){
  const patch=Math.cos(x*.019+z*.022)*.045,urban=x>xmin-15&&x<xmax+10&&z>zmin-15&&z<zmax+10;
  const cell=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,lawn=Math.sin(x*.031+1.3)*Math.cos(z*.027-.4)>.35;
  const ground=urban?(lawn?blend(col(0x8fb36a),col(0x6f9c55),cell):[col(0xb9b6a2),col(0xc8bfa6),col(0xa9ae98),col(0xd1c4a8)][Math.floor(cell*4)]):blend(k[5],col(0x9fbf6a),cell*.35);
  batch(x,z).quad(vertex(x,z),vertex(x,z+size),vertex(x+size,z+size),vertex(x+size,z),tone(ground,.98+patch));}
 streetDetails(r,world,batch,lite);
 for(const b of world.houses){
  const {x,z,fx,fz,depth:d,front:w,h,side,base,seed}=b,m=batch(x,z),p=(along,high,off)=>[x+fx*along-fz*off,base+high,z+fz*along+fx*off];
  const wall=col(shopWalls[seed%shopWalls.length]),roof=col(shopRoofs[seed%shopRoofs.length]),front=-side*d;
  m.quad(p(-w,0,-d),p(w,0,-d),p(w,h,-d),p(-w,h,-d),wall);m.quad(p(w,0,d),p(-w,0,d),p(-w,h,d),p(w,h,d),tone(wall,.9));
  for(const s of [-w,w]){m.quad(p(s,0,-d),p(s,h,-d),p(s,h,d),p(s,0,d),tone(wall,.82));m.tri(p(s,h,-d),p(s,h+2.35,0),p(s,h,d),tone(wall,.91));}
  for(const s of [-1,1])m.quad(p(-w-.26,h,d*s*1.035),p(w+.26,h,d*s*1.035),p(w+.26,h+2.35,0),p(-w-.26,h+2.35,0),tone(roof,s>0?.91:1.08));
  const face=(a,c,low,hi,color,bias=.032)=>m.quad(p(a,low,front-side*bias),p(c,low,front-side*bias),p(c,hi,front-side*bias),p(a,hi,front-side*bias),color);
  face(-w,w,.05,.57,tone(wall,.78));
  if(!lite&&!b.backstreet){
   for(const end of [-1,1])for(const offset of [-.46,.46]){
    const pane=(u,y)=>p(end*(w+.042),y,d*offset+u);
    m.quad(pane(-.73,h-3.04),pane(.73,h-3.04),pane(.73,h-1.58),pane(-.73,h-1.58),col(0x4c6869));
    m.quad(pane(-.91,h-3.17),pane(.91,h-3.17),pane(.91,h-3.0),pane(-.91,h-3.0),col(0xe5cb9f));
   }
  }
  if(!lite){face(-w,w,h-.42,h-.24,tone(wall,1.18));if(seed%4===1){const cap=p(w*.51,h+1.15,d*.16);box(m,...cap,.48,2.38,.52,tone(roof,.77));}}
  for(const f of [-.63,0,.63]){if(!lite){face(f*w-1.23,f*w+1.23,h-2.98,h-2.74,col(0xeddbaf));face(f*w-1.22,f*w+1.22,h-1.2,h-.98,col(0xeddbaf));}face(f*w-1,f*w+1,h-2.8,h-1.14,(seed*7+Math.round(f*3+3))%5<2?col(0xf6c56f):col(0x3d5b61));if(!lite)face(f*w-.075,f*w+.075,h-2.8,h-1.14,CHALK,.052);}
  face(-w*.56,-w*.26,.12,3.14,col(0x425655));face(-w*.06,w*.68,.96,2.88,col(0x648686));
  if(!b.alley&&!b.backstreet&&seed%4!==0){shopfront(m,b,p,front,lite);}
  else if(!b.alley&&seed%3!==0){const color=seed%2?col(0xd97756):col(0x55998e);for(let i=0;i<5;i++){const a=-w*.23+i*w*.207,c=a+w*.207;
   m.quad(p(a,3.59,front),p(c,3.59,front),p(c,3.05,front-side*.93),p(a,3.05,front-side*.93),i%2?CHALK:color);}}
 }
 for(const [x,y,z] of world.lamps){const m=batch(x,z);cyl(m,x,y-.25,z,4.7,.12,.082,col(0x375457),6);box(m,x,y+4.2,z,.34,.62,.34,col(0xffdf9a));cyl(m,x,y+4.81,z,.37,.51,.08,col(0x426269),5);}
 for(const key of [1,3,5,7,9,11,13,15]){
  const sec=r.streetCorners[key],q=r.at(sec-24),m=batch(q.x,q.z),p=(s,d)=>[q.x+q.fx*s-q.fz*d,q.h+q.grade*s+q.bank*d+.052,q.z+q.fz*s+q.fx*d];
  for(let d=-q.w+.65;d<q.w-.70;d+=2.05)m.quad(p(-1.5,d),p(1.5,d),p(1.5,d+.86),p(-1.5,d+.86),col(0xe6dfc9));
 }
 for(const p of world.bridges){
  const m=batch(p.x,p.z),at=(s,d,up)=>[p.x+p.fx*s-p.fz*d,p.h+up,p.z+p.fz*s+p.fx*d];
  for(const {lateral,mid,half} of p.spans){
   const w=lateral,left=mid-half-2.5,right=mid+half+2.5;
   m.quad(at(left,w,-1),at(right,w,-1),at(right,w,.18),at(left,w,.18),col(0xc7b497));
   for(let j=left;j<=right;j+=3)tube(m,at(j,w,.12),at(j,w,1.02),.075,.075,NAVY,4);
   tube(m,at(left,w,1.02),at(right,w,1.02),.10,.10,NAVY,5);
   for(let j=0;j<20;j++){
    const a=Math.PI*j/20,b=Math.PI*(j+1)/20;
    const curve=t=>at(mid+Math.cos(t)*half,w,-p.h+2.5+Math.sin(t)*(p.h-3.45));
    m.quad(curve(a),curve(b),at(mid+Math.cos(b)*half,w,-.49),at(mid+Math.cos(a)*half,w,-.49),tone(col(0xa49880),.94+j%2*.10));
   }
   for(const edge of [left,right]){const pt=at(edge,w,-p.h-.45);box(m,...pt,1.5,p.h,1.45,col(0x998d77));}
  }
  const [a,b]=p.spans;
  m.quad(at(a.mid-a.half-2.5,a.lateral,-.73),at(b.mid-b.half-2.5,b.lateral,-.73),at(b.mid+b.half+2.5,b.lateral,-.73),at(a.mid+a.half+2.5,a.lateral,-.73),col(0x776c5f));
 }
 const tower=r.at(95),d=tower.w+32,tx=tower.x-tower.fz*d,tz=tower.z+tower.fx*d,ground=townSurface(tx,tz).h-.4,clock=batch(tx,tz);
 box(clock,tx,ground,tz,4.25,18.5,4.25,col(0xcba77c));box(clock,tx,ground+17.8,tz,4.65,5.5,4.65,col(0xe4cea3));
 for(const [fx,fz] of [[0,1],[0,-1],[1,0],[-1,0]]){const pt=[tx+fx*4.69,ground+20.7,tz+fz*4.69],face=(x,y,bias)=>[pt[0]-fz*x+fx*bias,pt[1]+y,pt[2]+fx*x+fz*bias];tube(clock,pt,face(0,0,.06),1.67,1.67,NAVY,16);tube(clock,face(0,0,.075),face(0,0,.11),1.42,1.42,CHALK,16);tube(clock,face(0,0,.13),face(.17,1.02,.13),.085,.085,NAVY,4);tube(clock,face(0,0,.14),face(-.79,.26,.14),.09,.08,NAVY,4);}
 cyl(clock,tx,ground+23.25,tz,6.9,6.95,1.13,col(0x577974),4);cyl(clock,tx,ground+29.8,tz,4.1,.87,.06,col(0x486763),6);
 const mill=world.mill;house(batch(mill.x,mill.z),mill.x,3.1,mill.z,4.9,col(0xa2644c));
 townDressing(r,world,batch,lite);
 return Array.from(tiles.values(),mesh=>mesh.seal());
}
