// Each bank is swept along the road normal. Stop at the bisector with
// the next centre line, or sooner where a wide channel needs clearance.
function bankWidths(r){
 const n=Math.ceil(r.length/4),step=r.length/n;
 const rows=Array.from({length:n},(_,i)=>r.at(i*step));
 const bins=new Map(),bin=(x,z)=>Math.floor(x/144)*100000+Math.floor(z/144);
 const insert=p=>{const k=bin(p.x,p.z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p);};
 rows.forEach(insert);
 for(const b of r.topology.branches)for(let u=0;u<b.length;u+=4)insert(b.at(b.stationAtMetres(u)));
 const dry=q=>q.line===MAIN_LINE&&q.kind!=='water'&&q.kind!=='bridge'&&q.kind!=='dock';
 const reach=(p,side)=>70+22*Math.sin(p.s*.023+r.id)+9*Math.cos(p.s*.069)+(side>0?-17:14)*Math.sin(p.s*.035);
 const joins=[],levels=[];
 const banks=rows.map(p=>{
  const w=drivingWidth(p),k=bin(p.x,p.z);
  const width=[reach(p,-1),reach(p,1)],split=[Infinity,Infinity],room=[Infinity,Infinity],other=[null,null];
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
   const near=bins.get(k+dx*100000+dz);if(!near)continue;
   for(const q of near){
    const x=q.x-p.x,z=q.z-p.z,signed=z*p.fx-x*p.fz,across=Math.abs(signed),d2=x*x+z*z;
    if(across<.28||d2>288*288)continue;
    const distance=Math.abs(q.s-p.s);
    const arc=q.line===MAIN_LINE?Math.min(distance,r.length-distance):Infinity;
    // A shared entry lying wholly within this road does not consume
    // the opposite shoulder when the branch turns away.
    const dw=q.line===MAIN_LINE?0:w-drivingWidth(q);
    if(arc<9||across<=dw)continue;
    const j=signed>0?1:0;
    // |p + t*n - q| = t - dw. On one bend this gives its radius.
    // At a fork compare distances to the edges to allow narrow inlets.
    const bisector=(d2-dw*dw)/(2*(across-dw))-w;
    if(bisector<split[j]){split[j]=bisector;other[j]=q;}
    // Intersect the normal ray with the neighbouring road's footprint.
    // Longitudinal neighbours on this road share our own pavement.
    const along=x*p.fx+z*p.fz,radius=drivingWidth(q)+1.65;
    if(arc>Math.max(35,w+radius+6)&&Math.abs(along)<radius){
     const half=Math.sqrt(radius*radius-along*along);
     if(across+half>w+1.65)room[j]=Math.min(room[j],across-half-w);
    }
   }
  }
  const join=[0,0],level=[0,0];
  for(let j=0;j<2;j++){
   const q=other[j],side=j?1:-1,gap=split[j];
   if(q&&dry(p)&&dry(q)&&gap>0){
    const d=gap+w,x=p.x-p.fz*d*side,z=p.z+p.fx*d*side;
    const farSide=(z-q.z)*q.fx-(x-q.x)*q.fz>0?1:-1;
    const a=p.h+side*p.bank*w,b=q.h+farSide*q.bank*drivingWidth(q);
    // Close the inside of a bend where both sides are dry and at
    // compatible heights. On open shores the toe stays below water.
    const meet=smooth01((102-d)/20)*smooth01(Math.min(a,b)/3)*
     smooth01((room[j]-gap)/3)*smooth01((18-Math.abs(a-b))/9);
    if(meet>0){
     width[j]=Math.max(width[j],gap+2.8);
     join[j]=meet;
     level[j]=(a+b)*.5+.48*Math.sin(.096*x+.054*z);
    }
   }
   // A small overlap closes the triangular gaps between sampled contours.
   // A branch mouth can take the whole shoulder. Leave that side empty.
   const overlap=Math.min(2.8,.05*gap)*join[j];
   width[j]=Math.max(0,Math.min(width[j],gap+overlap,room[j]));
   level[j]=lerp(-1.3,level[j],join[j]);
  }
  joins.push(join);levels.push(level);
  return width;
 });
 // Narrow only the approach to a pinch. Never widen a protected channel.
 for(const sign of [1,-1])for(let i=0;i<n;i++){
  const j=mod(i*sign,n),next=mod(j+sign,n);
  for(let k=0;k<2;k++){
   banks[next][k]=Math.min(banks[next][k],banks[j][k]+step*1.85);
   levels[next][k]=Math.min(levels[next][k],levels[j][k]+step*1.1);
  }
 }
 return {banks,joins,levels,step};
}
// Gaps narrower than a car occur where two paved mouths already overlap.
const shoreMinimum=2.25;
function shoreSection(r,q,side){
 const {banks,joins,levels,step}=r.banks??=bankWidths(r);
 const f=q.s/step,i=Math.floor(f),k=side===1?1:0;
 const a=i%banks.length,b=(i+1)%banks.length,t=f-i;
 const breadth=lerp(banks[a][k],banks[b][k],t),join=lerp(joins[a][k],joins[b][k],t);
 const toe=lerp(levels[a][k],levels[b][k],t);
 const w=drivingWidth(q),edge=q.h+q.bank*side*w,s=q.s;
 const hills=side*(Math.sin(s*.006+1.7*r.id)+.42*Math.cos(s*.022))+.45;
 const inland=smooth01(hills),sand=q.kind==='sand',snow=q.kind==='ice';
 const shelves=Math.min(14,breadth*.78,Math.max(3.4,breadth*(.29+.21*join)));
 const flat=Math.min(2.6,shelves*.6);
 const seam=edge+side*q.bank*flat-.085;
 const shoulder=seam+(-.24+.42*Math.sin(s*.044+side)+.48*inland)*smooth01(shelves/3.4);
 const run=breadth-shelves,steep=smooth01(Math.abs(shoulder-toe)/Math.max(.1,run));
 const ridge=inland*Math.min(run*.26,sand?9:snow?27:21)*(.68+.26*Math.cos(s*.04)+.12*Math.sin(s*.117))*(1-.8*steep);
 // Spread the drop over the whole slope. A high bank starts descending
 // sooner, instead of losing nearly all its height in the last two faces.
 const slope=(u,rise)=>[shelves+run*u,lerp(shoulder,toe,lerp(smooth01(u),u,steep))+ridge*rise];
 const rows=[[0,edge],[flat,seam],[shelves,shoulder],slope(.18,.65),slope(.36,1),
  slope(.58,.68),slope(.80,.24),[breadth,toe]];
 return {q,w,side,rows,breadth,join};
}

