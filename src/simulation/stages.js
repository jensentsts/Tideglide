// Keep the authored survey stakes stable while bending the stretches
// between them. Re-measure the actual arc so distances and grades agree.
function followContours(points,arc,turns){
 if(!turns?.length)return s=>s;
 const old=arc.slice(),source=points.slice();
 let j=0;
 for(let i=1;i<points.length-1;i++){
  const s=old[i];
  while(j<turns.length&&s>turns[j][1])j++;
  if(j>=turns.length)break;
  const [a,b,offset]=turns[j];
  if(s<=a)continue;
  const l=source[i-1],r=source[i+1],dx=r[0]-l[0],dz=r[1]-l[1];
  const f=offset*Math.sin(Math.PI*(s-a)/(b-a))**3/Math.hypot(dx,dz);
  const [x,z]=source[i];points[i]=[x-dz*f,z+dx*f];
 }
 for(let i=1;i<points.length;i++)arc[i]=arc[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
 return s=>{
  let i=0,k=old.length-1;
  while(k>i+1){const m=(i+k)>>1;if(old[m]>s)k=m;else i=m;}
  return lerp(arc[i],arc[k],(s-old[i])/(old[k]-old[i]));
 };
}
function moveStakes(tour,station){
 const positions=(rows,count)=>rows?.map(row=>row.map((x,i)=>i<count?station(x):x));
 return {...tour,narrows:positions(tour.narrows,4),crossings:positions(tour.crossings,2),hills:positions(tour.hills,4),
  bridges:positions(tour.bridges,2),charges:tour.charges.map(station),
  devices:tour.devices.map(d=>({...d,s:station(d.s),at:station(d.at),end:station(d.end)}))};
}
// New roads meet the surveyed harbour, junction and tunnel approaches on
// their tangents. Each control is an intersection plus a radius in metres.
// A 90 degree corner keeps its full change of direction between straights.
function surveyStages(base,tour){
 const points=[],indices=[],stages=[],corners=[];
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 let next=0,total=0;
 const push=p=>{
  if(points.length){
   const len=distance(points.at(-1),p);
   if(len<1e-6)return;
   total+=len;
  }
  points.push(p);
 };
 function retain(end){for(;next<=end;next++){push(base[next]);indices[next]=points.length-1;}}
 for(const leg of tour.legs){
  const first=tour.start?0:Math.round(leg.from*40),last=tour.start?1:Math.round(leg.to*40);
  retain(first);
  const extend=(i,step,length)=>{
   const a=base[i],b=base[i+step],k=-length/distance(a,b);
   return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
  };
  const start=total,stage={name:leg.name,start,turns:[],theme:leg.theme};
  const knots=[base[first],...leg.path.map((p,i)=>p.length>2?p:[...extend(i===0?first:last,i===0?-1:1,p[0]),p[1]]),base[last]];
  const straight=end=>{
   const a=points.at(-1),count=Math.ceil(distance(a,end)/2);
   for(let i=1;i<=count;i++)push([lerp(a[0],end[0],i/count),lerp(a[1],end[1],i/count)]);
  };
  let used=0;
  for(let i=1;i<knots.length-1;i++){
   const a=knots[i-1],b=knots[i],c=knots[i+1];
   const yaw=(u,v)=>Math.atan2(v[1]-u[1],v[0]-u[0]),head=yaw(a,b),angle=wrap(yaw(b,c)-head);
   if(Math.abs(angle)<.00001){straight(b);used=0;continue;}
   const radius=b[2],tangent=radius*Math.tan(Math.abs(angle)/2),sign=Math.sign(angle);
   if(tangent+used>distance(a,b)+.01||tangent>distance(b,c)+.01)throw Error(leg.name+' bend '+i+' needs '+Math.ceil(tangent+used)+' / '+Math.round(distance(a,b))+' m, exit '+Math.ceil(tangent)+' / '+Math.round(distance(b,c)));
   used=tangent;
   const x=b[0]-Math.cos(head)*tangent,z=b[1]-Math.sin(head)*tangent;
   straight([x,z]);
   const arc=radius*Math.abs(angle),steps=Math.ceil(arc/1.25);
   const corner={start:total,s:total+arc/2,end:total+arc,angle,radius};
   stage.turns.push(corner);corners.push(corner);
   for(let j=1;j<=steps;j++){
    const t=head+j*angle/steps;
    push([x+sign*radius*(Math.sin(t)-Math.sin(head)),z-sign*radius*(Math.cos(t)-Math.cos(head))]);
   }
  }
  straight(base[last]);stage.end=total;stages.push(stage);
  for(;next<=last;next++)indices[next]=lerp(indices[first],points.length-1,(next-first)/(last-first));
 }
 retain(base.length-1);
 return {points,indices,stages,corners};
}

