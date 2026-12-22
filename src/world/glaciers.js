// Use one transverse grid while the two ice roads still touch. Trim the
// upper ribbon at the main edge, then release it onto its own normal.
function iceSection(r,pass,s){
 const q=pass.at(s),w=drivingWidth(q);
 const bend=wrap(pass.at(s+1).yaw-pass.at(s-1).yaw)*.5;
 const local=(d,h=0)=>pavedPoint(r,q,d,bend,h);
 const dist=Math.min(s-pass.start,pass.end-s);
 if(!pass.shelf||dist>=pass.shelf)return {q,w,s,p:local};
 const a=r.at(s),off=pass.offsetAt(s),sign=Math.sign(off)||Math.sign(pass.offset)*(s<pass.end-pass.shelf?1:-1);
 const align=Math.max(.65,q.fx*a.fx+q.fz*a.fz),edge=drivingWidth(a);
 const curve=wrap(r.at(s+1).yaw-r.at(s-1).yaw)*.5,blend=smooth01((dist-76)/(pass.shelf-76));
 const p=(d,h=0)=>{
  const v=sign*Math.max(edge,sign*(off+d/align));
  const point=pavedPoint(r,a,v,curve,h);
  if(!blend)return point;
  const own=local(d,h);
  return point.map((x,i)=>lerp(x,own[i],blend));
 };
 return {q,w,s,p,inner:-sign,clear:Math.abs(off)-w/align-edge};
}
function saddleApron(r,pass,s){
 const row=iceSection(r,pass,s);
 if(!row.inner)return row;
 const {p,inner}=row,main=r.at(s),edge=drivingWidth(main),profile=new Map();
 row.p=(d,up=0)=>{
  if(!profile.has(d)){
   const v=p(d),dist=inner*((v[0]-main.x)*main.fz-(v[2]-main.z)*main.fx)-edge;
   if(dist>0){
    const f=pass.nearest(v[0],v[2],s);
    v[1]=lerp(v[1],f.h+f.bank*f.side,smooth01(dist/2.4));
   }
   profile.set(d,v);
  }
  const [x,y,z]=profile.get(d);return [x,y+up,z];
 };
 return row;
}
function iceToe(r,row,side){
 const depth=iceDrop;
 const inner=row.inner===side;
 const run=inner?clamp(row.clear,0,iceVerge):iceVerge;
 return row.p(side*(row.w+run),-depth*(inner?smooth01(row.clear/3.6):1));
}
// Wind-cut seracs. All levels share their ring with the adjacent layer,
// including the lip of compacted snow on top of each inclined fracture.
function iceSpur(m,s,lite){
 const block=!!s.outline,{x,z}=s,y=block?s.y:s.base;
 const seed=block?s.seed:Math.floor((x+4000)*17131+(z+4000)*13907),rand=rng(seed);
 const h=block?s.h:s.height*(.63+.39*rand()),radius=block?0:s.height*(.207+.096*rand());
 const n=block?s.outline.length:lite?6:8,phase=rand()*TAU;
 const foot=block?s.outline:Array.from({length:n},(_,i)=>{
  const angle=TAU*(i+.28*rand())/n,rad=radius*(.75+.24*rand());
  return [x+Math.cos(angle)*rad,z+Math.sin(angle)*rad];
 });
 const index=Math.floor(rand()*n),focus=foot[index],lean=.22+rand()*.39;
 const tip=[lerp(x,focus[0],lean),y+h,lerp(z,focus[1],lean)];
 const crown=.23+rand()*.35,breaks=foot.map((_,i)=>.63+.16*Math.sin(phase+TAU*i/n)+rand()*.06);
 const level=(i,j)=>{
  const p=foot[i],top=breaks[i];
  const k=j===0?1:j===1?.94:j===2?.68+.21*rand():j===3?.71:crown;
  const v=j===0?((block?s.base:y-.79)-y)/h:j===1?.08+.09*rand():j===2?top-.065:top+(j===3?0:.198);
  return [lerp(tip[0],p[0],k),y+v*h,lerp(tip[2],p[1],k)];
 };
 const ledge=col(0xafdfe8),blue=col(0x4894ba),snow=col(0xe8f7fc);
 let last=foot.map((_,i)=>level(i,0));
 for(const j of lite?[2,4]:[1,2,3,4]){
  const ring=foot.map((_,i)=>level(i,j));
  for(let i=0;i<n;i++){
   const next=(i+1)%n,glint=.8+rand()*.21;
   const foot=j===1?ledge:j===2?blue:j===3?ledge:snow;
   const start=m.data.length;
   m.quad(last[i],ring[i],ring[next],last[next],tone(foot,glint));
   if(!lite){
    const light=tone(j===1?blue:j===2?ledge:snow,.91+rand()*.15);
    for(const v of [1,2,4])for(let a=0;a<3;a++)m.data[start+v*STRIDE+3+a]=light[a];
   }
   if(j===4)m.tri(ring[i],tip,ring[next],snow);
  }
  last=ring;
 }
}

