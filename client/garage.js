const plateMeshes=new Map();
function garageModel(id){
 if(plateMeshes.has(id))return plateMeshes.get(id);
 const mesh=vehicleMesh(id,true),m=mesh.data,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let v=0;v<m.length;v+=STRIDE)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],m[v+j]);hi[j]=Math.max(hi[j],m[v+j]);}
 const pivot=lo.map((x,j)=>(x+hi[j])/2);let radius=0;
 for(let v=0;v<m.length;v+=STRIDE)radius=Math.max(radius,Math.hypot(m[v]-pivot[0],m[v+2]-pivot[2]));
 const positions=new Float32Array(m.length/3),projected=new Float32Array(positions.length),colors=new Uint32Array(m.length/27);
 for(let i=0;i<m.length;i+=9){for(let j=0;j<3;j++)positions[i/3+j]=m[i+j]-pivot[j];if(i%27!==0)continue;
  const light=.94+.12*Math.abs(m[i+7])+.07*(m[i+6]-m[i+8]),rgb=[3,4,5].map(j=>Math.round(clamp(m[i+j]*light,0,1)*255));colors[i/27]=(255<<24)|(rgb[2]<<16)|(rgb[1]<<8)|rgb[0];}
 const model={positions,projected,colors,wheels:mesh.wheels,pivot,radius,height:hi[1]-lo[1],halfWidth:(hi[0]-lo[0])*.50,halfLength:(hi[2]-lo[2])*.50};
 plateMeshes.set(id,model);return model;
}
function garageFrameFor(model,W,H,large){
 const elevation=large?.31:.32,c=Math.cos(elevation),h=Math.sin(elevation);
 const size=Math.min(W*(large?.86:.88)/(2*model.radius),H*(large?.71:.77)/(model.height*c+2*model.radius*h));
 return {size,c,h,cx:W*.5,cy:H*(large?.54:.45)};
}
const garageBuffers=new WeakMap();
function garageDrawing(canvas,id,angle,large){
 if(!canvas)return;const box=canvas.getBoundingClientRect(),ctx=canvas.getContext('2d');if(!ctx||box.width<2||box.height<2)return;
 const px=Math.min(window.devicePixelRatio||1,large?2:1.6),W=Math.round(box.width*px),H=Math.round(box.height*px);
 if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H;
 const model=garageModel(id),{positions,colors,pivot}=model,{size,c,h,cx,cy}=garageFrameFor(model,W,H,large);
 const ca=Math.cos(angle),sa=Math.sin(angle),projected=model.projected;
 for(let i=0;i<positions.length;i+=3){
  const x=positions[i],y=positions[i+1],z=positions[i+2],d=sa*x-ca*z;
  projected[i]=cx+size*(ca*x+sa*z);projected[i+1]=cy+size*(h*d-c*y);projected[i+2]=c*d+h*y;
 }
 let buf=garageBuffers.get(canvas);
 if(!buf||buf.w!==W||buf.h!==H){
  const pixels=ctx.createImageData(W,H);buf={w:W,h:H,pixels,color:new Uint32Array(pixels.data.buffer),depth:new Float32Array(W*H)};garageBuffers.set(canvas,buf);
 }
 const {color,depth}=buf;color.fill(0);depth.fill(-Infinity);
 // Intersecting hull, fenders and wheel faces need per-pixel depth even in the orthographic showroom.
 for(let i=0,tri=0;i<projected.length;i+=9,tri++){
  const ax=projected[i],ay=projected[i+1],az=projected[i+2],bx=projected[i+3],by=projected[i+4],bz=projected[i+5],tx=projected[i+6],ty=projected[i+7],tz=projected[i+8];
  const dx=bx-ax,dy=by-ay,ex=tx-ax,ey=ty-ay,det=dx*ey-dy*ex;if(Math.abs(det)<.0001)continue;
  const left=Math.max(0,Math.ceil(Math.min(ax,bx,tx)-.5)),right=Math.min(W-1,Math.floor(Math.max(ax,bx,tx)-.5)),top=Math.max(0,Math.ceil(Math.min(ay,by,ty)-.5)),bottom=Math.min(H-1,Math.floor(Math.max(ay,by,ty)-.5));
  const ux=ey/det,uy=-ex/det,vx=-dy/det,vy=dx/det,dz1=bz-az,dz2=tz-az,ink=colors[tri];
  for(let y=top;y<=bottom;y++){
   let u=(left+.5-ax)*ux+(y+.5-ay)*uy,v=(left+.5-ax)*vx+(y+.5-ay)*vy,k=y*W+left;
   for(let x=left;x<=right;x++,k++,u+=ux,v+=vx){
    if(u<-.000003||v<-.000003||u+v>1.000003)continue;
    const z=az+u*dz1+v*dz2;if(z>=depth[k]-.000001){depth[k]=z;color[k]=ink;}
   }
  }
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.putImageData(buf.pixels,0,0);ctx.save();ctx.globalCompositeOperation='destination-over';
 const floor=cy+size*c*model.height*.5;ctx.translate(cx,floor);ctx.transform(ca,sa*h,sa,-ca*h,0,0);
 ctx.fillStyle='rgba(23,47,47,.27)';ctx.beginPath();ctx.ellipse(0,0,model.halfWidth*size*.93,model.halfLength*size*.94,0,0,TAU);ctx.fill();
 for(const wheel of model.wheels){ctx.beginPath();ctx.ellipse((wheel.center[0]-pivot[0])*size,(wheel.center[2]-pivot[2])*size,.25*size,.43*size,0,0,TAU);ctx.fill();}
 ctx.restore();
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
