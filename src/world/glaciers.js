function glacierMass(r,start,end){
 const pass=r.topology.branches.find(b=>b.lift&&b.start<start&&b.end>end),m=new Mesh(),count=Math.ceil((end-start)/8),rock=col(0x536d82),firn=col(0xc9e1e4);
 function row(s,i){
  const q=r.at(s),f=pass.at(s),lane=pass.offsetAt(s),w=q.w+2.1,inner=iceArch(r,s,i);
  const point=(d,h)=>[q.x-q.fz*d,h,q.z+q.fx*d],depth=Math.max(20,f.h-q.h);
  const lateral=p=>-(p[0]-q.x)*q.fz+(p[2]-q.z)*q.fx;
  const crest=d=>{const distance=Math.abs(d-lane),cut=Math.max(0,distance-f.w-3);
   return f.h-.73+Math.min(1,cut/22)*(2.8*Math.sin(i*.19+d*.041)+1.8*Math.cos(i*.41-d*.075))-.085*cut;};
  const shoulders=[-1,1].map(sign=>{
   const d=sign*(77+Math.abs(pass.offset)*.55+8*Math.sin(i*.13+sign)),x=q.x-q.fz*d,z=q.z+q.fx*d;
   const ground=r.frozen?terrainHeight(r,x,z)-1:-2;
   return [point(d,ground),point(d*.79,q.h+depth*.24+3*Math.sin(i*.28)),point(d*.61,crest(d*.61)-3.8)];});
  const upper=inner.map(v=>{const d=lateral(v);return point(d,crest(d));});
  return {outer:[...shoulders[0],...upper,...shoulders[1].reverse()],inner,upper,q,w};
 }
 let prev=row(start,0);
 for(let i=0;i<=count;i++){
  const cur=i?row(lerp(start,end,i/count),i):prev;
  if(i)for(let j=0;j<cur.outer.length-1;j++){
   const edge=Math.min(j,cur.outer.length-2-j),stone=edge===0?rock:edge===1?col(0x8099aa):firn,c=tone(stone,.94+.058*Math.sin(i*.56+j*2));
   m.tri(prev.outer[j],cur.outer[j],cur.outer[j+1],c);m.tri(prev.outer[j],cur.outer[j+1],prev.outer[j+1],tone(c,1.037));
  }
  if(i===0||i===count){
   for(let j=0;j<cur.inner.length-1;j++){const a=cur.inner[j],b=cur.inner[j+1],c=cur.upper[j+1],d=cur.upper[j];
    const rim=(v,top)=>v.map((n,k)=>lerp(n,top[k],.19));const l=rim(a,d),h=rim(b,c);
    m.quad(a,b,h,l,col(0x94c6ce));m.tri(l,h,c,tone(rock,.91+j*.035));m.tri(l,c,d,tone(rock,1+j*.027));}
   for(const sign of [-1,1]){const side=sign<0?0:cur.outer.length-1,step=-sign,anchor=cur.inner[sign<0?0:8];
    for(let j=0;j<3;j++)m.tri(anchor,cur.outer[side+j*step],cur.outer[side+(j+1)*step],tone(rock,.91+j*.09));}
  }
  prev=cur;
 }
 // The daylight approaches are cut into solid shoulders. Leave the lower portal clear.
 for(const [from,to] of [[pass.start,start],[end,pass.end]]){
  let last;const n=Math.ceil((to-from)/4);
  for(let i=0;i<=n;i++){
   const s=lerp(from,to,i/n),f=pass.at(s),q=r.at(s),offset=pass.offsetAt(s),row=[];
   for(const sign of [-1,1]){
    const d=drivingWidth(f)*sign,edge=[f.x-f.fz*d,surfaceAt(r,f,f.x-f.fz*d,f.z+f.fx*d)-.12,f.z+f.fx*d];
    const toward=Math.sign(offset)===-sign,clearance=Math.max(0,Math.abs(offset)-drivingWidth(q)-Math.abs(d)-1);
    const run=toward?Math.min(14,clearance):15+.38*Math.max(0,f.h-q.h);
    const x=edge[0]-f.fz*sign*run,z=edge[2]+f.fx*sign*run;
    const base=r.frozen?terrainHeight(r,x,z):toward?q.h-1.2:-1.5;
    row.push([edge,[x,Math.min(edge[1]-.22,base),z]]);
   }
   if(last)for(let side=0;side<2;side++){const [a,b]=last[side],[c,d]=row[side];m.quad(a,c,d,b,tone(side?col(0x90a8b5):col(0xb7ced2),.95+.035*Math.sin(i*.72)));}
   last=row;
  }
 }
 return m.seal();
}

// The snowy shoulders, roof and daylight approaches carry vehicles on their visible triangles.
// Index only faces that can support a hull from above. The tunnels remain driveable below them.
function buildGlacierGround(r,world){
 const cells=new Map();world.glaciers=[];
 for(const [start,end] of r.caves){
  const mesh=glacierMass(r,start,end),data=mesh.data;world.glaciers.push(mesh);
  for(let i=0;i<data.length;i+=3*STRIDE){
   const x=data[i],y=data[i+1],z=data[i+2],bx=data[i+STRIDE]-x,bz=data[i+STRIDE+2]-z,cx=data[i+2*STRIDE]-x,cz=data[i+2*STRIDE+2]-z;
   const det=bx*cz-bz*cx;if(Math.abs(det)<.001||Math.abs(data[i+7])<.22)continue;
   const face={x,y,z,bx,bz,cx,cz,inv:1/det,gx:-data[i+6]/data[i+7],gz:-data[i+8]/data[i+7]};
   for(let u=Math.floor((x+Math.min(0,bx,cx))/24);u<=Math.floor((x+Math.max(0,bx,cx))/24);u++){
    for(let v=Math.floor((z+Math.min(0,bz,cz))/24);v<=Math.floor((z+Math.max(0,bz,cz))/24);v++){
     const key=u+','+v;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(face);
    }
   }
  }
 }
 world.snowCells=cells;
}
function rideGlacierGround(b,cells){
 const faces=cells.get(Math.floor(b.x/24)+','+Math.floor(b.z/24));if(!faces)return;
 for(const f of faces){
  const x=b.x-f.x,z=b.z-f.z,u=(x*f.cz-z*f.cx)*f.inv,v=(f.bx*z-f.bz*x)*f.inv;
  if(u<-.0001||v<-.0001||u+v>1.0001)continue;
  const h=f.y+x*f.gx+z*f.gz;
  if(h<=b.floor||h>b.y+.78)continue;
  b.floor=h;b.floorX=f.gx;b.floorZ=f.gz;b.surface='snow';
 }
}