// Snow lies on the flatter shelves and high ridges. The exposed steeper
// bands belong to the same bedrock at the mouth and in the surrounding peaks.
function glacialFacet(mesh,a,b,c){
 const n=unit(cross(sub(b,a),sub(c,a))),h=(a[1]+b[1]+c[1])/3;
 const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
 const fold=.13*Math.sin(x*.09+z*.047)+.08*Math.cos(z*.16-x*.041);
 const bedding=.14*h+.047*x-.032*z+fold;
 const rock=blend(col(0x3c556d),col(0x7996a7),.58+.28*Math.sin(bedding)+fold);
 const snow=smooth01((Math.abs(n[1])+.0029*h+fold-.56)*3.7);
 const coat=blend(col(0x9dd2df),col(0xf1f7f8),sat(.44+h*.0038+fold));
 mesh.tri(a,b,c,blend(rock,coat,snow));
}
// A single jagged divide links the two bores. At the reservoir the spurs
// stop at the waterline, leaving the boat channel behind the saddle open.
function iceHighlands(r){
 const peaks=r.frozen?[
  [-240,-416,218,133,170,.47],[-278,-515,153,151,117,-.65],
  [-174,-258,139,133,131,-.2],[-370,-282,162,153,112,.6],
  [-74,-416,173,170,126,.53],[21,-338,130,146,114,-.62],
  [-448,-479,144,136,135,.52],[-508,-442,98,165,86,-.6]
 ]:[
  [242,-609,209,138,173,.53],[124,-662,139,184,106,-.1],
  [258,-489,154,113,121,.12],[43,-437,142,107,148,-.69],
  [64,-493,108,131,86,-.69]
 ];
 const chunks=[],step=8,size=step*10,cache=new Map();
 const bounds=peaks.map(([x,z,h,a,b])=>[x,z,1.15*Math.max(a,b)]);
 const lo=k=>Math.floor(Math.min(...bounds.map(p=>p[k]-p[2]))/size)*size;
 const hi=k=>Math.max(...bounds.map(p=>p[k]+p[2]));
 const lowX=lo(0),lowZ=lo(1),topX=hi(0),topZ=hi(1);
 function vertex(u,v){
  const key=u*16384+v;if(cache.has(key))return cache.get(key);
  const x=u+.91*Math.sin(u*5+v*.26),z=v+.91*Math.cos(u*.17-v*5);
  let rise=0;
  for(const [cx,cz,height,rx,rz,angle] of peaks){
   const sn=Math.sin(angle),cs=Math.cos(angle),dx=x-cx,dz=z-cz;
   const a=(dx*cs-dz*sn)/rx,b=(dx*sn+dz*cs)/rz;
   const d=Math.hypot(a,b),bearing=Math.atan2(a,b);
   const rib=.063*Math.cos(bearing*5+z*.019)+.031*Math.sin(9*bearing+x*.014);
   rise=Math.max(rise,height*(1-d+rib*Math.min(1,d*4)));
  }
  const ground=r.frozen?terrainHeight(r,x,z):-1.8;
  let y=ground-7;
  if(rise>0){
   const near=r.nearestCorridor(x,z),clear=near.dist-drivingWidth(near);
   // The longest diagonal of a jittered tile is shorter than the setback.
   // Cut away both main and upper lanes, including the offset forks.
   const lap=smooth01((clear-15)/45);
   const raw=rise*(1+.029*Math.sin(x*.19+z*.057)+.014*Math.sin(x*.14-z*.21));
   y=lerp(Math.min(y,surfaceAt(r,near,x,z)-4),y+raw,lap);
  }
  const p={v:[x,y,z],buried:y<ground-4};
  cache.set(key,p);return p;
 }
 for(let x0=lowX;x0<topX;x0+=size)for(let z0=lowZ;z0<topZ;z0+=size){
  if(!bounds.some(([x,z,w])=>Math.hypot(x-x0-size*.5,z-z0-size*.5)<w+size*.72))continue;
  const part=new Mesh();
  for(let x=x0;x<x0+size;x+=step)for(let z=z0;z<z0+size;z+=step){
   const a=vertex(x,z),b=vertex(x,z+step),c=vertex(x+step,z+step),d=vertex(x+step,z);
   if(a.buried&&b.buried&&c.buried&&d.buried)continue;
   if(a.v[1]+c.v[1]>b.v[1]+d.v[1]){
    glacialFacet(part,a.v,b.v,c.v);glacialFacet(part,a.v,c.v,d.v);
   }else{
    glacialFacet(part,a.v,b.v,d.v);glacialFacet(part,b.v,c.v,d.v);
   }
  }
  if(part.data.length)chunks.push(part.seal());
 }
 return chunks;
}
function glacierMass(r,start,end){
 const pass=r.topology.branches.find(b=>b.lift&&b.start<start&&b.end>end),m=new Mesh(),count=Math.ceil((end-start)/8);
 // The driving shelf crosses the bore obliquely. Sample its own normal
 // instead of extrapolating the centreline height across a tight turn.
 function crest(q,d,i){
  const x=q.x-q.fz*d,z=q.z+q.fx*d,f=pass.nearest(x,z);
  const clear=f.dist-drivingWidth(f),foot=surfaceAt(r,f,x,z)-2.65;
  const cornice=4.5*Math.sin(.28*i+d*.071)+3.3*Math.cos(i*.56-d*.10);
  const ridge=q.h+35+cornice+Math.abs(d)*.62+9*Math.sin(i*.19);
  return [x,lerp(foot,ridge,smooth01((clear-8)/25)),z];
 }
 function row(s,i){
  const q=r.at(s),inner=iceArch(r,s,i);
  const lateral=p=>-(p[0]-q.x)*q.fz+(p[2]-q.z)*q.fx;
  const bend=wrap(r.at(s+4).yaw-r.at(s-4).yaw)/8;
  const upper=inner.map(v=>{
   const p=crest(q,lateral(v),i);
   p[1]=Math.max(v[1]+.85,p[1]);return p;
  });
  const shoulders=[-1,1].map(sign=>{
   const edge=Math.abs(lateral(inner[sign<0?0:8]));
   const radius=sign*bend>.001?.85/(sign*bend):100;
   const width=Math.min(70+4*Math.sin(.29*i+sign),Math.max(edge+16,radius));
   const toe=sign*width,x=q.x-q.fz*toe,z=q.z+q.fx*toe;
   const ground=r.frozen?terrainHeight(r,x,z)-3:-3;
   const p=t=>crest(q,sign*lerp(edge,width,t),i);
   const points=[p(.18),p(.38),p(.58),p(.78)];
   for(let j=0;j<points.length;j++){
    const v=points[j];v[1]=lerp(v[1],ground,[0,.05,.32,.67][j]);
   }
   return [...points,[x,ground,z]];
  });
  return {outer:[...shoulders[0].slice().reverse(),...upper,...shoulders[1]],inner,upper,q,shoulders};
 }
 function portal({inner,upper,q,shoulders},dir){
  // Recess the arch into a bevel. All rings begin at the exact collision
  // profile. One watertight face replaces the old coplanar decorative arch.
  const mix=(p,v,t)=>p.map((x,i)=>lerp(x,v[i],t));
  const strata=[0x8ecddd,0xd3eeef,0x517e96,0x48637b,0x69899f,0xafe0e6].map(col);
  const lastSide=[];
  let prior=inner,eave;
  for(let j=0;j<6;j++){
   const layer=inner.map((p,k)=>{
    const top=upper[k],rise=top[1]-p[1];
    const lip=Math.min(.29,2.05/rise),amount=[lip*.56,lip,lip+.08,.54,.87,1][j];
    const shift=dir*[1.2,1.65,1.24,1.94,.87,0][j]*(1+.21*Math.sin(k*4.2));
    const v=mix(p,top,amount);v[0]+=q.fx*shift;v[2]+=q.fz*shift;
    return v;
   });
   if(j===0)eave=layer;
   for(let k=1;k<layer.length;k++){
    const dye=tone(strata[j],.92+.1*Math.sin(4*k+j*1.5));
    m.tri(prior[k-1],prior[k],layer[k],dye);
    m.tri(prior[k-1],layer[k],layer[k-1],tone(dye,1.08));
   }
   for(const sign of [-1,1]){
    const k=sign<0?0:8,side=shoulders[sign<0?0:1];
    const foot=side[side.length-1];
    const spoke=side.map((p,i)=>{
     const base=mix(inner[k],foot,(i+1)/side.length);
     return mix(base,p,[.07,.14,.29,.54,.84,1][j]);
    });
    // Extend each visible seam out of the opening into the rock.
    const line=[layer[k],...spoke];
    const last=lastSide[(sign+1)/2]||line.map((_,i)=>mix(inner[k],foot,i/side.length));
    for(let u=1;u<line.length;u++){
     const c=tone(strata[Math.max(2,j)],.82+.12*Math.sin(j*2+u));
     m.tri(last[u-1],line[u-1],line[u],c);
     if(u<line.length-1)m.tri(last[u-1],line[u],last[u],tone(c,1.09));
    }
    lastSide[(sign+1)/2]=line;
   }
   prior=layer;
  }
  // Icicles grow from the overhanging lip. Keep even the longest tip
  // above the chase camera, including at the banked edge of the bore.
  for(let i=2;i<6;i++){
   const a=eave[i],b=eave[i+1];
   for(let k=0;k<5;k++){
    const spread=Math.sin(.31*q.s+2.1*i+6.86*k);
    if(spread<-.81)continue;
    const p=mix(a,b,(k+.5+spread*.36)/5);
    const wave=.5+.5*Math.sin(i*21+k*5+q.s*.08);
    const length=Math.min(p[1]-q.h-5.5,1.21+wave*2.37);
    if(length<.35)continue;
    const root=[p[0],p[1]+.12,p[2]];
    const tip=[root[0]+wave*.18,p[1]-length,root[2]-.18];
    tube(m,root,tip,.24+wave*.42,.015,col(k%2?0xc4ebee:0x9dcfdc),5);
   }
  }
  // Broken blocks lie on the moraine on the side away from the upper road.
  const sign=-Math.sign(pass.offsetAt(q.s));
  for(let i=0;i<7;i++){
   const s=q.s+dir*(1.6+i*2.1),f=r.at(s),u=.5+.5*Math.sin(s*.91);
   const d=sign*(drivingWidth(f)+3.8+u*3.2),x=f.x-f.fz*d,z=f.z+f.fx*d;
   const y=r.frozen?terrainHeight(r,x,z):shorePoint(r,s,sign,Math.abs(d)-drivingWidth(f))?.[1];
   if(!Number.isFinite(y))continue;
   const scale=1.1+1.6*u,top=[x-f.fz*sign*scale*.45,y+scale*(.66+u),z+f.fx*sign*scale*.45];
   tube(m,[x,y-1.6,z],top,scale,.65*scale,col(i%2?0x7294a9:0x678099),5);
   tube(m,top,[top[0]+.1,top[1]+scale*.46,top[2]-.25],.66*scale,.19*scale,col(0xd3edef),5);
  }
 }
 let prev=row(start,0);
 portal(prev,-1);
 for(let i=1;i<=count;i++){
  const cur=row(lerp(start,end,i/count),i);
  for(let j=0;j<cur.outer.length-1;j++){
   glacialFacet(m,prev.outer[j],cur.outer[j],cur.outer[j+1]);
   glacialFacet(m,prev.outer[j],cur.outer[j+1],prev.outer[j+1]);
  }
  prev=cur;
 }
 portal(prev,1);
 // The upper track and the lower tunnel share a cut face at each fork.
 // Sample the space left at the actual upper verge; near the portal the
 // overhanging rock can flare out above, but its foot stays off the lane.
 const ledges=[0xdeeff0,0x87baca,0x56788d,0x789eac,0xb3d7de].map(col);
 for(const road of pavementChunks(r)){
  if(road.line!==pass.id||road.start>=start&&road.end<=end)continue;
  let last;const n=pavementSteps(r,road,false);
  for(let i=0;i<=n;i++){
   const s=lerp(road.start,road.end,i/n),f=pass.at(s),offset=pass.offsetAt(s),row=[];
   const section=saddleApron(r,pass,s);
   for(const sign of [-1,1]){
    const edge=iceToe(r,section,sign),rim=section.p(section.w*sign);
    const toward=Math.sign(offset)===-sign,p=r.nearest(rim[0],rim[2],s,true);
    const gap=p.dist-drivingWidth(p),y=surfaceAt(r,p,rim[0],rim[2]);
    const out=toward?gap-.78:16+.46*Math.max(0,f.h-p.h);
    const x=rim[0]-f.fz*sign*out,z=rim[2]+f.fx*sign*out;
    const base=r.frozen?terrainHeight(r,x,z)-1.6:toward?y-1.6:-2;
    const foot=[x,Math.min(edge[1]-.29,base),z];
    if(toward&&(gap<1.2&&rim[1]<y+7||gap<3&&rim[1]<y+1.3)){
     row.push([edge,edge,edge,edge,edge,edge]);continue;
    }
    // Keep the natural rock profile under the snow lip. Moving its
    // origin to the outer toe changes the face along the lower approach.
    const strata=[rim];
    const fold=.47*Math.sin(.72*s)+.33*Math.sin(.23*s);
    for(const [ratio,reach] of [[.12,.36],[.31,.63],[.55,.72],[.77,.87]]){
     const h=lerp(rim[1],foot[1],ratio+fold*.07);
     const lip=toward?Math.min(2.16+fold*.52,Math.max(0,out)+Math.max(0,h-y-6)*.34):0;
     const d=Math.max(lip,out*(reach+.08*fold));
     strata.push([rim[0]-f.fz*sign*d,h,rim[2]+f.fx*sign*d]);
    }
    strata.push(foot);row.push(strata);
   }
   if(last)for(let side=0;side<2;side++){
    const a=last[side],b=row[side];
    for(let j=1;j<a.length;j++){
     if(a[j]===a[j-1]&&b[j]===b[j-1])continue;
     if(j===1&&a[j]===a[2]&&b[j]===b[2])continue;
     const ink=tone(ledges[j-1],.92+.105*Math.cos(i*.62+j*2.5));
     if(b[j-1]!==b[j])m.tri(a[j-1],b[j-1],b[j],ink);
     if(a[j-1]!==a[j])m.tri(a[j-1],b[j],a[j],tone(ink,1.08));
    }
   }
   last=row;
  }
 }

 return m.seal();
}

