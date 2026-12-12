function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function program(gl,vs,fs){const p=gl.createProgram(),v=shader(gl,gl.VERTEX_SHADER,vs),f=shader(gl,gl.FRAGMENT_SHADER,fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
function joined(parts){
 const data=new Float32Array(parts.reduce((s,m)=>s+m.data.length,0));let off=0;
 for(const m of parts){data.set(m.data,off);off+=m.data.length;}return {data};
}
function sunDirection(id){return unit(ROUTES[id].sun);}
function harborLights(r,g,t,eye){
 const lamps=[],hero=r.world.islands[0];
 if(r.id===0&&hero){
  const angle=Math.atan2(eye[2]-hero.z,eye[0]-hero.x),beam=Math.max(0,Math.cos(angle-t*.65))**10;
  lamps.push([hero.x+Math.cos(angle)*1.60,hero.h+18.79,hero.z+Math.sin(angle)*1.60,1.7+beam*2.9,.18+.73*beam,GOLD]);
 }
 if(NIGHT(r.id)){
  for(const o of r.world.floats)if(o.style>=2&&(o.x-eye[0])**2+(o.z-eye[2])**2<155**2){
   const [x,y,z,lean]=buoyPose(o,g,t);lamps.push([x+lean*1.49,y+1.54,z,1.01,.69+.23*Math.cos(t*2.1+o.id*.37),o.style%2?MINT:RED]);
  }
  const stripe=r.at(0);for(const sign of [-1,1])lamps.push([stripe.x-stripe.fz*stripe.w*sign,6.48,stripe.z+stripe.fx*stripe.w*sign,.98,.72,sign>0?MINT:GOLD]);
  if(hero)lamps.push([hero.x-7,hero.h+14.12,hero.z,1.45,.34+.63*Math.max(0,Math.cos(t*3)),RED]);
 }
 return lamps;
}
function sprayFleet(g,eye){
 if(!g.meet)return g.spray;
 const list=g.spray.slice();
 for(const a of g.meet.racers)if(a!==g&&visibleRacer(a)&&Math.hypot(a.b.x-eye[0],a.b.z-eye[2])<70)list.push(...a.spray);
 return list;
}
function airSprites(g,t,v){
 const m=g.meet,out=[];if(!m)return out;
 for(const c of m.clouds){
  const age=c.age,fade=smooth01(age/.25)*smooth01((5.2-age)/1.3);
  for(let i=0;i<11;i++){
   const a=i*2.40+c.owner*.87,rad=(1.2+age*.58)*(.4+(i%4)*.21);
   out.push([c.x+Math.sin(a)*rad+.31*age,c.y+.42+(i%3)*.54+age*.34,c.z+Math.cos(a)*rad,1.43+age*.28,.63*fade,[.21+i%3*.046,.29+i%3*.04,.34+i%3*.04]]);
  }
 }
 for(const p of m.pulses)out.push([p.x,p.y,p.z,1+p.age*11,.72*(1-p.age/.53),[1,.86,.54]]);
 const palette={stone:[.56,.52,.44],gravel:[.73,.61,.45],grass:[.58,.61,.41],sand:[.73,.56,.38],basalt:[.47,.43,.45],rubber:[.40,.45,.47],ice:[.83,.92,.94],snow:[.88,.94,.94],wet:[.69,.85,.84]};
 for(const a of m.racers){
  if(!visibleRacer(a)||Math.hypot(a.b.x-v.eye[0],a.b.z-v.eye[2])>84)continue;
  for(const p of a.grit){const age=p.age/p.life,hard=p.hard;out.push([p.x,p.y,p.z,p.r*(hard?1.10+age*.38:1.45+age*2.9),
   Math.sin(Math.min(1,age*18)*PI*.5)*(1-age)**1.25*(hard?.84:.56),palette[p.kind],p.kind==='stone'?2:p.hard&&p.kind!=='wet'?1:0]);}
 }
 const depth=s=>(s[0]-v.eye[0])*v.f[0]+(s[1]-v.eye[1])*v.f[1]+(s[2]-v.eye[2])*v.f[2];
 return out.sort((a,b)=>depth(b)-depth(a));
}
function lightMatrix(r,light){
 const b=r.bounds,centre=[(b[0]+b[2])*.5,5,(b[1]+b[3])*.5],extent=Math.max(b[2]-b[0],b[3]-b[1])*.66+78;
 const side=unit(cross(mul(light,-1),[0,1,0])),up=cross(light,side),depth=extent*1.7;
 const axes=[mul(side,1/extent),mul(up,1/extent),mul(light,-1/depth)];
 return new Float32Array([axes[0][0],axes[1][0],axes[2][0],0,axes[0][1],axes[1][1],axes[2][1],0,axes[0][2],axes[1][2],axes[2][2],0,-dot3(axes[0],centre),-dot3(axes[1],centre),-dot3(axes[2],centre),1]);
}
class Gpu{
 constructor(canvas){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance',depth:true,stencil:false});
  if(!gl)throw Error('webgl');
  this.gl=gl;this.canvas=canvas;this.lite=false;this.inst=gl.getExtension('ANGLE_instanced_arrays');
  const bgVS='attribute vec2 position; varying vec2 uv; void main(){uv=position;gl_Position=vec4(position,1.,1.);}';
  const depthVS='attribute vec3 position;uniform mat4 shadowVP;void main(){gl_Position=shadowVP*vec4(position,1.);}';
  const depthFS='precision highp float;void main(){float d=min(gl_FragCoord.z,.99998);vec2 rg=fract(d*vec2(1.,255.));rg.x-=rg.y/255.;gl_FragColor=vec4(rg,0.,1.);}';
  const sprayVS='precision highp float;attribute vec4 dropData;attribute vec2 look;attribute vec3 motion;uniform vec3 eye,dir,side,up;uniform vec2 lens;uniform float pixelHeight;varying mediump vec2 ink,axis;varying mediump vec3 lightColor;void main(){vec3 d=dropData.xyz-eye;float z=dot(d,dir);gl_Position=vec4(dot(d,side)/lens.x,dot(d,up)/lens.y,z*1.00022-.220024,z);gl_PointSize=clamp(dropData.w*pixelHeight/(lens.y*max(.1,z))*1.70,look.y<0.?3.2:1.05,look.y< -2.5?13.:look.y>=0.?19.:78.);ink=look;lightColor=motion;axis=normalize(vec2(dot(motion,side),-dot(motion,up))+vec2(.0001));}';
  const sprayFS='precision mediump float;varying mediump vec2 ink,axis;varying mediump vec3 lightColor;uniform vec3 foam,sun;void main(){vec2 p=(gl_PointCoord-.5)*2.;float r=dot(p,p);if(r>1.)discard;if(ink.y< -2.5){vec2 q=mat2(.92,.39,-.39,.92)*p;float shard=abs(q.x)*1.50+abs(q.y)*1.05;float a=(1.-smoothstep(.81,1.,shard))*ink.x;vec3 c=mix(vec3(.43,.77,.91),vec3(.98,1.,1.),smoothstep(-.18,.11,q.x-.21*q.y));gl_FragColor=vec4(c,a);return;}if(ink.y < -1.5){float a=(1.-smoothstep(.15,1.,r))*ink.x;gl_FragColor=vec4(lightColor*(1.04-.15*p.y),a);return;}if(ink.y<0.){float halo=(.48*exp(-4.9*r)+.68*exp(-32.*r))*(1.-smoothstep(.65,1.,r));gl_FragColor=vec4(mix(lightColor,vec3(1.),.43*exp(-25.*r)),halo*ink.x);return;}vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x))*(1.80+1.55*ink.y));q.y*=1.+.23*q.x;float d=dot(q,q);if(d>1.)discard;float a=(1.-smoothstep(.65,1.,d))*ink.x;float rim=smoothstep(.29,.73,d);float gleam=exp(-14.*dot(q-vec2(-.23,-.19),q-vec2(-.23,-.19)));vec3 c=mix(foam*.89,vec3(.98,1.,1.),.24+.35*rim+.40*gleam)+sun*.09*gleam;gl_FragColor=vec4(c,a);}';
  const pipeline=(vs,fs,uniforms,attribs)=>{
   const p=program(gl,vs,fs),u={},a={};for(const n of uniforms.split(' '))u[n]=gl.getUniformLocation(p,n);
   for(const n of attribs.split(' '))a[n]=gl.getAttribLocation(p,n);
   return {p,u,a};
  };
  const view='eye dir side up lens airDensity ';
  this.bg=pipeline(bgVS,oceanProgram(SEA_FS),view+'sky haze sun water deep foam time night seaScale wavePhase whirl lightDir shadowVP shadowMap useShadow reflections hasReflection dryLand boatContact boatFlow wakePath[0]','position');
  this.wakePath=new Float32Array(7*4);
  this.geo=pipeline(oceanProgram(MESH_VS),oceanProgram(MESH_FS),view+'origin basis shadowVP seaScale wavePhase whirl time useInstances haze overlay lightDir sun foam opacity tintAmount material night arctic shadowMap useShadow','position paint normal instancePose');
  this.depth=pipeline(depthVS,depthFS,'shadowVP','position');
  this.drops=pipeline(sprayVS,sprayFS,view+'pixelHeight foam sun','dropData look motion');
  this.full=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.full);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  this.land=gl.createBuffer();this.ship=gl.createBuffer();this.fx=gl.createBuffer();this.particleBuffer=gl.createBuffer();this.particles=new Float32Array((176+128)*9);
  this.floatMeshes=Array.from({length:4},()=>({geometry:gl.createBuffer(),instances:gl.createBuffer(),count:0,poses:null,used:0}));
  this.shadow=this.target(gl.NEAREST);this.reflection=this.target(gl.LINEAR);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LEQUAL);
 }
 target(filter){
  const gl=this.gl,texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,filter);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindTexture(gl.TEXTURE_2D,null);
  return {texture,frame:gl.createFramebuffer(),depth:gl.createRenderbuffer(),w:0,h:0,ok:false};
 }
 sizeTarget(target,w,h){
  if(target.w===w&&target.h===h)return;
  const gl=this.gl;target.w=w;target.h=h;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target.texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindRenderbuffer(gl.RENDERBUFFER,target.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target.texture,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,target.depth);
  target.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
 }
 set(parts,boat,r){
  const gl=this.gl,m=joined(parts);
  const upload=(buf,data)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return data.length/STRIDE;};
  this.landCount=upload(this.land,m.data);
  if(!this.models){this.fleet=boat;this.models=[];let first=0;for(const model of boat){const size=model.data.length/STRIDE;this.models.push([first,size]);first+=size;}upload(this.ship,joined(boat).data);}
  this.floatMeshes.forEach((batch,i)=>{batch.count=upload(batch.geometry,buoyMesh(i,r.id).data);batch.poses=new Float32Array(r.world.floats.length*4);});
  this.light=sunDirection(r.id);this.shadowVP=lightMatrix(r,this.light);
  const sh=this.shadow;this.sizeTarget(sh,1024,1024);
  if(sh.ok){
   const p=this.depth,attr=p.a.position,skip=(parts[0].data.length+parts[1].data.length)/STRIDE;
   gl.bindFramebuffer(gl.FRAMEBUFFER,sh.frame);gl.viewport(0,0,sh.w,sh.h);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
   gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.shadowVP,false,this.shadowVP);
   gl.bindBuffer(gl.ARRAY_BUFFER,this.land);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,STRIDE*4,0);gl.drawArrays(gl.TRIANGLES,skip,this.landCount-skip);
   gl.disableVertexAttribArray(attr);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
 }
 viewport(u,v){
  const gl=this.gl;gl.uniform3fv(u.eye,v.eye);gl.uniform3fv(u.dir,v.f);gl.uniform3fv(u.side,v.rt);gl.uniform3fv(u.up,v.u);gl.uniform2f(u.lens,v.tx,v.ty);if(u.airDensity)gl.uniform1f(u.airDensity,v.airDensity??1);
 }
 lighting(u,k,id,t){
  const gl=this.gl;gl.uniform3fv(u.haze,k[1]);gl.uniform3fv(u.sun,k[2]);gl.uniform3fv(u.lightDir,this.light);
  const f=courseWhirls[id];gl.uniform4f(u.whirl,f?.x||0,f?.z||0,1/(whirlRadius*whirlRadius),f?whirlDepth:0);
  gl.uniform1f(u.night,NIGHT(id)?1:0);gl.uniform1f(u.seaScale,seaStrength[id]);gl.uniform3fv(u.wavePhase,wavePhase);gl.uniform1f(u.time,t);
  gl.uniformMatrix4fv(u.shadowVP,false,this.shadowVP);gl.uniform1f(u.useShadow,this.shadow.ok?1:0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadow.texture);gl.uniform1i(u.shadowMap,1);
 }
 layout(buf){
  const gl=this.gl,a=this.geo.a;gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.vertexAttribPointer(a.position,3,gl.FLOAT,false,STRIDE*4,0);gl.vertexAttribPointer(a.paint,3,gl.FLOAT,false,STRIDE*4,12);gl.vertexAttribPointer(a.normal,3,gl.FLOAT,false,STRIDE*4,24);
 }
 surface(m,o,material=0,opacity=1,tint=0){
  const gl=this.gl,u=this.geo.u;gl.uniform3fv(u.origin,o);gl.uniformMatrix3fv(u.basis,false,m);gl.uniform1f(u.material,material);gl.uniform1f(u.opacity,opacity);gl.uniform1f(u.tintAmount,tint);
 }
 prepareBuoys(g,t){
  const gl=this.gl;for(const batch of this.floatMeshes)batch.used=0;
  for(const o of g.r.world.floats){const batch=this.floatMeshes[o.style];batch.poses.set(buoyPose(o,g,t),batch.used*4);batch.used++;}
  if(this.inst)for(const batch of this.floatMeshes){gl.bindBuffer(gl.ARRAY_BUFFER,batch.instances);gl.bufferData(gl.ARRAY_BUFFER,batch.poses.subarray(0,batch.used*4),gl.DYNAMIC_DRAW);}
 }
 drawBuoys(){
  const gl=this.gl,{a,u}=this.geo,attr=a.instancePose;
  gl.uniform1f(u.useInstances,1);this.surface(IDENTITY,ZERO);
  if(this.inst)gl.enableVertexAttribArray(attr);
  for(const batch of this.floatMeshes){
   if(!batch.used)continue;this.layout(batch.geometry);
   if(this.inst){
    gl.bindBuffer(gl.ARRAY_BUFFER,batch.instances);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,16,0);this.inst.vertexAttribDivisorANGLE(attr,1);this.inst.drawArraysInstancedANGLE(gl.TRIANGLES,0,batch.count,batch.used);
   }else for(let j=0;j<batch.used;j++){const i=j*4,p=batch.poses;gl.vertexAttrib4f(attr,p[i],p[i+1],p[i+2],p[i+3]);gl.drawArrays(gl.TRIANGLES,0,batch.count);}
  }
  if(this.inst){this.inst.vertexAttribDivisorANGLE(attr,0);gl.disableVertexAttribArray(attr);}
  gl.uniform1f(u.useInstances,0);
 }
 geometry(v,k,r,t,tr,ghost,fx,reflected){
  const gl=this.gl,{a,u,p}=this.geo;gl.useProgram(p);this.viewport(u,v);this.lighting(u,k,r.id,t);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  for(const loc of [a.position,a.paint,a.normal])gl.enableVertexAttribArray(loc);
  gl.uniform1f(u.arctic,r.id===6||r.frozen?1:0);gl.uniform3fv(u.overlay,MINT);gl.uniform3fv(u.foam,k[9]);gl.uniform1f(u.useInstances,0);
  this.surface(IDENTITY,ZERO);this.layout(this.land);gl.drawArrays(gl.TRIANGLES,0,this.landCount);
  this.drawBuoys();
  this.layout(this.ship);const model=this.models[this.playerModel];
  const drawCar=(id,transform,pose,detailed,opacity=1)=>drawVehicleParts(this.fleet[id],transform,pose,detailed,(part,basis,first)=>{
   this.surface(basis.m,basis.o,pose.land<.95?.85:1,opacity);gl.drawArrays(gl.TRIANGLES,this.models[id][0]+first,part.data.length/STRIDE);
  });
  if(!v.hideFocus&&(!v.cockpit||reflected)){
   if(this.playerAlpha<.999)gl.enable(gl.BLEND);drawCar(this.playerModel,tr,this.playerPose,true,this.playerAlpha);gl.disable(gl.BLEND);
  }
  const nearby=car=>Math.hypot(car.tr.o[0]-tr.o[0],car.tr.o[2]-tr.o[2])<45;
  for(const car of this.traffic)if(reflected||car.opacity>=.999){if(reflected&&car.blink<.999)gl.enable(gl.BLEND);drawCar(car.id,car.tr,car.pose,nearby(car),reflected?car.blink:1);gl.disable(gl.BLEND);}
  if(!reflected){
   this.surface(IDENTITY,ZERO,2);this.layout(this.fx);gl.drawArrays(gl.TRIANGLES,0,fx.coastCount);
   gl.enable(gl.BLEND);gl.depthMask(false);
   if(fx.shadowEnd>fx.coastCount){this.surface(IDENTITY,ZERO,4);gl.drawArrays(gl.TRIANGLES,fx.coastCount,fx.shadowEnd-fx.coastCount);}
   this.surface(IDENTITY,ZERO,3);gl.drawArrays(gl.TRIANGLES,fx.shadowEnd,fx.shieldStart-fx.shadowEnd);gl.depthMask(true);
   this.layout(this.ship);gl.enable(gl.BLEND);gl.depthMask(false);
   for(const car of this.traffic)if(car.opacity<.999)drawCar(car.id,car.tr,car.pose,nearby(car),car.opacity);
   if(ghost){this.surface(ghost.m,ghost.o,1,.32,.8);gl.drawArrays(gl.TRIANGLES,...model);}
   if(fx.shieldStart<fx.data.length/STRIDE){this.layout(this.fx);this.surface(IDENTITY,ZERO,5);gl.drawArrays(gl.TRIANGLES,fx.shieldStart,fx.data.length/STRIDE-fx.shieldStart);}
   gl.depthMask(true);
  }
  for(const loc of [a.position,a.paint,a.normal])gl.disableVertexAttribArray(loc);
 }
 spray(v,k,g,t){
  const lamps=harborLights(g.r,g,t,v.eye),mist=airSprites(g,t,v),drops=sprayFleet(g,v.eye);
  const needed=(drops.length+lamps.length+mist.length)*9;if(!needed)return;
  if(this.particles.length<needed)this.particles=new Float32Array(needed+180);
  const gl=this.gl,{a,u,p}=this.drops,data=this.particles;
  let i=0;
  for(const d of drops){
   data[i++]=d.x;data[i++]=d.y;data[i++]=d.z;data[i++]=d.r;data[i++]=.9*sat((d.life-d.age)*5.3);data[i++]=d.phase;data[i++]=d.vx;data[i++]=d.vy;data[i++]=d.vz;
  }
  for(const [index,list] of [mist,lamps].entries())for(const [x,y,z,r,opacity,c,crystal] of list){data[i++]=x;data[i++]=y;data[i++]=z;data[i++]=r;data[i++]=opacity;data[i++]=index?-1:crystal?-3:-2;data[i++]=c[0];data[i++]=c[1];data[i++]=c[2];}
  gl.useProgram(p);this.viewport(u,v);gl.uniform1f(u.pixelHeight,this.canvas.height);gl.uniform3fv(u.foam,k[9]);gl.uniform3fv(u.sun,k[2]);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.particleBuffer);gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,i),gl.DYNAMIC_DRAW);
  for(const loc of [a.dropData,a.look,a.motion])gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(a.dropData,4,gl.FLOAT,false,36,0);gl.vertexAttribPointer(a.look,2,gl.FLOAT,false,36,16);gl.vertexAttribPointer(a.motion,3,gl.FLOAT,false,36,24);
  const alphaCount=drops.length+mist.length;gl.enable(gl.BLEND);gl.depthMask(false);if(alphaCount)gl.drawArrays(gl.POINTS,0,alphaCount);
  if(lamps.length){gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.drawArrays(gl.POINTS,alphaCount,lamps.length);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}
  gl.depthMask(true);for(const loc of [a.dropData,a.look,a.motion])gl.disableVertexAttribArray(loc);
 }
 draw(v,k,r,g,b,ghost,t,menu){
  const gl=this.gl,W=this.canvas.width,H=this.canvas.height,mirror=this.reflection,scale=Math.min(.69,1000/W,660/H);
  this.sizeTarget(mirror,Math.max(1,Math.round(W*scale)),Math.max(1,Math.round(H*scale)));
  const tr=transformBoat(b,t,menu,r.id);this.playerModel=g.vehicle;this.playerPose=b;this.playerAlpha=recoveryOpacity(g,t,g.reduced);this.traffic=otherVehicles(g,t,v);this.prepareBuoys(g,t);
  for(const car of this.traffic)car.opacity=car.blink*rivalOpacity(v,b,car.tr);
  if(mirror.ok&&!r.landOnly){
   const flip=p=>[p[0],-p[1],p[2]],ref={...v,eye:flip(v.eye),f:flip(v.f),rt:flip(v.rt),u:flip(v.u)};
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.frame);gl.viewport(0,0,mirror.w,mirror.h);
   gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);this.geometry(ref,k,r,t,tr,null,0,true);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  const sky=this.bg;gl.useProgram(sky.p);gl.uniform1f(sky.u.dryLand,r.landOnly?1:0);this.viewport(sky.u,v);this.lighting(sky.u,k,r.id,t);
  for(const [n,i] of [['sky',0],['water',7],['deep',8],['foam',9]])gl.uniform3fv(sky.u[n],k[i]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mirror.texture);gl.uniform1i(sky.u.reflections,0);gl.uniform1f(sky.u.hasReflection,mirror.ok?1:0);
  const clearance=Math.max(0,b.y-waterHeight(b.x,b.z,t,r.id));
  gl.uniform4f(sky.u.boatContact,b.x,b.z,b.yaw,clearance);
  {const sp=Math.hypot(b.vx||0,b.vz||0),dt=Math.min(.1,Math.max(0,t-(this.flowClock??t)));this.flowClock=t;this.flowTravel=((this.flowTravel||0)+sp*dt)%4096;
   const wet=menu||r.landOnly?0:sat(1-clearance/1.5)*sat(1-(b.land||0));gl.uniform4f(sky.u.boatFlow,b.vx||0,b.vz||0,sat((sp-2)/30)*wet,this.flowTravel);}
  const trail=this.wakePath,history=g.wake,head=wakeSample(b,t);
  let last=history.length-1,maxStrength=0;
  if(last>=0&&history[last].t>t)last--;
  for(let i=0;i<7;i++){
   const s=i&&last>=0?history[Math.max(0,last-i*10+1)]:head,age=Math.max(0,t-s.t);
   const yaw=motionHeading(s);trail[i*4]=s.x-Math.sin(yaw)*1.83;trail[i*4+1]=s.z+Math.cos(yaw)*1.83;
   trail[i*4+2]=age;trail[i*4+3]=s.wet*sat((s.speed-3)/23)*(.76+.24*Math.abs(s.slip)+.14*s.jet);
   maxStrength=Math.max(maxStrength,trail[i*4+3]);
  }
  if(menu||last<0||maxStrength<.01)trail[2]=-1;
  gl.uniform4fv(sky.u['wakePath[0]'],trail);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.full);gl.enableVertexAttribArray(sky.a.position);gl.vertexAttribPointer(sky.a.position,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(sky.a.position);
  const wake=wakeMesh(g,b,k,t,menu,v.eye);gl.bindBuffer(gl.ARRAY_BUFFER,this.fx);
  if(!this.fxBytes||wake.data.byteLength>this.fxBytes){this.fxBytes=wake.data.buffer.byteLength;gl.bufferData(gl.ARRAY_BUFFER,this.fxBytes,gl.DYNAMIC_DRAW);}
  gl.bufferSubData(gl.ARRAY_BUFFER,0,wake.data);
  const gt=ghost&&Math.hypot(b.x-ghost.x,b.z-ghost.z)>2.7?transformBoat(ghost,t,false,r.id):null;
  this.geometry(v,k,r,t,tr,gt,wake,false);this.spray(v,k,g,t);
 }
}
