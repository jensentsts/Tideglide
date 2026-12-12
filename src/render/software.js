const cssColor=(c,a=1)=>'rgba('+c.map(n=>Math.round(clamp(n,0,1)*255)).join(',')+','+a+')';
let rippleTile;
function rippleNormals(){
 if(rippleTile)return rippleTile;
 const size=128,nx=new Float32Array(size*size),nz=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x*TAU/size,v=y*TAU/size,k=y*size+x,warp=.74*Math.sin(u-v)+.38*Math.sin(2*v+u);
  const a=Math.cos(u*3+v*2+warp),b=Math.cos(v*4-u+1.2+.59*Math.sin(u+v)),c=Math.cos(u*8-v*3+.77*Math.cos(2*u+v));
  nx[k]=.082*a-.027*b+.030*c;nz[k]=.054*a+.077*b-.011*c;
 }
 const cosine=Float32Array.from({length:2048},(_,i)=>Math.cos(i*TAU/2048));
 return rippleTile={nx,nz,cosine};
}
function softWater(ctx,v,k,id,time,light,state,horizon){
 const W=v.w,H=v.h,top=Math.max(0,Math.floor(horizon-H*.024)),height=H-top;if(height<=0)return;
 const scale=Math.min(.60,434/W),w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(height*scale));
 if(!state.canvas){state.canvas=document.createElement('canvas');state.ctx=state.canvas.getContext('2d',{alpha:false});}
 if(state.canvas.width!==w||state.canvas.height!==h||!state.image){state.canvas.width=w;state.canvas.height=h;state.image=state.ctx.createImageData(w,h);}
 const pix=state.image.data,{nx,nz,cosine}=rippleNormals(),f=courseWhirls[id],water=k[7],deep=k[8],sky=k[0],haze=k[1],sun=k[2],strength=seaStrength[id],lut=2048/TAU;
 const tangent=2*v.tx/w,sx=v.rt[0]*tangent,sy=v.rt[1]*tangent,sz=v.rt[2]*tangent;
 const [wa,wb,wc]=SWELLS,phase=(w,i)=>(wavePhase[i]+w.phase-time*w.rate)*lut,a0=phase(wa,0),a1=phase(wb,1),a2=phase(wc,2);
 const ax=wa.amp*wa.x,az=wa.amp*wa.z,bx=wb.amp*wb.x,bz=wb.amp*wb.z,cx=wc.amp*wc.x,cz=wc.amp*wc.z;
 const advX=time*2.3,advZ=time*1.31;
 for(let y=0,idx=0;y<h;y++){
  const vv=(1-2*(top+(y+.5)*height/h)/H)*v.ty,uu=-v.tx+.5*tangent;
  let rx=v.f[0]+v.u[0]*vv+v.rt[0]*uu,ry=v.f[1]+v.u[1]*vv+v.rt[1]*uu,rz=v.f[2]+v.u[2]*vv+v.rt[2]*uu;
  for(let x=0;x<w;x++,idx+=4,rx+=sx,ry+=sy,rz+=sz){
   const dist=ry<-.0001?Math.max(.3,-v.eye[1]/ry):4e4,atten=1/(1+.011*dist);
   let wx=v.eye[0]+dist*rx,wz=v.eye[2]+dist*rz,foldX=0,foldZ=0,cavity=0;
   if(f&&Math.abs(wx-f.x)<15&&Math.abs(wz-f.z)<15){
    let hit=dist;
    for(let j=0;j<3;j++){const next=dist+vortexDepth(f,wx,wz)/Math.min(-.14,ry);hit=lerp(hit,next,.77);wx=v.eye[0]+rx*hit;wz=v.eye[2]+rz*hit;}
    const dx=wx-f.x,dz=wz-f.z,rr=(dx*dx+dz*dz)/(whirlRadius*whirlRadius);
    if(rr<1){const u=1-rr,q=1+4*rr,j=u*u/q,slope=2*whirlDepth/(whirlRadius*whirlRadius)*j*(3+4*u/q);foldX=dx*slope;foldZ=dz*slope;cavity=u*u*u/q;}
   }
   const ca=cosine[((wx*wa.x+wz*wa.z)*lut+a0)&2047],cb=cosine[((wx*wb.x+wz*wb.z)*lut+a1)&2047],cc=cosine[((wx*wc.x+wz*wc.z)*lut+a2)&2047];
   const j=(((wz*3.90-advZ)|0)&127)*128+(((wx*3.90+advX)|0)&127),l=(((wx*7.26-advX)|0)&127)*128+(((wz*7.26+advZ)|0)&127);
   const dx=(ax*ca+bx*cb+cx*cc)*strength+atten*(nx[j]+.42*nz[l])+foldX,dz=(az*ca+bz*cb+cz*cc)*strength+atten*(nz[j]+.42*nx[l])+foldZ;
   const inv=1/Math.sqrt(1+dx*dx+dz*dz),ri=1/Math.sqrt(rx*rx+ry*ry+rz*rz),inc=clamp((dx*rx-ry+dz*rz)*ri*inv,0,1),graze=1-inc;
   const fres=.045+.87*graze*graze*graze*graze,refY=clamp(ry*ri+2*inc*inv,0,1),skymix=smooth01(refY*1.9);
   const spec=Math.max(0,((rx*ri-2*inc*dx*inv)*light[0]+refY*light[1]+(rz*ri-2*inc*dz*inv)*light[2]));
   const s2=spec*spec,s4=s2*s2,s8=s4*s4,s16=s8*s8,s32=s16*s16,glint=(s16*.15+s32*s32*.73)*atten*(id===2?.45:1);
   const trans=clamp(.57+.30*(dx*light[0]+dz*light[2])+.19*ca+.085*cb-.68*cavity,0,1),air=1-atten;
   for(let i=0;i<3;i++){const body=lerp(deep[i],water[i],trans)*(1-.55*cavity),env=lerp(haze[i],sky[i],skymix);
    pix[idx+i]=255*(lerp(lerp(body,env,fres),haze[i],air*.30*(v.airDensity??1))*(1-.64*cavity)+sun[i]*glint*(1-.84*cavity));}
   pix[idx+3]=255;
  }
 }
 state.ctx.putImageData(state.image,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(state.canvas,0,top,W,height);
}
function softReflections(ctx,v,k,r,b,t){
 const point=(x,y,z)=>{
  const a=rippleNormals().cosine,phase=((x*.78+z*.48-t*2.3)*326)&2047,shear=a[phase]*Math.min(1.18,.078+.13*Math.abs(y));
  return project(v,[x+shear,-y+.015,z+.4*shear]);
 };
 function patch(points,ink,alpha){
  if(points.some(p=>p.z<.4)||points.every(p=>p.x<0)||points.every(p=>p.x>v.w)||points.every(p=>p.y>v.h))return;
  ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.closePath();ctx.fillStyle=cssColor(ink,alpha);ctx.fill();
 }
 const sites=r.world.islands.concat(r.world.rocks);
 for(const s of sites){const dx=s.x-v.eye[0],dz=s.z-v.eye[2],along=dx*v.f[0]+dz*v.f[2];if(along<s.radius+1||along>165||Math.abs(dx*v.rt[0]+dz*v.rt[2])>along*v.tx+s.radius)continue;
  const ring=s.rings,alpha=.23*(1-along/250);
  for(let j=0;j<ring.length;j++){const n=ring[(j+1)%ring.length],p=ring[j];patch([point(...p[1]),point(...n[1]),point(...n[3]),point(...p[3])],k[4],alpha);}
 }
 if(b.land<.7&&!b.flight){const tr=transformBoat(b,t,false,r.id),m=tr.m,o=tr.o,world=(x,y,z)=>point(o[0]+m[0]*x+m[3]*y+m[6]*z,o[1]+m[1]*x+m[4]*y+m[7]*z,o[2]+m[2]*x+m[5]*y+m[8]*z);
  patch([world(-1.2,.55,1.9),world(1.2,.55,1.9),world(1.3,.65,-.7),world(.4,.78,-2.7),world(-.6,.85,-2.5),world(-1.35,.60,-.6)],k[8],.37);
 }
}
function softSky(ctx,v,k,id,t,state){
 const W=v.w,H=v.h,horizon=clamp((.5+.5*v.f[1]/(v.u[1]*v.ty))*H,-H,2*H);
 const top=ctx.createLinearGradient(0,0,0,Math.max(1,horizon));
 top.addColorStop(0,cssColor(k[0]));top.addColorStop(1,cssColor(k[1]));ctx.fillStyle=top;ctx.fillRect(0,0,W,H);
 const light=sunDirection(id),sun=project(v,add(v.eye,mul(light,500)));
 if(sun.z>0){ctx.fillStyle=cssColor(k[2]);ctx.beginPath();ctx.arc(sun.x,sun.y,H*.038/v.ty,0,TAU);ctx.fill();}
 if(NIGHT(id)){
  const heading=Math.atan2(v.f[0],-v.f[2]),span=Math.min(1.54,Math.atan(v.tx)*1.18+.1);
  for(let band=0;band<2;band++)for(let j=0;j<44;j++){
   const corners=[];for(const edge of [j,j+1]){
    const a=heading-span+2*span*edge/44,rad=330;
    const h=93+22*Math.sin(a*4+t*.043+band*.82)+10*Math.sin(a*9+.2)+12*band;
    corners.push([project(v,add(v.eye,[rad*Math.sin(a),h,-rad*Math.cos(a)])),project(v,add(v.eye,[rad*Math.sin(a),h+43+10*Math.sin(7*a),-rad*Math.cos(a)]))]);
   }
   const p=corners[0],q=corners[1];if(p[0].z<1||q[0].z<1)continue;
   const grad=ctx.createLinearGradient(0,p[0].y,0,Math.min(p[0].y-1,p[1].y));
   grad.addColorStop(0,band?'rgba(100,215,184,.14)':'rgba(93,232,190,.29)');grad.addColorStop(1,'rgba(101,167,204,0)');
   ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.lineTo(q[0].x,q[0].y);ctx.lineTo(q[1].x,q[1].y);ctx.lineTo(p[1].x,p[1].y);ctx.closePath();ctx.fill();
  }
  const random=rng(119);ctx.fillStyle='#d4eeee';for(let i=0;i<70;i++)ctx.fillRect(random()*W,random()*Math.max(1,horizon)*.75,1.1,1.1);}
 if(courses[id].landOnly){ctx.fillStyle=cssColor(k[5]);ctx.fillRect(0,horizon,W,H-horizon);return;}
 softWater(ctx,v,k,id,t,light,state,horizon);
 const gx=Math.floor(v.eye[0]/6),gz=Math.floor(v.eye[2]/6);
 ctx.lineCap='round';
 for(let i=gx-15;i<=gx+15;i++)for(let j=gz-15;j<=gz+15;j++){
  const hash=Math.sin(i*36.27+j*53.61)*281.63,h=hash-Math.floor(hash);
  const x=(i+h*.83)*6,z=(j+.5+.45*Math.sin(hash))*6;
  const distance=(x-v.eye[0])*v.f[0]+(z-v.eye[2])*v.f[2];
  if(distance<2||distance>92)continue;
  const w=seaAt(x,z,t,id),intensity=sat((w.dx*.42+w.dz*.90+.022)*13)*(.4+.60*h);
  if(intensity<.18)continue;
  const length=.45+intensity*(1+h*.5),a=project(v,[x,w.h,z]),b=project(v,[x+length,waterHeight(x+length,z-.32,t,id),z-.32]);
  if(a.x<-10||a.x>W+10||a.y<horizon-1||b.z<=.1)continue;
  ctx.lineWidth=clamp(H/distance*.019,.55,2.5);ctx.strokeStyle=cssColor(k[9],.07+intensity*.26);
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
 }
}
const packedColor=(c,a=1)=>(Math.round(sat(c[0])*255)|Math.round(sat(c[1])*255)<<8|Math.round(sat(c[2])*255)<<16|Math.round(sat(a)*255)<<24)>>>0;
function overPixel(dst,src,a){
 const inv=255-a,rb=(((dst&0xff00ff)*inv+(src&0xff00ff)*a+0x800080)>>>8)&0xff00ff;
 const g=(((dst&0xff00)*inv+(src&0xff00)*a+0x8000)>>>8)&0xff00;return (0xff000000|rb|g)>>>0;
}
// Projected faces are convex. Paint each visible scanline into one shared image instead
// of dispatching a native canvas path for every wheel facet, wave crest and droplet.
function paintSoftFrame(ctx,faces,W,H,depthBuffer){
 const image=ctx.getImageData(0,0,W,H),pixels=new Uint32Array(image.data.buffer,image.data.byteOffset,W*H);
 if(depthBuffer){
  depthBuffer.fill(0);faces.sort((a,b)=>{
   const frontA=(a[2]>>>24)===255,frontB=(b[2]>>>24)===255;
   return frontA===frontB?(frontA?a[0]-b[0]:b[0]-a[0]):frontA?-1:1;
  });
 }else faces.sort((a,b)=>b[0]-a[0]);
 for(const face of faces){
  const points=face[1],color=face[2],alpha=color>>>24;if(!alpha)continue;
  if(!points){
   const cx=face[3],cy=face[4],radius=face[5],lamp=face[6],invR=1/radius;
   const bottom=Math.min(H-1,Math.floor(cy+radius)),left=Math.max(0,Math.ceil(cx-radius)),right=Math.min(W-1,Math.floor(cx+radius));
   for(let y=Math.max(0,Math.ceil(cy-radius));y<=bottom;y++){
    const dy=(y+.5-cy)*invR,base=dy*dy;
    for(let x=left,k=y*W+x;x<=right;x++,k++){const dx=(x+.5-cx)*invR,d=base+dx*dx;if(d>=1)continue;
     if(depthBuffer&&1/face[0]<depthBuffer[k])continue;
     const fade=1-d,weight=lamp?fade**5:fade*fade*(1+2*d);pixels[k]=overPixel(pixels[k],color,Math.round(alpha*weight));}
   }continue;
  }
  let y0=H,y1=0;for(const p of points){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  const stop=Math.min(H,Math.ceil(y1-.5)),count=points.length,opaque=(color|0xff000000)>>>0;
  let base=1/face[0],gradX=0,gradY=0;
  if(depthBuffer&&points[0][2]!==undefined){
   const [a,b,c]=points,dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=c[0]-a[0],dy2=c[1]-a[1],area=dx1*dy2-dx2*dy1;
   if(Math.abs(area)>1e-9){
    gradX=((b[2]-a[2])*dy2-(c[2]-a[2])*dy1)/area;gradY=(dx1*(c[2]-a[2])-dx2*(b[2]-a[2]))/area;
    base=a[2]-a[0]*gradX-a[1]*gradY;
   }
  }
  for(let y=Math.max(0,Math.ceil(y0-.5));y<stop;y++){
   const scan=y+.5;let left=Infinity,right=-Infinity;
   for(let i=0,j=count-1;i<count;j=i++){const a=points[j],b=points[i];if((a[1]<=scan)===(b[1]<=scan))continue;
    const x=a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]);if(x<left)left=x;if(x>right)right=x;}
   const x0=Math.max(0,Math.ceil(left-.5)),x1=Math.min(W,Math.ceil(right-.5));if(x1<=x0)continue;
   const start=y*W+x0,end=y*W+x1;
   if(depthBuffer){
    let invZ=base+(x0+.5)*gradX+scan*gradY;
    if(alpha===255){for(let k=start;k<end;k++,invZ+=gradX)if(invZ>=depthBuffer[k]){depthBuffer[k]=invZ;pixels[k]=opaque;}}
    else for(let k=start;k<end;k++,invZ+=gradX)if(invZ>=depthBuffer[k])pixels[k]=overPixel(pixels[k],color,alpha);
   }else if(alpha===255)pixels.fill(opaque,start,end);
   else for(let k=start;k<end;k++)pixels[k]=overPixel(pixels[k],color,alpha);
  }
 }
 ctx.putImageData(image,0,0);
}
const softwareModels=new WeakMap();
function indexedForSoftware(mesh){
 let cached=softwareModels.get(mesh);if(cached)return cached;
 const d=mesh.data,keys=new Map(),positions=[],indices=new Uint32Array(d.length/STRIDE);
 for(let i=0,j=0;i<d.length;i+=STRIDE,j++){
  const x=d[i],y=d[i+1],z=d[i+2],key=x+','+y+','+z;let index=keys.get(key);
  if(index===undefined){index=positions.length/3;keys.set(key,index);positions.push(x,y,z);}indices[j]=index;
 }
 cached={positions:new Float32Array(positions),indices,clip:new Float32Array(positions.length),screen:new Float32Array(positions.length/3*2)};
 softwareModels.set(mesh,cached);return cached;
}
function clipFace(points,index,limit){
 const clipped=[];let p=points[points.length-1];
 for(const q of points){
  if((p[index]>=limit)!==(q[index]>=limit)){const u=(limit-p[index])/(q[index]-p[index]);clipped.push(p.map((n,i)=>lerp(n,q[i],u)));}
  if(q[index]>=limit)clipped.push(q);p=q;
 }
 return clipped;
}
function solidFaces(faces,mesh,tr,alpha,ghostly,v,sky,light,depthTest,water=null){
 const cached=indexedForSoftware(mesh),{positions,indices,clip,screen}=cached,m=tr?.m||IDENTITY,o=tr?.o||ZERO,d=mesh.data;
 const dx=o[0]-v.eye[0],dy=o[1]-v.eye[1],dz=o[2]-v.eye[2];
 const axis=q=>[q[0]*m[0]+q[1]*m[1]+q[2]*m[2],q[0]*m[3]+q[1]*m[4]+q[2]*m[5],q[0]*m[6]+q[1]*m[7]+q[2]*m[8]];
 const right=axis(v.rt),up=axis(v.u),ahead=axis(v.f),sun=axis(light),rx=dx*v.rt[0]+dy*v.rt[1]+dz*v.rt[2],uy=dx*v.u[0]+dy*v.u[1]+dz*v.u[2],fz=dx*v.f[0]+dy*v.f[1]+dz*v.f[2];
 const hw=v.w*.5,hh=v.h*.5,sx=hw/v.tx,sy=hh/v.ty,near=.13;
 const wet=water?(cached.wet??=new Float32Array(positions.length/3)):null;
 const waterNormal=water?axis([-water.dx,1,-water.dz]):null;
 const waterBase=water?o[1]-water.h-water.dx*(o[0]-water.x)-water.dz*(o[2]-water.z):0;
 for(let i=0,j=0;i<positions.length;i+=3,j+=2){
  const x=positions[i],y=positions[i+1],z=positions[i+2],cx=rx+right[0]*x+right[1]*y+right[2]*z,cy=uy+up[0]*x+up[1]*y+up[2]*z,cz=fz+ahead[0]*x+ahead[1]*y+ahead[2]*z;
  if(wet)wet[i/3]=waterBase+waterNormal[0]*x+waterNormal[1]*y+waterNormal[2]*z;
  clip[i]=cx;clip[i+1]=cy;clip[i+2]=cz;screen[j]=hw+sx*cx/cz;screen[j+1]=hh-sy*cy/cz;
 }
 for(let i=0,j=0;i<indices.length;i+=3,j+=STRIDE*3){
  const a=indices[i],b=indices[i+1],c=indices[i+2],az=clip[3*a+2],bz=clip[3*b+2],cz=clip[3*c+2];
  if(Math.max(az,bz,cz)<near)continue;
  if(!tr&&Math.max(d[j+1],d[j+10],d[j+19])<-.38)continue;
  let verts,facing;
  if(wet&&Math.min(wet[a],wet[b],wet[c])<0){
   if(Math.max(wet[a],wet[b],wet[c])<=0)continue;
   const points=[a,b,c].map(id=>[clip[3*id],clip[3*id+1],clip[3*id+2],wet[id]]);
   let above=clipFace(points,3,0);if(above.length<3)continue;
   if(Math.min(az,bz,cz)<near)above=clipFace(above,2,near);
   if(above.length<3)continue;
   verts=above.map(([x,y,z])=>[hw+sx*x/z,hh-sy*y/z,1/z]);
   const [p,q,t]=verts;facing=(q[0]-p[0])*(t[1]-p[1])-(q[1]-p[1])*(t[0]-p[0]);
  }else if(Math.min(az,bz,cz)>=near){
   const ax=screen[2*a],ay=screen[2*a+1],bx=screen[2*b],by=screen[2*b+1],cx=screen[2*c],cy=screen[2*c+1];
   if(Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>v.w||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>v.h)continue;
   facing=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(facing)<.35)continue;
   verts=depthTest?[[ax,ay,1/az],[bx,by,1/bz],[cx,cy,1/cz]]:[[ax,ay],[bx,by],[cx,cy]];
  }else{
   verts=[];const ids=[a*3,b*3,c*3];for(let k=0;k<3;k++){
    const p=ids[k],q=ids[(k+1)%3],z=clip[p+2],z2=clip[q+2];
    if(z>=near)verts.push([hw+sx*clip[p]/z,hh-sy*clip[p+1]/z,1/z]);
    if((z>=near)!==(z2>=near)){const t=(near-z)/(z2-z);verts.push([hw+sx*lerp(clip[p],clip[q],t)/near,hh-sy*lerp(clip[p+1],clip[q+1],t)/near,1/near]);}
   }
   const [p,q,t]=verts;facing=(q[0]-p[0])*(t[1]-p[1])-(q[1]-p[1])*(t[0]-p[0]);
  }
  const n=facing>0?-1:1,nx=d[j+6],ny=d[j+7],nz=d[j+8],base=.73+.065*n*(nx*m[1]+ny*m[4]+nz*m[7]);
  const diffuse=.36*Math.max(0,n*(nx*sun[0]+ny*sun[1]+nz*sun[2])),depth=(az+bz+cz)/3,fog=.87*(1-Math.exp(-Math.max(0,depth-46)*.0032*(v.airDensity??1)));
  let red=d[j+3]*(base+diffuse*sky[2][0]),green=d[j+4]*(base+diffuse*sky[2][1]),blue=d[j+5]*(base+diffuse*sky[2][2]);
  if(ghostly){red=lerp(red,MINT[0],.8);green=lerp(green,MINT[1],.8);blue=lerp(blue,MINT[2],.8);}
  faces.push([depth,verts,packedColor([lerp(red,sky[1][0],fog),lerp(green,sky[1][1],fog),lerp(blue,sky[1][2],fog)],alpha)]);
 }
}
class Soft{
 constructor(canvas){this.canvas=canvas;this.waterState={};this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!this.ctx)throw Error('canvas');this.lite=true;}
 set(parts,boat,r){this.parts=parts;this.boat=boat;this.floatMeshes=Array.from({length:4},(_,i)=>buoyMesh(i,r.id));this.light=sunDirection(r.id);}
 draw(v,k,r,g,b,ghost,t,menu){
  const ctx=this.ctx,W=this.canvas.width,H=this.canvas.height;v={...v,w:W,h:H};ctx.setTransform(1,0,0,1,0,0);
  softSky(ctx,v,k,r.id,t,this.waterState);if(!r.landOnly)softReflections(ctx,v,k,r,b,t);const faces=[],light=this.light;
  const buoyVisible=(x,z)=>{
   const dx=x-v.eye[0],dz=z-v.eye[2],depth=dx*v.f[0]+dz*v.f[2];
   return depth>-.8&&depth<190&&Math.abs(dx*v.rt[0]+dz*v.rt[2])<Math.max(0,depth)*v.tx+3;
  };
  const hullWater=pose=>!r.landOnly&&pose.land<.95?{...seaAt(pose.x,pose.z,t,r.id),x:pose.x,z:pose.z}:null;
  const enqueue=(mesh,tr,alpha=1,ghostly=false,lit=true,water=null)=>{
   const d=mesh.data,box=mesh.bounds;
   if(!tr&&box){const cx=(box[0]+box[3])*.5,cy=(box[1]+box[4])*.5,cz=(box[2]+box[5])*.5,rad=.5*Math.hypot(box[3]-box[0],box[4]-box[1],box[5]-box[2]);
    const dx=cx-v.eye[0],dy=cy-v.eye[1],dz=cz-v.eye[2],zz=dx*v.f[0]+dy*v.f[1]+dz*v.f[2],xx=dx*v.rt[0]+dz*v.rt[2];
    if(zz+rad<.13||Math.abs(xx)>Math.max(0,zz)*v.tx+rad*(1+v.tx))return;}
   if(lit){solidFaces(faces,mesh,tr,alpha,ghostly,v,k,light,r.landOnly||r.district||!!r.caves,water);return;}
   for(let j=0;j<d.length;j+=STRIDE*3){
    let p=[],zSum=0;
    for(let n=j;n<j+STRIDE*3;n+=STRIDE){let x=d[n],y=d[n+1],z=d[n+2];
     if(tr){const a=tr.m,o=tr.o,q=o[0]+x*a[0]+y*a[3]+z*a[6],h=o[1]+x*a[1]+y*a[4]+z*a[7];z=o[2]+x*a[2]+y*a[5]+z*a[8];x=q;y=h;}
     x-=v.eye[0];y-=v.eye[1];z-=v.eye[2];const zz=x*v.f[0]+y*v.f[1]+z*v.f[2];
     p.push([x*v.rt[0]+y*v.rt[1]+z*v.rt[2],x*v.u[0]+y*v.u[1]+z*v.u[2],zz]);zSum+=zz;}
    if(p.every(a=>a[2]<.13))continue;
    if(p.some(a=>a[2]<.13)){const clip=[];for(let i=0;i<3;i++){const a=p[i],b=p[(i+1)%3];if(a[2]>=.13)clip.push(a);if((a[2]>=.13)!==(b[2]>=.13)){const u=(.13-a[2])/(b[2]-a[2]);clip.push([lerp(a[0],b[0],u),lerp(a[1],b[1],u),.13]);}}p=clip;}
    const xy=p.map(a=>[(.5+.5*a[0]/(a[2]*v.tx))*W,(.5-.5*a[1]/(a[2]*v.ty))*H,1/a[2]]);
    if(xy.every(a=>a[0]<0)||xy.every(a=>a[0]>W)||xy.every(a=>a[1]<0)||xy.every(a=>a[1]>H))continue;
    if(j>=mesh.coastCount*STRIDE&&j<mesh.shadowEnd*STRIDE){
     const shade=(d[j+3]+d[j+STRIDE+3]+d[j+STRIDE*2+3])/3;faces.push([zSum/3,xy,((Math.round(sat(shade)*255)<<24)|0x181409)>>>0]);continue;
    }
    if(j>=mesh.shieldStart*STRIDE){
     const base=d[j+4]?[.35,.78,1.]:[.12,.36,.81];faces.push([zSum/3,xy,packedColor(blend(base,[.89,1,.96],d[j+5]),d[j+3])]);continue;
    }
    if(j>=mesh.shadowEnd*STRIDE){
     if(xy.length!==3)continue;
     const [a,b,c]=xy,area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*.5;
     const foam=d[j+5],verts=xy.map((v,i)=>[v[0],v[1],d[j+i*STRIDE+4]]),inkMean=(d[j+3]+d[j+STRIDE+3]+d[j+2*STRIDE+3])/3;
     if(foam===10){
      const edge=(d[j+4]+d[j+STRIDE+4]+d[j+STRIDE*2+4])/3;
      faces.push([zSum/3,xy,packedColor(blend(col(0x22a8b7),CHALK,smooth01(edge+.5)),inkMean*.89)]);continue;
     }
     if(foam===9){
      faces.push([zSum/3,xy,packedColor(blend(MINT,CHALK,.66),inkMean*.91)]);continue;
     }
     if(foam>=6){
      const u=(d[j+6]+d[j+STRIDE+6]+d[j+2*STRIDE+6])/3;
      const band=foam===6?.08+.41*Math.max(0,Math.cos(TAU*(u*2.7-d[j+4])))**4:.17;
      const tint=Math.abs(d[j+7]);
      const tone=foam===6?blend(d[j+4]>1.5?col(0x42bdc5):MINT,CHALK,.33+.43*(1-u)):
       foam===7||tint>1.5?blend(k[9],CHALK,.48):tint<.75?k[1]:blend(k[1],col(0xc1ac85),.58);
      faces.push([zSum/3,xy,packedColor(tone,inkMean*band)]);continue;
     }
     if(foam===5){
      const across=(verts[0][2]+verts[1][2]+verts[2][2])/3;
      const crest=1-smooth01(Math.abs(across-.85)/.27);
      const dye=blend(blend(k[7],k[9],.34),WHITE,.16+.67*crest);
      faces.push([zSum/3,xy,packedColor(dye,inkMean*(.32+.52*crest))]);continue;
     }
     if(foam>=3){
      const dye=foam===3?blend(k[7],k[9],.31):blend(k[9],WHITE,.68),band=foam===3?.37:.53;
      faces.push([zSum/3,xy,packedColor(dye,Math.min(.68,inkMean*band))]);
      if(foam===4&&inkMean>.12){
       const seed=Math.floor(d[j]*8.3)*4111+Math.floor(d[j+2]*7.1)*9551,random=rng(seed),bits=Math.min(11,Math.ceil(area/29));
       for(let i=0;i<bits;i++){const u=Math.sqrt(random()),a=u*random(),b=u-a,c=1-u,span=clamp(H/Math.max(3,zSum/3)*.022,.7,3.3)*(1+.5*random());
        const x=xy[0][0]*a+xy[1][0]*b+xy[2][0]*c,y=xy[0][1]*a+xy[1][1]*b+xy[2][1]*c;
        faces.push([zSum/3-.008,[[x-span,y+span*.24],[x+span*.25,y-span*.44],[x+span,y-span*.25],[x-span*.40,y+span*.56]],packedColor(dye,.64*inkMean)]);}
      }continue;
     }
     const mid=verts.filter(v=>Math.abs(v[2])<.57);
     for(let i=0;i<3;i++){
      const a=verts[i],b=verts[(i+1)%3];
      for(const iso of [-.57,.57])if((a[2]<iso)!==(b[2]<iso)){const f=(iso-a[2])/(b[2]-a[2]);mid.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)]);}
     }
     if(mid.length>=3&&inkMean>.045){
      const cx=mid.reduce((s,p)=>s+p[0],0)/mid.length,cy=mid.reduce((s,p)=>s+p[1],0)/mid.length;
      mid.sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
      faces.push([zSum/3,mid,packedColor(blend(k[9],WHITE,.24),inkMean*(foam===2?.32:foam===1?.23:.16))]);
     }
     const count=Math.min(16,Math.ceil(area/42)),random=rng((Math.floor(d[j]*5.6)*41381)^(Math.floor(d[j+2]*6.3)*7759)^Math.round(d[j+4]*79));
     let edge=0;for(let i=1;i<3;i++)if(Math.abs(verts[i][2]-verts[(i+1)%3][2])<Math.abs(verts[edge][2]-verts[(edge+1)%3][2]))edge=i;
     const e0=xy[edge],e1=xy[(edge+1)%3],dx=e0[0]-e1[0],dy=e0[1]-e1[1],length=Math.hypot(dx,dy)||1,ex=dx/length,ey=dy/length;
     for(let i=0;i<count;i++){
      const u=Math.sqrt(random()),wc=u*random(),wb=u-wc,wa=1-u,ink=wa*d[j+3]+wb*d[j+STRIDE+3]+wc*d[j+STRIDE*2+3];
      const density=ink*(1-smooth01(Math.abs(wa*verts[0][2]+wb*verts[1][2]+wc*verts[2][2])));if(density<.055)continue;
      const z=p[0][2]*wa+p[1][2]*wb+p[2][2]*wc,unit=H/(Math.max(1,z)*v.ty),long=clamp((.036+.118*random())*unit,.65,9.3),wide=clamp((.008+.030*random())*unit,.35,2.3);
      const x=wa*a[0]+wb*b[0]+wc*c[0],y=wa*a[1]+wb*b[1]+wc*c[1],streak=[[x-ex*long,y-ey*long],[x-ey*wide,y+ex*wide],[x+ex*long*.86,y+ey*long*.86],[x+ey*wide*.6,y-ex*wide*.6]];
      faces.push([z-.004,streak,packedColor(blend(k[9],WHITE,.39),density*(.34+.46*random()))]);
     }
     continue;
    }
    let c=[d[j+3],d[j+4],d[j+5]];

    c=blend(c,k[1],.87*(1-Math.exp(-Math.max(0,zSum/3-46)*.0032*(v.airDensity??1))));
    faces.push([zSum/3,xy,packedColor(c,alpha)]);
   }
  };
  const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),tr=transformBoat(b,t,menu,r.id);
  const shadow=[],clearance=Math.max(0,b.y-waterHeight(b.x,b.z,t,r.id));
  for(let j=0;j<18;j++){const ang=j*TAU/18,along=2.85*Math.cos(ang),side=1.46*Math.sin(ang),x=b.x+fx*along-fz*side-light[0]*.39,z=b.z+fz*along+fx*side-light[2]*.39;
   shadow.push(project(v,[x,waterHeight(x,z,t,r.id)+.014,z]));}
  if(shadow.every(p=>p.z>.1)){ctx.fillStyle='rgba(12,44,50,'+(.31/(1+.78*clearance))+')';ctx.beginPath();shadow.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();}
  for(const p of this.parts)enqueue(p,null);
  for(const o of r.world.floats){
   if(!buoyVisible(o.x,o.z))continue;
   const [x,y,z,lean]=buoyPose(o,g,t);enqueue(this.floatMeshes[o.style],{m:[1,0,0,lean,1,0,0,0,1],o:[x,y,z]});
  }
  enqueue(wakeMesh(g,b,k,t,menu,v.eye,true),null,1,false,false);
  for(const car of otherVehicles(g,t,v)){const distance=Math.hypot(car.tr.o[0]-b.x,car.tr.o[2]-b.z),opacity=car.blink*rivalOpacity(v,b,car.tr);if(v.remote||distance<125){const water=hullWater(car.pose);drawVehicleParts(this.boat[car.id],car.tr,car.pose,distance<45,(part,transform)=>enqueue(part,transform,opacity,false,true,water));}}
  if(ghost&&Math.hypot(b.x-ghost.x,b.z-ghost.z)>2.7)enqueue(this.boat[g.vehicle],transformBoat(ghost,t,false,r.id),.32,true);
  if(!v.hideFocus&&!v.cockpit){const water=hullWater(b);drawVehicleParts(this.boat[g.vehicle],tr,b,true,(part,transform)=>enqueue(part,transform,recoveryOpacity(g,t,g.reduced),false,true,water));}
  for(const d of sprayFleet(g,v.eye)){
   const p=project(v,[d.x,d.y,d.z]);if(p.z<.25||p.x<0||p.x>W||p.y<0||p.y>H)continue;
   const tip=project(v,[d.x+d.vx*.022,d.y+d.vy*.022,d.z+d.vz*.022]),dx=tip.x-p.x,dy=tip.y-p.y,len=Math.hypot(dx,dy)||1,ex=dx/len,ey=dy/len;
   const w=clamp(d.r*H/(p.z*v.ty)*.21,.38,2.7),l=clamp(len*.40+w,.75,8);
   faces.push([p.z,[[p.x+ex*l,p.y+ey*l],[p.x-ey*w,p.y+ex*w],[p.x-ex*l*.78,p.y-ey*l*.78],[p.x+ey*w,p.y-ex*w]],packedColor(blend(k[9],WHITE,.58),.83*sat((d.life-d.age)*5.3))]);
  }
  for(const [x,y,z,radius,opacity,c,crystal] of airSprites(g,t,v)){
   const p=project(v,[x,y,z]);if(p.z<.4)continue;
   const size=clamp(radius*H/(p.z*v.ty),1,crystal?6.5:100);
   if(crystal){const u=[p.x+.26*size,p.y-size],d=[p.x-.26*size,p.y+size];
    faces.push([p.z,[u,[p.x-.64*size,p.y-.1*size],d],packedColor(crystal===2?c:[.48,.82,.93],opacity)],[p.z,[u,[p.x+.65*size,p.y+.1*size],d],packedColor(crystal===2?blend(c,WHITE,.28):[.95,1,1],opacity)]);
   }else faces.push([p.z,null,packedColor(c,opacity),p.x,p.y,size,false]);
  }
  for(const [x,y,z,radius,opacity,c] of harborLights(r,g,t,v.eye)){
   const p=project(v,[x,y,z]);if(p.z<=1||p.x<0||p.x>W||p.y<0||p.y>H)continue;
   faces.push([p.z,null,packedColor(blend(c,WHITE,.25),opacity),p.x,p.y,clamp(radius*H/(p.z*v.ty)*.83,1.5,35),true]);
  }
  if(r.landOnly&&this.depthBuffer?.length!==W*H)this.depthBuffer=new Float32Array(W*H);
  paintSoftFrame(ctx,faces,W,H,(r.landOnly||r.district||r.caves)?this.depthBuffer:null);
 }
}
