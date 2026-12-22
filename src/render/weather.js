// A periodic 3D field packed as 8 x 8 slices. The one-texel apron means
// bilinear filtering stays continuous at both seams, even in WebGL 1.
// R is the main cellular profile, G the small curls, B a broad updraft
// and A the erosion. Build once per context, never per frame or per race.
function vapourField(){
 const rand=rng(45179),N=64,S=N+2,W=S*8;
 const bytes=new Uint8Array(W*W*4);
 function lattice(n,cellular){
  const size=n+2,stride=cellular?3:1;
  const values=Float32Array.from({length:n*n*n*stride},rand);
  const grid=new Float32Array(size*size*size*stride);
  for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const k=((z*size+y)*size+x)*stride;
   const j=((z%n*n+y%n)*n+x%n)*stride;
   for(let c=0;c<stride;c++)grid[k+c]=values[j+c];
  }
  if(cellular)return (x,y,z)=>{
   const a=x*n,b=y*n,c=z*n,ix=a|0,iy=b|0,iz=c|0;
   const u=a-ix+1,v=b-iy+1,w=c-iz+1;
   let best=2;
   for(let l=0;l<3;l++)for(let m=0;m<3;m++){
    let j=(((iz+l)*size+iy+m)*size+ix)*3;
    for(let h=0;h<3;h++,j+=3){
     const dx=u-h-grid[j],dy=v-m-grid[j+1],dz=w-l-grid[j+2];
     best=Math.min(best,dx*dx+dy*dy+dz*dz);
    }
   }
   return sat(1-Math.sqrt(best)*.89);
  };
  const plane=size*size;
  return (x,y,z)=>{
   const a=x*n,b=y*n,c=z*n,ix=a|0,iy=b|0,iz=c|0;
   const u=smooth01(a-ix),v=smooth01(b-iy),w=smooth01(c-iz);
   const i=(iz*size+iy)*size+ix,j=i+plane;
   return lerp(lerp(lerp(grid[i],grid[i+1],u),lerp(grid[i+size],grid[i+size+1],u),v),
               lerp(lerp(grid[j],grid[j+1],u),lerp(grid[j+size],grid[j+size+1],u),v),w);
  };
 }
 const cloud=lattice(6,true),curl=lattice(13,true),flow=lattice(4,false),grain=lattice(25,false);
 for(let z=0;z<N;z++)for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const u=((x+63)&63)/N,v=((y+63)&63)/N,w=z/N;
  const i=4*((z>>3)*S*W+(z&7)*S+y*W+x);
  bytes[i]=255*cloud(u,v,w);bytes[i+1]=255*curl(u,v,w);
  bytes[i+2]=255*flow(u,v,w);bytes[i+3]=255*grain(u,v,w);
 }
 return {bytes,width:W};
}
function fieldTexture(gl){
 const tex=gl.createTexture(),{bytes,width}=vapourField();
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,width,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
 return tex;
}
const BANK_FS=`precision highp float;
varying vec2 uv;
uniform vec3 eye,dir,side,up,lightDir;
uniform vec2 lens;
uniform float time,march;
uniform sampler2D field;
uniform vec4 origin[${pineClouds.length}];
uniform vec3 radii[${pineClouds.length}];
vec4 volume(vec3 p){
 vec3 q=fract(p.xzy)*64.;
 vec2 slices=mod(floor(q.zz)+vec2(0.,1.),64.);
 vec2 st=(q.xy+1.5)/528.;
 vec4 tile=vec4(mod(slices,8.),floor(slices*.125))*.125;
 return mix(texture2D(field,st+tile.xz),texture2D(field,st+tile.yw),fract(q.z));
}
// The central mist hugs the road. Away from the core, rising turrets
// reach into the sun and break into a thinner apron over the river.
float shape(vec3 w,vec4 n){
 w.xz*=1.42;
 w.y=1.87*w.y-.12-(n.b-.49)*1.19;
 return .85-dot(w,w)+1.44*(n.r-.50)+.69*(n.g-.53)+.39*(n.a-.5)+.54*(n.b-.5);
}
void main(){
 vec3 ray=dir+side*uv.x*lens.x+up*uv.y*lens.y;
 float slope=length(ray),glow=pow(max(dot(ray/slope,lightDir),0.),6.);
 vec3 wind=vec3(-3.2,-.25,1.15)*time;
 vec3 scale=vec3(.0046,.0063,.0046);
 float trans=1.,scatter=0.;
 vec2 moment=vec2(0.);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 for(int i=0;i<${pineClouds.length};i++){
  if(origin[i].w<=0.||trans<.014)break;
  vec3 l=(eye-origin[i].xyz)*radii[i],d=ray*radii[i];
  float inv=1./dot(d,d),mid=-dot(l,d)*inv;
  vec3 closest=l+mid*d;
  float chord=1.-dot(closest,closest);
  if(chord<=0.)continue;
  float span=sqrt(inv*chord),front=max(8.,mid-span),back=mid+span;
  if(back-front<.05)continue;
  float strength=origin[i].w*slope*(.023+.015*abs(ray.y));
  float nearBank=1.-smoothstep(12.,145.,front);
  float start=front;
  for(int j=0;j<28;j++){
   if(float(j)>=march||trans<.014)break;
   float u=(float(j)+1.)/march;
   float end=mix(front,back,mix(u,u*u,.93*nearBank)),stride=end-start;
   float t=start+stride*(.5+.68*(fract(jitter+float(j)*.61803)-.5));start=end;
   vec3 w=l+t*d;
   vec3 pos=eye+t*ray;
   vec3 p=(pos+wind)*scale;
   vec4 n=volume(p);
   float raw=shape(w,n);
   float core=1.-2.8*dot(w,w);
   if(max(raw+.26,core)<0.)continue;
   vec4 detail=volume(p.zxy*4.19+vec3(.03,.09,.007*time));
   raw+=dot(detail-.5,vec4(.33,.19,.25,.11));
   float body=smoothstep(-.07,.72,raw);
   float density=mix(body,.64+.36*body,smoothstep(.02,.84,core)*.71);
   if(density<.002)continue;
   // Sample the optical path back towards the sun. Warm highlights
   // survive at the crest, even when the body below is in shadow.
   vec3 shift=lightDir*9.5;
   float cover=shape(w+radii[i]*shift,volume(p+scale*shift));
   float sunlit=exp(-1.8*max(0.,cover));
   float edge=clamp((raw-cover)*.62,-.32,.34);
   float light=clamp(.31+.34*w.y+.36*sunlit+edge+.12*(detail.b-.5)+glow*.21,0.,1.);
   float mass=strength*density*stride*(.56+.64*n.r);
   float a=trans*(1.-exp(-mass));
   trans-=a;
   scatter+=a*light;
   // Two depth moments in square-root space retain precision at the
   // driver's end of a long ray. Geometry receives only the front part.
   float z=sqrt(t/4900.);
   moment+=a*vec2(z,z*z);
  }
 }
 float alpha=1.-trans;
 moment/=max(.00001,alpha);
 float deviation=sqrt(max(0.,moment.y-moment.x*moment.x));
 gl_FragColor=vec4(alpha,moment.x*alpha,min(1.,deviation*6.)*alpha,scatter);
}`;
const CLOUD_GLSL=`
uniform sampler2D cloudMap;
uniform highp vec2 cloudPixel;
uniform highp vec3 weather;
vec3 scatterCloud(vec3 base,float distance){
 if(weather.z<.005||distance<8.)return base;
 highp vec2 st=gl_FragCoord.xy*weather.xy;
 highp vec4 v=texture2D(cloudMap,st);
 if(v.r<.002)return base;
 highp vec2 d=cloudPixel*vec2(.72,.51);
 v=v*.36+.16*(texture2D(cloudMap,st+d)+texture2D(cloudMap,st-d)+
    texture2D(cloudMap,st+vec2(d.x,-d.y))+texture2D(cloudMap,st-vec2(d.x,-d.y)));
 highp vec3 column=v.gba/max(v.r,.004);
 highp float centre=column.x;
 highp float span=max(.006,.30*column.y);
 float cover=smoothstep(max(.0404,centre-span),centre+span,sqrt(distance/4900.));
 float lit=clamp(column.z,0.,1.);
 vec3 colour=mix(vec3(.40,.525,.69),vec3(.86,.90,.939),smoothstep(.015,.705,lit));
 colour=mix(colour,vec3(1.,.968,.871),smoothstep(.54,.99,lit));
 return mix(base,colour,cover*v.r*weather.z);
}
`;

