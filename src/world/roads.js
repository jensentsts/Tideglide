const roadPaint={street:0x626c6b,alley:0xb6a58d,cobbles:0xa79783,creek:0x969c90,slipway:0xa29b87,asphalt:0x596366,bridge:0x51636a,dock:0x7e837e,sand:0xca9767,ice:0x84c4d4,basalt:0x6e6469};
function bedFoot(r,p){
 return [p[0],Math.min(p[1]-.55,hillsideFace(r,p[0],p[2])-1.25),p[2]];
}
function bedSkirt(m,r,a,b,color){
 const u=bedFoot(r,a),v=bedFoot(r,b);
 m.quad(a,b,v,u,color);
}
function bedEnd(m,r,row,color){
 const w=row.w;
 const rim=[vergeFoot(r,row.q,-1,w,row.p),row.p(-w),row.p(0),row.p(w),vergeFoot(r,row.q,1,w,row.p)];
 for(let i=1;i<rim.length;i++)bedSkirt(m,r,rim[i-1],rim[i],color);
}
// Snow cap and blue ice follow the same sloping face used by rideShoulder.
function iceCut(m,a,b,footA,footB){
 const layers=(p,q)=>{
  const ripple=.045*Math.sin(p[0]*.21+p[2]*.13)+.025*Math.cos(p[2]*.35);
  return [p,blend(p,q,.14+ripple),blend(p,q,.38+ripple),blend(p,q,.64-ripple),q];
 };
 const left=layers(a,footA),right=layers(b,footB);
 const shade=.97+.056*Math.sin(a[0]*.093+a[2]*.17);
 const dyes=[0xe1f3f2,0xadced7,0x80aec4,0x5b849e];
 for(let i=0;i<dyes.length;i++){
  const ink=tone(col(dyes[i]),shade);
  m.tri(left[i],right[i],left[i+1],ink);
  m.tri(left[i+1],right[i],right[i+1],tone(ink,.97));
 }
}
// A fork with its own alignment meets the actual tessellated edge of the
// through road. Reuse both levels of detail, including the radius clamp
// on the inside of the bend. Only the short approaches enter this cache.
const approachEdges=new WeakMap(),forkBanks=new WeakMap();
function approachEdge(r,s,side,lite){
 let entries=approachEdges.get(r);
 if(!entries){entries=new Map();approachEdges.set(r,entries);}
 const key=s+','+side+','+!!lite;
 if(entries.has(key))return entries.get(key);
 const points=[];
 for(const run of pavementChunks(r)){
  if(run.line||run.end<s-148||run.start>s+148)continue;
  const n=pavementSteps(r,run,lite);
  for(let i=0;i<=n;i++){
   const at=lerp(run.start,run.end,i/n);
   if(Math.abs(at-s)>148)continue;
   const q=r.at(at),bend=wrap(r.at(at+1).yaw-r.at(at-1).yaw)*.5;
   const p=pavedPoint(r,q,side*drivingWidth(q),bend);
   p.s=at;points.push(p);
  }
 }
 entries.set(key,points);return points;
}
function forkMouth(r,branch,reverse){
 // The centreline can wobble to both sides while the two surfaces
 // coincide. Establish the bank once, after the roads have separated.
 let ends=forkBanks.get(branch);
 if(!ends){ends=[];forkBanks.set(branch,ends);}
 const i=Number(reverse);if(ends[i])return ends[i];
 const d=Math.min(77,branch.length*.24),q=branch.at(branch.stationAtMetres(reverse?branch.length-d:d));
 const s=reverse?branch.end:branch.start;
 return ends[i]={s,side:Math.sign(r.nearest(q.x,q.z,s,true).side)||1};
}
function trimApproach(r,row,mouth,lite){
 const {w,q,p}=row,{s,side}=mouth,edge=approachEdge(r,s,side,lite);
 let cut=Infinity,level;
 for(let i=1;i<edge.length;i++){
  const a=edge[i-1],b=edge[i];
  const u=(a[0]-q.x)*q.fx+(a[2]-q.z)*q.fz,v=(b[0]-q.x)*q.fx+(b[2]-q.z)*q.fz;
  if(u>0||v<0||v-u<.00001)continue;
  const t=-u/(v-u),y=lerp(a[1],b[1],t);
  const d=(lerp(a[2],b[2],t)-q.z)*q.fx-(lerp(a[0],b[0],t)-q.x)*q.fz;
  if(Math.abs(d)<Math.abs(cut)&&Math.abs(d)<w+19&&Math.abs(y-p(d)[1])<1.5){cut=d;level=y;}
 }
 if(!Number.isFinite(cut)||cut*side< -w-8)return row;
 // Roll the last few centimetres under the main edge. The remainder of
 // the branch stays on the contact plane rather than being lowered.
 const trim=clamp(cut-side*.085,-w,w);
 row.lo=side>0?trim:-w;row.hi=side>0?w:trim;
 row.inner=-side;row.clear=-w-cut*side;
 const adjust=level-p(cut)[1]+.004;
 row.untrimmed=p;
 row.p=(d,up=0)=>{
  if(Math.abs(d)<=w+.0001)d=clamp(d,row.lo,row.hi);
  const v=p(d,up);
  v[1]+=adjust*smooth01(1-Math.abs(d-cut)/Math.min(2.7,w));
  return v;
 };
 return row;
}
// If a road is free on one row but clipped on the next, a straight
// diagonal between those two rows slices the tip off its inside edge.
// Keep the intervening corner, including on a skewed urban approach.
function apronTip(m,a,b,color){
 if(!a.inner||a.inner!==b.inner||!a.untrimmed||!b.untrimmed)return;
 if((a.clear<-.085)===(b.clear<-.085))return;
 const u=a.inner*a.w,v=b.inner*b.w,t=(a.clear+.085)/(a.clear-b.clear);
 const tip=blend(a.untrimmed(u),b.untrimmed(v),t);
 m.tri(a.p(u),b.p(v),tip,color);
}
function approachOpen(r,row,side){
 if(row.inner)return row.inner===side?row.clear<.46:row.lo!==undefined&&row.hi-row.lo<1.24;
 const {q,s}=row;
 if(q.line!==MAIN_LINE)return false;
 if(pineRailGap(r,s,side))return true;
 for(const b of r.topology.branches){
  if(b.surface==='water'||b.offset&&!b.lift)continue;
  const reverse=s>(b.start+b.end)*.5,dist=Math.abs(s-(reverse?b.end:b.start));
  if(dist>136)continue;
  if(b.lift&&side!==Math.sign(b.offset)*(reverse?-1:1))continue;
  const opposite=b.via&&side!==forkMouth(r,b,reverse).side;
  if(opposite&&b.surface!=='creek')continue;
  const a=row.p(side*row.w),near=b.nearest(a[0],a[2]);
  if(near.dist<=drivingWidth(near)-(b.lift?0:.7)&&Math.abs(near.h+near.bank*near.side-a[1])<1.5)return true;
 }
 return false;
}
function roadOpening(a,b,side){
 const mask=side<0?1:2;
 return !!((a.open|b.open)&mask);
}
// Carry the outside edge stripe around the flare. Each road samples
// different stations, so join the two last painted rows explicitly.
function flareStripe(m,r,a,b,mouth,lite,link=false){
 const narrow=row=>row.lo!==undefined&&row.hi-row.lo<1.24;
 if(narrow(a)===narrow(b))return;
 const side=mouth.side,tip=narrow(a)?b:a,target=tip.p(side*tip.w);
 let best=18*18,edge;
 for(const v of approachEdge(r,mouth.s,side,lite)){
  const dx=target[0]-v[0],dz=target[2]-v[2],dist=dx*dx+dz*dz;
  if(dist>=best||(dx*tip.q.fx+dz*tip.q.fz)*(tip===b?1:-1)<0)continue;
  const s=v.s,q=r.at(s),w=drivingWidth(q),bend=wrap(r.at(s+1).yaw-r.at(s-1).yaw)*.5;
  const host={s,q,w,p:(d,y)=>pavedPoint(r,q,d,bend,y)};
  if(!approachOpen(r,host,side)){edge=host;best=dist;}
 }
 if(!edge)return;
 const stripe=(row,d)=>row.p(side*(row.w-pavedShoulder+d),.048);
 const white=link?CHALK:blend(col(roadPaint.asphalt),CHALK,.86);
 const run=(tip===b?1:-1)*Math.sqrt(best);
 const curve=(d,t)=>{
  const p=blend(stripe(edge,d),stripe(tip,d),smooth01(t)),k=run*t*(1-t);
  for(const [i,f] of [[0,'fx'],[2,'fz']])p[i]+=k*((1-t)*edge.q[f]-t*tip.q[f]);
  p[1]+=k*((1-t)*edge.q.grade-t*tip.q.grade);
  return p;
 };
 for(let i=0;i<3;i++)m.quad(curve(-.14,i/3),curve(-.14,(i+1)/3),curve(.14,(i+1)/3),curve(.14,i/3),white);
}
// The shared grid on an ice saddle rotates away from the fork tangent.
// Once past the parent deck, project back onto the ice road's camber.
// Use the same grip boundary and physical fork mileage as branchShoulder.
// Fade the gravel into the approach and keep it below the white paint.
function forkGravel(surface,pass,s){
 const d=pass.metresAt(s),fade=smooth01((Math.min(d,pass.length-d)-34)/14);
 return fade?blend(surface,col(0xb78a51),fade*.42):null;
}
function junctionMesh(r,b){
 const m=new Mesh(),surface=col(roadPaint[b.surface]),bridge=b.surface==='bridge'||b.surface==='dock',n=Math.ceil(Math.max(b.end-b.start,b.length)/2.6);
 const ice=b.surface==='ice';
 // The two alignments share a transverse grid. On a slope a vertex
 // beside the fork may be several metres ahead along the other road.
 // Sample that road's actual grade once per vertex, feather at the seam.
 const pos=(row,d,y=0)=>{
  const {q,sign,lanes,gap}=row,x=q.x-q.fz*d,z=q.z+q.fx*d;
  let h=r.landOnly?ridgeSurface(x,z).h:q.h+q.bank*d;
  const seam=sign>0?lanes[1].left:lanes[1].right;
  if(row.slope&&sign*(d-seam)>-1.6){
   const heights=row.heights??=new Map();
   if(!heights.has(d)){
    const f=b.nearest(x,z,q.s);
    const weight=gap>0?Number(sign*(d-seam)>=0):smooth01(.5+sign*(d-seam)/3.2);
    heights.set(d,lerp(h,f.h+f.side*f.bank,weight));
   }
   h=heights.get(d);
  }
  return [x,h+y,z];
 };
 let prev=null;
 for(let i=0;i<=n;i++){
  const s=lerp(b.start,b.end,i/n),row=junctionRow(r,b,s),q=row.q;
  row.slope=!!(q.grade||r.at(s-12).grade||r.at(s+12).grade);
  if(prev)for(let j=0;j<2;j++){
   const a=prev.lanes[j],z=row.lanes[j],band=(l1,r1,l2,r2,color,up=0)=>m.quad(pos(prev,l1,up),pos(row,l2,up),pos(row,r2,up),pos(prev,r1,up),color);
   for(let k=0;k<4;k++)band(lerp(a.left,a.right,k/4),lerp(a.left,a.right,(k+1)/4),
    lerp(z.left,z.right,k/4),lerp(z.left,z.right,(k+1)/4),surface);
   if(bridge)band(a.left,a.right,z.left,z.right,NAVY,-.85);
   if(r.revision>=9){
    const lanes=j===0?q.merge?.keep||q.lanes:b.at(s).lanes;
    if(Math.floor((q.s+prev.q.s)/10.8)%2===0)for(let k=1;k<lanes;k++){
     const v=(k-lanes/2)*lanePitch;
     const outside=(v,l,d)=>l.center+d>l.left+.4&&l.center+d<l.right-.4&&
      Math.abs(l.center+d)>drivingWidth(v.q)+1;
     if(j===0||outside(prev,a,v)&&outside(row,z,v)){
      band(a.center+v-.12,a.center+v+.12,z.center+v-.12,z.center+v+.12,blend(surface,CHALK,.86),.047);
     }
    }
   }else if((j===0||Math.min(row.gap,prev.gap)>1)&&i%8<4&&a.center>a.left+.25&&a.center<a.right-.25&&z.center>z.left+.25&&z.center<z.right-.25)band(a.center-.15,a.center+.15,z.center-.15,z.center+.15,blend(surface,CHALK,.64),.024);
   for(const side of [-1,1]){
    const inward=side===(j===0?row.sign:-row.sign),clear=Math.min(row.gap,prev.gap);
    if(inward&&Math.max(row.gap,prev.gap)<=0)continue;
    const da=side<0?a.left:a.right,dz=side<0?z.left:z.right;
    if(j===1&&b.surface==='bridge'){
     const tint=forkGravel(surface,b,s);
     if(tint){
      const strip=(p,l)=>{
       const f=b.at(p.q.s),align=Math.max(.55,p.q.fx*f.fx+p.q.fz*f.fz);
       return [l.center+side*cleanLineWidth(f)/align,l.center+side*(f.w-.18)/align];
      };
      const u=strip(prev,a),v=strip(row,z);
      if(Math.abs(u[0])>drivingWidth(prev.q)&&Math.abs(v[0])>drivingWidth(q))band(...u,...v,tint,.012);
     }
    }
    if(!inward||clear>=1.2){
     if(ice)band(da-side*.34,da-side*.58,dz-side*.34,dz-side*.58,i%7<4?col(0x75b2cb):CHALK,.038);
     else band(da,da-side*.64,dz,dz-side*.64,i%7<4?GOLD:NAVY,.025);
    }
    if(bridge){m.quad(pos(prev,da),pos(row,dz),pos(row,dz,-.85),pos(prev,da,-.85),NAVY);
     if((!inward||clear>3)&&i%17===0){const post=pos(row,dz);cyl(m,post[0],-.7,post[2],Math.max(.2,post[1]-.14),.48,.42,NAVY,6);}
    }else if(r.landOnly){
     const toe=(v,d)=>{
      const {reach,drop}=roadVerge(r);
      const run=inward?clamp(v.gap*.5,0,reach):reach;
      const p=pos(v,d+side*run,-drop*run/reach);
      if(run>0)p[1]=Math.max(p[1],hillsideFace(r,p[0],p[2])+.045);
      return p;
     };
     const u=toe(prev,da),v=toe(row,dz);
     m.quad(pos(prev,da),pos(row,dz),v,u,col(0xb39b76));
     if(!inward||clear>0)bedSkirt(m,r,u,v,col(0x84694f));
    }else{
     // Both sides share the exact apex. Reusing the minimum gap for both
     // rows would leave a triangular opening at every change of width.
     const toe=(v,d)=>{
      const reach=Math.min(embankmentWidth(v.q,true),inward?Math.max(0,v.gap)*.5:Infinity);
      const p=pos(v,d+side*reach);p[1]=inward?lerp(p[1],-.7,smooth01(v.gap/5)):-.7;
      return p;
     };
     if(ice)iceCut(m,pos(prev,da),pos(row,dz),toe(prev,da),toe(row,dz));
     else m.quad(pos(prev,da),pos(row,dz),toe(row,dz),toe(prev,da),tone(surface,.76));
    }
   }
  }prev=row;
 }
 return m.seal();
}
// The surviving lanes move sideways together. Only the slip lane between
// the dashed guide and the kerb tapers. Hatch its gore and point traffic
// back into the live lanes ahead of the merge.
function lanePaint(mesh,r,a,b,s0,s1,surface,shade,gap,lite){
 const q=a.q.lanes?a.q:b.q;
 if(!q.lanes)return;
 const span=a.q.merge||b.q.merge;
 const keep=span?span.keep:q.lanes,dir=span?Math.sign(span.to-span.from):0;
 const chalk=tone(blend(surface,CHALK,.86),Math.max(.64,shade)),amber=tone(GOLD,Math.max(.7,shade));
 const extent=row=>row.q.lanes?row.q.w:q.w;
 const shift=row=>span?(extent(row)-keep*lanePitch/2)*(span.left-span.right)/(span.left+span.right):0;
 const pa=shift(a),pb=shift(b);
 const line=(x,y,half,color,up=.048)=>mesh.quad(a.p(x-half,up),b.p(y-half,up),b.p(y+half,up),a.p(x+half,up),color);
 const middle=(s0+s1)/2,paint=Math.floor(middle/5.4)%2===0;
 if(paint)for(let j=1;j<keep;j++){
  const d=(j-keep*.5)*lanePitch;
  if(a.lo!==undefined&&!(pa+d>a.lo+.52&&pa+d<a.hi-.52)||b.lo!==undefined&&!(pb+d>b.lo+.52&&pb+d<b.hi-.52))continue;
  if(!gap||d<gap.edge-.25)line(pa+d,pb+d,.12,chalk);
 }
 for(const side of [-1,1]){
  if(gap&&side>0||roadOpening(a,b,side))continue;
  const xa=extent(a)*side,xb=extent(b)*side;
  if(q.kind!=='alley'&&q.kind!=='cobbles'){
   line(xa,xb,.14,chalk);
   if(!lite)line(xa+side*.52,xb+side*.52,.29,tone(surface,.77*shade),.018);
  }
  const count=span&&(side<0?span.left:span.right);
  if(!count)continue;
  const edge=(v)=>v+keep*lanePitch*.5*side;
  const u=edge(pa),v=edge(pb),width=Math.abs(xa-u)/count;
  if(Math.min(width,Math.abs(xb-v)/count)<.62)continue;
  for(let j=0;j<count;j++){
   const start=lerp(u,xa,j/count),end=lerp(v,xb,j/count);
   if(width<3.95){
    line(start,end,.13,amber);
    const near=(row,d,offset)=>row.p(d+side*offset,.057);
    const x=dir>0?0:width-.28,y=dir>0?Math.abs(xb-v)/count-.28:0;
    if(width>.8)mesh.quad(near(a,start,x),near(a,start,x+.28),near(b,end,y+.28),near(b,end,y),chalk);
   }else if(paint)line(start,end,.13,chalk);
  }
 }
}
function laneArrows(m,r,start,end){
 for(const [index,[from,to,count,side=0]] of r.tour.lanes.slice(1).entries()){
  const before=index===0?r.tour.lanes[0]:r.tour.lanes[index][2];
  if(before<=count)continue;
  for(const s of [from-36,from-10,from+(to-from)*.18]){
   if(s<start||s>=end)continue;
   const row=r.at(s);if(!row.lanes)continue;
   for(const sign of [-1,1]){
    if(side&&side!==sign)continue;
    const p=(x,y)=>{
     const q=r.at(s+x);
     return pavedPoint(r,q,sign*(q.w-lanePitch*.5+y),0,.082);
    };
    m.quad(p(-3.6,.51),p(-3.6,1.05),p(1.32,-.35),p(1.24,-.92),CHALK);
    m.tri(p(3.35,-1.59),p(.55,-1.65),p(1.33,.66),CHALK);
   }
  }
 }
}
function roadMesh(r,road,lite){
 if(road.junction)return junctionMesh(r,road.junction);
 const m=new Mesh(),surface=col(roadPaint[road.kind]),bridge=road.kind==='bridge'||road.kind==='dock';
 const gap=road.gap,pass=r.topology.lines.get(road.line),shelf=pass?.lift;
 const pinePass=pass&&(pass.alpine||pass.id==='sawmill');
 const count=pinePass?Math.ceil((road.end-road.start)/1.45):pavementSteps(r,road,lite),sections=[],panels=lite?4:6;
 const mouths=pass?.via?[forkMouth(r,pass,false),forkMouth(r,pass,true)]:null;
 const footing=col(r.frozen?0x86adbf:r.summit?0x7a6854:0x84694f);
 const spans=r.id===8&&r.tour?r.gorges:r.summit?r.tour.bridges:[];
 const head=s=>!road.line&&spans.some(([a,b])=>Math.min(Math.abs(s-a),Math.abs(s-b))<.001);
 for(let j=0;j<=count;j++){
  const s=lerp(road.start,road.end,j/count),q=r.at(s,road.line),w=drivingWidth(q);
  const bend=wrap(r.at(s+1,road.line).yaw-r.at(s-1,road.line).yaw)/2;
  const row=shelf?saddleApron(r,pass,s):
   {q,w,s,p:(side,up=0)=>pavedPoint(r,q,gap?Math.min(gap.edge,side):side,bend,up)};
  if(mouths){
   const d=pass.metresAt(s);
   if(Math.min(d,pass.length-d)<127){
    const mouth=mouths[Number(d>pass.length*.5)];
    // A slipway can start wider than the street. Clip its second lip
    // independently before the centreline peels away from the quay.
    if(road.kind==='creek')row.lip=trimApproach(r,{p:row.p,q,s,w},{s:mouth.s,side:-mouth.side},lite);
    trimApproach(r,row,mouth,lite);
   }
  }
  row.open=(approachOpen(r,row,-1)?1:0)|(approachOpen(r,row,1)?2:0);
  const p=row.p;
  sections.push(row);
  if((j===0||j===count)&&!bridge&&!road.gorge&&head(s))bedEnd(m,r,row,footing);
  if(j===0)continue;
  const a=sections[j-1],band=(l0,l1,c,up=0)=>m.quad(a.p(l0*a.w,up),p(l0*w,up),p(l1*w,up),a.p(l1*a.w,up),c);
  const mark=Math.floor((a.q.s+(road.end-road.start)/count*.5)/4.8);
  if(mouths&&road.kind==='asphalt'&&r.revision>=9)
   flareStripe(m,r,a,row,mouths[Number(s>(pass.start+pass.end)*.5)],lite);
  if(a.lip&&row.lip&&(a.lip.lo!==a.lip.hi||row.lip.lo!==row.lip.hi)){
   const u=a.lip,v=row.lip;
   if(u.inner&&v.inner)m.quad(u.p(u.lo),v.p(v.lo),v.p(v.hi),u.p(u.hi),surface);
  }
  if(a.lo===a.hi&&a.lo!==undefined&&row.lo===row.hi)continue;
  if(road.kind==='creek'&&q.kind==='water'&&a.q.kind==='water')continue;
  const cover=r.caves||r.tunnels,first=m.data.length;
  let shade=q.line===MAIN_LINE&&cover?cover.reduce((v,[a,b,type])=>{
   const shadow=type==='gallery'?.18+.25*(mark%2):type?.48+.055*Math.cos(q.s*.4):.33;
   return v-shadow*smooth01(Math.min(q.s-a,b-q.s)/(type?22:32));
  },1):1;
  if(r.viaduct)shade*=1-.24*smooth01((18-Math.abs(s-r.viaduct.lower-3))/9);
  // A single diagonal spanning all lanes twisted banked bends through
  // the paint. Sample the same cross section used by the tyres.
  const ink=tone(surface,shade*(.985+.015*Math.cos(mark*1.7)));
  if(mouths)apronTip(m,a,row,ink);
  const across=(v,k,h=0)=>v.p(lerp(v.lo??-v.w,gap?gap.edge:v.hi??v.w,k/panels),h);
  for(let k=0;k<panels;k++){
   m.quad(across(a,k),across(row,k),across(row,k+1),across(a,k+1),ink);
   if(bridge)m.quad(across(a,k,-.85),across(a,k+1,-.85),across(row,k+1,-.85),across(row,k,-.85),NAVY);
  }
  if(pass&&road.kind==='asphalt'){
   const gravel=forkGravel(ink,pass,(a.s+s)*.5);
   if(gravel)for(const sign of [-1,1]){
    if(roadOpening(a,row,sign))continue;
    const fade=v=>v.inner===sign?smooth01(v.clear/4.5):1;
    band(sign*cleanLineWidth(q)/w,sign*(q.w-.18)/w,blend(ink,gravel,Math.min(fade(a),fade(row))),.012);
   }
  }
  if(r.revision>=9)lanePaint(m,r,a,sections[j],a.s,s,surface,shade,gap,lite);
  if(!lite&&['bridge','asphalt','street','dock'].includes(road.kind)){
   if(r.revision<9)for(const side of [-1,1]){
    band(.74*side,.855*side,tone(surface,.82*shade),.012);
    band(.90*side,.946*side,tone(surface,.68*shade),.015);
   }
   // Narrow transverse expansion joints between spans.
   if(bridge&&j%8===0){
    const lip=d=>add(p(w*d,.025),[-q.fx*.13,0,-q.fz*.13]);
    m.quad(lip(-.85),lip(.85),p(w*.85,.025),p(-w*.85,.025),tone(surface,.55));
   }
  }
  if(road.kind==='ice'){
   if(mark%5===1){const lane=.77*Math.sin(mark*2.22),split=p(w*(lane+.12),.052);
    m.tri(a.p(lane*a.w,.049),split,p((lane+.104)*w,.052),col(0x477f9e));
    m.tri(a.p(lane*a.w,.055),split,a.p((lane+.012)*a.w,.055),col(0xd8f7f3));
    m.tri(p((lane+.097)*w,.056),p((lane+.23)*w,.056),a.p((lane+.30)*a.w,.056),col(0xb8eaf0));}
   for(const sign of [-1,1]){
    if(roadOpening(a,row,sign))continue;
    band(sign*.92,sign*.95,mark%4<2?col(0x75b2cb):CHALK,.038);
   }
  }else if(road.kind==='alley'||road.kind==='cobbles'){if(mark%3===1)m.quad(a.p(-a.w,.021),a.p(a.w,.021),p(w,.021),p(-w,.021),tone(surface,.958));}
  else if(r.revision<9&&mark%5<3)band(-.014,.014,blend(surface,CHALK,.64),.024);
  for(const sign of [-1,1]){
   if(gap&&sign===1){
    m.quad(a.p(gap.edge),p(gap.edge),p(gap.edge,-.85),a.p(gap.edge,-.85),NAVY);
    m.quad(a.p(gap.edge,.045),p(gap.edge,.045),p(gap.edge-.57,.045),a.p(gap.edge-.57,.045),mark%2?GOLD:NAVY);
    continue;
   }
   const opening=roadOpening(a,row,sign);
   if(r.district){
    if(!opening||!road.line)townRoadEdge(m,r,road,a,row,sign,mark);
    continue;
   }
   if(opening){
    if(mouths)continue;
    // A long merge can touch both edge markings. Keep the outside bank
    // wherever the actual gap between the two roads still permits it.
    if(r.coastal&&!bridge&&!road.line)coastStrip(m,r,a,sections[j],sign,road.kind,lite);
    if(!r.landOnly&&!shelf)continue;
   }
   const coast=r.coastal&&!bridge&&!road.line;
   if(road.kind!=='ice'&&!opening){
    if(r.revision<9||!q.lanes)band(sign*.86,sign*.89,coast?blend(surface,CHALK,.76):CHALK,.041);
    if(!coast||Math.abs(bend)>.009)band(sign*.95,sign,tone(r.landOnly?(mark%4<2?RED:CHALK):(mark%4<2?GOLD:NAVY),.90),.045);
   }
   if(bridge){
    m.quad(a.p(sign*a.w),p(sign*w),p(sign*w,-.85),a.p(sign*a.w,-.85),tone(NAVY,1.23));
    if(!lite&&q.h>.55&&j%4===0){
     const post=p(sign*(w+.12));
     cyl(m,...post,1.46,.095,.075,NAVY,5);
     cyl(m,post[0],post[1]+1.10,post[2],.27,.106,.097,sign<0?RED:MINT,5);
     cyl(m,post[0],post[1]+1.37,post[2],.11,.10,.09,CHALK,5);
    }
    if(!r.summit&&q.h>1.2&&j%8===0&&!r.topology.crossings.some(c=>Math.abs(q.s-c.upper.s)<46)){const hi=p(sign*w,.86);cyl(m,hi[0],-.65,hi[2],Math.max(.2,hi[1]-.16),.51,.42,blend(NAVY,surface,.28),6);}
   }else if(coast){
    coastStrip(m,r,a,sections[j],sign,road.kind,lite);
   }else if(shelf){
    m.quad(a.p(sign*a.w),p(sign*w),iceToe(r,row,sign),iceToe(r,a,sign),col(0x879fae));
   }else if(r.landOnly){
    const {reach}=roadVerge(r);
    const toe=v=>vergeFoot(r,v.q,sign,v.w,v.p),u=toe(a),v=toe(row);
    if(pinePartner(r)&&shade===1&&!(q.line===MAIN_LINE&&cover?.some(([a,b,type])=>type!=='gallery'&&s>=a&&s<=b)))pineShoulder(m,a.p(sign*a.w),p(sign*w),v,u);
    else m.quad(a.p(sign*a.w),p(sign*w),v,u,r.frozen?col(0xd9eff0):col(0xb39b76));
    if(road.gorge)m.quad(u,v,p(sign*(w+reach),-1.8),a.p(sign*(a.w+reach),-1.8),col(0xdd5132));
    else bedSkirt(m,r,u,v,footing);
   }else{
    const edge=p(sign*(w+2.6)),prev=a.p(sign*(a.w+2.6));
    const toe=p(sign*(w+embankmentWidth(q))),old=a.p(sign*(a.w+embankmentWidth(a.q)));toe[1]=old[1]=-.7;
    m.quad(a.p(sign*a.w),p(sign*w),edge,prev,blend(surface,r.id===6?CHALK:GOLD,.18));m.quad(prev,edge,toe,old,tone(surface,.72));
   }
  }
  if(road.gorge){
   const rim=(v,side)=>v.p(side*(v.w+roadVerge(r).reach),-1.8);
   m.quad(rim(a,-1),rim(a,1),rim(row,1),rim(row,-1),col(0x374958));
  }
  if(cover&&q.line===MAIN_LINE){
   const circuit=cover.findIndex(([start,end,type])=>type!=='gallery'&&s>=start&&s<=end);
   if(circuit>=0)lightBand(m,first,4+circuit);
  }
  if(shelf)m.quad(iceToe(r,a,-1),iceToe(r,a,1),iceToe(r,row,1),iceToe(r,row,-1),col(0x7297ab));
 }
 if(r.revision>=9&&!road.line)laneArrows(m,r,road.start,road.end);
 if(pinePass)pineTurnout(m,r,pass,road,lite);
 return m.seal();
}
function guardrailMeshes(rails){
 const batches=new Map();
 for(const rail of rails){
  const key=Math.floor(rail.x/90)+','+Math.floor(rail.z/90);
  let mesh=batches.get(key);if(!mesh){mesh=new Mesh();batches.set(key,mesh);}
  const begin=mesh.data.length;
  const {a,b}=rail,at=(point,up)=>[point[0],point[1]+up,point[2]];
  if(rail.railStyle==='float'){
   tube(mesh,at(a,.64),at(b,.64),.245,.245,rail.mark?RED:CHALK,5);
   tube(mesh,at(b,.12),at(b,1.25),.49,.25,rail.mark?CHALK:RED,6);
  }else{
  const normal=.055*Math.sqrt(rail.invLength2),edge=(v,h,d)=>[v[0]-d*rail.dz*normal,v[1]+h,v[2]+d*rail.dx*normal];
  for(const face of [-1,1])mesh.quad(edge(a,.86,face),edge(b,.86,face),edge(b,.63,face),edge(a,.63,face),face<0?CHALK:tone(CHALK,.88));
  mesh.quad(edge(a,.86,-1),edge(b,.86,-1),edge(b,.86,1),edge(a,.86,1),CHALK);
  if(rail.post)tube(mesh,b,at(b,.86),.08,.07,NAVY,4);
  if(rail.mark){
   tube(mesh,at(b,.55),at(b,1.09),.14,.13,RED,4);
   tube(mesh,at(b,1.09),at(b,1.24),.13,.13,GOLD,4);
  }
  }
  (mesh.railSpans??=[]).push({id:rail.railKey,begin,end:mesh.data.length});
 }
 return [...batches.values()].map(mesh=>mesh.seal());
}
function circuitLandmark(r){
 const m=new Mesh(),q=r.at(r.length*.08),side=q.w+17,p=(l,s,y)=>[q.x+q.fx*l-q.fz*s,y,q.z+q.fz*l+q.fx*s];
 if(r.id===5||r.id===3){
  const height=r.id===5?24:21;
  if(r.id===3){
   for(const sign of [-1,1]){
    for(const dir of [-1,1]){
     const peak=p(dir*9,sign*(side-1),height);
     for(let i=1;i<=5;i++){
      const q=r.at(r.length*.08+dir*(9+i*10));
      const edge=sign*(drivingWidth(q)+.48);
      const anchor=[q.x-q.fz*edge,q.h+q.bank*edge+.28,q.z+q.fx*edge];
      tube(m,peak,anchor,.093,.08,i%2?CHALK:GOLD,5);
      cyl(m,anchor[0],anchor[1]-.65,anchor[2],.93,.23,.22,NAVY,5);
     }
     cyl(m,peak[0],height,peak[2],.51,.62,.57,RED,7);
    }
   }
  }
  for(const l of [-9,9]){
   tube(m,p(l,-side,-.6),p(l,-side+1,height),.82,.59,CHALK,6);
   tube(m,p(l,side,-.6),p(l,side-1,height),.82,.59,CHALK,6);
   tube(m,p(l,-side+1,height),p(l,side-1,height),.58,.58,GOLD,5);
   for(let i=-3;i<3;i++)tube(m,p(l,i*side/3,height),p(-l,(i+1)*side/3,height),.15,.15,NAVY,4);
  }
 }else{
  for(let i=0;i<4;i++){const pos=p(i*8,side+3+i*2,0),h=6+i*1.85;
   cyl(m,pos[0],-.6,pos[2],h,.26,.18,NAVY,6);m.quad([pos[0],h-.8,pos[2]],[pos[0]+4,h-1.0,pos[2]+1],[pos[0]+3.5,h-2.2,pos[2]+1],[pos[0],h-2.6,pos[2]],i%2?GOLD:MINT);}
 }
 return m.seal();
}
function mechanismBase(f){
 const m=new Mesh(),p=(l,s,h)=>featurePoint(f,l,s,h);
 if(f.kind==='ramp'||f.kind==='pad'){
  const jump=f.kind==='ramp',half=jump?rampRun*.5:4.6,w=jump?4.3:f.express?.79*f.w:4.5,height=l=>(jump?(l+half)*rampRise/rampRun:0)+.15;
  const top=(l,s,up=0)=>p(l,s,height(l)+up);
  m.quad(top(-half,-w),top(half,-w),top(half,w),top(-half,w),jump?col(0x536974):col(0x25796d));
  for(const side of [-w,w]){m.quad(p(-half,side,-.2),p(half,side,-.2),top(half,side),top(-half,side),NAVY);
   m.quad(top(-half,side,.021),top(half,side,.021),top(half,side*.92,.021),top(-half,side*.92,.021),jump?GOLD:MINT);}
  if(jump)m.quad(top(half,-w),top(half,w),p(half,w,-.18),p(half,-w,-.18),NAVY);
  for(const u of [-.56,0,.54])for(const sign of [-1,1]){
   const l=u*half;m.quad(top(l+1.45,0,.035),top(l+.62,0,.035),top(l-1.1,sign*w*.75,.035),top(l-.26,sign*w*.75,.035),jump?GOLD:MINT);
  }
 }else if(f.kind==='lock'){
  for(const sign of [-1,1]){const pos=p(0,sign*f.w,0);cyl(m,pos[0],pos[1]-.20,pos[2],3.6,.68,.46,NAVY,7);cyl(m,pos[0],pos[1]+2.85,pos[2],.6,.48,.43,GOLD,7);}
 }else{const pos=p(0,0,0);cyl(m,pos[0],pos[1]-.2,pos[2],1.45,1.0,.60,NAVY,8);cyl(m,pos[0],pos[1]+1.18,pos[2],.46,.64,.32,GOLD,8);}
 return m.seal();
}

