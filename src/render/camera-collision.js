// Static render triangles include both decks of a crossing, cave walls, roofs and street furniture.
// Keep the index with the cached scene. Physics workers never need to construct it.
const cameraIndices=new WeakMap();
let cameraScene=null;
function bindCameraWorld(world,meshes){cameraScene=meshes?{world,meshes}:null;}
function cameraIndex(world){
 if(!cameraScene||cameraScene.world!==world)return null;
 const parts=cameraScene.meshes;
 let grid=cameraIndices.get(parts);
 if(!grid){grid=new CameraTriangleGrid(parts);cameraIndices.set(parts,grid);}
 return grid;
}
class CameraTriangleGrid{
 constructor(meshes){
  // Only index spans into the original geometry. Copying 18 floats and a
  // visit stamp per triangle costs more than the alpine landscape itself
  // once the array buckets and the GPU copy are taken into account.
  this.cells=new Map();this.large=[];this.stamp=0;this.ranges=0;
  const add=(mesh,first,end,x,y,z,X,Y,Z)=>{
   if(end===first)return;
   const range={mesh,first,end,x,y,z,X,Y,Z,stamp:0};this.ranges++;
   const a=Math.floor(x/18),b=Math.floor(X/18),c=Math.floor(z/18),d=Math.floor(Z/18);
   if((b-a+1)*(d-c+1)>70){this.large.push(range);return;}
   for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
    const key=i*65536+j;
    let bucket=this.cells.get(key);if(!bucket)this.cells.set(key,bucket=[]);
    bucket.push(range);
   }
  };
  for(const mesh of meshes){
   if(mesh.silhouette||mesh.railSpans&&!mesh.railSpans[0]?.prop)continue;
   const d=mesh.data,loose=mesh.railSpans,bands=mesh.botany;
   let span=0,leaf=0,start=0,x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
   const flush=end=>{
    add(mesh,start,end,x,y,z,X,Y,Z);start=end;
    x=y=z=Infinity;X=Y=Z=-Infinity;
   };
   for(let i=0;i<d.length;){
    // Perforated leaf cards and detachable pieces are not solid walls.
    // The trunk and the engine-owned, breakable bodies still collide.
    if(loose&&loose[span]?.begin===i){
     flush(i);i=start=loose[span++].end;
     if(bands)while(leaf<bands.length&&bands[leaf]<i)leaf+=2;
     continue;
    }
    if(bands&&bands[leaf]===i){
     flush(i);do{i+=54;leaf+=2;}while(bands[leaf]===i);
     start=i;continue;
    }
    const ax=d[i],ay=d[i+1],az=d[i+2],bx=d[i+9],by=d[i+10],bz=d[i+11],cx=d[i+18],cy=d[i+19],cz=d[i+20];
    if(i>start&&(i===mesh.groundEnd||i-start>=432||ax<x-9||ax>X+9||az<z-9||az>Z+9))flush(i);
    x=Math.min(x,ax,bx,cx);X=Math.max(X,ax,bx,cx);
    y=Math.min(y,ay,by,cy);Y=Math.max(Y,ay,by,cy);
    z=Math.min(z,az,bz,cz);Z=Math.max(Z,az,bz,cz);i+=27;
   }
   flush(d.length);
  }
 }
 visit(lo,hi,body,fn){
  const stamp=++this.stamp;
  const test=r=>{
   if(r.stamp===stamp)return;r.stamp=stamp;
   if(r.x>hi[0]||r.X<lo[0]||r.y>hi[1]||r.Y<lo[1]||r.z>hi[2]||r.Z<lo[2]||
      body&&(r.mesh.collision||r.mesh.farmland||r.end<=r.mesh.groundEnd||r.Y-r.y<.065))return;
   const f=r.mesh.data;
   for(let i=r.first;i<r.end;i+=27){
    const ax=f[i],az=f[i+2],bx=f[i+9],bz=f[i+11],cx=f[i+18],cz=f[i+20];
    if(Math.min(ax,bx,cx)>hi[0]||Math.max(ax,bx,cx)<lo[0]||Math.min(az,bz,cz)>hi[2]||Math.max(az,bz,cz)<lo[2])continue;
    const ay=f[i+1],by=f[i+10],cy=f[i+19];
    if(Math.min(ay,by,cy)>hi[1]||Math.max(ay,by,cy)<lo[1])continue;
    if(body){
     // A steep cascade is fluid. It must not stop a car like a cliff.
     const m=f[i+6]**2+f[i+7]**2+f[i+8]**2;
     if(m>=1.15**2&&m<=1.43**2)continue;
    }
    fn(ax,ay,az,bx,by,bz,cx,cy,cz);
   }
  };
  for(const r of this.large)test(r);
  for(let x=Math.floor(lo[0]/18);x<=Math.floor(hi[0]/18);x++)for(let z=Math.floor(lo[2]/18);z<=Math.floor(hi[2]/18);z++){
   const bucket=this.cells.get(x*65536+z);if(bucket)for(const r of bucket)test(r);
  }
 }
 // A static object without a custom collider gets a local box and a
 // hull-height cross section. Cutting to the occupied height leaves the
 // space below bridges, shop awnings and suspended cables open.
 contact(g,hull){
  const b=g.b,x=b.x,z=b.z;
  const bottom=hull?hull[0]:b.y-.23,top=hull?hull[1]:b.y+roofHeight[g.vehicle];
  let best=null;
  const shape={x,z,radius:4,outline:[]};
  this.visit([x-4,bottom,z-4],[x+4,top,z+4],true,(ax,ay,az,bx,by,bz,cx,cy,cz)=>{
   const low=Math.min(ay,by,cy),high=Math.max(ay,by,cy);
   if(high-low<.065||high<bottom+.035)return;
   const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
   if(nx*nx+nz*nz<=ny*ny*.85+1e-12)return;
   const poly=shape.outline;poly.length=0;
   const clip=(x0,y0,z0,x1,y1,z1)=>{
    if(y0>=bottom&&y0<=top)poly.push([x0,z0]);
    if(y1===y0)return;
    const cut=y=>{
     const u=(y-y0)/(y1-y0);
     if(u>0&&u<1)poly.push([x0+u*(x1-x0),z0+u*(z1-z0)]);
    };
    if(y1>y0){cut(bottom);cut(top);}else{cut(top);cut(bottom);}
   };
   clip(ax,ay,az,bx,by,bz);clip(bx,by,bz,cx,cy,cz);clip(cx,cy,cz,ax,ay,az);
   if(poly.length<2)return;
   const c=hullContact(b,shape,null,g.vehicle);
   if(c&&(!best||c.depth>best.depth)){c.y=clamp(b.y+.27,low,high);best=c;}
  });
  return best;
 }
 sweep(p,q,radius=.32){
  const d=sub(q,p),len=dot3(d,d),result={t:1,n:[0,0,0]};if(len<1e-12)return result;
  const lo=p.map((x,i)=>Math.min(x,q[i])-radius),hi=p.map((x,i)=>Math.max(x,q[i])+radius);
  const hit=(t,nx,ny,nz)=>{if(t>=0&&t<result.t){const mag=Math.hypot(nx,ny,nz)||1;result.t=t;result.n=[nx/mag,ny/mag,nz/mag];}};
  // Moving point vs cylinder side or spherical cap, using the earliest approaching root.
  function rootTime(wx,wy,wz,dx,dy,dz){
   const speed=dx*dx+dy*dy+dz*dz,approach=wx*dx+wy*dy+wz*dz;
   if(approach>=-1e-10||speed<1e-12)return Infinity;
   const separation=wx*wx+wy*wy+wz*wz-radius*radius;
   if(separation<=0)return 0;
   const discr=approach*approach-speed*separation;
   return discr<0?Infinity:separation/(-approach+Math.sqrt(discr));
  }
  function edge(ax,ay,az,bx,by,bz){
   const ux=bx-ax,uy=by-ay,uz=bz-az,length=ux*ux+uy*uy+uz*uz,px=p[0]-ax,py=p[1]-ay,pz=p[2]-az;
   let t=rootTime(px,py,pz,...d);
   if(t<result.t)hit(t,px+t*d[0],py+t*d[1],pz+t*d[2]);
   if(length<1e-12)return;
   const start=(px*ux+py*uy+pz*uz)/length,rate=(d[0]*ux+d[1]*uy+d[2]*uz)/length;
   const wx=px-start*ux,wy=py-start*uy,wz=pz-start*uz,dx=d[0]-rate*ux,dy=d[1]-rate*uy,dz=d[2]-rate*uz;
   t=rootTime(wx,wy,wz,dx,dy,dz);
   if(t<result.t&&start+t*rate>=0&&start+t*rate<=1)hit(t,wx+t*dx,wy+t*dy,wz+t*dz);
  }
  this.visit(lo,hi,false,(ax,ay,az,bx,by,bz,cx,cy,cz)=>{
   const x=bx-ax,y=by-ay,z=bz-az,X=cx-ax,Y=cy-ay,Z=cz-az;
   let nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X;
   const norm=Math.sqrt(nx*nx+ny*ny+nz*nz);if(norm<.0001)return;
   nx/=norm;ny/=norm;nz/=norm;
   const at=(p[0]-ax)*nx+(p[1]-ay)*ny+(p[2]-az)*nz,rate=d[0]*nx+d[1]*ny+d[2]*nz;
   if(at>radius&&at+rate*result.t>radius||at< -radius&&at+rate*result.t< -radius)return;
   if(at*rate<0&&Math.abs(rate)>1e-12){
    const sign=at>0?1:-1,t=Math.max(0,(sign*radius-at)/rate);
    if(t<result.t){
     const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,wx=p[0]+t*d[0]-ax,wy=p[1]+t*d[1]-ay,wz=p[2]+t*d[2]-az;
     const uu=ux*ux+uy*uy+uz*uz,vv=vx*vx+vy*vy+vz*vz,uv=ux*vx+uy*vy+uz*vz,wu=wx*ux+wy*uy+wz*uz,wv=wx*vx+wy*vy+wz*vz;
     const area=uu*vv-uv*uv,u=vv*wu-uv*wv,v=uu*wv-uv*wu;
     if(u>=-1e-7&&v>=-1e-7&&u+v<=area+1e-7){hit(t,sign*nx,sign*ny,sign*nz);return;}
    }
   }
   edge(ax,ay,az,bx,by,bz);edge(bx,by,bz,cx,cy,cz);edge(cx,cy,cz,ax,ay,az);
  });
  return result;
 }
}
function cameraSlide(grid,start,goal,radius=.32){
 if(!grid)return goal;
 let pos=start,travel=sub(goal,start);
 for(let i=0;i<3&&dot3(travel,travel)>.000001;i++){
  const next=add(pos,travel),hit=grid.sweep(pos,next,radius);if(hit.t===1)return next;
  const t=Math.max(0,hit.t-.018/Math.sqrt(dot3(travel,travel)));pos=add(pos,mul(travel,t));
  const rest=mul(travel,1-t);travel=sub(rest,mul(hit.n,Math.min(0,dot3(rest,hit.n))));
 }
 return pos;
}
