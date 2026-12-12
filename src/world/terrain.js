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
 const h=7+.92*Math.sin(x*.007)+.68*Math.sin(z*.010),dx=.00644*Math.cos(x*.007),dz=.0068*Math.cos(z*.01);
 return {h,grade:dx*fx+dz*fz,bank:-dx*fz+dz*fx,kind:'street'};
}
function passBlend(s,start,end,run){
 const up=s<(start+end)*.5,u=sat((up?s-start:end-s)/run);
 return {v:smooth01(u),d:(up?1:-1)*6*u*(1-u)/run};
}
function glacierFloor(id,s,bed){
 if(id===9){bed.h=16+bed.h*1.24;bed.grade*=1.24;bed.bank*=1.24;}
 const cuts=TRACK_PLANS[id].forks;
 for(const pass of cuts){const [a,b]=pass.metres;if(s<a||s>b)continue;const dip=id===6?12:19,blend=passBlend(s,a,b,Math.min(187,(b-a)*.34));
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
 if(r.frozen)for(const pass of r.topology.branches)for(let s=pass.start-6;s<=pass.end+6;s+=7)add(r.at(s),65);
 if(r.district){const creek=r.topology.lines.get('millstream');for(let m=0;m<=creek.length;m+=5)add(creek.at(creek.stationAtMetres(m)),55);}
 r.terrainCells=cells;return cells;
}
function terrainHeight(r,x,z){
 if(!r.frozen&&!r.district)return ridgeSurface(x,z).h-.47;
 const ground=r.district?townSurface(x,z).h-.31:rawSnow(x,z)-.58,near=terrainSamples(r).get(Math.floor(x/48)+','+Math.floor(z/48));
 if(!near)return ground;
 let best=Infinity,p;for(const q of near){const d=(q.x-x)**2+(q.z-z)**2;if(d<best){best=d;p=q;}}
 const distance=Math.sqrt(best),inner=p.w+(r.district?2:12),mix=smooth01((distance-inner)/(r.district?9:24));
 return lerp(Math.min(ground,surfaceAt(r,p,x,z)-(r.district?1.9:1.5)),ground,mix);
}
function topAltitude(r){
 if(r.altitude!==undefined)return r.altitude;
 let top=0;for(let s=0;s<r.length;s+=4)top=Math.max(top,r.at(s).h);
 for(const b of r.topology.branches)for(let m=0;m<b.length;m+=4)top=Math.max(top,b.at(b.stationAtMetres(m)).h);
 return r.altitude=Math.round(top);
}
