// A shared palette for the natural slope, excavated rock and portal cap.
// Mark just these triangles for world-space bedding, leaving paint and
// buildings untouched even though they share the landscape draw call.
const alpPalette=[0x384842,0x899955,0xc4ad6a,0x4e515b,0x898078,0xb6a38d,0xf5f4e9].map(col);
function markAlpine(mesh,from){
 const runs=mesh.alpine??=[];
 if(runs.length&&runs.at(-1)===from)runs[runs.length-1]=mesh.data.length;
 else runs.push(from,mesh.data.length);
}
function alpineDye(x,h,z,flat){
 const [fir,sage,straw,slate,bed,grit,snow]=alpPalette;
 const pool=.5+.27*Math.sin(.029*x-.024*z)+.14*Math.cos(.075*z+.034*x)+.09*Math.cos(.112*x+.041*z);
 const dip=h+.33*x+.17*z+6*Math.sin(x*.025+.016*z);
 const strata=.5+.16*Math.sin(.27*dip+4*pool)+.24*Math.cos(.074*dip)+.10*Math.sin(.91*dip);
 const line=h+pool*43+12*Math.cos(.042*x-.099*z);
 const rock=blend(blend(slate,bed,strata),grit,.36*pool+.29*flat);
 const field=blend(blend(fir,sage,.14+.74*pool),straw,smooth01((line-255)/145)*.72);
 const exposed=smooth01((.91-flat)/.39);
 const ground=blend(field,rock,Math.max(exposed,smooth01((line-333)/78)));
 return blend(ground,snow,smooth01((line-403)/65)*smooth01((flat-.31)/.49));
}
// A clump of alpine firs and larches has a shared crown colour and a
// windward side. Far stands get a closed skirt to hide the hillside.
function alpineFir(m,x,y,z,h,seed,amber=false,lite=false){
 if(!lite)return plantFir(m,x,y,z,h,seed,amber?foliageTiles.larch:seed>.45?foliageTiles.fir:foliageTiles.spruce,false);
 const phase=seed*TAU,r=h*(.17+.05*Math.sin(phase)),lean=h*.043;
 const pine=blend(col(0x123b3a),col(0x49684a),.5+.4*Math.sin(4*phase));
 const leaf=amber?blend(col(0xa06832),col(0xe4ac4e),.52+.34*Math.cos(phase)):pine;
 const tip=[x+lean,y+h,z+lean*.32];
 const rim=(j,t)=>{
  const a=j*TAU/5+phase+.54*t,w=r*(1+.16*Math.cos(3*a))*(1-.22*t);
  return [x+Math.cos(a)*w+t*lean*.6,y+h*(.035+.38*t+.08*Math.sin(a*2)),z+Math.sin(a)*w];
 };
 for(let j=0;j<5;j++){
  const face=.93+.19*Math.cos(phase+j*TAU/5);
  m.tri(rim(j,0),rim(j+1,0),[x+lean*.6,y+h*.66,z],tone(leaf,.86*face));
  m.tri(rim(j,1),rim(j+1,1),tip,tone(leaf,1.09*face));
 }
}
// Separate whorls and a short exposed trunk read at car height. Limit the
// extra geometry to the immediate approaches, not the distant tree line.
function waysideFir(m,x,y,z,h,phase,amber){
 plantFir(m,x,y,z,h,phase,amber?foliageTiles.larch:phase>.45?foliageTiles.fir:foliageTiles.spruce,true);
}
// Split slabs lean with the strata. Their bases penetrate the host face
// and the uphill cap takes light or snow independently of the side faces.
function shaleBlock(m,x,y,z,r,h,phase){
 const a=.54+.24*Math.sin(phase),c=Math.cos(a),s=Math.sin(a);
 const ledge=blend(alpineDye(x,y,z,.51),alpPalette[5],.28+.17*Math.sin(phase*4));
 const cap=blend(ledge,alpPalette[6],.14+.64*smooth01((y-363)/74)),from=m.data.length;
 const ring=(i,u)=>{
  const q=TAU*i/5+phase,scale=r*(1.1-.72*u+.13*Math.cos(q*3));
  const l=scale*1.31*Math.cos(q)+u*.24*r,d=scale*.73*Math.sin(q);
  return [x+c*l-s*d,y+h*(u-.71+.23*Math.cos(q+.42)),z+s*l+c*d];
 };
 const top=[x+r*.28*c,y+h*.56,z+r*.28*s];
 for(let i=0;i<5;i++){
  const p=ring(i,1),q=ring(i+1,1);
  m.quad(ring(i,0),p,q,ring(i+1,0),tone(ledge,.97+.12*Math.sin(i+phase)));
  m.tri(p,top,q,tone(cap,.94+.08*Math.cos(i*3+phase)));
 }
 markAlpine(m,from);
}
function summitStands(r,group,lite){
 const rand=rng(71329);
 const safe=(x,z,margin)=>{
  if(summitReserves(r,x,z)||summitRavine(x,z)>2)return false;
  const near=r.mountainCells.get(Math.floor(x/64)*16384+Math.floor(z/64));
  return !near?.some(p=>(p.x-x)**2+(p.z-z)**2<(drivingWidth(p)+margin)**2);
 };
 for(let i=0;i<1680;i++){
  const cx=-490+rand()*2510,cz=-1152-rand()*1730,amber=rand()<.18;
  const y=hillsideFace(r,cx,cz);
  if(!safe(cx,cz,14)||lite&&i%3!==0)continue;
  const steep=Math.max(Math.abs(hillsideFace(r,cx+5,cz)-y),Math.abs(hillsideFace(r,cx,cz-5)-y));
  if(steep>4.8||y>370){
   if(steep>7||y>393||rand()<.53)continue;
   const size=1.9+rand()*3.8;
   shaleBlock(group(cx,cz),cx,y,cz,size,size*(.87+rand()*.6),i);
   continue;
  }
  const count=3+Math.floor(6*rand()),height=(8+rand()*11)*(1-.46*smooth01((y-283)/95));
  for(let j=0;j<count;j++){
   const angle=j*2.4+i,span=5.5*Math.sqrt(j),x=cx+Math.cos(angle)*span,z=cz+.82*Math.sin(angle)*span;
   const base=hillsideFace(r,x,z);
   if(!safe(x,z,12)||base>365||Math.abs(base-y)>9)continue;
   if(Math.abs(hillsideFace(r,x+3,z+1)-base)>2.75||Math.abs(hillsideFace(r,x-1,z+3)-base)>2.75)continue;
   alpineFir(group(x,z),x,base-.47,z,height*(.63+.42*rand()),rand(),amber&&rand()<.69,lite);
  }
 }
}
// Place scree and windswept stands on the actual triangle, not on the
// road or the hollow terrain surface below the mountain.
function passOutcrops(m,rows,start,lite){
 const rand=rng(11029+start);
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1].outer,b=rows[i].outer;
  for(let j=1;j<b.length;j++){
   const v=a[j-1],u=b[j-1],w=b[j];
   const flat=Math.abs(unit(cross(sub(u,v),sub(w,v)))[1]);
   const chance=rand();
   if(flat<.49||chance>(lite?.21:.59))continue;
   const rock=flat<.71||chance<.10;
   const size=rock?1.2+rand()*1.9:6+rand()*6;
   const count=lite?1:1+Math.floor(3*rand());
   for(let n=0;n<count;n++){
    const p=rand(),q=(1-p)*rand();
    const [x,h,z]=add(mul(v,1-p-q),add(mul(u,p),mul(w,q)));
    const k=size*(1-.18*n);
    if(h>388)continue;
    if(rock)shaleBlock(m,x,h,z,k,k*1.17,rand()*TAU);
    else alpineFir(m,x,h-.37,z,k,rand(),chance<.21,lite);
   }
  }
 }
}