function flightDeck(r,f){
 const m=new Mesh(),orange=col(0xff762e);
 const p=(s,d,h=0)=>{const q=r.at(s);return [q.x-q.fz*d,q.h+q.bank*d+h,q.z+q.fx*d];};
 for(const s of [f.start,f.end]){
  const edge=drivingWidth(r.at(s));
  m.quad(p(s,f.edge),p(s,edge),p(s,edge,-.85),p(s,f.edge,-.85),NAVY);
  for(let d=f.edge;d<edge-.85;d+=1.6)m.quad(p(s,d,.03),p(s,d+.72,.03),p(s,d+1.1,-.77),p(s,d+.36,-.77),GOLD);
 }
 for(let i=0;i<13;i++){
  const s=f.end+.15+i*4.3;
  for(const sign of [-1,1]){
   const d=f.lane+4.3*sign;
   m.quad(p(s,d,.075),p(s+4.28,d,.075),p(s+4.28,d-.52*sign,.075),p(s,d-.52*sign,.075),i%2?CHALK:orange);
   if(i%3===0){
    const tip=p(s+2,f.lane,.08),v=p(s,f.lane+3.24*sign,.08);
    m.quad(tip,v,add(v,[r.at(s).fx*.96,0,r.at(s).fz*.96]),p(s+2.96,f.lane,.08),GOLD);
   }
  }
 }
 for(const s of [f.start-19,f.end+.35]){
  const d=drivingWidth(r.at(s))-.23;
  tube(m,p(s,d,0),p(s,d,5.8),.13,.08,NAVY,6);
  for(let j=0;j<6;j++)m.quad(p(s,d,1.4+j*.7),p(s,d-.94,1.4+j*.7),p(s,d-.94,2.1+j*.7),p(s,d,2.1+j*.7),j%2?CHALK:orange);
 }
 return m.seal();
}