function shoreHeight(section,out){
 const rows=section.rows;
 if(section.breadth<shoreMinimum||out>section.breadth)return -1.3;
 for(let i=1;i<rows.length;i++)if(out<=rows[i][0]){
  const a=rows[i-1],b=rows[i];
  return lerp(a[1],b[1],sat((out-a[0])/(b[0]-a[0])));
 }
 return -1.3;
}
function landUnderIsland(r,q,radius){
 return r.coastal&&q.line===MAIN_LINE&&q.h>0&&q.kind!=='bridge'&&q.kind!=='dock'&&
  q.dist-drivingWidth(q)<shoreSection(r,q,Math.sign(q.side)||1).breadth+radius+1;
}
function shorePoint(r,s,side,out){
 const q=r.at(s);
 if(!r.coastal||q.kind==='bridge'||q.kind==='dock'||q.kind==='water'||out<0)return null;
 const section=shoreSection(r,q,side);
 if(section.breadth<shoreMinimum||out>section.breadth)return null;
 const d=side*(section.w+out);
 return [q.x-q.fz*d,shoreHeight(section,out),q.z+q.fx*d];
}
function rideCoast(b,r,q,out){
 const side=Math.sign(q.side)||1,cut=shoreSection(r,q,side);
 if(cut.breadth<shoreMinimum||out>cut.breadth)return;
 const h=shoreHeight(cut,out);
 if(b.supportHeight!==null&&b.y+.94<h)return;
 // Clamp all slope samples to the same surface. Crossing the last
 // centimetre of a shared ridge must not sample the seabed below it.
 const lo=Math.max(0,out-.12),hi=Math.min(cut.breadth,out+.12);
 const cross=side*(shoreHeight(cut,hi)-shoreHeight(cut,lo))/(hi-lo);
 const next=shoreSection(r,r.at(q.s+.4),side);
 const ahead=clamp(out+cut.w-next.w,0,next.breadth);
 const grade=next.breadth<shoreMinimum?q.grade:(shoreHeight(next,ahead)-h)/.4;
 b.floor=h;b.floorX=q.fx*grade-q.fz*cross;b.floorZ=q.fz*grade+q.fx*cross;
 b.onBank=h>.3&&out>2;b.surface=h<-.18?'water':q.kind==='ice'?'snow':q.kind==='sand'?'sand':q.kind==='basalt'?'gravel':'grass';
}
// Sunlit grass, dry river fans, snow shelves and volcanic headlands.
const shoreDyes={
 pasture:[0xbba77a,0x969e58,0x89a45f,0x658851,0x947963,0xc6a274,0xe3c491],
 sand:[0xc59c65,0xe1b978,0xc5ad68,0x9ca05b,0xbe8253,0xe2b479,0xf0d098],
 basalt:[0x907062,0x94644d,0x815142,0x864b37,0x654037,0x995741,0x493f45],
 ice:[0xc6ebef,0xa9ccd3,0xe2eeed,0x93b5bf,0x587485,0x84acb9,0xc0e0e0],
 dock:[0x998b78,0xaca07f,0x8f9966,0x647655,0x70645e,0xb49674,0xc9aa83]
};
// Build the end cuts only where a real bank terminates. Pavement is split
// into draw batches as well, and those internal seams need no caps.
const shoreBreaks=new WeakMap();
function shoreBreak(r,section){
 let ends=shoreBreaks.get(r);
 if(!ends){
  ends=new Map();
  for(const run of pavedRuns(r)){
   if(run.line||run.junction||run.kind==='bridge'||run.kind==='dock')continue;
   for(const [s,sign] of [[run.start,-1],[run.end,1]]){
    const key=Math.round(s*10000);
    ends.set(key,(ends.get(key)||0)+sign);
   }
  }
  shoreBreaks.set(r,ends);
 }
 return ends.get(Math.round((section.s??section.q.s)*10000))||0;
}
// A bridge abutment spans the pavement and both banks. Horizontal strata
// follow the actual sampled profile down to the water, including any rise
// at a river mouth. Keep the carriageway edge and both outer seams fixed.
function shoreCut(mesh,r,section,side,row,dir,palette){
 const q=section.q,bed=-1.4;
 const rock=col(palette[4]),sand=col(palette[6]),earth=col(palette[3]);
 function wall(points,centre){
  if(!points||points.every(v=>v[1]<-1.18))return;
  const last=points.length-1;
  const relief=points.map(([x,h,z],i)=>{
   if(!i||i===last||h<.25)return 0;
   const shift=Math.min(5,h*.17)*(i%2?.8:1);
   const p=r.nearestCorridor(x+q.fx*dir*shift,z+q.fz*dir*shift);
   return p.dist>drivingWidth(p)+3?shift:0;
  });
  const bands=centre?[[.12,0,col(0x748592)],[.18,0,col(0x364d56)],[.46,0,col(0x687c88)],[.86,0,col(0x617581)],[1,0,col(0x435866)]]:
   [[.12,.21,blend(earth,rock,.53)],[.18,.29,rock],[.46,.64,blend(rock,sand,.16)],[.86,.93,blend(rock,sand,.47)],[1,1,sand]];
  let prev=points;
  for(const [u,flare,dye] of bands){
   const next=points.map(([x,h,z],i)=>{
    const out=relief[i]*dir*flare;
    return [x+q.fx*out,lerp(h,bed,u),z+q.fz*out];
   });
   for(let i=0;i<last;i++){
    if(Math.max(prev[i][1],prev[i+1][1])<-1.18)continue;
    const ink=tone(dye,centre?.96:.83+.08*Math.sin(7*i+q.s*.6));
    mesh.tri(prev[i],prev[i+1],next[i],ink);
    mesh.tri(next[i],prev[i+1],next[i+1],centre?ink:tone(ink,1.06));
   }
   prev=next;
  }
 }
 wall(row,false);
 if(side<0)return;
 const w=section.w;
 wall([section.p(-w),section.p(w)],true);
 if(q.h<5)return;
 // Buttresses stand clear of both the bridge deck and the waterline.
 for(const sign of [-1,1]){
  const post=(ratio,u,d)=>{
   const [x,h,z]=section.p(sign*w*ratio);
   return [x+q.fx*dir*d,lerp(h,bed,u),z+q.fz*dir*d];
  };
  const courses=[[.50,-.04],[.54,.34],[.70,.34],[.74,-.04]];
  for(let i=1;i<=courses.length;i++){
   const [a,d]=courses[i-1],[b,e]=courses[i%courses.length];
   mesh.quad(post(a,.18,d),post(b,.18,e),post(b,.86,e),post(a,.86,d),col(i===2?0x83949d:0x455a66));
  }
  for(const u of [.18,.86])mesh.quad(...courses.map(([a,d])=>post(a,u,d)),col(0x455a66));
 }
}

