function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function program(gl,vs,fs){const p=gl.createProgram(),v=shader(gl,gl.VERTEX_SHADER,vs),f=shader(gl,gl.FRAGMENT_SHADER,fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
function joined(parts){
 const data=new Float32Array(parts.reduce((s,m)=>s+m.data.length,0));let off=0;
 for(const m of parts){data.set(m.data,off);off+=m.data.length;}return {data};
}
// Stream the packed terrain into its final offsets. The scratch page
// persists for only one upload, and is sized to the largest single tile
// or 2 MiB. A graphics change never builds an extra copy of the world.
function uploadLandscape(gl,buffer,parts,level){
 let max=524288,size=0;
 for(const part of parts){
  max=Math.max(max,part.data.length);size+=part.data.length;
  if(level<2&&part.botany)for(let i=1;i<part.botany.length;i+=2)if((part.botany[i]>>4)>level)size-=6*STRIDE;
 }
 const scratch=new Float32Array(max),blocks=[];
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,4*size,gl.STATIC_DRAW);
 let written=0;
 for(let a=0;a<parts.length;){
  let used=0,b=a;
  while(b<parts.length&&used+parts[b].data.length<=max){
   const src=parts[b++].data;scratch.set(src,used);used+=src.length;
  }
  const page=parts.slice(a,b),m={data:scratch.subarray(0,used)};a=b;
  // The shader normalizes the world normal. Its length in the GPU copy
  // marks the rock faces without adding another vertex buffer or pass.
  let offset=0;
  for(const part of page){
   const spans=part.alpine;
   if(part.silhouette||part.farmland){
    for(let j=offset;j<offset+part.data.length;j+=STRIDE){
     m.data[j+6]*=3;m.data[j+7]*=3;m.data[j+8]*=3;
    }
   }else if(spans)for(let i=0;i<spans.length;i+=2){
    for(let j=offset+spans[i];j<offset+spans[i+1];j+=STRIDE){
     m.data[j+6]*=2;m.data[j+7]*=2;m.data[j+8]*=2;
    }
   }
   const tags=faceLamps(part);
   if(tags)for(let i=0;i<tags.length;i++){
    const tag=tags[i];if(!tag)continue;
    for(let k=0;k<3;k++){
     const j=offset+(3*i+k)*STRIDE;
     m.data[j+6]*=tag;m.data[j+7]*=tag;m.data[j+8]*=tag;
    }
   }
   offset+=part.data.length;
  }
  for(const batch of foliageBlocks(page,m,level)){
   batch.first+=written/STRIDE;blocks.push(batch);
  }
  if(m.data.length)gl.bufferSubData(gl.ARRAY_BUFFER,4*written,m.data);
  written+=m.data.length;
 }
 return {blocks,count:written/STRIDE};
}
// The six-car grid fits without allocating or sorting on the render
// thread. For larger exhibition grids, keep the nearest five sources.
function packPassingWaves(traffic,eye,origins,travel){
 let count=0;
 for(const {pose:b} of traffic){
  if(b.flight||b.land>.75||b.speed<=3)continue;
  const d=(b.x-eye[0])**2+(b.z-eye[2])**2;
  if(d>=96**2)continue;
  let k=count*4;
  if(count<5)count++;
  else{
   k=0;
   for(let j=4;j<20;j+=4)if(travel[j+3]>travel[k+3])k=j;
   if(d>=travel[k+3])continue;
  }
  origins[k]=b.x;origins[k+1]=b.z;origins[k+2]=sat((b.speed-3)/23)*(1-b.land);
  origins[k+3]=smooth01((96-Math.sqrt(d))/28);
  travel[k]=b.vx/b.speed;travel[k+1]=b.vz/b.speed;travel[k+2]=1/b.speed;travel[k+3]=d;
 }
 return count;
}
function sunDirection(id){
 const light=ROUTES[id].sun;
 return NIGHT(id)?unit([id===2?-.23:.307,id===2?.141:.143,light[2]]):unit(light);
}
function harborLights(r,g,t,eye,b,local){
 const lamps=local.halos,hero=r.world.islands[0];
 itemLights(lamps,g.meet,eye);
 jetLights(lamps,g,b,t);
 if(r.id===0&&hero){
  const angle=Math.atan2(eye[2]-hero.z,eye[0]-hero.x),beam=Math.max(0,Math.cos(angle-t*.65))**10;
  lamps.push([hero.x+Math.cos(angle)*1.60,hero.h+18.79,hero.z+Math.sin(angle)*1.60,1.7+beam*2.9,.18+.73*beam,GOLD]);
 }
 if(NIGHT(r.id)){
  if(hero)lamps.push([hero.x-7,hero.h+14.12,hero.z,1.45,.34+.63*Math.max(0,Math.cos(t*3)),RED]);
 }
 return lamps;
}
function sprayFleet(g,eye,t){
 const list=g.spray.slice();
 if(g.mechanisms)vortexMist(list,g.r.id,t,eye,g.reduced);
 impactDrops(g,t,list,false);
 if(g.meet)for(const a of g.meet.racers){
  if(a===g||!visibleRacer(a)||Math.hypot(a.b.x-eye[0],a.b.z-eye[2])>=70)continue;
  list.push(...a.spray);
  impactDrops(a,t,list,true);
 }
 return list;
}
function airSprites(g,t,v){
 const m=g.meet,out=[];if(!m)return out;
 for(const c of m.clouds)smokePuffs(out,c,v);
 valveMist(out,g,v.eye,t);
 for(const p of m.pulses)out.push([p.x,p.y,p.z,1+p.age*11,.72*(1-p.age/.53),[1,.86,.54]]);
 const palette={stone:[.56,.52,.44],gravel:[.73,.61,.45],grass:[.58,.61,.41],sand:[.73,.56,.38],basalt:[.47,.43,.45],rubber:[.40,.45,.47],ice:[.83,.92,.94],snow:[.88,.94,.94],wet:[.69,.85,.84]};
 for(const a of m.racers){
  if(!visibleRacer(a)||Math.hypot(a.b.x-v.eye[0],a.b.z-v.eye[2])>84)continue;
  itemMist(out,a,m,t);
  for(const p of a.grit){const age=p.age/p.life,hard=p.hard;out.push([p.x,p.y,p.z,p.r*(hard?1.10+age*.38:1.45+age*2.9),
   Math.sin(Math.min(1,age*18)*PI*.5)*(1-age)**1.25*(hard?.84:.56),palette[p.kind],p.kind==='stone'?2:p.hard&&p.kind!=='wet'?1:0]);}
 }
 if(g.r.world.piers?.length)harborSmoke(out,g.r,v.eye,t);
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
  this.gl=gl;this.canvas=canvas;this.lite=false;this.multi=gl.getExtension('WEBGL_multi_draw');this.inst=gl.getExtension('ANGLE_instanced_arrays');
  const bgVS='attribute vec2 position; varying vec2 uv; void main(){uv=position;gl_Position=vec4(position,1.,1.);}';
  const depthVS='attribute vec3 position,normal;uniform mat4 shadowVP;varying highp vec3 leaf;void main(){leaf=normal;gl_Position=shadowVP*vec4(position,1.);}';
  const depthFS='precision highp float;uniform sampler2D foliageMap;varying highp vec3 leaf;void main(){if(leaf.z>31.&&texture2D(foliageMap,leaf.xy).a<.34)discard;float d=min(gl_FragCoord.z,.99998);vec2 rg=fract(d*vec2(1.,255.));rg.x-=rg.y/255.;gl_FragColor=vec4(rg,0.,1.);}';
  const sprayVS=`precision highp float;
  attribute vec4 dropData;
  attribute vec2 look;
  attribute vec3 motion;
  uniform vec3 eye,dir,side,up;
  uniform vec2 lens;
  uniform float pixelHeight;
  varying mediump vec2 ink,axis;
  varying mediump vec3 lightColor;
  void main(){
   vec3 d=dropData.xyz-eye;float z=dot(d,dir);
   gl_Position=vec4(dot(d,side)/lens.x,dot(d,up)/lens.y,z*1.000032-.2200035,z);
   float size=dropData.w*pixelHeight/(lens.y*max(.1,z));
   gl_PointSize=clamp(size*(look.y>1.5?1.1:1.70),look.y<0.?3.2:1.05,look.y< -3.5?260.:look.y< -2.5?13.:look.y>1.5?97.:look.y>=0.?16.:78.);
   ink=look;lightColor=motion;
   axis=normalize(vec2(dot(motion,side),-dot(motion,up))+vec2(.0001));
  }`;
  const sprayFS=`precision mediump float;
  varying mediump vec2 ink,axis;
  varying mediump vec3 lightColor;
  uniform vec3 foam,sun;
  void main(){
   vec2 p=(gl_PointCoord-.5)*2.;float r=dot(p,p);if(r>1.)discard;
   if(ink.y< -3.5){
    float phase=lightColor.x*51.;
    vec2 curl=p*6.9;
    float plume=sin(curl.x+.9*sin(curl.y+phase))*cos(curl.y*.88+phase+.58*sin(curl.x));
    float fine=sin(curl.x*3.2+curl.y+plume*2.)*cos(curl.y*2.74-curl.x+phase);
    float shell=clamp(1.-r+.16*plume+.054*fine,0.,1.);
    float opacity=ink.x*smoothstep(.01,.77,shell)*(1.-smoothstep(.72,1.,r));
    gl_FragColor=vec4(lightColor*(1.06-.23*p.y+.14*plume+.06*fine)+vec3(.095,.088,.081)*(1.-shell),opacity);return;
   }
   if(ink.y< -2.5){vec2 q=mat2(.92,.39,-.39,.92)*p;float shard=abs(q.x)*1.50+abs(q.y)*1.05;float a=(1.-smoothstep(.81,1.,shard))*ink.x;vec3 c=mix(vec3(.43,.77,.91),vec3(.98,1.,1.),smoothstep(-.18,.11,q.x-.21*q.y));gl_FragColor=vec4(c,a);return;}
   if(ink.y < -1.5){float a=(1.-smoothstep(.15,1.,r))*ink.x;gl_FragColor=vec4(lightColor*(1.04-.15*p.y),a);return;}
   if(ink.y<0.){float halo=(.48*exp(-4.9*r)+.68*exp(-32.*r))*(1.-smoothstep(.65,1.,r));gl_FragColor=vec4(mix(lightColor,vec3(1.),.43*exp(-25.*r)),halo*ink.x);return;}
   vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
   if(ink.y>1.5){
    // A soft cloud of microdroplets that disperses while the ballistic
    // spray falls. Vary each cloud independently, with no screen-space noise.
    float phase=ink.y*33.;
    vec2 w=q*7.6;
    float cluster=.5+.5*sin(w.x+sin(w.y*1.3+phase))*cos(w.y+phase+cos(w.x*.87));
    float bits=.5+.5*cos(w.x*3.71+w.y+phase+cluster*3.8)*sin(w.y*3.13-w.x*1.4+cluster*4.5);
    float alpha=ink.x*(.34+.54*cluster+.12*bits)*(1.-smoothstep(.04,1.,r));
    vec3 c=mix(foam,vec3(.96,.995,1.),.62+.31*bits)+sun*.04*cluster;
    gl_FragColor=vec4(c,alpha);return;
   }
   q.y*=(1.55+1.35*ink.y)*(1.+.32*q.x);
   float d=dot(q,q);if(d>1.)discard;
   float a=(1.-smoothstep(.48,1.,d))*ink.x;
   float gleam=1.-smoothstep(.0,.51,length(q+vec2(.28,.16)));
   vec3 c=mix(foam*.92,vec3(.96,1.,1.),.48+.43*gleam)+sun*.11*gleam;
   gl_FragColor=vec4(c,a);
  }`;
  const pipeline=(vs,fs,uniforms,attribs)=>{
   const p=program(gl,vs,fs),u={},a={};for(const n of uniforms.split(' '))u[n]=gl.getUniformLocation(p,n);
   for(const n of attribs.split(' '))a[n]=gl.getAttribLocation(p,n);
   return {p,u,a};
  };
  const view='eye dir side up lens airDensity cloudMap cloudPixel weather ';
  const local='beamDepth beamPixel beamVP sunPixel passShade beamPose lampProfile beacon[0] lightCount headlights[0] rivalCount ';
  this.lightBuffer=new Float32Array(pointLimit*4);
  this.makeBanks=()=>pipeline(bgVS,BANK_FS,'eye dir side up lens time lightDir field march origin[0] radii[0]','position');
  this.bg=pipeline(bgVS,oceanProgram(SEA_FS),view+local+'skyDome sky haze sun water deep foam time night seaScale wavePhase whirl whirlMotion lightDir shadowVP shadowMap useShadow reflections hasReflection dryLand bowLoad boatContact boatFlow wakePath[0] wakeOrigins[0] wakeTravel[0] wakeCount','position');
  this.wakePath=new Float32Array(7*4);
  this.wakeOrigins=new Float32Array(20);this.wakeTravel=new Float32Array(20);
  this.geo=pipeline(oceanProgram(MESH_VS),oceanProgram(MESH_FS),view+local+'origin basis shadowVP foliageMap seaScale wavePhase whirl time useInstances haze overlay lightDir sun foam opacity tintAmount material night arctic shadowMap useShadow circuit passLight ridgeTile surfaceDetail','position paint normal instancePose');
  this.depth=pipeline(depthVS,depthFS,'shadowVP foliageMap','position normal');
  this.dome=skyTexture(gl);this.foliage=foliageTexture(gl);
  for(const p of [this.geo,this.depth]){gl.useProgram(p.p);gl.uniform1i(p.u.foliageMap,4);}
  this.drops=pipeline(sprayVS,sprayFS,view+'pixelHeight foam sun','dropData look motion');
  this.tires=tirePipeline(gl);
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
 setFleet(boat){
  if(this.fleet===boat)return;
  this.fleet=boat;this.models=[];let first=0;
  for(const mesh of boat){const size=mesh.data.length/STRIDE;this.models.push([first,size]);first+=size;}
  const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,this.ship);gl.bufferData(gl.ARRAY_BUFFER,joined(boat).data,gl.STATIC_DRAW);
 }
 set(parts,boat,r){
  const gl=this.gl,foliage=this.graphics?.foliage??1;
  const land=uploadLandscape(gl,this.land,parts,foliage);
  this.blocks=land.blocks;this.landCount=land.count;
  this.barriers=barrierIndex(parts,this.blocks,foliage);
  const upload=(buf,data)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return data.length/STRIDE;};
  this.starts=new Int32Array(parts.length);this.counts=new Int32Array(parts.length);
  this.setFleet(boat);
  this.floatMeshes.forEach((batch,i)=>{batch.count=upload(batch.geometry,buoyMesh(i,r.id).data);batch.poses=new Float32Array(r.world.floats.length*4);});
  this.light=sunDirection(r.id);this.shadowVP=lightMatrix(r,this.light);
  const sh=this.shadow,side=[768,1536,3072][this.graphics?.shadows??1];
  const size=Math.min(side,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  this.sizeTarget(sh,size,size);
  if(sh.ok){
   const p=this.depth,attr=p.a.position,skip=this.blocks[0].count+this.blocks[1].count;
   gl.bindFramebuffer(gl.FRAMEBUFFER,sh.frame);gl.viewport(0,0,sh.w,sh.h);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
   gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.shadowVP,false,this.shadowVP);
   gl.bindBuffer(gl.ARRAY_BUFFER,this.land);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,STRIDE*4,0);
   gl.enableVertexAttribArray(p.a.normal);gl.vertexAttribPointer(p.a.normal,3,gl.FLOAT,false,STRIDE*4,24);
   staticShadowCasters(this.barriers,gl,this.multi,skip,this.landCount);gl.disableVertexAttribArray(p.a.normal);
   gl.disableVertexAttribArray(attr);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
 }
 viewport(u,v){
  const gl=this.gl;gl.uniform3fv(u.eye,v.eye);gl.uniform3fv(u.dir,v.f);gl.uniform3fv(u.side,v.rt);gl.uniform3fv(u.up,v.u);gl.uniform2f(u.lens,v.tx,v.ty);if(u.airDensity)gl.uniform1f(u.airDensity,v.airDensity??1);
 }
 lighting(u,k,id,t){
  const gl=this.gl;gl.uniform3fv(u.haze,k[1]);gl.uniform3fv(u.sun,k[2]);gl.uniform3fv(u.lightDir,this.light);
  const l=this.localLights;
  gl.uniform4fv(u.beamPose,l.front);gl.uniform4fv(u.lampProfile,l.profile);
  gl.uniform1i(u.rivalCount,l.rivals.length/8);
  if(l.rivals.length)gl.uniform4fv(u['headlights[0]'],l.rivals);
  gl.uniform1i(u.lightCount,l.near.length);
  if(l.near.length)gl.uniform4fv(u['beacon[0]'],this.lightBuffer);
  bindClouds(this,u);bindHeadlights(this,u);
  if(u.ridgeTile)bindRidgeTile(this,u.ridgeTile,courses[id]);
  if(u.surfaceDetail)gl.uniform1f(u.surfaceDetail,this.graphics?.surface??1);
  const f=this.whirl,radius=f?.radius??whirlRadius;
  gl.uniform4f(u.whirl,f?.x||0,f?.z||0,1/(radius*radius),f?(f.depth??whirlDepth):0);
  if(u.whirlMotion)gl.uniform3f(u.whirlMotion,f?.spin||0,f?.angle||0,f?.power||0);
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
 // Terrain tiles, street blocks and road sections share one vertex buffer.
 // Test their furthest corner against each view plane, including the mirrored view.
 landscape(v){
  const gl=this.gl,{starts,counts}=this,planes=[v.f];
  for(const [axis,ratio] of [[v.rt,v.tx],[v.u,v.ty]]){
   const middle=mul(v.f,ratio);
   planes.push(add(middle,axis),sub(middle,axis));
  }
  const limits=planes.map(n=>dot3(n,v.eye)-.3);
  let runs=0;
  next:for(const {first,count,bounds:b} of this.blocks){
   if(!count)continue;
   if(b)for(let i=0;i<planes.length;i++){
    const n=planes[i];
    if(n[0]*b[n[0]<0?0:3]+n[1]*b[n[1]<0?1:4]+n[2]*b[n[2]<0?2:5]<limits[i])continue next;
   }
   if(runs&&starts[runs-1]+counts[runs-1]===first)counts[runs-1]+=count;
   else{starts[runs]=first;counts[runs++]=count;}
  }
  if(!runs)return;
  if(this.multi)this.multi.multiDrawArraysWEBGL(gl.TRIANGLES,starts,0,counts,0,runs);
  else for(let i=0;i<runs;i++)gl.drawArrays(gl.TRIANGLES,starts[i],counts[i]);
 }
 geometry(v,k,r,t,tr,ghost,fx,reflected){
  const gl=this.gl,{a,u,p}=this.geo;gl.useProgram(p);this.viewport(u,v);this.lighting(u,k,r.id,t);
  gl.uniform4fv(u.circuit,this.localLights.power);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  for(const loc of [a.position,a.paint,a.normal])gl.enableVertexAttribArray(loc);
  gl.uniform1f(u.arctic,r.id===6||r.frozen?1:0);gl.uniform3fv(u.overlay,MINT);gl.uniform3fv(u.foam,k[9]);gl.uniform1f(u.useInstances,0);
  this.surface(IDENTITY,ZERO);this.layout(this.land);this.landscape(v);
  this.drawBuoys();
  this.layout(this.ship);const model=this.models[this.playerModel];
  const drawCar=(id,transform,pose,detailed,opacity,cover)=>{
   gl.uniform4f(u.passLight,cover?.shade||0,cover?.light||0,cover?.warm?1:0,pose.brake||0);
   drawVehicleParts(this.fleet[id],transform,pose,detailed,(part,basis,first)=>{
    this.surface(basis.m,basis.o,pose.land<.95?.85:1,opacity);
    if(part.wreck){
     this.dented??=gl.createBuffer();this.layout(this.dented);
     if(this.lastWreck!==part){gl.bufferData(gl.ARRAY_BUFFER,part.data,gl.DYNAMIC_DRAW);this.lastWreck=part;}
     gl.drawArrays(gl.TRIANGLES,0,part.data.length/STRIDE);this.layout(this.ship);
    }else gl.drawArrays(gl.TRIANGLES,this.models[id][0]+first,part.data.length/STRIDE);
   });
  };
  if(!v.hideFocus&&(!v.cockpit||reflected)){
   if(this.playerAlpha<.999)gl.enable(gl.BLEND);drawCar(this.playerModel,tr,this.playerPose,true,this.playerAlpha,this.localLights.cover);gl.disable(gl.BLEND);
  }
  const nearby=car=>Math.hypot(car.tr.o[0]-tr.o[0],car.tr.o[2]-tr.o[2])<45;
  for(const car of this.traffic)if(reflected||car.opacity>=.999){if(reflected&&car.blink<.999)gl.enable(gl.BLEND);drawCar(car.meshId,car.tr,car.pose,nearby(car),reflected?car.blink:1,car.cover);gl.disable(gl.BLEND);}
  if(!reflected){
   this.surface(IDENTITY,ZERO,2);this.layout(this.fx);gl.drawArrays(gl.TRIANGLES,0,fx.coastCount);
   gl.enable(gl.BLEND);gl.depthMask(false);
   if(fx.shadowEnd>fx.coastCount){this.surface(IDENTITY,ZERO,4);gl.drawArrays(gl.TRIANGLES,fx.coastCount,fx.shadowEnd-fx.coastCount);}
   this.surface(IDENTITY,ZERO,3);gl.drawArrays(gl.TRIANGLES,fx.shadowEnd,fx.shieldStart-fx.shadowEnd);gl.depthMask(true);
   this.layout(this.ship);gl.enable(gl.BLEND);gl.depthMask(false);
   for(const car of this.traffic)if(car.opacity<.999)drawCar(car.meshId,car.tr,car.pose,nearby(car),car.opacity,car.cover);
   if(ghost){this.surface(ghost.m,ghost.o,1,.32,.8);gl.drawArrays(gl.TRIANGLES,...model);}
   if(fx.shieldStart<fx.data.length/STRIDE){this.layout(this.fx);this.surface(IDENTITY,ZERO,5);gl.drawArrays(gl.TRIANGLES,fx.shieldStart,fx.data.length/STRIDE-fx.shieldStart);}
   gl.depthMask(true);
  }
  for(const loc of [a.position,a.paint,a.normal])gl.disableVertexAttribArray(loc);
 }
 spray(v,k,g,t){
  const lamps=harborLights(g.r,g,t,v.eye,this.playerPose,this.localLights),mist=airSprites(g,t,v),drops=sprayFleet(g,v.eye,t);
  const needed=(drops.length+lamps.length+mist.length)*9;if(!needed)return;
  if(this.particles.length<needed)this.particles=new Float32Array(needed+180);
  const gl=this.gl,{a,u,p}=this.drops,data=this.particles;
  let i=0;
  for(const d of drops){
   const u=d.age/d.life;
   data[i++]=d.x;data[i++]=d.y;data[i++]=d.z;
   data[i++]=d.mist?d.r*(.79+2.15*u):d.r;
   data[i++]=d.mist?.49*smooth01(u/.15)*(1-u)**1.32:.88*sat((d.life-d.age)*5.3);
   data[i++]=d.mist?d.phase+2:d.phase;
   data[i++]=d.vx;data[i++]=d.vy;data[i++]=d.vz;
  }
  for(const [index,list] of [mist,lamps].entries())for(const [x,y,z,r,opacity,c,crystal] of list){data[i++]=x;data[i++]=y;data[i++]=z;data[i++]=r;data[i++]=opacity;data[i++]=index?-1:crystal===3?-4:crystal?-3:-2;data[i++]=c[0];data[i++]=c[1];data[i++]=c[2];}
  gl.useProgram(p);this.viewport(u,v);gl.uniform1f(u.pixelHeight,this.canvas.height);gl.uniform3fv(u.foam,k[9]);gl.uniform3fv(u.sun,k[2]);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.particleBuffer);gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,i),gl.DYNAMIC_DRAW);
  for(const loc of [a.dropData,a.look,a.motion])gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(a.dropData,4,gl.FLOAT,false,36,0);gl.vertexAttribPointer(a.look,2,gl.FLOAT,false,36,16);gl.vertexAttribPointer(a.motion,3,gl.FLOAT,false,36,24);
  const alphaCount=drops.length+mist.length;gl.enable(gl.BLEND);gl.depthMask(false);if(alphaCount)gl.drawArrays(gl.POINTS,0,alphaCount);
  if(lamps.length){gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.drawArrays(gl.POINTS,alphaCount,lamps.length);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}
  gl.depthMask(true);for(const loc of [a.dropData,a.look,a.motion])gl.disableVertexAttribArray(loc);
 }
 draw(v,k,r,g,b,ghost,t,menu){
  k=eveningPalette(k,r.id);
  syncBarriers(this.barriers,menu?null:g.meet?.roadState,this.gl,this.land);
  const gl=this.gl,W=this.canvas.width,H=this.canvas.height,mirror=this.reflection,level=this.graphics?.reflection??1;
  const scale=r.landOnly?1/Math.max(W,H):Math.min([.32,.62,.88][level],[560,1024,1728][level]/W,[336,640,972][level]/H);
  // Whirlpool sites are spaced beyond two near-field diameters. Reflections,
  // solid geometry and the water pass all sample the same visible site.
  this.whirl=nearbyWhirl(v.eye[0],v.eye[2],t,r.id,155);
  this.traffic=otherVehicles(g,t,v);
  for(const car of this.traffic)car.meshId=renderSlot(this.fleet,car.id,car.slot);
  this.localLights=roadLights(r,g,b,t,v,menu,this.traffic);
  let index=0;
  for(const lamp of this.localLights.near){
   this.lightBuffer[index++]=lamp.x;this.lightBuffer[index++]=lamp.y;
   this.lightBuffer[index++]=lamp.z;this.lightBuffer[index++]=lamp.w;
  }
  projectHeadlights(this);
  prepareClouds(this,v,r,t,W,H);
  this.sizeTarget(mirror,Math.max(1,Math.round(W*scale)),Math.max(1,Math.round(H*scale)));
  const tr=transformBoat(b,t,menu,r.id);this.playerModel=renderSlot(this.fleet,g.vehicle,g.slot);this.playerPose=b;this.playerAlpha=recoveryOpacity(g,t,g.reduced);this.prepareBuoys(g,t);
  for(const car of this.traffic)car.opacity=car.blink*rivalOpacity(v,b,car.tr);
  if(mirror.ok&&!r.landOnly){
   const flip=p=>[p[0],-p[1],p[2]],ref={...v,eye:flip(v.eye),f:flip(v.f),rt:flip(v.rt),u:flip(v.u)};
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.frame);gl.viewport(0,0,mirror.w,mirror.h);
   gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);this.geometry(ref,k,r,t,tr,null,0,true);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  const sky=this.bg;gl.useProgram(sky.p);gl.uniform1f(sky.u.dryLand,pineWeather(r)?2:r.landOnly?1:0);this.viewport(sky.u,v);this.lighting(sky.u,k,r.id,t);
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,this.dome);gl.uniform1i(sky.u.skyDome,7);
  for(const [n,i] of [['sky',0],['water',7],['deep',8],['foam',9]])gl.uniform3fv(sky.u[n],k[i]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mirror.texture);gl.uniform1i(sky.u.reflections,0);gl.uniform1f(sky.u.hasReflection,mirror.ok?1:0);
  const clearance=Math.max(0,b.y-waterHeight(b.x,b.z,t,r.id));
  gl.uniform4f(sky.u.boatContact,b.x,b.z,motionHeading(b),clearance);
  gl.uniform4f(sky.u.bowLoad,g.model.width,g.model.length,menu||r.landOnly?0:bowHead(b,g.model),clamp((b.slip||0)*2,-1,1));
  {const sp=Math.hypot(b.vx||0,b.vz||0),dt=Math.min(.1,Math.max(0,t-(this.flowClock??t)));this.flowClock=t;this.flowTravel=((this.flowTravel||0)+sp*dt)%4096;
   const wet=menu||r.landOnly?0:sat(1-clearance/1.5)*sat(1-(b.land||0));gl.uniform4f(sky.u.boatFlow,b.vx||0,b.vz||0,sat((sp-2)/30)*wet,this.flowTravel);}
  const trail=this.wakePath,history=g.wake,head=wakeSample(b,t);
  let last=history.length-1,maxStrength=0;
  if(last>=0&&history[last].t>t)last--;
  for(let i=0;i<7;i++){
   const s=i&&last>=0?history[Math.max(0,last-i*10+1)]:head,age=Math.max(0,t-s.t);
   const yaw=motionHeading(s);trail[i*4]=s.x-Math.sin(yaw)*1.83;trail[i*4+1]=s.z+Math.cos(yaw)*1.83;
   trail[i*4+2]=age;trail[i*4+3]=s.wet*sat((s.speed-3)/23);
   maxStrength=Math.max(maxStrength,trail[i*4+3]);
  }
  if(menu||last<0||maxStrength<.01)trail[2]=-1;
  gl.uniform4fv(sky.u['wakePath[0]'],trail);
  const count=menu||r.landOnly?0:packPassingWaves(this.traffic,v.eye,this.wakeOrigins,this.wakeTravel);
  gl.uniform1i(sky.u.wakeCount,count);
  if(count){
   gl.uniform4fv(sky.u['wakeOrigins[0]'],this.wakeOrigins);
   gl.uniform4fv(sky.u['wakeTravel[0]'],this.wakeTravel);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,this.full);gl.enableVertexAttribArray(sky.a.position);gl.vertexAttribPointer(sky.a.position,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(sky.a.position);
  const wake=wakeMesh(g,b,k,t,menu,v.eye);gl.bindBuffer(gl.ARRAY_BUFFER,this.fx);
  if(!this.fxBytes||wake.data.byteLength>this.fxBytes){this.fxBytes=wake.data.buffer.byteLength;gl.bufferData(gl.ARRAY_BUFFER,this.fxBytes,gl.DYNAMIC_DRAW);}
  gl.bufferSubData(gl.ARRAY_BUFFER,0,wake.data);
  const gt=ghost&&Math.hypot(b.x-ghost.x,b.z-ghost.z)>2.7?transformBoat(ghost,t,false,r.id):null;
  this.geometry(v,k,r,t,tr,gt,wake,false);
  drawTireMarks(this,v,menu?null:tireView(g));
  this.spray(v,k,g,t);
 }
}