function prepareClouds(gpu,v,r,t,W,H){
 const gl=gpu.gl;
 gpu.mistScale=pineWeather(r)?0:-1;
 if(gpu.mistScale<0||v.overview)return;
 // A high free camera thins atmospheric haze, but the cloud deck below
 // the road must stay visible. The overhead course diagram stays clear.
 const alpha=Math.max(.84,v.airDensity??1);
 if(!gpu.cloudTarget){
  gpu.banks=gpu.makeBanks();
  gpu.cloudField=fieldTexture(gl);
  gpu.cloudTarget=gpu.target(gl.LINEAR);
  gpu.cloudCentres=new Float32Array(pineClouds.length*4);
  gpu.cloudRadii=new Float32Array(pineClouds.length*3);
 }
 const bank=gpu.cloudTarget,p=gpu.banks,centres=gpu.cloudCentres;
 // Project the thin banks onto the camera axes before the pixel pass.
 // Only submit visible ellipsoids. The density slot marks the end.
 let count=0;
 const distance=a=>Math.hypot(a[0]-v.eye[0],a[1]-v.eye[1],a[2]-v.eye[2]);
 for(const a of pineClouds.slice().sort((a,b)=>distance(a)-distance(b))){
  const x=cloudEast(a,t),y=cloudBase(a,t),z=cloudSouth(a,t);
  const dx=x-v.eye[0],dy=y-v.eye[1],dz=z-v.eye[2];
  const dot=n=>dx*n[0]+dy*n[1]+dz*n[2];
  const extent=n=>Math.hypot(n[0]*a[3],n[1]*a[4]*1.78,n[2]*a[5])/.65;
  const far=dot(v.f)+extent(v.f);
  if(far<9||Math.abs(dot(v.rt))>far*v.tx+extent(v.rt)||Math.abs(dot(v.u))>far*v.ty+extent(v.u))continue;
  const j=count*4,k=count*3;
  centres[j]=x;centres[j+1]=y;centres[j+2]=z;centres[j+3]=a[6];
  for(let axis=0;axis<3;axis++)gpu.cloudRadii[k+axis]=(axis===1?.55:.71)/a[3+axis];
  count++;
 }
 if(!count)return;
 if(count<pineClouds.length)centres[count*4+3]=0;
 const level=gpu.graphics?.clouds??1;
 const fraction=Math.min([.23,.32,.48][level],[288,480,812][level]/W,[188,304,482][level]/H);
 const w=Math.max(1,Math.round(W*fraction)),h=Math.max(1,Math.round(H*fraction));
 gpu.sizeTarget(bank,w,h);
 if(!bank.ok)return;
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,bank.frame);
 gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 gl.useProgram(p.p);gpu.viewport(p.u,v);
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,gpu.cloudField);
 gl.uniform1i(p.u.field,3);gl.uniform1f(p.u.march,[12,19,28][level]);gl.uniform3fv(p.u.lightDir,gpu.light);
 gl.uniform1f(p.u.time,t);gl.uniform4fv(p.u['origin[0]'],centres);gl.uniform3fv(p.u['radii[0]'],gpu.cloudRadii);
 const attr=p.a.position;
 gl.bindBuffer(gl.ARRAY_BUFFER,gpu.full);gl.enableVertexAttribArray(attr);
 gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.disableVertexAttribArray(attr);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gpu.mistScale=Math.min(1,alpha)*.965;
}
function bindClouds(gpu,u){
 const gl=gpu.gl;
 gl.uniform3f(u.weather,1/gpu.canvas.width,1/gpu.canvas.height,gpu.mistScale);
 gl.activeTexture(gl.TEXTURE2);
 gl.bindTexture(gl.TEXTURE_2D,gpu.cloudTarget?.texture??gpu.shadow.texture);
 gl.uniform1i(u.cloudMap,2);
 if(gpu.cloudTarget)gl.uniform2f(u.cloudPixel,1/gpu.cloudTarget.w,1/gpu.cloudTarget.h);
}

