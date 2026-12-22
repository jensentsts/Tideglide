// Keep the original daytime palettes and the two distinct night skies.
function eveningPalette(k,id){
 if(!NIGHT(id))return k;
 const p=k.slice(),port=id===2;
 p[0]=col(port?0x091738:0x1c163e);
 p[1]=col(port?0x486386:0x805e7e);
 p[2]=col(port?0xc5eaff:0xffd6a8);
 p[7]=tone(k[7],.69);p[8]=tone(k[8],.71);p[9]=tone(k[9],.84);
 return p;
}
const pointLimit=10;
// The source position is also the centre of the diffuser. Reuse the
// existing recessed lamps in the mountain bores.
function fixtureMeshes(r){
 const batches=new Map(),dark=col(0x20333f),steel=col(0x566773);
 for(const site of lightPlan(r).sites){
  const {kind,d,height:h,warm,sign,at,circuit}=site;
  if(kind==='granite'||kind==='bore')continue;
  const cell=Math.floor(site.x/104)*65536+Math.floor(site.z/104);
  if(!batches.has(cell))batches.set(cell,new Mesh());
  const m=batches.get(cell),post=site.post;
  const span=(a,b,r,c,s=5)=>tube(m,a,b,r,r,c,s);
  const lens=warm?col(0xffdf9b):col(0xadfaff);
  if(site.bridge||site.bracket)span(at(post-sign*(site.bridge?1:1.69),-.37),at(post,-.37),.25,dark);
  const start=m.data.length;
  if(kind==='ice'){
   span(at(d,(site.foot||0)-.66),at(d,1.59),.15,dark);
   span(at(d,1.41),at(d,1.68),.24,steel);
   span(at(d,2.84),at(d,3.02),.22,dark);
   const begin=m.data.length;
   span(at(d,1.68),at(d,2.84),.16,lens);
   lightBand(m,begin,8+circuit);
  }else{
   if(kind==='gallery')span(at(d,h+.15),at(d,9.35),.085,steel);
   else{
    span(at(post,(site.foot||0)-.68),at(post,.83),.22,dark);
    span(at(post,.65),at(post,h-.43),.107,steel);
    span(at(post,h-.43),at(d,h+.24),.116,steel);
    span(at(post,.52),at(post,.73),.225,warm?GOLD:MINT);
   }
   span(at(d,h+.19,-.89),at(d,h+.19,.89),.247,dark);
   const begin=m.data.length;
   span(at(d,h,-.76),at(d,h,.76),.176,lens);
   lightBand(m,begin,circuit<0?12:8+circuit);
  }
  breakableSpan(m,start,site);
 }
 return Array.from(batches.values(),m=>m.seal());
}
function carBeam(b,level){
 const front=[b.x,b.z,Math.sin(b.yaw),-Math.cos(b.yaw)];
 const pitch=b.land>.5&&!b.flight?(b.floorX||0)*front[2]+(b.floorZ||0)*front[3]:Math.tan(clamp(b.pitch||0,-.85,.85));
 const profile=[(b.y||0)+.53,pitch,b.tumbling?0:level,b.brake||0];
 return {front,profile};
}
function roadLights(r,g,b,t,v,menu,traffic=[]){
 const cover=menu?null:passLighting(r,g,b),night=NIGHT(r.id);
 const {sites,keys}=lightPlan(r),power=[1,1,1,1],halos=[],near=[];
 for(let i=0;i<keys.length;i++)power[i]=menu?1:circuitPower(g.meet,keys[i]);
 const eye=v.eye;
 const source=(x,y,z,warm,strength,radius,alpha,color)=>{
  const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],d2=dx*dx+dy*dy+dz*dz;
  if(d2>165*165||strength<=0)return;
  const ahead=dx*v.f[0]+dy*v.f[1]+dz*v.f[2];
  if(ahead>0)halos.push([x,y,z,radius,alpha*strength*(1-smooth01((d2-8100)/19125)),color]);
  if(ahead< -14||d2>100*100)return;
  const weight=strength*(1-smooth01((d2-52*52)/(10000-52*52)));
  near.push({x,y,z,w:warm?-weight:weight,score:d2+Math.max(0,10-ahead)*28});
 };
 for(const p of sites){
  if(Math.abs(p.x-eye[0])>165||Math.abs(p.z-eye[2])>165)continue;
  if(!menu&&p.propKey&&g.meet?.roadState?.changed.get(p.propKey)?.broken)continue;
  const electric=p.circuit<0?1:power[p.circuit];
  const strength=p.kind==='gallery'?.84:p.kind==='ice'?.82:p.circuit<0?1.36:1;
  source(p.x,p.y-.28,p.z,p.warm,electric*strength,2.65,.52,p.warm?[1,.72,.33]:[.44,.94,1]);
 }
 if(night){
  for(const o of r.world.floats)if(o.style>=2&&(o.x-eye[0])**2+(o.z-eye[2])**2<165**2){
   const [x,y,z,lean]=buoyPose(o,g,t),warm=o.style%2===0;
   source(x+lean*1.49,y+1.54,z,warm,.59+.14*Math.cos(t*2.1+o.id*.37),1.7,1,warm?RED:MINT);
  }
  for(const stand of r.world.venues||[])if(stand.role!=='judge'){
   for(const u of standLights(stand.a)){
    const [x,y,z]=stand.p(u,-4.42,6.76);
    source(x,y,z,false,.74,1.75,.57,MINT);
   }
  }
  const stripe=r.at(0);
  for(const sign of [-1,1])source(stripe.x-stripe.fz*stripe.w*sign,Math.max(0,stripe.h+stripe.bank*stripe.w*sign)+6.42,stripe.z+stripe.fx*stripe.w*sign,sign<0,1.24,2,.72,sign<0?GOLD:MINT);
 }
 // Feather the cut at the first omitted source to avoid a moving seam
 // on tight bends where many luminaires compete for the last few slots.
 near.sort((a,b)=>a.score-b.score);
 if(near.length>pointLimit){
  const limit=near[pointLimit].score;
  near.length=pointLimit;
  for(const p of near)p.w*=smooth01((limit-p.score)/Math.max(20,limit*.42));
 }
 const others=[];
 if(!menu&&(night||keys.length))for(const car of traffic){
  const level=night?1:car.cover?.shade||0;
  if(!level||car.pose.tumbling)continue;
  const p=car.pose,dist=(p.x-eye[0])**2+(p.z-eye[2])**2+(p.y-eye[1])**2;
  if(dist<65**2)others.push({p,dist,level:level*car.blink});
 }
 others.sort((a,b)=>a.dist-b.dist);
 const rivals=[];
 for(const {p,dist,level} of others.slice(0,2)){
  const fade=1-smooth01((dist-25**2)/(65**2-25**2));
  const {front,profile}=carBeam(p,.59*level*fade);
  rivals.push(...front,...profile);
 }
 return {night,cover,near,power,halos,rivals,...carBeam(b,menu?0:night?1:cover?.shade||0)};
}

