// Remove only the affected triangles. Never edit the cached circuits:
// a second race or a backward seek restores the original geometry.
function barrierIndex(parts,blocks=null,level=2){
 const spans=new Map();
 let offset=0,part=0;
 for(const mesh of parts){
  // The GPU can omit detail foliage before the patch, including in a
  // mixed town block. Keep the source coordinates intact for rewinds.
  if(blocks)offset=blocks[part++].first*STRIDE;
  const bands=level<2&&mesh.botany;let j=0,skip=0;
  if(mesh.railSpans)for(const span of mesh.railSpans){
   if(bands)while(j<bands.length&&bands[j]<span.begin){
    if((bands[j+1]>>4)>level)skip+=6*STRIDE;
    j+=2;
   }
   spans.set(span.id,{...span,mesh,offset:offset-skip});
  }
  offset+=mesh.data.length;
 }
 return {spans,holes:new Set(),copies:new Map()};
}
// Permanent shadow maps are shared by all races. Leave loose objects
// out of the bake so a broken ice tooth never leaves a frozen silhouette.
function staticShadowCasters(index,gl,multi,start,end){
 const first=[],count=[];
 for(const s of index.spans.values()){
  if(!s.prop)continue;
  const from=(s.offset+s.begin)/STRIDE;
  if(from>start){first.push(start);count.push(from-start);}
  start=Math.max(start,(s.offset+s.end)/STRIDE);
 }
 if(start<end){first.push(start);count.push(end-start);}
 if(multi)multi.multiDrawArraysWEBGL(gl.TRIANGLES,new Int32Array(first),0,new Int32Array(count),0,first.length);
 else for(let i=0;i<first.length;i++)gl.drawArrays(gl.TRIANGLES,first[i],count[i]);
}
// Reconstruct just the damaged slice on a rewind. Terrain and emissive
// tags live in the GPU copy of the normal, not in the shared source mesh.
function restoreRoadPart({mesh,begin,end,prop}){
 const data=mesh.data.subarray(begin,end);
 if(!prop||!mesh.lightBands&&!mesh.alpine)return data;
 const copy=data.slice(),tags=faceLamps(mesh);
 const scale=(i,k)=>{for(let j=6;j<9;j++)copy[i-begin+j]*=k;};
 if(mesh.alpine)for(let k=0;k<mesh.alpine.length;k+=2){
  for(let i=Math.max(begin,mesh.alpine[k]);i<Math.min(end,mesh.alpine[k+1]);i+=STRIDE)scale(i,2);
 }
 if(tags)for(let i=begin;i<end;i+=STRIDE){
  const tag=tags[Math.floor(i/(3*STRIDE))];if(tag)scale(i,tag);
 }
 return copy;
}
function syncBarriers(index,state,gl,buffer){
 if(index.owner===state&&index.version===state?.version)return;
 index.owner=state;index.version=state?.version;
 const touch=new Set();
 const patch=(id,hide)=>{
  const span=index.spans.get(id);if(!span)return;
  const {mesh,begin,end,offset}=span;
  if(gl){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferSubData(gl.ARRAY_BUFFER,4*(offset+begin),hide?new Float32Array(end-begin):restoreRoadPart(span));
  }else touch.add(mesh);
 };
 for(const id of index.holes)if(!state?.changed.has(id)){patch(id,false);index.holes.delete(id);}
 if(state)for(const id of state.changed.keys())if(!index.holes.has(id)){patch(id,true);index.holes.add(id);}
 for(const mesh of touch){
  const hidden=mesh.railSpans.filter(s=>index.holes.has(s.id));
  if(!hidden.length){index.copies.delete(mesh);continue;}
  const data=mesh.data.slice();
  for(const s of hidden)data.fill(0,s.begin,s.end);
  index.copies.set(mesh,{...mesh,data});
 }
}

