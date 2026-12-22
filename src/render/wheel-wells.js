// Cut each wheel well once at build time. Clip in model space against the
// outer side of a half-cylinder, preserving the original panel normals.
function wheelWells(m,id,lite){
 const v=VEHICLES[id],r=wheelRadius(id),ry=r-.4,steps=lite?6:11;
 const wells=wheelLayouts[id].filter(([sx])=>sx).map(([sx,sz])=>{
  const side=Math.sign(sx),x=Math.abs(sx)*v.width-.215,z=sz*v.length,rad=r+.078;
  const planes=[[0,0,1,z+rad],[0,0,-1,rad-z],[-side,0,0,-x]];
  for(let i=1;i<steps;i++){
   const a=PI*i/steps,c=Math.cos(a),s=Math.sin(a);
   planes.push([0,s,c,rad+c*z+s*ry]);
  }
  return {side,x,z,rad,planes};
 });
 const input=m.data,out=[];
 const triangulate=poly=>{
  for(let k=2;k<poly.length;k++)out.push(...poly[0],...poly[k-1],...poly[k]);
 };
 function cut(poly,index){
  for(let w=index;w<wells.length;w++){
   const {side,x,z,rad,planes}=wells[w];
   if(poly.every(p=>p[0]*side<x)||poly.every(p=>p[1]>ry+rad)||
      poly.every(p=>p[2]>z+rad)||poly.every(p=>p[2]<z-rad))continue;
   for(const [a,b,c,k] of planes){
    const keep=[],inside=[];
    let p=poly.at(-1),d=a*p[0]+b*p[1]+c*p[2]-k;
    for(const q of poly){
     const f=a*q[0]+b*q[1]+c*q[2]-k;
     if((d>0)!==(f>0)){
      const cross=p.map((u,i)=>lerp(u,q[i],d/(d-f)));
      keep.push(cross);inside.push(cross);
     }
     (f>0?keep:inside).push(q);p=q;d=f;
    }
    if(keep.length>=3)cut(keep,w+1);
    if(inside.length<3)return;
    poly=inside;
   }
   return;
  }
  triangulate(poly);
 }
 for(let j=0;j<input.length;j+=27)cut([input.slice(j,j+9),input.slice(j+9,j+18),input.slice(j+18,j+27)],0);
 m.data=out;
}

