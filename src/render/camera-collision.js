// Static render triangles include both decks of a crossing, cave walls, roofs and street furniture.
// Keep the index with the cached scene. Physics workers never need to construct it.
const cameraIndices=new WeakMap();
let cameraScene=null;
function bindCameraWorld(world,meshes){cameraScene={world,meshes};}
function cameraIndex(world){
 if(!cameraScene||cameraScene.world!==world)return null;
 const parts=cameraScene.meshes;
 let grid=cameraIndices.get(parts);
 if(!grid){grid=new CameraTriangleGrid(parts);cameraIndices.set(parts,grid);}
 return grid;
}
class CameraTriangleGrid{
 constructor(meshes){
  const capacity=meshes.reduce((n,m)=>n+Math.floor(m.data.length/27),0);
  this.faces=new Float32Array(capacity*18);this.seen=new Uint32Array(capacity);this.stamp=0;
  this.cells=new Map();this.large=[];let count=0;
  for(const mesh of meshes){const d=mesh.data;
   for(let i=0;i+26<d.length;i+=27){
    const ax=d[i],ay=d[i+1],az=d[i+2],bx=d[i+9],by=d[i+10],bz=d[i+11],cx=d[i+18],cy=d[i+19],cz=d[i+20];
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);if(len<.0001)continue;
    const x0=Math.min(ax,bx,cx),z0=Math.min(az,bz,cz),x1=Math.max(ax,bx,cx),z1=Math.max(az,bz,cz);
    const id=count++,first=Math.floor(x0/18),last=Math.floor(x1/18),low=Math.floor(z0/18),high=Math.floor(z1/18);
    this.faces.set([ax,ay,az,bx,by,bz,cx,cy,cz,nx/len,ny/len,nz/len,x0,Math.min(ay,by,cy),z0,x1,Math.max(ay,by,cy),z1],id*18);
    if((last-first+1)*(high-low+1)>70){this.large.push(id);continue;}
    for(let x=first;x<=last;x++)for(let z=low;z<=high;z++){
     const key=x*65536+z;let bucket=this.cells.get(key);if(!bucket){bucket=[];this.cells.set(key,bucket);}bucket.push(id);
    }
   }
  }
 }
 sweep(p,q,radius=.32){
  const d=sub(q,p),len=dot3(d,d),result={t:1,n:[0,0,0]};if(len<1e-12)return result;
  const lo=p.map((x,i)=>Math.min(x,q[i])-radius),hi=p.map((x,i)=>Math.max(x,q[i])+radius),f=this.faces;
  if(++this.stamp===0xffffffff){this.seen.fill(0);this.stamp=1;}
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
  const test=id=>{
   if(this.seen[id]===this.stamp)return;this.seen[id]=this.stamp;
   const k=id*18;
   if(f[k+12]>hi[0]||f[k+15]<lo[0]||f[k+13]>hi[1]||f[k+16]<lo[1]||f[k+14]>hi[2]||f[k+17]<lo[2])return;
   const ax=f[k],ay=f[k+1],az=f[k+2],bx=f[k+3],by=f[k+4],bz=f[k+5],cx=f[k+6],cy=f[k+7],cz=f[k+8];
   const nx=f[k+9],ny=f[k+10],nz=f[k+11],at=(p[0]-ax)*nx+(p[1]-ay)*ny+(p[2]-az)*nz,rate=d[0]*nx+d[1]*ny+d[2]*nz;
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
  };
  for(const id of this.large)test(id);
  for(let x=Math.floor(lo[0]/18);x<=Math.floor(hi[0]/18);x++)for(let z=Math.floor(lo[2]/18);z<=Math.floor(hi[2]/18);z++){
   const bucket=this.cells.get(x*65536+z);if(bucket)for(const id of bucket)test(id);
  }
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
