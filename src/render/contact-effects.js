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
// Rebuild flecks from the contact and the replay clock. A scrape describes
// a moving source. Phase-lock the stream so new samples do not restart it.
function roadContactFragments(a,t,lite,emit){
 const h=a.hitSpot;if(!h||h.wet)return;
 const age=t-h.t,scrape=!!h.scrape;
 if(age<0||age>=(scrape?.26:.39))return;
 const power=sat(h.strength??.45);if(!power)return;
 const nx=h.nx||0,nz=h.nz||0,tx=-nz,tz=nx;
 const along=clamp((h.vx||0)*tx+(h.vz||0)*tz,-76,76);
 const stone=h.kind==='rock'||h.kind==='house'||h.kind==='stone';
 const ice=h.kind==='floe'||h.kind==='ice';
 const count=Math.ceil((scrape?9+power*33:9+power*36)*(lite||a.reduced?.44:1));
 const rand=rng(63721+(a.slot||0)*977+(scrape?0:Math.round(h.t*120)*37));
 const head=Math.min(age,.073);
 for(let j=0;j<count;j++){
  const phase=rand(),k=rand(),spread=rand(),weight=rand(),plume=rand();
  const chip=stone?j%3!==1:ice||j%8===4;
  const life=(scrape?.215:chip?.39:.30)*(.60+.4*k);
  const u=scrape?age-head+mod(t-age+head+phase*life,life):age+.006-.042*phase*phase;
  if(u<0||u>=life)continue;
  const fade=1-smooth01((u/life-.46)/.54),energy=.28+.72*power;
  // Resolve motion along the wall and into the lane independently.
  const drift=(spread-.5)*energy*(scrape?5:22);
  const kick=(.4+weight*weight*(scrape?3.8:11))*energy;
  const up=(.55+plume*(scrape?8.1:8.0))*energy;
  const drag=along*(scrape?-.22+.48*k:.18+.42*k)+drift;
  const origin=scrape?along*(age-u)-Math.sign(along)*(.55+phase*.85):0;
  const at=v=>{
   const out=.035+kick*v,run=origin+drag*v;
   return [h.x+nx*out+tx*run,h.y+v*(up-7.8*v),h.z+nz*out+tz*run];
  };
  const end=at(u),tail=at(Math.max(0,u-(.018+.042*phase)));
  if(scrape){
   const back=along*Math.min(u,.017+.041*phase);
   tail[0]+=tx*back;tail[2]+=tz*back;
  }
  const size=energy*fade*(chip?.044+.086*phase:.012+.021*weight);
  emit(end,tail,size,chip,stone,ice,phase,fade,u);
 }
}
function roadContactMesh(mesh,a,t,lite,eye){
 const h=a.hitSpot;if(!h||h.wet||t-h.t>=.39)return;
 const tint=impactTint(h);
 roadContactFragments(a,t,lite,(p,q,size,chip,stone,ice,phase,fade,u)=>{
  if(chip){
   const spin=phase*TAU+u*23,dx=Math.cos(spin)*size,dz=Math.sin(spin)*size;
   const x=p[0],y=p[1],z=p[2],base=[x-dx,y-size*.58,z-dz],top=[x+dx,y+size,z+dz];
   mesh.tri(base,top,[x+dz,y-size*.36,z-dx],tone(tint,.51+phase*.52));
   mesh.tri(top,base,[x-dz,y+size*.21,z+dx],ice?CHALK:tone(tint,1.14));
  }else{
   const edge=mul(unit(cross(sub(p,q),eye?sub(eye,p):[0,1,0])),size);
   const hot=stone?CHALK:phase>.5?[1.8,1.20,.27]:[1.56,.36,.06];
   mesh.tri(sub(p,edge),add(p,edge),q,hot);
  }
 });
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
 if(!hit.wet){
  const scale=p=>view.h/(2*view.ty*Math.max(2,p.z));
  const glow=(p,r,alpha,dust)=>{
   if(p.z<1||r<1||alpha<.01||p.x<-r||p.x>view.w+r||p.y<-r||p.y>view.h+r)return;
   const grad=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
   grad.addColorStop(0,dust?'#f1dfbc':'#fffbe0');
   grad.addColorStop(.34,dust?'#d8b990':'#ffab38');
   grad.addColorStop(1,dust?'rgba(178,147,115,0)':'rgba(255,95,10,0)');
   ctx.globalAlpha=alpha;ctx.fillStyle=grad;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
  };
  ctx.save();
  const power=sat(hit.strength??.45);
  if(hit.kind==='rail'&&power>.1&&!g.reduced){
   const h=hit.scrape?Math.min(.073,age):0;
   const p=project(view,[hit.x+h*(hit.vx||0),hit.y,hit.z+h*(hit.vz||0)]);
   glow(p,scale(p)*(.14+.48*power),(.35+.55*power)*(1-smooth01((age-h)/.13)),false);
  }
  roadContactFragments(g,t,false,(end,tail,size,chip,stone,ice,phase,fade,u)=>{
   const p=project(view,end),zoom=scale(p);
   if(chip){
    if(stone&&phase>.56&&!g.reduced)glow(p,zoom*(.22+u*1.54),.23*fade*power,true);
    return;
   }
   const q=project(view,tail),w=clamp(size*zoom,.43,2.45);
   ctx.globalAlpha=fade*(stone?.57:.92);
   paint(p,q,w*1.77,stone?'#ddb17a':'#ff8326');
   paint(p,q,w*.74,'#fffacd');
  });
  ctx.restore();return;
 }
 for(let j=0;j<(g.reduced?5:12);j++){const angle=j*2.40,strength=2.3+hit.strength*(3+j%5),dx=strength*(Math.cos(angle)+.8*(hit.nx||0)),dz=strength*(Math.sin(angle)+.8*(hit.nz||0)),dy=2+j%4;
  const at=u=>project(view,[hit.x+dx*u,hit.y+dy*u-4.9*u*u,hit.z+dz*u]),p=at(age*.59),q=at(age+.027),w=clamp(view.h/Math.max(1,p.z)*.026,.55,2.45)*(1-age/.34);
  const spark=hit.kind==='floe'?'#a4e6ff':hit.wet?'#c7f9fd':hit.kind==='rock'||hit.kind==='house'?'#dec8a6':'#ffad58';
  paint(p,q,w,spark);paint(p,q,w*.43,'#fff5ce');
 }
}