function coastStrip(mesh,r,previous,next,side,kind,lite){
 const type=kind==='asphalt'?(r.id===5?'dock':r.id===2?'ice':'pasture'):kind;
 const palette=shoreDyes[type]||shoreDyes.pasture;
 function row(section){
  const cache=side<0?'shoreLeft':'shoreRight';
  if(section[cache])return section[cache];
  const cut=shoreSection(r,section.q,side),q=section.q;
  if(cut.breadth<shoreMinimum)return null;
  const points=cut.rows.map(([out,h],i)=>{
   if(!i)return section.p(cut.w*side);
   const d=side*(cut.w+out);return [q.x-q.fz*d,h,q.z+q.fx*d];
  });
  points.joinLevel=cut.join;
  return section[cache]=points;
 }
 const a=row(previous),b=row(next),s=next.q.s;
 const start=shoreBreak(r,previous),end=shoreBreak(r,next);
 if(start<0)shoreCut(mesh,r,previous,side,a,start,palette);
 if(end>0)shoreCut(mesh,r,next,side,b,end,palette);
 // A bank occasionally pinches down to the exact pavement edge beneath
 // a crossing. Close the last cross-section as a fan instead of dropping
 // the entire segment. The remaining exposed edge descends below water.
 const left=a?a[7]:previous.p(side*previous.w),right=b?b[7]:next.p(side*next.w);
 // At a slipway the water branch may already lie under the pavement
 // edge. Leave that opening clear instead of projecting a wall into it.
 if(!a&&!b&&r.topology.branches.some(f=>{
  if(f.surface!=='water'||s<f.start||s>f.end+8)return false;
  const n=f.nearest((left[0]+right[0])*.5,(left[2]+right[2])*.5);
  return n.dist<drivingWidth(n)+1;
 }))return;
 if(Math.max(left[1],right[1])>-1.18){
  const low=p=>[p[0],-1.4,p[2]];
  const dye=tone(col(palette[4]),.84);
  if(start<0||end>0){
   const edge=start<0?left:right,pivot=low(start<0?right:left);
   mesh.tri(left,right,pivot,dye);
   let p=edge;
   for(const u of [.12,.18,.46,.86,1]){
    const q=[edge[0],lerp(edge[1],-1.4,u),edge[2]];
    mesh.tri(p,q,pivot,dye);p=q;
   }
  }else mesh.quad(left,right,low(right),low(left),dye);
 }
 if(!a||!b){
  const row=a||b,tip=a?right:left;
  if(row)for(let i=0;i<7;i++)mesh.tri(row[i],row[i+1],tip,col(palette[i]));
  return;
 }

 const join=.5*(a.joinLevel+b.joinLevel),inside=col(palette[1]);
 for(let i=0;i<7;i++){
  const shade=1+.039*Math.sin(.116*s+side*i)+.042*Math.sin(s*.039+i);
  const base=col(palette[i]),weight=join*smooth01((i-1)/4)*.87;
  const ink=tone(blend(base,inside,weight),shade);
  mesh.tri(a[i],b[i],a[i+1],ink);mesh.tri(a[i+1],b[i],b[i+1],tone(ink,.984));
 }
 // Cluster vegetation on the benches above the beach, never on the asphalt.
 const random=rng(1337+Math.floor(s*61)+side*177+r.id*199);
 const density=type==='ice'?.18:type==='sand'?.27:type==='basalt'?.12:.54;
 if(random()>density*(lite?.45:1)||a[2][1]<.48)return;
 const at=lerp(.05,.86,random()),base=a[2].map((c,j)=>lerp(c,a[3][j],at));
 const p=r.nearestCorridor(base[0],base[2]);if(p.dist<drivingWidth(p)+6)return;
 if(type!=='basalt'&&type!=='sand'&&random()>.33){
  tree(mesh,base[0],base[1]-.37,base[2],3.2+random()*5.6,PALETTES[r.id],r.id,lite);return;
 }
 const dye=col(type==='ice'?0xeaffff:type==='basalt'?0x6e4637:type==='sand'?0x8f9b50:0x476854);
 if(!lite){
  const tile=type==='sand'?foliageTiles.reeds:type==='basalt'?foliageTiles.fern:foliageTiles.meadow;
  for(let i=0;i<3;i++){
   const d=lerp(.09,.86,random()),p=blend(a[2],a[3],d);
   const h=.61+random()*.66;
   plantClump(mesh,add(p,[0,-.14,0]),h*.85,h,tile,type==='ice'?[1.55,1.45,2.8]:[1,1,.92],s+i,i);
  }
  return;
 }
 for(let i=0;i<5;i++){
  const x=base[0]+random()*2-1,z=base[2]+random()*2-1;
  mesh.tri([x-.38,base[1]-.27,z-.33],[x+.52,base[1]-.15,z+.25],[x+side*.4,base[1]+.35+random()*1.15,z+.13],tone(dye,.76+random()*.35));
 }
}
