// Road elevation and the surrounding terrain have separate surfaces at overpasses.
function townSurvey(spec){
 const v=spec.keys,n=v.length;
 function corner(i){const a=v[mod(i-1,n)],b=v[i],c=v[(i+1)%n],radius=spec.radii[i];
  const end=p=>{const d=Math.hypot(p[0]-b[0],p[1]-b[1]);return b.map((x,k)=>x+(p[k]-x)*radius/d);};
  return {a:end(a),b,c:end(c),radius};
 }
 const corners=v.map((_,i)=>corner(i)),out=[];
 const arc=(p,t)=>p.b.map((_,k)=>(1-t)**2*p.a[k]+2*t*(1-t)*p.b[k]+t*t*p.c[k]);
 for(let i=0;i<n;i++){const p=corners[i],q=corners[(i+1)%n],lead=p.radius*.812,tail=q.radius*.812,straight=Math.hypot(q.a[0]-p.c[0],q.a[1]-p.c[1]),length=lead+straight+tail;
  for(let j=0;j<40;j++){const d=length*j/40;
   out.push(d<lead?arc(p,.5+.5*d/lead):d<=lead+straight?p.c.map((v,k)=>lerp(v,q.a[k],(d-lead)/straight)):arc(q,.5*(d-lead-straight)/tail));}}
 out.push(out[0]);return out;
}
function townSurface(x,z,fx=0,fz=-1){
 let h=7+.92*Math.sin(x*.007)+.68*Math.sin(z*.010),dx=.00644*Math.cos(x*.007),dz=.0068*Math.cos(z*.01);
 const lift=sat((x-610)/422),hill=sat((-z-660)/345);
 h+=26*smooth01(lift)+19*smooth01(hill);
 dx+=26*6*lift*(1-lift)/422;dz-=19*6*hill*(1-hill)/345;
 return {h,grade:dx*fx+dz*fz,bank:-dx*fz+dz*fx,kind:'street'};
}
function passBlend(s,start,end,run){
 const up=s<(start+end)*.5,u=sat((up?s-start:end-s)/run);
 return {v:smooth01(u),d:(up?1:-1)*6*u*(1-u)/run};
}
function glacierFloor(id,s,bed){
 if(id===9){bed.h=16+bed.h*1.24;bed.grade*=1.24;bed.bank*=1.24;}
 const cuts=TRACK_PLANS[id].forks;
 // Only the elevated passes have a lower tunnel. Keep shore forks at lake grade.
 for(const pass of cuts){if(!pass.lift)continue;const [a,b]=pass.metres;if(s<a||s>b)continue;const dip=id===6?12:19,blend=passBlend(s,a,b,Math.min(187,(b-a)*.34));
  bed.h-=dip*blend.v;bed.grade-=dip*blend.d;}
 return bed;
}
function surfaceAt(r,q,x,z){
 if(r.id===8)return ridgeSurface(x,z).h;
 return q.h+q.bank*(-(x-q.x)*q.fz+(z-q.z)*q.fx);
}
function rawSnow(x,z){return 16+1.24*ridgeSurface(x,z).h;}
function terrainSamples(r){
 if(r.terrainCells)return r.terrainCells;
 const cells=new Map(),size=48,add=(q,reach)=>{
  for(let i=Math.floor((q.x-reach)/size);i<=Math.floor((q.x+reach)/size);i++)for(let j=Math.floor((q.z-reach)/size);j<=Math.floor((q.z+reach)/size);j++){
   const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(q);}
 };
 if(r.frozen)for(const pass of r.topology.branches){
  for(let s=pass.start-6;s<=pass.end+6;s+=7)add(r.at(s),65);
  if(pass.shelf)for(let s=pass.start;s<pass.end;s+=4)add(pass.at(s),48);
 }
 if(r.district){const creek=r.topology.lines.get('millstream');for(let m=0;m<=creek.length;m+=5)add(creek.at(creek.stationAtMetres(m)),55);}
 r.terrainCells=cells;return cells;
}
// The road follows the mountain profile. Only the riverbed drops away
// under the two bridges on the far side of the pass.
const gorgeSpans=[[3206,3363],[3861,4017]];
// Follow each cataract back to its spring. Stations go upstream and hold
// world x, z, water level and wet half-width. Level sections are ponds.
const gorgeSprings=[
 [[590,-999,42,9],[590,-1013,43,6.8],[582,-1029,43.8,5.6],[581,-1044,44.7,6],
  [592,-1056,46.2,8],[604,-1061,46.2,12],[614,-1065,46.2,9],[624,-1070,47.8,4],[630,-1077,51,3]],
 [[716,-999,65,14.5],[717,-1008,65.8,7],[728,-1015,66.5,5.4],[746,-1012,67,6.6],
  [766,-1014,69,5],[786,-1017,70,5.8],[803,-1022,71,4.7],[816,-1028,74.6,5.6],
  [831,-1028,76.8,8],[848,-1025,76.8,12],[862,-1026,76.8,10],[874,-1030,78,6],
  [887,-1036,82.7,4.1],[902,-1033,86,2.8]],
 [[1092,-877,65,10.5],[1092,-862,65.7,7.1],[1083,-848,67,6.7],[1068,-838,68,5.4],
  [1055,-824,70.5,7],[1041,-818,70.5,11],[1028,-820,70.5,8.6],[1019,-831,73.8,4],[1018,-844,76.8,3.2]],
 [[1217,-877,60,15.5],[1217,-864,61,9],[1226,-852,62.1,6.7],[1241,-845,62.8,5],
  [1260,-845,63.8,6.8],[1281,-854,65,5.2],[1300,-852,65.7,6.7],[1320,-841,67,8],
  [1338,-838,67,12],[1353,-844,67,10],[1367,-853,68.4,6],[1381,-855,69.6,3.4]]
];
function gorgeSurvey(points){
 const rows=[];
 let s=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],p=points[i-2]||a,q=points[i+1]||b;
  const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.8);
  for(let j=i===1?0:1;j<=steps;j++){
   const u=j/steps,curve=k=>lerp(a[k],b[k],smooth01(u))+
    .5*u*(1-u)*((1-u)*(b[k]-p[k])-u*(q[k]-a[k]));
   const x=curve(0),z=curve(1),last=rows.at(-1);
   if(last)s+=Math.hypot(x-last.x,z-last.z);
   rows.push({x,z,h:lerp(a[2],b[2],u),width:lerp(a[3],b[3],u),s,pool:b[2]===a[2]});
  }
 }
 const side=Math.sign(points[0][1]+938);
 for(let i=0;i<rows.length;i++){
  const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)],q=rows[i];
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)*side;
  q.rx=i?dz/d:1;q.rz=i?-dx/d:0;
 }
 return {rows,side,length:s,x:rows[0].x,lip:rows[0].h,width:rows[0].width};
}
const mountainFalls=gorgeSprings.map(gorgeSurvey);
// Only query nearby reaches, including when the camera requests an
// off-road height at speed. Cache the reach lookup, never a render mesh.
const gorgeReaches=new Map();
for(const f of mountainFalls)for(let i=1;i<f.rows.length;i++){
 const a=f.rows[i-1],b=f.rows[i],rx=b.x-a.x,rz=b.z-a.z;
 const seg={f,a,b,rx,rz,bearing:Math.atan2(-rz,-rx),inv:1/(rx*rx+rz*rz)},range=Math.max(a.width,b.width)+26;
 for(let x=Math.floor((a.x-range)/32);x<=Math.floor((a.x+range)/32);x++)
  for(let z=Math.floor((a.z-range)/32);z<=Math.floor((a.z+range)/32);z++){
   const id=x*4096+z;
   if(!gorgeReaches.has(id))gorgeReaches.set(id,[]);
   gorgeReaches.get(id).push(seg);
  }
}
function gorgeReach(x,z){
 if(x<540||x>1430||z< -1092||z> -778||Math.abs(z+938)<43)return null;
 const reach=gorgeReaches.get(Math.floor(x/32)*4096+Math.floor(z/32));
 if(!reach)return null;
 let best=Infinity,hit,t;
 for(const seg of reach){
  const dx=x-seg.a.x,dz=z-seg.a.z,u=sat((dx*seg.rx+dz*seg.rz)*seg.inv);
  const v=(dx-u*seg.rx)**2+(dz-u*seg.rz)**2;
  if(v<best){best=v;hit=seg;t=u;}
 }
 const {a,b,f}=hit,s=lerp(a.s,b.s,t),width=lerp(a.width,b.width,t);
 const bank=Math.sqrt(best)-width;
 if(bank>24)return null;
 return {h:lerp(a.h,b.h,t),bank,width,s,f,bearing:hit.bearing,pool:b.pool};
}
function gorgeBed(r,x,z,bed){
 const q=gorgeReach(x,z);if(!q)return bed;
 const d=Math.abs(z+938),bank=q.bank;
 // The apron joins a descending curtain, not a dam across the lip.
 const apron=smooth01((d-49)/11)*smooth01((z+1092)/9);
 if(!apron)return bed;
 let cut=apron*smooth01((18-bank)/13);
 if(x>661&&x<940&&z< -990){
  const p=r.nearestCorridor(x,z);
  cut*=smooth01((p.dist-drivingWidth(p)-3)/6);
 }
 const grain=Math.sin(x*.36+z*.16)+.41*Math.cos(z*.57-x*.21);
 const terrace=clamp(.74*bank,-Math.min(4.8,.46*q.width),3.6);
 const surface=q.h+terrace+.39*grain*smooth01((bank+1)/4);
 return lerp(bed,surface,cut);
}
function gorgeDepth(x,z){
 if(x<322||x>1500||Math.abs(z+938)>76)return 0;
 const rim=70+4*Math.sin(x*.045);
 return smooth01((rim-Math.abs(z+938))/41)*smooth01((x-322)/224)*smooth01((1500-x)/203);
}
function terrainHeight(r,x,z){
 if(pinePartner(r)&&z< -1092)return ridgeMountainHeight(x,z,r.summit?r:courses[11]);
 if(r.summit)return terrainHeight(courses[8],x,z);
 if(!r.frozen&&!r.district){
  const bed=ridgeSurface(x,z).h-.47;
  return r.id===8&&r.tour?gorgeBed(r,x,z,lerp(bed,-2.6,gorgeDepth(x,z))):bed;
 }
 const ground=r.district?townSurface(x,z).h-.31:rawSnow(x,z)-.58,near=terrainSamples(r).get(Math.floor(x/48)+','+Math.floor(z/48));
 if(!near)return ground;
 let best=Infinity,p,upper=Infinity,shelf;
 for(const q of near){
  const d=(q.x-x)**2+(q.z-z)**2;
  if(r.frozen&&q.line!==MAIN_LINE){
   if(d<upper){upper=d;shelf=q;}
  }else if(d<best){best=d;p=q;}
 }
 // Carve both approaches into the snow, keeping the lower tunnel clear.
 // The solid ice above the tunnel is provided separately by glacierMass.
 let y=ground;
 if(shelf){
  const out=Math.sqrt(upper)-drivingWidth(shelf);
  const cap=surfaceAt(r,shelf,x,z)-2.6;
  y=lerp(Math.min(y,cap),y,smooth01((out-10)/26));
 }
 if(!p)return y;
 const distance=Math.sqrt(best),inner=p.w+(r.district?2:12),mix=smooth01((distance-inner)/(r.district?9:24));
 return lerp(Math.min(y,surfaceAt(r,p,x,z)-(r.district?1.9:1.5)),y,mix);
}
function topAltitude(r){
 if(r.altitude!==undefined)return r.altitude;
 let top=0;for(let s=0;s<r.length;s+=4)top=Math.max(top,r.at(s).h);
 for(const b of r.topology.branches)for(let m=0;m<b.length;m+=4)top=Math.max(top,b.at(b.stationAtMetres(m)).h);
 return r.altitude=Math.round(top);
}

