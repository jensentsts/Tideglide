function battleFields(mesh,m,eye,t){
 if(!m)return;
 for(const f of m.fields){
  if(Math.hypot(f.x-eye.x,f.z-eye.z)>135)continue;
  if(forwardItems[f.kind]){forwardEffect(mesh,m,f);continue;}
  const age=m.time-f.born,trap=f.kind==='snare',radius=trap?3.6:.7+37*age,colA=trap?col(0xad89fe):col(0x76dded);
  const point=(a,r,high)=>{const x=f.x+r*Math.cos(a),z=f.z+r*Math.sin(a);return [x,(f.wet?waterHeight(x,z,t,m.r.id):f.y-.28+(x-f.x)*f.gx+(z-f.z)*f.gz)+high,z];};
  for(let j=0;j<48;j++){if(trap&&j%8>=6)continue;const a=TAU*j/48+age*(trap?.6:.2),b=a+TAU/48,h=trap?.19:.33+.11*Math.sin(a*3-age*9),width=trap?.18:.12+.16*(1-sat(age/.53));
   mesh.quad(point(a,radius-width,h),point(b,radius-width,h),point(b,radius,h),point(a,radius,h),j%8<2?CHALK:colA);
   if(!trap&&j%4<2)mesh.quad(point(a,radius*.89,h+.36),point(b,radius*.89,h+.36),point(b,radius*.89+.11,h+.36),point(a,radius*.89+.11,h+.36),CHALK);}
  if(trap){const y=f.wet?waterHeight(f.x,f.z,t,m.r.id):f.y-.26;cyl(mesh,f.x,y+.08,f.z,.29,1.13,.89,NAVY,12);cyl(mesh,f.x,y+.36,f.z,age>.42?.30:.09,.76,.19,colA,8);}
 }
}
function contactInk(ctx,view,g,b,t){
 const wet=b.land<.35,ice=b.surface==='ice',fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),rx=-fz,rz=fx;
 const paint=(p,q,width,color)=>{
  if(p.z<.35||q.z<.35||p.x<0||p.x>view.w||p.y<0||p.y>view.h)return;
  const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy);if(len<.16)return;
  const nx=-dy/len*width,ny=dx/len*width;
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+dx*.55+nx,p.y+dy*.55+ny);ctx.lineTo(q.x,q.y);ctx.lineTo(p.x+dx*.49-nx,p.y+dy*.49-ny);ctx.closePath();ctx.fill();
 };
 const particles=ice?g.grit:g.spray;
 if((wet||ice)&&b.speed>9){
  const step=Math.max(1,Math.ceil(particles.length/(g.reduced?7:24)));
  for(let i=0;i<particles.length;i+=step){
   const d=particles[i],x=d.x-b.x,z=d.z-b.z,age=d.age/d.life;
   if(age>.82||ice&&d.kind!=='ice'||x*fx+z*fz>-.8&&Math.abs(x*rx+z*rz)<g.model.width*1.35)continue;
   const p=project(view,[d.x,d.y,d.z]),q=project(view,[d.x+d.vx*.021,d.y+d.vy*.027+.018,d.z+d.vz*.021]);
   const size=clamp(view.h*d.r/(Math.max(1,p.z)*view.ty)*.28,.43,2.15);
   paint(p,q,size,ice?'rgba(153,230,255,.88)':'rgba(207,250,255,.72)');
   if(i%3!==1)paint(p,{...q,x:p.x+(q.x-p.x)*.72,y:p.y+(q.y-p.y)*.72},size*.42,'rgba(255,255,245,.92)');
  }
 }
 const hit=g.hitSpot,age=hit?t-hit.t:1;
 if(!hit||age<0||age>=.32)return;
 for(let j=0;j<(g.reduced?5:12);j++){const angle=j*2.40,strength=2.3+hit.strength*(3+j%5),dx=strength*(Math.cos(angle)+.8*(hit.nx||0)),dz=strength*(Math.sin(angle)+.8*(hit.nz||0)),dy=2+j%4;
  const at=u=>project(view,[hit.x+dx*u,hit.y+dy*u-4.9*u*u,hit.z+dz*u]),p=at(age*.59),q=at(age+.027),w=clamp(view.h/Math.max(1,p.z)*.026,.55,2.45)*(1-age/.34);
  paint(p,q,w,hit.wet?'#c7f9fd':'#ffad58');paint(p,q,w*.43,'#fff5ce');
 }
}