const panelShapes=new WeakMap();
function dentedBody(model,pose){
 if(!pose.dent)return model;
 const levels=pose.dent.map(v=>Math.round(v*10)),key=levels.join(',');
 if(!levels.some(Boolean))return model;
 let cache=panelShapes.get(model);
 if(!cache)panelShapes.set(model,cache=new Map());
 if(cache.has(key))return cache.get(key);
 const [front,rear,left,right,roof]=levels.map(v=>v/10);
 const data=model.data.slice(),body={data,bounds:model.bounds,wreck:true};
 for(let i=0;i<data.length;i+=STRIDE){
  const x=data[i],y=data[i+1],z=data[i+2];
  const end=(z<0?front:rear)*smooth01((Math.abs(z)-1.18)/1.80);
  const side=(x<0?left:right)*smooth01((Math.abs(x)-.52)/.94);
  const top=roof*smooth01((y-.2)/.88),crease=Math.sin(8*x+13*y+6*z);
  data[i]-=Math.sign(x)*side*(.46+crease*.1);
  data[i+1]+=(.07+.19*crease)*end-.18*side-top*(.46-.09*crease);
  data[i+2]-=Math.sign(z)*end*(.82-.12*crease);
  const wear=sat(Math.max(end,side,top)*(.99+.54*crease));
  for(let c=3;c<=5;c++)data[i+c]=lerp(data[i+c],.10+.02*(c-3),wear);
 }
 for(let i=0;i<data.length;i+=3*STRIDE){
  const p=j=>data.subarray(i+j*STRIDE,i+j*STRIDE+3);
  const n=unit(cross(sub(p(1),p(0)),sub(p(2),p(0))));
  for(let j=0;j<3;j++)data.set(n,i+j*STRIDE+6);
 }
 if(cache.size>=12)cache.delete(cache.keys().next().value);
 cache.set(key,body);return body;
}
function drawCrashScene(mesh,m,focus,lite){
 if(!m?.roadState)return;
 for(const e of m.roadState.changed.values()){
  const o=m.r.world.railCatalog.get(e.id)||pinePartner(m.r)?.world?.railCatalog.get(e.id);
  if(!o||Math.hypot(o.x-focus.x,o.z-focus.z)>(lite?85:220))continue;
  const age=Math.max(0,m.time-e.at),wet=o.railStyle==='float';
  if(e.sensor){drawSensor(mesh,o,e,age);continue;}
  if(o.prop){drawRoadProp(mesh,m.r.world.railCatalog.has(e.id)?m.r:pinePartner(m.r),o,e,age,lite);continue;}
  const radius=wet?.23:.14,color=wet&&o.mark?RED:CHALK;
  const up=(p,y)=>[p[0],p[1]+y,p[2]];
  if(o.post)tube(mesh,o.b,up(o.b,e.broken?.25:.86),.085,.068,NAVY,4);
  if(!e.broken){
   const mid=up(railMidpoint(o,e,age),.73);
   for(const end of [o.a,o.b])tube(mesh,up(end,.735),mid,radius,radius,color,4);
   if(wet)tube(mesh,up(o.b,.12),up(o.b,1.25),.49,.25,o.mark?CHALK:RED,6);
   continue;
  }
  if(age>=3.2)continue;
  const drag=wet?2.3:1.04,travel=(1-Math.exp(-drag*age))/drag;
  const phi=e.omega*travel,cs=Math.cos(phi),sn=Math.sin(phi);
  const dx=(o.dx*cs-o.dz*sn)*.5,dz=(o.dx*sn+o.dz*cs)*.5;
  const x=o.x+e.vx*travel,z=o.z+e.vz*travel;
  const floor=(o.a[1]+o.b[1])*.5,fall=.72+age*(e.up-7.5*age);
  const bounceTime=Math.max(0,age-(e.up+Math.sqrt(e.up*e.up+21.6))/15);
  const y=floor+Math.max(fall,(wet?.7:.16)+Math.max(0,bounceTime*(e.up*.39-7.5*bounceTime)));
  const tip=Math.sin(9*age)*Math.min(.92,Math.max(0,fall-.25)),k=1-smooth01((age-2.6)/.6);
  tube(mesh,[x-dx*k,y-tip,z-dz*k],[x+dx*k,y+tip,z+dz*k],radius*k,radius*k,color,5);
  if(!lite&&age<.85)for(let j=0;j<6;j++){
   const offset=age*(2+j),h=age*(3+j*.86-9*age);
   if(h<0)continue;
   const p=[e.x+Math.cos(j*7)*offset,floor+.66+h,e.z+Math.sin(j*7)*offset];
   tube(mesh,p,add(p,[.15*Math.cos(age*18+j),.18*Math.sin(age*18+j),.11]),.08,.04,j%2?GOLD:NAVY,3);
  }
 }
}