// The driving profile is smooth. The visible hillside is a pair of planar
// faces per 14 m cell, with opposite diagonals above and below the pass.
function springTile(x,z){
 const q=gorgeReach(x+7,z+7);return q&&q.bank<=22;
}
function springNode(r,x,z){
 const q=gorgeReach(x,z);
 if(q&&q.bank<7)return terrainHeight(r,x,z);
 const coarse=hillsideFace(r,x,z,null,true);
 return !q||q.bank>=11?coarse:lerp(coarse,terrainHeight(r,x,z),smooth01((11-q.bank)/4));
}
function hillsideFace(r,x,z,contact,coarse=false){
 const fine=!coarse&&(r.id===8||r.summit)&&r.tour&&z>=-1092&&z< -770&&springTile(Math.floor(x/14)*14,Math.floor(z/14)*14);
 const step=fine?3.5:14,a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
 const u=(x-a)/step,v=(z-b)/step;
 const grid=r.hillNodes??=new Map();
 const node=(dx,dz)=>{
  const px=a+dx*step,pz=b+dz*step,id=px*16384+pz;
  if(!grid.has(id))grid.set(id,fine?springNode(r,px,pz):terrainHeight(r,px,pz));
  return grid.get(id);
 };
 // Both diagonals are assembled in mesh order. Derive height and
 // gradient from the very same triangle, including on the shared seam.
 if(pinePartner(r)&&z< -1092){
  const east=u+v>1,h10=node(1,0),h01=node(0,1),tip=east?node(1,1):node(0,0);
  if(contact){
   contact.floorX=(east?tip-h01:h10-tip)/step;
   contact.floorZ=(east?tip-h10:h01-tip)/step;
  }
  return east?(u+v-1)*tip+(1-u)*h01+(1-v)*h10:(1-u-v)*tip+u*h10+v*h01;
 }
 const east=u>v,h00=node(0,0),h11=node(1,1),tip=east?node(1,0):node(0,1);
 if(contact){
  contact.floorX=(east?tip-h00:h11-tip)/step;
  contact.floorZ=(east?h11-tip:tip-h00)/step;
 }
 return (1-Math.max(u,v))*h00+Math.min(u,v)*h11+Math.abs(u-v)*tip;
}
