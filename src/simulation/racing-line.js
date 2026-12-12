// One sample per four metres. Distances along a shortcut use its own arc length.
function planCourse(r) {
 const result={};
 for(const branch of [null,...r.topology.branches]){
  const loop=!branch, length=branch?branch.length:r.length, count=Math.ceil(length/4),step=length/count,n=loop?count:count+1;
  const points=Array.from({length:n},(_,i)=>branch?branch.at(branch.stationAtMetres(i*step)):r.at(i*step));
  const index=i=>loop?mod(i,n):clamp(i,0,n-1),lane=new Float64Array(n),next=new Float64Array(n);
  for(let pass=0;pass<54;pass++){
   const spread=pass<24?6:pass<42?4:2;
   for(let i=0;i<n;i++){
    const q=points[i],l=index(i-spread),h=index(i+spread),p=points[l],v=points[h];
    const mx=(p.x-p.fz*lane[l]+v.x-v.fz*lane[h])*.5-q.x,mz=(p.z+p.fx*lane[l]+v.z+v.fx*lane[h])*.5-q.z;
    const margin=Math.max(0,q.w*.73-1.15)*(loop?1:smooth01(Math.min(i,n-1-i)/11));
    next[i]=clamp(lerp(lane[i],-q.fz*mx+q.fx*mz,.43),-margin,margin);
   }lane.set(next);
  }
  const x=points.map((q,i)=>q.x-q.fz*lane[i]),z=points.map((q,i)=>q.z+q.fx*lane[i]),yaw=points.map((_,i)=>Math.atan2(x[index(i+1)]-x[index(i-1)],z[index(i-1)]-z[index(i+1)]));
  const curve=points.map((_,i)=>wrap(yaw[index(i+2)]-yaw[index(i-2)])/Math.max(1,Math.hypot(x[index(i+2)]-x[index(i-2)],z[index(i+2)]-z[index(i-2)])));
  const speeds=curve.map((k,i)=>Math.min(70,Math.sqrt((points[i].kind==='ice'?48:65)/Math.max(.001,Math.abs(k))),1.78/Math.max(.001,Math.abs(k))));
  for(let cycle=0;cycle<(loop?2:1);cycle++)for(let i=n-1;i>=0;i--){const j=index(i+1);speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[j]**2+2*13*step));}
  const values=[];for(let i=0;i<n;i++)values.push(Math.round(lane[i]*100),Math.round(curve[i]*10000),Math.round(speeds[i]*10));
  result[branch?.id||MAIN_LINE]={step,values};
 }
 return result;
}
function readLine(r,q){
 const lines=r.racingLines||(r.racingLines=planCourse(r)),branch=r.topology.lines.get(q.line),{step,values}=lines[q.line];
 const u=(branch?branch.metresAt(q.s):q.s)/step,n=values.length/3,i=Math.min(n-1,Math.floor(u)),j=branch?Math.min(n-1,i+1):(i+1)%n,t=u-i;
 return {lane:lerp(values[i*3],values[j*3],t)*.01,curve:lerp(values[i*3+1],values[j*3+1],t)*.0001,speed:lerp(values[i*3+2],values[j*3+2],t)*.1};
}
