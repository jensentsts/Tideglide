function hullFootprint(a){
 const b=a.b,fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),size=a.model;
 return contactHull.map(([side,along])=>[b.x-fz*side*size.width+fx*along*size.length,b.z+fx*side*size.width+fz*along*size.length]);
}
function vehicleContact(a,d){
 const b=a.b,c=d.b,dx=b.x-c.x,dz=b.z-c.z;
 if(dx*dx+dz*dz>49)return null;
 const [bottomA,topA]=chassisBounds(a),[bottomB,topB]=chassisBounds(d);
 const vertical=Math.min(topB-bottomA,topA-bottomB);
 if(vertical<=0||(!b.flight&&!c.flight&&!b.tumbling&&!c.tumbling&&Math.abs(b.y-c.y)>1.46))return null;
 const one=hullFootprint(a),two=hullFootprint(d);let overlap=Infinity,nx=0,nz=0;
 for(const hull of [one,two])for(let i=0;i<hull.length;i++){
  const p=hull[i],q=hull[(i+1)%hull.length],ex=q[0]-p[0],ez=q[1]-p[1],len=Math.hypot(ex,ez),x=-ez/len,z=ex/len;
  let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;
  for(let j=0;j<one.length;j++){const u=one[j][0]*x+one[j][1]*z,v=two[j][0]*x+two[j][1]*z;amin=Math.min(amin,u);amax=Math.max(amax,u);bmin=Math.min(bmin,v);bmax=Math.max(bmax,v);}
  const depth=Math.min(amax-bmin,bmax-amin);if(depth<=0)return null;
  if(depth<overlap){overlap=depth;const sign=dx*x+dz*z>=0?1:-1;nx=x*sign;nz=z*sign;}
 }
 if((b.flight||c.flight)&&vertical<overlap&&Math.abs(b.y-c.y)>.62){
  const ny=b.y>c.y?1:-1;
  return {nx:0,nz:0,ny,overlap:vertical,x:(b.x+c.x)*.5,z:(b.z+c.z)*.5,y:ny>0?topB:topA};
 }
 function support(hull,sign){let edge=-Infinity,x=0,z=0,count=0;for(const p of hull)edge=Math.max(edge,sign*(p[0]*nx+p[1]*nz));
  for(const p of hull)if(edge-sign*(p[0]*nx+p[1]*nz)<.11){x+=p[0];z+=p[1];count++;}return [x/count,z/count];}
 const p=support(one,-1),q=support(two,1);
 return {nx,nz,overlap,x:(p[0]+q[0])*.5,z:(p[1]+q[1])*.5};
}
function contactFeedback(a,x,z,nx,nz,closing,height=null){
 if(closing<1.25||a.seaTime-a.lastImpact<.19)return;
 const b=a.b,strength=clamp(.18+closing/19,0,1),side=nx*Math.cos(b.yaw)+nz*Math.sin(b.yaw);
 a.lastImpact=a.seaTime;a.impact=strength;a.impactSide=side;a.eventAt=a.t;a.lastEvent='';
 a.hitSpot={x,y:height??b.y+.40,z,nx,nz,wet:b.land<.5&&!b.flight&&height===null,strength,t:a.seaTime};
 if(a.hitSpot.wet){const h=waterHeight(x,z,a.seaTime,a.r.id);splashRing(a,x,z,.7+1.5*strength);
  for(let i=0;i<6+strength*11;i++){const rand=a.sprayRandom,ang=rand()*TAU,s=1+rand()*4;
   drop(a,x,h+.14,z,(Math.cos(ang)+.85*nx)*s+b.vx*.18,1.7+rand()*3,(Math.sin(ang)+.85*nz)*s+b.vz*.18,.038+rand()*.095,.52+rand()*.30);}
 }
}
function applyCarContact(m,a,d){
  const b=a.b,c=d.b;if(a.done||d.done||a.seaTime<a.respawnUntil||d.seaTime<d.respawnUntil)return;
  const h=vehicleContact(a,d);if(!h)return;
  const {nx,nz,x,z}=h,ma=1/a.model.mass,mb=1/d.model.mass;
  if(h.ny){
   const j=1.16*Math.max(0,-(b.vy-c.vy)*h.ny)/(ma+mb);
   b.vy+=j*h.ny*ma;c.vy-=j*h.ny*mb;
   rollImpact(a,x,h.y,z,0,j*h.ny*ma,0);rollImpact(d,x,h.y,z,0,-j*h.ny*mb,0);
   const freeA=b.flight?ma:0,freeB=c.flight?mb:0,sep=(h.overlap+.002)/(freeA+freeB);
   b.y+=h.ny*sep*freeA;c.y-=h.ny*sep*freeB;
   contactFeedback(a,x,z,0,0,j*ma,h.y);contactFeedback(d,x,z,0,0,j*mb,h.y);
   return;
  }
  const closing=-((b.vx-b.omega*(z-b.z)-c.vx+c.omega*(z-c.z))*nx+(b.vz+b.omega*(x-b.x)-c.vz-c.omega*(x-c.x))*nz);
  const spring=Math.max(bumperRebound(m,a,d,nx,nz,x,z,closing),bumperRebound(m,d,a,-nx,-nz,x,z,closing));
  const hit=solveContact(b,c,h,ma,mb,yawInverse(a.model),yawInverse(d.model),.12+spring,Math.min(contactFriction(b),contactFriction(c)));
  const sep=(h.overlap+.002)/(ma+mb);b.x+=nx*sep*ma;b.z+=nz*sep*ma;c.x-=nx*sep*mb;c.z-=nz*sep*mb;
  b.speed=Math.hypot(b.vx,b.vz);c.speed=Math.hypot(c.vx,c.vz);
  for(const car of [b,c]){if(car.speed>.1)car.travel=Math.atan2(car.vx,-car.vz);car.slip=wrap(motionHeading(car)-car.travel);}
  const impulse=Math.hypot(hit.normal,hit.tangent);
  if(impulse){
   const y=(b.y+c.y)*.5+.13,jx=hit.normal*nx-hit.tangent*nz,jz=hit.normal*nz+hit.tangent*nx;
   rollImpact(a,x,y,z,jx*ma,0,jz*ma);rollImpact(d,x,y,z,-jx*mb,0,-jz*mb);
  }
  contactFeedback(a,x,z,nx,nz,impulse*ma);contactFeedback(d,x,z,-nx,-nz,impulse*mb);
}
function traffic(m){
 const racers=m.racers;
 if(racers.length<=16){
  for(let i=0;i<racers.length;i++)for(let j=i+1;j<racers.length;j++)applyCarContact(m,racers[i],racers[j]);
  return;
 }
 const sorted=m.contactOrder??=racers.slice();
 sorted.sort((a,b)=>a.b.x-b.b.x||a.slot-b.slot);
 for(let i=0;i<sorted.length;i++){
  const a=sorted[i];for(let j=i+1;j<sorted.length;j++){
   const d=sorted[j];if(d.b.x-a.b.x>8)break;
   if(Math.abs(d.b.z-a.b.z)<=7)applyCarContact(m,a,d);
  }
 }
}