// A second view from between the headlights resolves walls, pillars and
// foliage against the beam. The sun's static projection is much too
// coarse for this test or for the length of a tunnel.
function beamProjection(l){
 const [x,z,fx,fz]=l.front,[h,pitch]=l.profile;
 const f=unit([fx,pitch,fz]),rt=[-fz,0,fx],u=cross(rt,f);
 const eye=[x+1.03*fx,h+pitch,z+1.03*fz],tx=.70,ty=.48;
 const near=.88,far=60;
 const a=(far+near)/(far-near),b=-2*far*near/(far-near);
 const matrix=new Float32Array(16);
 for(let i=0;i<3;i++){
  matrix[4*i]=rt[i]/tx;matrix[4*i+1]=u[i]/ty;
  matrix[4*i+2]=f[i]*a;matrix[4*i+3]=f[i];
 }
 matrix[12]=-dot3(rt,eye)/tx;matrix[13]=-dot3(u,eye)/ty;
 matrix[14]=-dot3(f,eye)*a+b;matrix[15]=-dot3(f,eye);
 return {eye,f,rt,u,tx,ty,matrix};
}
function projectHeadlights(gpu){
 const gl=gpu.gl,settings=gpu.graphics?.shadows??1,lights=gpu.localLights;
 gpu.beamView=null;
 if(!settings||lights.profile[2]<.02)return;
 const view=beamProjection(lights),dim=settings>1?768:384;
 const target=gpu.beamDepth??=gpu.target(gl.NEAREST);
 gpu.sizeTarget(target,dim,dim);if(!target.ok)return;
 gpu.beamView=view;
 const p=gpu.depth;
 gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame);gl.viewport(0,0,dim,dim);
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
 gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.shadowVP,false,view.matrix);
 gl.bindBuffer(gl.ARRAY_BUFFER,gpu.land);
 for(const [id,offset] of [[p.a.position,0],[p.a.normal,24]]){
  gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,STRIDE*4,offset);
 }
 gpu.landscape(view);
 gl.disableVertexAttribArray(p.a.position);gl.disableVertexAttribArray(p.a.normal);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
function bindHeadlights(gpu,u){
 const gl=gpu.gl,v=gpu.beamView;
 gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,v?gpu.beamDepth.texture:gpu.shadow.texture);
 gl.uniform1i(u.beamDepth,6);gl.uniform1f(u.beamPixel,v?1/gpu.beamDepth.w:0);
 if(v)gl.uniformMatrix4fv(u.beamVP,false,v.matrix);
 gl.uniform1f(u.sunPixel,1/gpu.shadow.w);
 const cover=gpu.localLights.cover;
 gl.uniform2f(u.passShade,cover?.shade||0,cover?.power??1);
}