// Software mode uses billboards clipped by the existing depth buffer plus
// the same analytic density at the eye as the drivers' perception model.
function softClouds(out,v,t){
 if(!v.pine||v.overview)return;
 for(const a of pineClouds){
  const x=cloudEast(a,t),y=cloudBase(a,t),z=cloudSouth(a,t);
  const d=(x-v.eye[0])*v.f[0]+(y-v.eye[1])*v.f[1]+(z-v.eye[2])*v.f[2];
  if(d< -Math.max(a[3],a[5])||d>2100)continue;
  for(let i=0;i<23;i++){
   const angle=2.4*i+a[7]+.012*t,offset=Math.sqrt((i+.5)/23);
   const px=x+a[3]*offset*Math.sin(angle),pz=z+a[5]*offset*Math.cos(angle);
   const roll=Math.sin(3*i+t*.17),py=y+a[4]*.30*roll;
   const l=(px-v.eye[0])*v.f[0]+(py-v.eye[1])*v.f[1]+(pz-v.eye[2])*v.f[2];
   if(l<54)continue;
   const opacity=a[6]*(1.04-.57*offset)*smooth01((l-54)/120)*Math.max(.84,v.airDensity??1);
   out.push([px,py,pz,a[4]*1.69,opacity,[.85+.12*roll,.91+.07*roll,.96],4]);
  }
 }
}

