function tirePipeline(gl){
 const vs=`precision highp float;
 attribute vec3 position,stamp;
 uniform vec3 eye,dir,side,up,origin;
 uniform vec2 lens;
 varying mediump vec4 ink;
 varying mediump float ground;
 void main(){
  vec3 d=position/512.+origin-eye;
  float z=dot(d,dir);
  gl_Position=vec4(dot(d,side)/lens.x,dot(d,up)/lens.y,z*1.000032-.2200035,z);
  ground=floor(stamp.z/2048.);
  ink=vec4(stamp.x,stamp.y/512.,(stamp.z-ground*2048.)/1792.,z);
 }`;
 const fs=`precision mediump float;
 varying mediump vec4 ink;
 varying mediump float ground;
 void main(){
  float x=ink.x,u=abs(x),t=ink.y;
  float close=1.-smoothstep(10.,29.,ink.w);
  float tread=abs(fract(t*5.-u*.39)-.5);
  float shoulders=1.-smoothstep(.29,.43,tread);
  float ribs=smoothstep(.025,.079,abs(u-.35));
  float grit=sin(6.28318*(t*3.375+x*5.))+sin(6.28318*(x*2.-t*1.125));
  float loose=step(1.5,ground)*(1.-step(5.5,ground));
  float ice=step(.5,ground)*(1.-step(1.5,ground));
  float edge=1.-smoothstep(.66,1.,u+grit*.056);
  float lip=smoothstep(.52,.82,u)*(1.-smoothstep(.84,1.,u));
  float grip=1.-close*(.39*(1.-ribs)+.48*(1.-shoulders)*smoothstep(.31,.65,u));
  float alpha=(.70+.16*loose+.09*ice)*ink.z*edge*grip;
  alpha*=clamp(.94+.085*grit+.09*sin(6.28318*(t*.625+x*.22)),.48,1.);
  vec3 pigment=vec3(.074,.080,.092);
  if(ground>6.5)pigment=vec3(.066,.128,.16);
  else if(ground>5.5)pigment=vec3(.12,.10,.088);
  else if(ground>4.5)pigment=vec3(.26,.20,.15);
  else if(ground>3.5)pigment=vec3(.21,.21,.085);
  else if(ground>2.5)pigment=vec3(.47,.24,.098);
  else if(ground>1.5)pigment=vec3(.31,.52,.61);
  else if(ground>.5)pigment=vec3(.9,.97,.98);
  float bank=(loose+.58*ice)*lip*close;
  pigment=mix(pigment,vec3(.99,.95,.80),bank*(.54+.36*x));
  alpha+=bank*.48*ink.z;
  gl_FragColor=vec4(pigment,alpha*(1.-smoothstep(60.,96.,ink.w)));
 }`;
 const p=program(gl,vs,fs),a={},u={};
 for(const attr of ['position','stamp'])a[attr]=gl.getAttribLocation(p,attr);
 for(const name of ['eye','dir','side','up','origin','lens'])u[name]=gl.getUniformLocation(p,name);
 const indices=gl.createBuffer(),order=new Uint16Array(6*4096);
 for(let i=0,j=0;i<order.length;i+=6,j+=4){
  order[i]=j;order[i+1]=j+1;order[i+2]=j+2;order[i+3]=j+1;order[i+4]=j+3;order[i+5]=j+2;
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
 return {p,u,a,indices,cache:new Map(),frame:0};
}
function drawTireMarks(renderer,v,store){
 const gl=renderer.gl;
 const pass=renderer.tires;
 if(!store?.count&&!store?.tip?.used&&!pass.owner)return;
 const {p,u,a,cache}=pass;
 pass.frame++;
 if(pass.owner!==store?.heads){
  for(const entry of cache.values())gl.deleteBuffer(entry.buffer);
  cache.clear();pass.owner=store?.heads;
 }
 if(store?.count||store?.tip?.used){
  gl.useProgram(p);renderer.viewport(u,v);gl.depthMask(false);gl.enable(gl.BLEND);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,pass.indices);
  gl.enableVertexAttribArray(a.position);gl.enableVertexAttribArray(a.stamp);
  visibleTireTiles(store,v,96,(tile,count)=>{
   let entry=cache.get(tile);
   if(!entry){entry={buffer:gl.createBuffer(),bytes:0};cache.set(tile,entry);}
   entry.frame=pass.frame;
   gl.bindBuffer(gl.ARRAY_BUFFER,entry.buffer);
   if(entry.bytes<tile.data.byteLength){
    entry.bytes=tile.data.byteLength;entry.used=0;
    gl.bufferData(gl.ARRAY_BUFFER,entry.bytes,gl.DYNAMIC_DRAW);
   }
   if(tile===store.tip)entry.used=0;
   if(tile.used>entry.used){
    const first=entry.used*markWords;
    gl.bufferSubData(gl.ARRAY_BUFFER,first*2,tile.data.subarray(first,tile.used*markWords));
    entry.used=tile.used;
   }
   gl.uniform3f(u.origin,tile.x,tile.y,tile.z);
   for(let i=0;i<count;i+=4096){
    const offset=i*markWords*2;
    gl.vertexAttribPointer(a.position,3,gl.SHORT,false,12,offset);
    gl.vertexAttribPointer(a.stamp,3,gl.SHORT,false,12,offset+6);
    gl.drawElements(gl.TRIANGLES,Math.min(count-i,4096)*6,gl.UNSIGNED_SHORT,0);
   }
  });
  gl.disableVertexAttribArray(a.position);gl.disableVertexAttribArray(a.stamp);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
  gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthMask(true);
 }
 // Only video-memory copies expire. A return trip streams the original
 // marks from the meeting again, even hours later.
 for(const [tile,entry] of cache)if(!store||pass.frame-entry.frame>30){
  gl.deleteBuffer(entry.buffer);cache.delete(tile);
 }
}
const softTreadColors=[0x151619,0xe4f8ff,0x507f92,0x7e4724,0x383819,0x4c362b,0x201d1b,0x152d39].map(n=>col(n));
function softTireMarks(faces,v,store){
 visibleTireTiles(store,v,55,(tile,count)=>{
  const d=tile.data;
  for(let j=0;j<count*markWords;j+=markWords){
   const x=tile.x-v.eye[0]+d[j]/markScale,y=tile.y-v.eye[1]+d[j+1]/markScale,z=tile.z-v.eye[2]+d[j+2]/markScale;
   const depth=x*v.f[0]+y*v.f[1]+z*v.f[2];
   if(depth< -8||depth>55||Math.abs(x*v.rt[0]+y*v.rt[1]+z*v.rt[2])>Math.max(0,depth)*v.tx+9)continue;
   const kind=d[j+5]>>11,tint=softTreadColors[kind],ink=((d[j+5]&2047)+(d[j+17]&2047))/3584;
   const alpha=ink*.61*smooth01((55-depth)/23);
   if(alpha<.02)continue;
   const points=[];
   for(const k of [0,6,18,12]){
    const p=project(v,[tile.x+d[j+k]/markScale,tile.y+d[j+k+1]/markScale,tile.z+d[j+k+2]/markScale]);
    if(p.z<.13)break;
    points.push([p.x,p.y,1/p.z]);
   }
   if(points.length!==4)continue;
   if(count<800&&depth<14){
    const across=(a,b,u)=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)];
    const line=u=>[across(points[0],points[1],u),across(points[3],points[2],u)];
    const band=(l,r,c,a)=>faces.push([depth,[l[0],r[0],r[1],l[1]],packedColor(c,a)]);
    band(line(0),line(.29),tint,alpha*.76);
    band(line(.34),line(.66),tint,alpha);
    band(line(.71),line(1),tint,alpha*.76);
    if(kind>=1&&kind<=5)band(line(.87),line(1),[.96,.91,.78],alpha*.57);
   }else faces.push([depth,points,packedColor(tint,alpha)]);
  }
 });
}
