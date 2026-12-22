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
// Low-spec path. Evaluate pools once per visible face. The reduced
// resolution water pass reuses the same three numbers per sample.
function softLightAt(l,x,y,z,beam){
 let warm=0,cool=0,head=0;
 for(let j=0;j<l.near.length;j++){
  const p=l.near[j],dx=x-p.x,dy=y-p.y,dz=z-p.z,dd=dx*dx+dy*dy+dz*dz;
  if(dd>=484)continue;
  const fade=1-dd/484,gain=p.w*fade*fade/(1+dd*.016);
  if(gain<0)warm-=gain;else cool+=gain;
 }
 if(beam&&l.profile[2]>0){
  const f=l.front,dx=x-f[0],dz=z-f[1],along=dx*f[2]+dz*f[3],side=Math.abs(dz*f[2]-dx*f[3]);
  if(along>1.35&&along<41){
   const rise=y-l.profile[0]-along*l.profile[1],width=1.15+.203*along;
   const rays=1-smooth01((Math.abs(side-1.13-.036*along)/width-.12)/.88);
   const cut=(1-smooth01((rise-.32)/(.88+.036*along)))*smooth01((rise+3.6+.15*along)/(2.6+.15*along));
   head=l.profile[2]*rays*cut*smooth01((along-1.35)/4.15)*(1-smooth01((along-8)/33));
  }
 }
 const rgb=l.rgb??=[0,0,0];
 rgb[0]=warm+.34*cool+.82*head;rgb[1]=.62*warm+.88*cool+.91*head;rgb[2]=.28*warm+cool+head;
 return rgb;
}
function softWater(ctx,v,k,id,time,light,state,horizon){
 const W=v.w,H=v.h,top=Math.max(0,Math.floor(horizon-H*.024)),height=H-top;if(height<=0)return;
 const scale=Math.min(.60,434/W),w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(height*scale));
 if(!state.canvas){state.canvas=document.createElement('canvas');state.ctx=state.canvas.getContext('2d',{alpha:false});}
 if(state.canvas.width!==w||state.canvas.height!==h||!state.image){state.canvas.width=w;state.canvas.height=h;state.image=state.ctx.createImageData(w,h);}
 const pix=state.image.data,{nx,nz,cosine}=rippleNormals(),f=nearbyWhirl(v.eye[0],v.eye[2],time,id,155),water=k[7],deep=k[8],sky=k[0],haze=k[1],sun=k[2],strength=seaStrength[id],lut=2048/TAU;
 const radius=f?.radius??whirlRadius,depth=f?.depth??whirlDepth;
 const tangent=2*v.tx/w,sx=v.rt[0]*tangent,sy=v.rt[1]*tangent,sz=v.rt[2]*tangent;
 const [wa,wb,wc]=SWELLS,phase=(w,i)=>(wavePhase[i]+w.phase-time*w.rate)*lut,a0=phase(wa,0),a1=phase(wb,1),a2=phase(wc,2);
 const ax=wa.amp*wa.x,az=wa.amp*wa.z,bx=wb.amp*wb.x,bz=wb.amp*wb.z,cx=wc.amp*wc.x,cz=wc.amp*wc.z;
 const advX=time*2.3,advZ=time*1.31;
 const hull=state.hull,model=state.model,head=hull?bowHead(hull,model):0;
 const heading=head?motionHeading(hull):0,fx=Math.sin(heading),fz=-Math.cos(heading);
 for(let y=0,idx=0;y<h;y++){
  const vv=(1-2*(top+(y+.5)*height/h)/H)*v.ty,uu=-v.tx+.5*tangent;
  let rx=v.f[0]+v.u[0]*vv+v.rt[0]*uu,ry=v.f[1]+v.u[1]*vv+v.rt[1]*uu,rz=v.f[2]+v.u[2]*vv+v.rt[2]*uu;
  for(let x=0;x<w;x++,idx+=4,rx+=sx,ry+=sy,rz+=sz){
   const dist=ry<-.0001?Math.max(.3,-v.eye[1]/ry):4e4,atten=1/(1+.011*dist);
   let wx=v.eye[0]+dist*rx,wz=v.eye[2]+dist*rz,foldX=0,foldZ=0,cavity=0,breaker=0;
   // Reproject near water onto the actual swells. The low-end path
   // takes one step with the cached cosine table, no per-pixel objects.
   if(dist<120){
    const h=strength*(wa.amp*cosine[((wx*wa.x+wz*wa.z)*lut+a0-512)&2047]+
      wb.amp*cosine[((wx*wb.x+wz*wb.z)*lut+a1-512)&2047]+
      wc.amp*cosine[((wx*wc.x+wz*wc.z)*lut+a2-512)&2047]);
    const shift=h/Math.min(-.15,ry)*sat((120-dist)/40);
    wx+=rx*shift;wz+=rz*shift;
   }
   if(head>.001&&Math.abs(wx-hull.x)<7&&Math.abs(wz-hull.z)<7){
    const a=((wx-hull.x)*fx+(wz-hull.z)*fz)/model.length;
    const s=((wz-hull.z)*fx-(wx-hull.x)*fz)/model.width;
    const d=Math.abs(s)-1.55+.32*a+.074*a*a;
    const force=head*Math.exp(-.177*(a-.55)**2),wave=(1-.42*Math.sign(s)*clamp((hull.slip||0)*2,-1,1))*Math.exp(-3.45*d*d);
    const trough=.49*Math.exp(-.52*s*s);
    const along=force*(-.354*(a-.55)*(wave-trough)-6.9*d*(.32+.148*a)*wave)/model.length;
    const side=force*(1.04*s*trough-6.9*d*Math.sign(s)*wave)/model.width;
    foldX=along*fx-side*fz;foldZ=along*fz+side*fx;
    const shift=force*(wave-trough)/Math.min(-.16,ry-foldX*rx-foldZ*rz);
    wx+=rx*shift;wz+=rz*shift;
   }
   if(f&&Math.abs(wx-f.x)<15&&Math.abs(wz-f.z)<15){
    let hit=dist;
    for(let j=0;j<3;j++){const next=dist+vortexDepth(f,wx,wz)/Math.min(-.14,ry);hit=lerp(hit,next,.77);wx=v.eye[0]+rx*hit;wz=v.eye[2]+rz*hit;}
    const dx=wx-f.x,dz=wz-f.z,rr=(dx*dx+dz*dz)/(radius*radius);
    if(rr<1){const u=1-rr,q=1+4*rr,j=u*u/q,slope=2*depth/(radius*radius)*j*(3+4*u/q);foldX=dx*slope;foldZ=dz*slope;cavity=u*u*u/q;
     if(f.spin){
      const r=Math.sqrt(rr),turn=f.spin*Math.atan2(dz,dx)-f.angle-2.73*Math.log(r+.18);
      const wave=.5+.5*Math.cos(turn*3);
      cavity=sat(cavity+.51*(1-smooth01(r/.88))*u*(1-.57*wave));
      breaker=wave*wave*(.55+.30*f.power)*smooth01((r-.10)/.21)*smooth01((1-r)/.28);
     }
    }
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
   if(v.lights?.night&&dist<85){
    const rgb=softLightAt(v.lights,wx,0,wz,true);
    const sheen=39+88*s16+95*Math.abs(dx+dz);
    for(let n=0;n<3;n++)pix[idx+n]+=rgb[n]*sheen;
   }
   if(breaker>0){
    const flow=breaker*(.82+nx[j]+nz[l]);
    pix[idx]+=flow*(68-pix[idx]);pix[idx+1]+=flow*(214-pix[idx+1]);pix[idx+2]+=flow*(230-pix[idx+2]);
   }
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
 if(v.pine){
  k=k.slice();
  if(v.mist>0){
   const vapour=[.89,.93,.97];
   k[0]=blend(k[0],vapour,v.mist);k[1]=blend(k[1],vapour,v.mist);
  }
  k[5]=k[1];
 }
 const W=v.w,H=v.h,horizon=clamp((.5+.5*v.f[1]/(v.u[1]*v.ty))*H,-H,2*H);
 const top=ctx.createLinearGradient(0,0,0,Math.max(1,horizon));
 top.addColorStop(0,cssColor(k[0]));top.addColorStop(1,cssColor(k[1]));ctx.fillStyle=top;ctx.fillRect(0,0,W,H);
 const light=sunDirection(id),sun=project(v,add(v.eye,mul(light,500)));
 if(sun.z>0){
  const radius=H*(NIGHT(id)?.021:.038)/v.ty;
  if(NIGHT(id)){
   const glow=ctx.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,radius*5);
   glow.addColorStop(0,cssColor(k[2],.59));glow.addColorStop(.32,cssColor(k[2],.22));glow.addColorStop(1,cssColor(k[2],0));
   ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  }
  ctx.fillStyle=cssColor(k[2]);ctx.beginPath();ctx.arc(sun.x,sun.y,radius,0,TAU);ctx.fill();
 }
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
   grad.addColorStop(0,id===7?'rgba(212,108,201,.22)':band?'rgba(100,215,184,.14)':'rgba(93,232,190,.29)');grad.addColorStop(1,'rgba(101,167,204,0)');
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
// The software path needs a continuous cross-section too. Interpolate the
// foam coverage across each span, using the existing periodic waves for flecks.
function softFoam(points,d,j,t,kind){
 const [a,b,c]=points,dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=c[0]-a[0],dy2=c[1]-a[1];
 const area=dx1*dy2-dx2*dy1;
 if(Math.abs(area)<.45)return null;
 const plane=(p,q,r)=>{
  const x=((q-p)*dy2-(r-p)*dy1)/area,y=(dx1*(r-p)-dx2*(q-p))/area;
  return [p-a[0]*x-a[1]*y,x,y];
 };
 const column=(offset,scale)=>plane(d[j+offset]*scale,d[j+STRIDE+offset]*scale,d[j+2*STRIDE+offset]*scale);
 const u=column(kind===5?6:4,1),x=column(0,31),z=column(2,31),ink=column(3,1);
 if(kind===5)return {u,x,z,ink,centre:0,width:1,across:column(7,1)};
 x[0]+=t*2;z[0]-=t*3;
 const centre=kind===11?.10:0,width=kind===11?.67:.92;
 return {u,x,z,ink,centre,width};
}
function foamSpan(style,pixels,depthBuffer,invZ,gradX,start,end,px,py,color){
 const {x,z,u,ink,centre,width,across}=style,{nx,nz}=rippleNormals();
 let a=x[0]+px*x[1]+py*x[2],b=z[0]+px*z[1]+py*z[2];
 let v=u[0]+px*u[1]+py*u[2]-centre,opacity=ink[0]+px*ink[1]+py*ink[2];
 for(let i=start;i<end;i++,a+=x[1],b+=z[1],v+=u[1],opacity+=ink[1],invZ+=gradX){
  if(depthBuffer&&invZ<depthBuffer[i])continue;
  const h=((a|0)&127)+(((b|0)&127)<<7),f=(((b*3.2)|0)&127)+((((a*3.2)|0)&127)<<7);
  const g=((a+nx[h]*11)|0)&127|((((b-nz[h]*9)|0)&127)<<7);
  const curl=nx[g]+nz[g],speckle=nx[f]+nz[f],grain=nx[(g*719+f)&16383];
  const crest=1-smooth01(Math.abs(v+curl*.82+speckle*.30)/width);
  const lace=1-smooth01(Math.abs(speckle+grain*.39)/.076);
  const edge=across?sat(1-v*v-(across[0]+(px+i-start)*across[1]+py*across[2])**2):1;
  const alpha=opacity*sat(.57*crest+.07+curl*2.33+speckle*1.51+grain*1.4+.29*lace)*(.26+.74*crest)*edge;
  if(alpha>.008)pixels[i]=overPixel(pixels[i],color,Math.round(248*sat(alpha)));
 }
}
// Projected faces are convex. Paint each visible scanline into one shared image instead
// of dispatching a native canvas path for every wheel facet, wave crest and droplet.
function paintSoftFrame(ctx,faces,W,H,depthBuffer){
 const image=ctx.getImageData(0,0,W,H),pixels=new Uint32Array(image.data.buffer,image.data.byteOffset,W*H);
 // Exact depth is needed on the water too: glazing and deck panels can
 // intersect in screen space. Only translucent faces require depth sorting.
 depthBuffer.fill(0);
 faces.sort((a,b)=>{
  const frontA=(a[2]>>>24)===255,frontB=(b[2]>>>24)===255;
  return frontA===frontB?(frontA?0:b[0]-a[0]):frontA?-1:1;
 });
 for(const face of faces){
  const points=face[1],color=face[2],alpha=color>>>24;if(!alpha)continue;
  if(!points){
   const cx=face[3],cy=face[4],radius=face[5],lamp=face[6],invR=1/radius;
   const offset=face[7],curl=offset===undefined?null:rippleNormals();
   const halfHeight=radius*(face[8]??1),invH=1/halfHeight;
   const bottom=Math.min(H-1,Math.floor(cy+halfHeight)),left=Math.max(0,Math.ceil(cx-radius)),right=Math.min(W-1,Math.floor(cx+radius));
   for(let y=Math.max(0,Math.ceil(cy-halfHeight));y<=bottom;y++){
    const dy=(y+.5-cy)*invH,base=dy*dy;
    for(let x=left,k=y*W+x;x<=right;x++,k++){const dx=(x+.5-cx)*invR,d=base+dx*dx;if(d>=1)continue;
     if(1/face[0]<depthBuffer[k])continue;
     const fade=1-d;
     let weight=lamp?fade**5:fade*fade*(1+2*d);
     if(curl){
      const u=dx*60+offset,v=dy*60+offset*2;
      const a=(u&127)+((v&127)<<7),b=((v*3.1)&127)+(((u*3.1)&127)<<7);
      weight=sat(weight*(.77+2.7*curl.nx[a]+1.48*curl.nz[b]));
     }
     pixels[k]=overPixel(pixels[k],color,Math.round(alpha*weight));}
   }continue;
  }
  let y0=H,y1=0;for(const p of points){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  const stop=Math.min(H,Math.ceil(y1-.5)),count=points.length,opaque=(color|0xff000000)>>>0;
  let base=1/face[0],gradX=0,gradY=0;
  if(points[0][2]!==undefined){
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
   if(face[3]){
    foamSpan(face[3],pixels,depthBuffer,base+(x0+.5)*gradX+scan*gradY,gradX,start,end,x0+.5,scan,color);
    continue;
   }
   let invZ=base+(x0+.5)*gradX+scan*gradY;
   if(alpha===255){for(let k=start;k<end;k++,invZ+=gradX)if(invZ>=depthBuffer[k]){depthBuffer[k]=invZ;pixels[k]=opaque;}}
   else for(let k=start;k<end;k++,invZ+=gradX)if(invZ>=depthBuffer[k])pixels[k]=overPixel(pixels[k],color,alpha);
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
 const tags=faceLamps(mesh),lights=v.lights;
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
  const elevation=tr?0:(positions[3*a+1]+positions[3*b+1]+positions[3*c+1])/3;
  const altitude=smooth01((elevation-75)/390),density=.87-.32*altitude;
  const diffuse=.36*Math.max(0,n*(nx*sun[0]+ny*sun[1]+nz*sun[2])),depth=(az+bz+cz)/3;
  const valley=v.pine&&elevation<195?smooth01((d[j+2]+1470)/440)*(1-smooth01((elevation-94)/101)):0;
  const fog=lerp(density,.65+.35*smooth01((depth-2300)/1750),valley)*(1-Math.exp(-Math.max(0,depth-46)*.0032*(v.airDensity??1)));
  let red=d[j+3]*(base+diffuse*sky[2][0]),green=d[j+4]*(base+diffuse*sky[2][1]),blue=d[j+5]*(base+diffuse*sky[2][2]);
  if(lights?.night){
   red*=tr?.66:.49;green*=tr?.72:.57;blue*=tr?.85:.74;
  }
  if(tr&&v.cover&&depth<44){
   const cover=v.cover,amount=cover.shade*(1-smooth01((depth-16)/28));
   const glow=Math.max(0,n*(nx*m[1]+ny*m[4]+nz*m[7]))*(.055+.23*cover.light);
   red+=amount*(glow*(cover.warm?1:.77)-.48*red);
   green+=amount*(glow*(cover.warm?.80:.96)-.39*green);
   blue+=amount*(glow*(cover.warm?.53:1)-.28*blue);
  }
  const tag=tags?.[i/3]||0;
  if(tag>=8){
   const level=tag===12?1:lights.power[tag-8];
   red=lerp(.045,d[j+3]*1.16+.042,level);
   green=lerp(.060,d[j+4]*1.16+.042,level);
   blue=lerp(.075,d[j+5]*1.16+.042,level);
  }else{
   if(tag>=4){
    const outage=1-lights.power[tag-4];
    red*=1-.71*outage;green*=1-.63*outage;blue*=1-.51*outage;
   }
   if(lights&&depth<100&&(lights.near.length||lights.profile[2])){
    const x=tr?o[0]:(d[j]+d[j+9]+d[j+18])/3,z=tr?o[2]:(d[j+2]+d[j+11]+d[j+20])/3;
    const rgb=softLightAt(lights,x,tr?o[1]:elevation,z,!tr&&Math.abs(ny)>.39);
    red+=rgb[0]*(.091+d[j+3]*.54);
    green+=rgb[1]*(.091+d[j+4]*.54);
    blue+=rgb[2]*(.091+d[j+5]*.54);
   }
  }
  if(ghostly){red=lerp(red,MINT[0],.8);green=lerp(green,MINT[1],.8);blue=lerp(blue,MINT[2],.8);}
  const mist=.58*altitude;
  red=lerp(red,lerp(sky[1][0],.73,mist),fog);
  green=lerp(green,lerp(sky[1][1],.82,mist),fog);
  blue=lerp(blue,lerp(sky[1][2],.89,mist),fog);
  if(v.mist>0&&depth>9){
   const amount=1-Math.exp(-v.mist*(depth-9)*.025);
   red=lerp(red,.89,amount);green=lerp(green,.93,amount);blue=lerp(blue,.97,amount);
  }
  faces.push([depth,verts,packedColor([red,green,blue],alpha)]);
 }
}
class Soft{
 constructor(canvas){this.canvas=canvas;this.waterState={};this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!this.ctx)throw Error('canvas');this.lite=true;}
 setFleet(boat){this.boat=boat;}
 set(parts,boat,r){this.barriers=barrierIndex(parts);this.parts=parts;this.boat=boat;this.floatMeshes=Array.from({length:4},(_,i)=>buoyMesh(i,r.id));this.light=sunDirection(r.id);}
 draw(v,k,r,g,b,ghost,t,menu){
  k=eveningPalette(k,r.id);
  const ctx=this.ctx,W=this.canvas.width,H=this.canvas.height;v={...v,w:W,h:H};ctx.setTransform(1,0,0,1,0,0);
  v.lights=roadLights(r,g,b,t,v,menu);v.cover=v.lights.cover;
  v.pine=pineWeather(r);
  v.mist=v.pine?cloudDensity(r,{x:v.eye[0],y:v.eye[1],z:v.eye[2]},t):0;
  this.waterState.hull=menu||r.landOnly?null:b;this.waterState.model=g.model;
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
   if(lit){solidFaces(faces,mesh,tr,alpha,ghostly,v,k,light,true,water);return;}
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
     if(foam===11||foam===12||foam===13||foam>=2&&foam<=5){
      const style=softFoam(xy,d,j,t,foam);
      if(style&&inkMean>.02)faces.push([zSum/3,xy,packedColor(foam===13?col(0x58ffcf):blend(k[9],WHITE,foam===3?.27:.7),.95),style]);
      continue;
     }
     if(foam===10){
      const edge=(d[j+4]+d[j+STRIDE+4]+d[j+STRIDE*2+4])/3;
      faces.push([zSum/3,xy,packedColor(blend(col(0x22a8b7),CHALK,smooth01(edge+.5)),inkMean*.89)]);continue;
     }
     if(foam===9){
      faces.push([zSum/3,xy,packedColor(blend(jetTones[d[j+7]],CHALK,.57),inkMean*.91)]);continue;
     }
     if(foam===6){
      const u=(d[j+6]+d[j+STRIDE+6]+d[j+2*STRIDE+6])/3,code=d[j+4],inner=code%1>.25;
      const heat=jetTones[Math.floor(code)],spark=.5+.5*Math.cos(t*23-u*14+d[j+7]*19);
      const tone=blend(heat,CHALK,(inner?.94:.21)*(1-u));
      faces.push([zSum/3,xy,packedColor(tone,inkMean*(inner?.80:.10+.23*spark)*(1-u*u))]);continue;
     }
     if(foam>=7){
      const band=.17;
      const tint=Math.abs(d[j+7]);
      const tone=foam===7||tint>1.5?blend(k[9],CHALK,.48):tint<.75?k[1]:blend(k[1],col(0xc1ac85),.58);
      faces.push([zSum/3,xy,packedColor(tone,inkMean*band)]);continue;
     }
     const mid=xy.filter((v,i)=>Math.abs(verts[i][2])<.57);
     for(let i=0;i<3;i++){
      const a=verts[i],b=verts[(i+1)%3];
      for(const iso of [-.57,.57])if((a[2]<iso)!==(b[2]<iso)){const f=(iso-a[2])/(b[2]-a[2]);mid.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f),lerp(xy[i][2],xy[(i+1)%3][2],f)]);}
     }
     if(mid.length>=3&&inkMean>.045){
      const cx=mid.reduce((s,p)=>s+p[0],0)/mid.length,cy=mid.reduce((s,p)=>s+p[1],0)/mid.length;
      mid.sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
      faces.push([zSum/3,mid,packedColor(blend(k[9],WHITE,.24),inkMean*(foam===1?.23:.16))]);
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
    if(v.mist>0&&zSum>27)c=blend(c,[.89,.93,.97],1-Math.exp(-v.mist*(zSum/3-9)*.025));
    faces.push([zSum/3,xy,packedColor(c,alpha)]);
   }
  };
  const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),tr=transformBoat(b,t,menu,r.id);
  const shadow=[],clearance=Math.max(0,b.y-waterHeight(b.x,b.z,t,r.id));
  for(let j=0;j<18;j++){const ang=j*TAU/18,along=2.85*Math.cos(ang),side=1.46*Math.sin(ang),x=b.x+fx*along-fz*side-light[0]*.39,z=b.z+fz*along+fx*side-light[2]*.39;
   shadow.push(project(v,[x,waterHeight(x,z,t,r.id)+.014,z]));}
  if(shadow.every(p=>p.z>.1)){ctx.fillStyle='rgba(12,44,50,'+(.31/(1+.78*clearance))+')';ctx.beginPath();shadow.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();}
  syncBarriers(this.barriers,menu?null:g.meet?.roadState);
  for(const p of this.parts)enqueue(this.barriers.copies.get(p)||p,null);
  for(const o of r.world.floats){
   if(!buoyVisible(o.x,o.z))continue;
   const [x,y,z,lean]=buoyPose(o,g,t);enqueue(this.floatMeshes[o.style],{m:[1,0,0,lean,1,0,0,0,1],o:[x,y,z]});
  }
  enqueue(wakeMesh(g,b,k,t,menu,v.eye,true),null,1,false,false);
  if(!menu)softTireMarks(faces,v,tireView(g));
  for(const car of otherVehicles(g,t,v)){const distance=Math.hypot(car.tr.o[0]-b.x,car.tr.o[2]-b.z),opacity=car.blink*rivalOpacity(v,b,car.tr);if(v.remote||distance<125){const water=hullWater(car.pose);v.cover=car.cover;drawVehicleParts(this.boat[renderSlot(this.boat,car.id,car.slot)],car.tr,car.pose,distance<45,(part,transform)=>enqueue(part,transform,opacity,false,true,water));}}
  v.cover=v.lights.cover;
  if(ghost&&Math.hypot(b.x-ghost.x,b.z-ghost.z)>2.7)enqueue(this.boat[g.vehicle],transformBoat(ghost,t,false,r.id),.32,true);
  if(!v.hideFocus&&!v.cockpit){const water=hullWater(b);drawVehicleParts(this.boat[renderSlot(this.boat,g.vehicle,g.slot)],tr,b,true,(part,transform)=>enqueue(part,transform,recoveryOpacity(g,t,g.reduced),false,true,water));}
  for(const d of sprayFleet(g,v.eye,t)){
   const p=project(v,[d.x,d.y,d.z]);if(p.z<.25||p.x<0||p.x>W||p.y<0||p.y>H)continue;
   if(d.mist){
    const u=d.age/d.life,radius=clamp(d.r*(.45+1.12*u)*H/(p.z*v.ty),1,44);
    faces.push([p.z,null,packedColor(blend(k[9],WHITE,.63),.33*smooth01(u/.15)*(1-u)**1.32),p.x,p.y,radius,false]);
    continue;
   }
   const tip=project(v,[d.x+d.vx*.022,d.y+d.vy*.022,d.z+d.vz*.022]),dx=tip.x-p.x,dy=tip.y-p.y,len=Math.hypot(dx,dy)||1,ex=dx/len,ey=dy/len;
   const w=clamp(d.r*H/(p.z*v.ty)*.21,.38,2.7),l=clamp(len*.40+w,.75,8);
   faces.push([p.z,[[p.x+ex*l,p.y+ey*l],[p.x-ey*w,p.y+ex*w],[p.x-ex*l*.78,p.y-ey*l*.78],[p.x+ey*w,p.y-ex*w]],packedColor(blend(k[9],WHITE,.58),.83*sat((d.life-d.age)*5.3))]);
  }
  const air=airSprites(g,t,v);
  softClouds(air,v,t);
  for(const [x,y,z,radius,opacity,c,crystal] of air){
   const p=project(v,[x,y,z]);if(p.z<.4||opacity<.006)continue;
   const size=clamp(radius*H/(p.z*v.ty),1,crystal>=3?135:crystal?6.5:100);
   if(p.x< -size||p.x>W+size||p.y< -size||p.y>H+size)continue;
   if(crystal&&crystal<3){const u=[p.x+.26*size,p.y-size],d=[p.x-.26*size,p.y+size];
    faces.push([p.z,[u,[p.x-.64*size,p.y-.1*size],d],packedColor(crystal===2?c:[.48,.82,.93],opacity)],[p.z,[u,[p.x+.65*size,p.y+.1*size],d],packedColor(crystal===2?blend(c,WHITE,.28):[.95,1,1],opacity)]);
   }else{
    // Lens-shaped banks run parallel to the valley floor. From above the
    // same wisps appear broader. Smoke and spray keep their round profiles.
    const aspect=crystal===4?.30+.70*Math.abs(v.f[1]):1;
    faces.push([p.z,null,packedColor(c,opacity),p.x,p.y,size,false,crystal>=3?x*.53+z*.76+3*t:undefined,aspect]);
   }
  }
  for(const [x,y,z,radius,opacity,c] of harborLights(r,g,t,v.eye,b,v.lights)){
   const p=project(v,[x,y,z]);if(p.z<=1||p.x<0||p.x>W||p.y<0||p.y>H)continue;
   faces.push([p.z,null,packedColor(blend(c,WHITE,.25),opacity),p.x,p.y,clamp(radius*H/(p.z*v.ty)*.83,1.5,35),true]);
  }
  if(this.depthBuffer?.length!==W*H)this.depthBuffer=new Float32Array(W*H);
  paintSoftFrame(ctx,faces,W,H,this.depthBuffer);
 }
}
