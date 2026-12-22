const plateMeshes=new Map();
function garageModel(id,stock=false){
 const key=stock?-id-1:id;
 if(plateMeshes.has(key))return plateMeshes.get(key);
 const mesh=vehicleMesh(id,false,!stock&&typeof garageBuild==='function'?garageBuild(id):undefined);
 const m=mesh.data,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let v=0;v<m.length;v+=STRIDE)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],m[v+j]);hi[j]=Math.max(hi[j],m[v+j]);}
 const pivot=lo.map((x,j)=>(x+hi[j])/2);let radius=0;
 for(let v=0;v<m.length;v+=STRIDE)radius=Math.max(radius,Math.hypot(m[v]-pivot[0],m[v+2]-pivot[2]));
 const positions=new Float32Array(m.length/3),projected=new Float32Array(positions.length),colors=new Uint8ClampedArray(positions.length);
 const materials=new Uint8Array(m.length/STRIDE),profile=new Float32Array(80);
 const wheels=mesh.wheels||[],floor=wheels.length?Math.min(...wheels.map(w=>w.center[1]-w.radius)):lo[1];
 for(let i=0;i<m.length;i+=STRIDE){
  const j=i/3;
  for(let k=0;k<3;k++)positions[j+k]=m[i+k]-pivot[k];
  // The turntable looks down +Z at zero yaw. Its local screen-right
  // is the car's left. Convert the normal in this private mesh too.
  positions[j]=-positions[j];m[i+6]=-m[i+6];
  const band=Math.min(79,Math.floor(80*(m[i+1]-lo[1])/(hi[1]-lo[1])));
  profile[band]=Math.max(profile[band],Math.hypot(positions[j],positions[j+2]));
  const r=m[i+3],g=m[i+4],b=m[i+5],peak=Math.max(r,g,b);
  const glass=r<.075&&g>.19&&b>.30;
  // Rubber, smoked glass, satin metal, lacquer and light sources.
  materials[i/STRIDE]=peak>1.04?4:glass?1:peak<.25?0:r<g&&g<b&&b-r<.20?2:3;
 }
 const model={positions,projected,materials,colors,data:m,wheels,pivot,radius,height:hi[1]-lo[1],profile,
  floor:floor-pivot[1],token:{},halfWidth:(hi[0]-lo[0])*.50,halfLength:(hi[2]-lo[2])*.50};
 plateMeshes.set(key,model);return model;
}
function garageFrameFor(model,W,H,large){
 // Fit a swept silhouette, not the corners of the bounding box. The
 // turntable stays fixed while the camera moves through all 360 degrees.
 const elevation=clamp((large?.43:.47)-.102*W/H,.17,.36),c=Math.cos(elevation),h=Math.sin(elevation);
 let top=0,bottom=0;
 for(let j=0;j<model.profile.length;j++){
  const rise=c*model.height/model.profile.length,r=model.profile[j]*h;
  top=Math.max(top,r+rise*(j+1-40));bottom=Math.max(bottom,r+rise*(40-j));
 }
 const size=Math.min(W*(large?.954:.947)/(2*model.radius),H*(large?.816:.886)/(top+bottom));
 return {size,c,h,cx:W*.5,cy:H*(large?.477:.48)+.5*size*(top-bottom)};
}
const garageBuffers=new WeakMap();
let garageTileScratch;
function studioChannel(x){
 return 255*(x<.83?x:1-.17/(1+(x-.83)*5.88));
}
function studioReflection(ctx,buf,model,frame){
 // Recover height above the tyre contact plane from the depth pass.
 // A blurred, quarter-resolution reflection stays pinned to the wheels
 // and fades up the body, like the sheen of a satin-coated turntable.
 const {w,h,depth,color}=buf,{size,cy,c,h:tilt}=frame;
 if(!buf.mirror){
  const target=document.createElement('canvas');
  target.width=Math.ceil(w/4);target.height=Math.ceil(h/4);
  const brush=target.getContext('2d'),image=brush.createImageData(target.width,target.height);
  buf.mirror={target,brush,image,ink:new Uint32Array(image.data.buffer)};
 }
 const {target,brush,image,ink}=buf.mirror;
 ink.fill(0);
 const y0=Math.max(0,Math.floor(cy+size*(-model.floor*c-model.radius*tilt-.94)));
 for(let y=y0;y<h;y+=2)for(let x=0;x<w;x+=3){
  const i=x+y*w;if(!color[i])continue;
  const height=(cy-y)*c/size+depth[i]*tilt-model.floor;
  if(height>.92||height<-.025)continue;
  const row=(y+2*height*size*c)>>2;
  if(row<target.height)ink[(x>>2)+target.width*row]=(color[i]&0xffffff)|(Math.round(110*(1-height)**2)<<24);
 }
 brush.putImageData(image,0,0);ctx.save();
 ctx.filter='blur('+Math.max(2,size*.038)+'px)';ctx.drawImage(target,0,0,target.width*4,target.height*4);ctx.restore();
}
function studioFloor(ctx,buf,model,frame,ca,sa,large){
 const {size,c,h,cx,cy}=frame,{pivot,halfWidth,halfLength}=model;
 const floor=cy-size*c*model.floor,radius=model.radius*1.13*size;
 ctx.save();ctx.translate(cx,floor);ctx.transform(ca,sa*h,sa,-ca*h,0,0);
 const shadow=(x,z,rx,rz,alpha)=>{
  ctx.save();ctx.translate(x*size,z*size);ctx.scale(rx*size,rz*size);
  const ink=ctx.createRadialGradient(0,0,.06,0,0,1);
  ink.addColorStop(0,'rgba(4,11,18,'+alpha+')');ink.addColorStop(.49,'rgba(6,15,23,'+alpha*.72+')');
  ink.addColorStop(1,'rgba(6,18,24,0)');ctx.fillStyle=ink;ctx.fillRect(-1,-1,2,2);ctx.restore();
 };
 for(const wheel of model.wheels){
  const x=pivot[0]-wheel.center[0],z=wheel.center[2]-pivot[2];
  shadow(x,z,.64,.84,.66);shadow(x,z,.29,.42,.93);
 }
 shadow(0,0,halfWidth*1.18,halfLength*1.03,.89);
 shadow(ca*.23-sa*.18,sa*.23+ca*.18,halfWidth*1.68,halfLength*1.26,.59);
 ctx.restore();
 if(!large)return;
 studioReflection(ctx,buf,model,frame);
 ctx.translate(cx,floor);
 const height=h*radius,deck=Math.max(2,size*.083);
 const oval=(y,r,fill)=>{
  ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(0,y,r,r*h,0,0,TAU);ctx.fill();
 };
 const steel=ctx.createLinearGradient(-radius,0,radius,0);
 for(const [t,color] of [[0,'#213e48'],[.12,'#799290'],[.25,'#2c4753'],[.39,'#4c6167'],[.66,'#273c48'],[.85,'#536d77'],[1,'#132733']])steel.addColorStop(t,color);
 const plate=ctx.createLinearGradient(-radius*.22,-height,radius*.12,height);
 for(const [t,color] of [[0,'#c2d5cf'],[.36,'#879e9c'],[.76,'#657f85'],[1,'#37515e']])plate.addColorStop(t,color);
 oval(0,radius-.041*size,plate);
 oval(0,radius-.025*size,'#254651');
 oval(0,radius,'#b9d7ce');
 oval(deck,radius,steel);oval(deck*1.42,radius*.993,'#112531');
 const spill=ctx.createRadialGradient(0,0,radius*.81,0,0,radius*1.24);
 spill.addColorStop(0,'rgba(2,12,23,.91)');spill.addColorStop(1,'rgba(2,17,25,0)');
 ctx.translate(0,deck*1.5);ctx.scale(1,h);
 ctx.fillStyle=spill;ctx.fillRect(-radius*1.25,-radius*1.25,radius*2.5,radius*2.5);
}
function garageDrawing(canvas,id,angle,large,minScale=1,stock=false){
 if(!canvas)return;const box=canvas.getBoundingClientRect(),ctx=canvas.getContext('2d');if(!ctx||box.width<2||box.height<2)return;
 const px=Math.min(Math.max(minScale,window.devicePixelRatio||1),large?2:1.6),W=Math.round(box.width*px),H=Math.round(box.height*px);
 if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H;
 const model=garageModel(id,stock),{positions,colors,materials}=model,frame=garageFrameFor(model,W,H,large),{size,c,h,cx,cy}=frame;
 const last=garageBuffers.get(canvas);
 if(last?.w===W&&last.h===H&&last.key===model.token&&last.yaw===angle&&last.large===large)return;
 // Thumbnails keep their painted canvas, but share one raster and depth
 // allocation even if the garage is extended to dozens of builds.
 let buf=large&&last?.large?last:large?null:garageTileScratch;
 const ca=Math.cos(angle),sa=Math.sin(angle),projected=model.projected,m=model.data;
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i],y=positions[i+1],z=positions[i+2],d=sa*x-ca*z;
  projected[i]=cx+size*(ca*x+sa*z);projected[i+1]=cy+size*(h*d-c*y);projected[i+2]=c*d+h*y;
  // The soft boxes stay put as the stage rotates. Their reflected bands
  // run across the smoothed body normals and the sloping glass.
  const j=3*i,side=ca*m[j+6]+sa*m[j+8],up=m[j+7],forward=sa*m[j+6]-ca*m[j+8];
  const facing=h*up+c*forward,sign=facing<0?-1:1;
  const material=materials[i/3],glass=material===1,metal=material===2,paint=material===3;
  const a=side*sign,b=up*sign,f=forward*sign,key=sat(-.51*a+.78*b+.35*f),rim=sat(.77*a+.56*b-.31*f);
  const shade=.68+.32*smooth01((y-model.floor)/.95);
  const light=material===4?1:shade*(.57+.15*b+.37*key+.24*rim);
  const ry=2*facing*up-h,rx=2*facing*side,rz=2*facing*forward-c;
  const overhead=smooth01((ry+.21*rx-.48)/.45),soft=1-smooth01(Math.abs(ry-.18-.25*rx)/.14);
  const edge=smooth01((.41-Math.abs(facing))/.42);
  const panel=smooth01((.16-Math.abs(.76*rx+.33*rz+.38))/.16)*smooth01((ry+.1)/.41);
  const strip=smooth01((.19-Math.abs(Math.abs(rx+.08*ry-.09*rz+.10*(ca*x+sa*z))-.68))/.21)*smooth01((.68-Math.abs(ry))/.4);
  const gloss=glass?.81:paint?.26:metal?.36:material===4?0:.079;
  const spec=shade*gloss*(.44*overhead+.46*soft+.38*edge+.68*panel+.42*rim**8+.37*strip);
  const tint=glass?.58+.30*overhead:1;
  colors[i]=studioChannel(light*tint*m[j+3]+spec*(.74+.22*key));
  colors[i+1]=studioChannel(light*tint*m[j+4]+spec*.91);
  colors[i+2]=studioChannel(light*tint*m[j+5]+spec);
 }
 if(!buf||buf.w!==W||buf.h!==H){
  const pixels=ctx.createImageData(W,H);buf={w:W,h:H,pixels,color:new Uint32Array(pixels.data.buffer),depth:new Float32Array(W*H)};
  if(!large)garageTileScratch=buf;
 }
 const {color,depth}=buf;color.fill(0);depth.fill(-Infinity);
 // Intersecting hull, fenders and wheel faces need per-pixel depth even in the orthographic showroom.
 for(let i=0;i<projected.length;i+=9){
  const ax=projected[i],ay=projected[i+1],az=projected[i+2],bx=projected[i+3],by=projected[i+4],bz=projected[i+5],tx=projected[i+6],ty=projected[i+7],tz=projected[i+8];
  const dx=bx-ax,dy=by-ay,ex=tx-ax,ey=ty-ay,det=dx*ey-dy*ex;if(Math.abs(det)<.0001)continue;
  const left=Math.max(0,Math.ceil(Math.min(ax,bx,tx)-.5)),right=Math.min(W-1,Math.floor(Math.max(ax,bx,tx)-.5)),top=Math.max(0,Math.ceil(Math.min(ay,by,ty)-.5)),bottom=Math.min(H-1,Math.floor(Math.max(ay,by,ty)-.5));
  const ux=ey/det,uy=-ex/det,vx=-dy/det,vy=dx/det,dz1=bz-az,dz2=tz-az;
  const r=colors[i]+.5,g=colors[i+1]+.5,b=colors[i+2]+.5;
  const ru=colors[i+3]-colors[i],rv=colors[i+6]-colors[i],gu=colors[i+4]-colors[i+1],gv=colors[i+7]-colors[i+1],bu=colors[i+5]-colors[i+2],bv=colors[i+8]-colors[i+2];
  for(let y=top;y<=bottom;y++){
   let u=(left+.5-ax)*ux+(y+.5-ay)*uy,v=(left+.5-ax)*vx+(y+.5-ay)*vy,k=y*W+left;
   for(let x=left;x<=right;x++,k++,u+=ux,v+=vx){
    if(u<-.000003||v<-.000003||u+v>1.000003)continue;
    const z=az+u*dz1+v*dz2;if(z<depth[k]-.000001)continue;
    depth[k]=z;color[k]=0xff000000|r+ru*u+rv*v|(g+gu*u+gv*v)<<8|(b+bu*u+bv*v)<<16;
   }
  }
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.putImageData(buf.pixels,0,0);ctx.save();ctx.globalCompositeOperation='destination-over';
 if(ctx.createRadialGradient)studioFloor(ctx,buf,model,frame,ca,sa,large);
 ctx.restore();const saved=large?buf:{w:W,h:H};saved.key=model.token;saved.yaw=angle;saved.large=large;
 garageBuffers.set(canvas,saved);
}
function formatPlate(i,motion){
 const f=FORMATS[i],tone=ruleTone[i],route=i===7?'M320 193C263 123 217 108 173 119C68 145 109 261 178 263C234 267 285 221 320 193S410 101 470 124C558 160 508 273 447 260C389 249 355 214 320 193Z':'M112 244C55 230 87 174 131 172L213 168C263 166 244 97 317 95L463 95C518 94 520 151 476 167L400 193C346 209 366 263 300 270L177 278Q123 280 112 244Z';
 let paper='<rect width="640" height="400" fill="#1d4146"/>';for(let j=-10;j<750;j+=27)paper+='<path d="M'+j+' 0l-180 400" stroke="#99c5b5" stroke-opacity=".065"/>';
 const signal=['1 LAP','3 LAPS','PB','120 s','20 s','2 LAPS','75 s','∞'][i],area=i===2?2:f.grid,colors=['#fff0c9',tone,'#75bda9','#9baaae','#ed9278','#deb679'];
 let pack='';for(let j=0;j<area;j++){
  const q=(j+.3)/Math.max(3,area),station=[[116,250],[214,167],[306,98],[474,106],[455,175],[309,263]][j%6];
  pack+='<g'+(motion?'':' transform="translate('+station.join(' ')+')"')+'>'+(motion?'<animateMotion path="'+route+'" dur="'+(i===2?7+j*.45:8+j*.14)+'s" begin="-'+(q*8).toFixed(2)+'s" repeatCount="indefinite"/>':'')+'<circle r="'+(j===0?8:6)+'" fill="'+colors[j%6]+'" stroke="#193b41" stroke-width="2"'+(i===2&&j?' opacity=".55"':'')+'/></g>';
 }
 let detail='';
 if(i===0||i===1){for(let j=0;j<f.laps;j++)detail+='<path d="M'+(318+j*18)+' 79l-6 32" stroke="'+tone+'" stroke-width="7"/>';}
 if(i===3||i===4||i===6){for(let j=0;j<16;j++)detail+='<path d="M'+(111+j*15)+' 331h10" stroke="'+(j<10?tone:'#547575')+'" stroke-width="5"/>';}
 if(i===4)detail+='<path d="m121 255 16 16m0-16-16 16" stroke="#ff895e" stroke-width="4"/>';
 if(i===5)detail+='<g transform="translate(395 241)" stroke="'+tone+'" stroke-width="6" fill="none"><circle r="23"/><path d="M-6-31H6M0-15V0l9 6"/></g>';
 if(i===6)detail+='<path d="M112 237q-44-56 32-64m-32 58q-30-47 27-51" stroke="#f1bfb2" stroke-width="2" stroke-dasharray="6 4" fill="none"/>';
 return '<svg class="ruleplate" viewBox="0 0 640 400" role="img" aria-label="'+f.hint+'">'+paper+'<path d="'+route+'" fill="none" stroke="#132f35" stroke-width="24"/><path d="'+route+'" fill="none" stroke="#84a395" stroke-width="2.5" stroke-dasharray="9 7"/>'+detail+pack+'<text x="575" y="335" text-anchor="end" fill="'+tone+'" font-size="51" font-weight="800" font-style="italic">'+signal+'</text></svg>';
}