// Reconstruct debris from the recorded impulse. Sampling the receiving
// surface once per piece also keeps looping and seeking deterministic.
const debrisPlans=new WeakMap(),propBases=new WeakMap();
function propLanding(r,o,x,z){
 const n=r.nearestCorridor(x,z),width=drivingWidth(n),h=surfaceAt(r,n,x,z);
 if(n.dist<=width&&n.kind!=='water'&&Math.abs(h-o.ground)<4)
  return [x,h,z,n.fx*n.grade-n.fz*n.bank,n.fz*n.grade+n.fx*n.bank];
 const b={x,z,y:o.ground+.65,supportHeight:o.ground,floor:-1.45};
 rideShoulder({b,r},n,width,h);
 return [x,Math.min(b.floor,o.ground+2.1),z,b.floorX||0,b.floorZ||0];
}
function propShadows(m,g,eye){
 const patch=([x,y,z,gx,gz],size,alpha)=>{
  if(y<0||Math.abs(gx)+Math.abs(gz)>1.35)return;
  const centre=[x,y+.038,z,alpha,0,0,0,1,0];
  const point=(dx,dz)=>[x+dx,y+.038+gx*dx+gz*dz,z+dz,0,0,0,0,1,0];
  let last=point(size,0);
  for(let i=1;i<=8;i++){
   const next=point(size*Math.cos(TAU*i/8),size*Math.sin(TAU*i/8)*.83);
   m.data.push(...centre);m.data.push(...next);m.data.push(...last);last=next;
  }
 };
 const run=r=>{
  if(!r?.world?.roadProps)return;
  for(const o of r.world.roadProps){
   const d=(o.x-eye.x)**2+(o.z-eye.z)**2;
   if(d>76*76)continue;
   const strength=.60*(1-smooth01((d-40*40)/(76*76-40*40)));
   const e=g.meet.roadState?.changed.get(o.railKey);
   if(e?.broken){
    const {base,pole,shards}=debrisPlan(r,o,e);
    if(g.meet.time-e.at<1.3)continue;
    if(pole)patch(base,.51,strength);
    else for(const s of shards.slice(0,4))patch(s.end,s.radius*1.7,strength);
   }else{
    if(!propBases.has(o))propBases.set(o,propLanding(r,o,o.x,o.z));
    patch(propBases.get(o),Math.max(.62,o.radius*1.33),strength);
   }
  }
 };
 run(g.r);run(pinePartner(g.r));
}
function debrisPlan(r,o,e){
 if(debrisPlans.has(e))return debrisPlans.get(e);
 const rand=rng(e.id),lamp=o.prop==='lamp',ice=o.prop==='ice',speed=Math.hypot(e.vx,e.vz);
 const phi=Math.atan2(e.vz,e.vx),spin=clamp(e.omega,-12,12);
 const drag=lamp?6:ice?2.45:3.9;
 const travel=(1-Math.exp(-drag*3.2))/drag;
 const landing=(x,z)=>propLanding(r,o,x,z);
 const base=landing(o.x+e.vx*travel,o.z+e.vz*travel);
 const pole=lamp?landing(base[0]+Math.cos(phi+spin*travel)*o.height,base[2]+Math.sin(phi+spin*travel)*o.height):null;
 const shards=[],count=lamp?8:e.split?ice?13:9:4;
 const size=lamp?.085:Math.min(.6,.23*o.radius);
 for(let i=0;i<count;i++){
  const angle=phi+(rand()-.5)*(e.split?2.3:.8),distance=speed*travel*(i?.29+1.22*rand():.74);
  const end=landing(o.x+Math.cos(angle)*distance,o.z+Math.sin(angle)*distance);
  const radius=size*(i?.28+.53*rand():e.split?.92:1.46);
  shards.push({end,radius,angle,spin:spin+(rand()-.5)*9,up:e.up*(.37+rand()),lift:lamp?.48:rand()*o.height*.62,
   aspect:.42+.63*rand(),rake:rand()-.5,peak:.5+rand()*(ice?.97:.43)});
 }
 const plan={base,pole,shards,phi,spin,drag,travel,speed};debrisPlans.set(e,plan);return plan;
}
// Reconstruct the sign as one hinged body while it falls. Its face and
// post share the impact event, including rewind and the second visit.
function drawFallenSign(m,r,o,e,age){
 const plan=debrisPlan(r,o,e),{base,spin,travel,drag}=plan;
 const t=Math.min(3.2,age),run=(1-Math.exp(-drag*t))/drag,k=run/travel;
 const dx=-e.nx,dz=-e.nz;
 const yaw=Math.atan2(-o.fz,o.fx)+spin*run;
 const ux=Math.cos(yaw),uz=-Math.sin(yaw);
 const sign=dx*o.fx+dz*o.fz>0?1:-1;
 const a=(1.53+.10*Math.sin(13*t)*Math.exp(-3*t))*smooth01(t/.56),c=Math.cos(a),s=sign*Math.sin(a);
 const anchor=[o.x+e.vx*run,lerp(o.ground+.06,base[1]+.105,k)+Math.max(0,t*(e.up-7*t)),o.z+e.vz*run];
 const p=(side,up,thick=0)=>{
  const u=s*up+c*thick,x=side*(-uz)+u*ux,z=side*ux+u*uz;
  return [anchor[0]+x,anchor[1]+up*c-thick*s+k*(x*base[3]+z*base[4]),anchor[2]+z];
 };
 // Keep the original lettering, arrows and posts as the panel tumbles.
 // The permanent mesh is unchanged, even on a replay seek.
 const {mesh,start,end}=o.signPart,data=mesh.data;
 const vertex=i=>{
  const dx=data[i]-o.x,dz=data[i+2]-o.z;
  return p(o.fx*dz-o.fz*dx,data[i+1]-o.ground,o.fx*dx+o.fz*dz);
 };
 for(let i=start;i<end;i+=3*STRIDE){
  m.tri(vertex(i),vertex(i+STRIDE),vertex(i+2*STRIDE),[data[i+3],data[i+4],data[i+5]]);
 }
}
function drawRoadProp(m,r,o,e,age,lite){
 if(o.prop==='sign')return drawFallenSign(m,r,o,e,age);
 const {base,pole,shards,phi,spin,drag,travel,speed}=debrisPlan(r,o,e);
 const t=Math.min(3.2,age),flight=(1-Math.exp(-drag*t))/drag,k=flight/travel;
 const bounce=up=>{
  const after=Math.max(0,t-2*up/14);
  return Math.max(t*(up-7*t),after*(up*.31-7*after),0);
 };
 const ice=o.prop==='ice',stone=col(r.id===1||r.id===4?0xb16646:r.id===7?0x625165:0x827266);
 const metal=col(0x48616c),tint=pole?col(0xc9e4df):ice?col(0x93ddec):o.prop==='milestone'?CHALK:stone;
 if(pole){
  const angle=phi+spin*flight,roll=Math.min(1,t*(1.25+speed*.062))*Math.PI*.5;
  const len=o.height*Math.sin(roll),drop=1-Math.cos(roll);
  const y=lerp(o.ground+.21,base[1]+.13,k)+bounce(e.up);
  const a=[o.x+e.vx*flight,y,o.z+e.vz*flight];
  const b=[a[0]+len*Math.cos(angle),y+o.height*Math.cos(roll)+(pole[1]-base[1])*drop,a[2]+len*Math.sin(angle)];
  tube(m,[o.x,o.ground-.46,o.z],[o.x,o.ground+.27,o.z],.22,.167,NAVY,6);
  tube(m,a,b,.128,.086,metal,lite?4:6);
  const turn=lerp(o.head,angle+1.57,smooth01(drop));
  const arm=add(b,[o.arm*Math.cos(turn),.12,o.arm*Math.sin(turn)]);
  if(o.arm)tube(m,b,arm,.09,.08,metal,5);
  const d=[-.54*Math.sin(turn),.024,.54*Math.cos(turn)];
  tube(m,sub(arm,d),add(arm,d),.19,.19,NAVY,6);
 }
 const n=lite?Math.min(4,shards.length):shards.length;
 for(let i=0;i<n;i++){
  const {end,radius:s,angle,spin:twist,up,lift,aspect,rake,peak}=shards[i];
  const spark=pole&&i>1;
  if(spark&&t>.54)continue;
  const x=lerp(o.x,end[0],k),z=lerp(o.z,end[2],k);
  const y=lerp(o.ground+lift,end[1]+s*.54,k)+bounce(up);
  if(spark){
   const size=(.54-t)*.6;
   tube(m,[x,y,z],[x-size*Math.cos(angle),y+size*.72,z-size*Math.sin(angle)],.024,.008,i%2?GOLD:CHALK,3);continue;
  }
  const a=angle+twist*flight,cs=Math.cos(a)*s,sn=Math.sin(a)*s;
  const skew=Math.sin(twist*t)*(1-smooth01(t/1.4));
  const tip=[x+sn*skew+cs*rake,y+s*peak,z-cs*skew+sn*rake],bottom=[x,y-.78*s,z];
  const ring=[[x+cs,y-.23*s,z+sn],[x+sn*aspect,y+.31*s,z-cs*aspect],[x-cs*.78,y,z-sn*.78],[x-sn*.86,y-.21*s,z+cs*.86]];
  for(let j=0;j<4;j++){
   const a=ring[j],b=ring[(j+1)%4];
   const cap=tone(tint,.80+.12*j);
   if(lite)m.tri(a,b,tip,cap);
   else{
    const p=blend(a,tip,.66),q=blend(b,tip,.66);
    m.quad(a,b,q,p,cap);m.tri(p,q,tip,ice?col(0xecfcff):tone(cap,1.24));
   }
   m.tri(b,a,bottom,tone(tint,.51+.07*j));
  }
 }
}