// The smoke expands to the affected radius before it disperses. Frayed
// sunlit wisps turn in the wake while the denser core stays near the path.
function smokePuffs(out,c,v){
 const dx=c.x-v.eye[0],dy=c.y-v.eye[1],dz=c.z-v.eye[2];
 const depth=dx*v.f[0]+dy*v.f[1]+dz*v.f[2];
 if(depth< -12||depth>203||Math.abs(dx*v.rt[0]+dy*v.rt[1]+dz*v.rt[2])>depth*v.tx+15)return;
 const age=c.age,fade=smooth01(age/.18)*smooth01((5.2-age)/1.3)*(1-smooth01((depth-142)/61));
 const width=4+age*.76,count=depth>93?10:17;
 for(let i=0;i<count;i++){
  const phase=i*2.40+c.owner*.87+c.z*.064;
  const angle=phase+age*(.36+.13*Math.cos(i*13)),rim=(i+.5)/count;
  const arm=.81*width*Math.sqrt(rim),lift=.57+.26*Math.sin(phase*4+age*2.2);
  const x=c.x+Math.sin(angle)*arm+age*.27,y=c.y-.74+lift*(2.25+age*.52)+rim*.34,z=c.z+Math.cos(angle)*arm;
  const radius=width*(.53-.14*rim)*(.93+.15*Math.sin(phase*2.3));
  const light=.13*lift+.09*rim+.028*Math.cos(i*4.6+age);
  const alpha=fade*(.85-.41*rim);
  out.push([x,y,z,radius,alpha,[.154+light,.213+light,.247+light],3]);
 }
}
// Distant clouds live on a curved sky layer. Bake their multiscale
// erosion once, and sample mip levels across the receding horizon.
function skyTexture(gl){
 const random=rng(279511),n=512,pixels=new Uint8Array(n*n*4);
 const fields=[4,8,16,32,64,128,256].map(side=>{
  const mask=side-1,noise=Float32Array.from({length:side*side},random);
  return (u,v)=>{
   const x=u*side,y=v*side,i=Math.floor(x),j=Math.floor(y);
   const a=i&mask,b=i+1&mask,c=(j&mask)*side,d=(j+1&mask)*side;
   const h=smooth01(x-i);
   return lerp(lerp(noise[c+a],noise[c+b],h),lerp(noise[d+a],noise[d+b],h),smooth01(y-j));
  };
 });
 const [large,rise,a,b,c,d,e]=fields;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n,v=y/n,i=(y*n+x)*4;
  const shear=.047*(rise(u,v)-.5)+.025*(b(u,v)-.5);
  const s=u+shear,t=v+shear*.66;
  const core=.47*large(s,t)+.24*rise(s,t)+.14*a(s,t)+.083*b(s,t);
  const edge=.47*c(s,t)+.33*d(s,t)+.20*e(s,t);
  pixels[i]=255*(core+.067*edge);
  pixels[i+1]=255*(.54*rise(t,s)+.26*a(t,s)+.2*edge);
  pixels[i+2]=255*edge;pixels[i+3]=255;
 }
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 gl.generateMipmap(gl.TEXTURE_2D);
 return texture;
}