// The snowy shoulders, roof and daylight approaches carry vehicles on their visible triangles.
// Index only faces that can support a hull from above. The tunnels remain driveable below them.
function buildGlacierGround(r,world){
 world.glaciers=iceHighlands(r);
 for(const [start,end] of r.caves)world.glaciers.push(glacierMass(r,start,end));
 world.snowCells=indexGroundFaces(world.glaciers);
}
function indexGroundFaces(meshes){
 const cells=new Map();
 for(const mesh of meshes){
  const data=mesh.data;
  for(let i=0;i<data.length;i+=3*STRIDE){
   const x=data[i],y=data[i+1],z=data[i+2],bx=data[i+STRIDE]-x,bz=data[i+STRIDE+2]-z,cx=data[i+2*STRIDE]-x,cz=data[i+2*STRIDE+2]-z;
   // Shading normals are averaged across seams and can carry material
   // tags. Reconstruct the contact plane from its three positions.
   const det=bx*cz-bz*cx;if(Math.abs(det)<.001)continue;
   const by=data[i+STRIDE+1]-y,cy=data[i+2*STRIDE+1]-y;
   const gx=(by*cz-bz*cy)/det,gz=(bx*cy-by*cx)/det;
   if(gx*gx+gz*gz>1/(.22*.22)-1)continue;
   const face={x,y,z,bx,bz,cx,cz,inv:1/det,gx,gz};
   for(let u=Math.floor((x+Math.min(0,bx,cx))/24);u<=Math.floor((x+Math.max(0,bx,cx))/24);u++){
    for(let v=Math.floor((z+Math.min(0,bz,cz))/24);v<=Math.floor((z+Math.max(0,bz,cz))/24);v++){
     const key=u*16384+v;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(face);
    }
   }
  }
 }
 return cells;
}
function rideGroundFaces(b,cells,surface){
 const faces=cells.get(Math.floor(b.x/24)*16384+Math.floor(b.z/24));if(!faces)return;
 for(const f of faces){
  const x=b.x-f.x,z=b.z-f.z,u=(x*f.cz-z*f.cx)*f.inv,v=(f.bx*z-f.bz*x)*f.inv;
  if(u<-.0001||v<-.0001||u+v>1.0001)continue;
  const h=f.y+x*f.gx+z*f.gz;
  if(h<=b.floor||h>b.y+.78)continue;
  b.floor=h;b.floorX=f.gx;b.floorZ=f.gz;b.surface=surface;
 }
}
