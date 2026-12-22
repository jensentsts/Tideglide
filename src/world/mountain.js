// Closed vertical alignment. The harmonic tangent preserves each crest,
// including the join at the starting grid. Stationing is in plan metres.
function summitSurface(profile,length){
 const count=profile.length,keys=[...profile,[length,profile[0][1]]];
 const slopes=profile.map(([s,h],i)=>(keys[i+1][1]-h)/(keys[i+1][0]-s));
 const tangent=slopes.map((a,i)=>{
  const b=slopes[(i+count-1)%count];
  return a*b>0?2*a*b/(a+b):0;
 });
 return (s,bend)=>{
  let i=0,j=count;
  while(i+1<j){const mid=(i+j)>>1;if(keys[mid][0]<=s)i=mid;else j=mid;}
  const [a,h]=keys[i],[b,k]=keys[j],span=b-a,t=(s-a)/span,u=1-t;
  const v=tangent[i],w=tangent[j%count];
  return {h:h+(k-h)*t*t*(3-2*t)+span*t*u*(v*u-w*t),
   grade:6*t*u*slopes[i]+u*(1-3*t)*v+t*(3*t-2)*w,
   bank:clamp(-1.65*bend,-.047,.047),kind:'asphalt'};
 };
}
function pinePartner(r){
 return r.revision>=8&&(r.id===8?courses[11]:r.summit?courses[8]:null);
}
// The centre of a side road can sit above or below the main switchback.
// At both junctions project its grade and bank from the adjoining road
// until the two shoulders have separated. Heights follow physical metres.
function pineForkSurface(spec,mainAt,ref,x,z,fx,fz,ratio,d,length){
 const phase=PI*d/length,relief=spec.alpine;
 const bed={kind:'asphalt',h:ref.h+relief*Math.sin(phase)**2,
  grade:ref.grade*ratio+relief*PI*Math.sin(2*phase)/length,bank:0};
 const along=Math.min(d,length-d);
 if(along>103)return bed;
 // A shallow merge can share a verge for over 60 m. At an oblique
 // junction the two profiles must instead part as soon as they clear.
 const dx=x-ref.x,dz=z-ref.z,gap=Math.hypot(dx,dz);
 if(gap>=37)return bed;
 const axial=(along-61)/42,normal=(gap-9)/28;
 const t=sat(Math.max(axial,normal)),blend=smooth01(t);
 const separation=(dx*(fx-ref.fx*ratio)+dz*(fz-ref.fz*ratio))/Math.max(.1,gap);
 const rate=6*t*(1-t)*(axial>=normal?(d>length*.5?-1:1)/42:separation/28);
 // Blend adjacent cross sections as planes. A bank changes discretely
 // between surveyed knots and would otherwise step the side road up.
 const sample=ref.s+dx*ref.fx+dz*ref.fz,at=Math.floor(sample/6)*6;
 const a=mainAt(at),b=mainAt(at+6),u=(sample-at)/6,k=smooth01(u);
 const tilt=q=>q.grade*q.fx-q.bank*q.fz,fall=q=>q.grade*q.fz+q.bank*q.fx;
 const levelAt=q=>q.h+(x-q.x)*tilt(q)+(z-q.z)*fall(q);
 const low=levelAt(a),high=levelAt(b),level=lerp(low,high,k);
 const gx=lerp(tilt(a),tilt(b),k),gz=lerp(fall(a),fall(b),k);
 const advance=fx*ref.fx+fz*ref.fz+ratio*(dx*(b.fx-a.fx)+dz*(b.fz-a.fz))/6;
 bed.grade=lerp(fx*gx+fz*gz+u*(1-u)*advance*(high-low),bed.grade,blend)+(bed.h-level)*rate;
 bed.bank=(fx*gz-fz*gx)*(1-blend);
 bed.h=lerp(level,bed.h,blend);
 return bed;
}
// A two-lane pass joins the two lap graphs at a pair of flared mouths.
// Neither the link nor the neighbouring lap credits any race distance.
function pineLane(){
 const r=courses[11];
 if(r.link)return r.link;
 const a=courses[8].at(3600),b=r.at(215),points=[],n=74;
 let length=0;
 for(let i=0;i<=n;i++){
  const t=i/n,u=1-t;
  const pos=k=>a[k]*u**3+3*(a[k]+a['f'+k]*53)*t*u*u+3*(b[k]-b['f'+k]*53)*t*t*u+b[k]*t**3;
  const x=pos('x'),z=pos('z'),prev=points.at(-1);
  if(prev)length+=Math.hypot(x-prev.x,z-prev.z);
  points.push({x,z,d:length,t,w:lanePitch+pavedShoulder});
 }
 for(const [i,p] of points.entries()){
  const l=points[Math.max(0,i-1)],h=points[Math.min(n,i+1)];
  const yaw=Math.atan2(h.x-l.x,l.z-h.z);
  Object.assign(p,{yaw,fx:Math.sin(yaw),fz:-Math.cos(yaw)});
  const base=ridgeSurface(p.x,p.z,p.fx,p.fz);
  const road=r.nearest(p.x,p.z,174),level=road.h+road.side*road.bank;
  // Project the summit's grade onto the link's cross section as it
  // turns into the main road. Match both axles at a skewed intersection.
  const cross=road.bank*(road.fx*p.fx+road.fz*p.fz)+road.grade*(road.fz*p.fx-road.fx*p.fz);
  const join=smooth01((p.t-.31)/.29);
  p.h=lerp(base.h,level,join);
  p.bank=lerp(base.bank,cross,join);
 }
 for(const [i,p] of points.entries()){
  const l=points[Math.max(0,i-1)],h=points[Math.min(n,i+1)];
  p.grade=(h.h-l.h)/(h.d-l.d);
 }
 return r.link={points,length,a,b};
}
function loggingRoad(x,z){
 if(x<836||x>1025||z> -1035||z< -1201)return null;
 let best=32*32,hit;
 const {points}=pineLane();
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z;
  const f=sat(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz));
  const vx=x-p.x-f*dx,vz=z-p.z-f*dz,k=vx*vx+vz*vz;
  if(k>=best)continue;
  best=k;hit={p,q,f,vx,vz};
 }
 if(!hit)return null;
 const {p,q,f,vx,vz}=hit,mix=k=>lerp(p[k],q[k],f),yaw=turn(p.yaw,q.yaw,f),fx=Math.sin(yaw),fz=-Math.cos(yaw);
 return {s:mix('d'),line:MAIN_LINE,x:mix('x'),z:mix('z'),fx,fz,yaw,h:mix('h'),grade:mix('grade'),bank:mix('bank'),
  dist:Math.sqrt(best),side:vz*fx-vx*fz,w:mix('w')-pavedShoulder,lanes:2,kind:'asphalt',remote:-1};
}
function pinePavement(g,n){
 const r=g.r,other=pinePartner(r);
 // A short launch can put the car on the road below the arch. Only
 // accept its surface once the falling car actually reaches that level.
 // Normal race reconciliation then debits the whole loop on touchdown.
 if(r.viaduct&&g.b.missedDeck&&Math.abs(n.s-r.viaduct.upper)<65){
  const b=g.b;
  b.jump=null;
  if(b.vy<=0&&b.y<n.h-15){
   const lower=r.nearest(b.x,b.z,r.viaduct.lower,true);
   if(lower.dist<=drivingWidth(lower)&&Math.abs(b.y-lower.h-lower.bank*lower.side)<1.8)return lower;
  }
 }
 if(!other||g.bot||n.dist<=drivingWidth(n)+.02)return n;
 const {x,z}=g.b;
 if(other.summit?z> -1020:z< -1210)return n;
 const lane=loggingRoad(x,z);
 if(lane&&lane.dist<=drivingWidth(lane))return lane;
 const last=g.local,station=last?.remote===other.id?last.s:undefined;
 let q=other.nearest(x,z,station);
 for(const branch of other.topology.branches){
  if(!branch.pineBounds){
   const xs=branch.points.map(p=>p[0]),zs=branch.points.map(p=>p[1]);
   branch.pineBounds=[Math.min(...xs)-24,Math.min(...zs)-24,Math.max(...xs)+24,Math.max(...zs)+24];
  }
  const bounds=branch.pineBounds;
  if(x<bounds[0]||z<bounds[1]||x>bounds[2]||z>bounds[3])continue;
  const side=branch.nearest(x,z);
  if(side.dist<q.dist)q=side;
 }
 if(q.dist<=drivingWidth(q)+12)return {...q,line:MAIN_LINE,remote:other.id};
 return n;
}
// Broad shoulders are carved into the same terrain as the pine forest.
// The bridge spans leave their original gullies below the deck.
function mountainCells(r){
 const bins=new Map();
 function sample(q,cut){
  const ix=Math.floor(q.x/64),iz=Math.floor(q.z/64);
  q.cut=cut;
  for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++){
   const k=i*16384+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(q);
  }
 }
 for(let s=0;s<r.length;s+=5)sample(r.at(s),cutSide(r,s));
 for(const branch of r.topology.branches)if(branch.alpine){
  for(let m=0;m<branch.length;m+=5)sample(branch.at(branch.stationAtMetres(m)),0);
 }
 return bins;
}
function cutSide(r,s){
 const cut=r.cuts.find(([start,end])=>s>=start&&s<=end);
 if(!cut)return 0;
 let strength=smooth01(Math.min(s-cut[0],cut[1]-s)/61);
 // Leave room for the entire cliff toe and its back slope at a turnout.
 // Collision, terrain grading and the visible rock use this same taper.
 for(const branch of r.topology.branches){
  if(!branch.alpine||s<branch.start-105||s>branch.end+105)continue;
  const q=r.at(s),d=cut[2]*(drivingWidth(q)+15);
  const near=branch.nearest(q.x-q.fz*d,q.z+q.fx*d);
  strength=Math.min(strength,smooth01((near.dist-drivingWidth(near)-17)/30));
 }
 return cut[2]*strength;
}
function cliffEdge(r,start,end,i){
 const s=lerp(start,end,i/Math.ceil((end-start)/7));
 const q=r.at(s),offset=3.3+.56*Math.sin(s*1.453);
 const tunnel=r.tunnels.some(([a,b,type])=>s>=a-2&&s<=b+2&&type!=='gallery');
 return {s,q,offset,tunnel};
}
function summitCliffs(r,solid){
 for(const [start,end,sign] of r.cuts){
  let previous;
  for(let i=0;i<=Math.ceil((end-start)/7);i++){
   const {s,q,offset,tunnel}=cliffEdge(r,start,end,i);
   if(tunnel||Math.abs(cutSide(r,s))<.12){previous=null;continue;}
   const p=out=>{
    const d=sign*(drivingWidth(q)+offset+out);
    return [q.x-q.fz*d,q.z+q.fx*d];
   };
   const row=[p(.3),p(3.5)];
   if(previous){
    const wall=[previous[0],previous[1],row[1],row[0]];
    const x=(wall[0][0]+wall[2][0])/2,z=(wall[0][1]+wall[2][1])/2;
    const radius=Math.max(...wall.map(([a,b])=>Math.hypot(a-x,b-z)));
    const o=solid('rock',x,z,radius,wall);o.base=q.h-2.5;o.top=3+Math.abs(cutSide(r,s))*7;
   }
   previous=row;
  }
 }
}
// Stations run downhill. Each survey row holds metres along the main axis,
// the other coordinate, water level, wet half-width and dry bank runout.
// The western headwaters flow south, the eastern ones west.
const summitCreeks=[
 {east:false,start:-2820,bridge:[457.48,-2539.51,-1,.00437,90],rows:[
  [-88,445,363,7,25],[-76,431,356,12,35],[-63,421,354,22,38],[-45,414,354,29,45],
  [-27,416,354,18,37],[-14,423,351,9,37],
  [0,426,344,8,54],[50,457,338,11,61],[92,465,335,13,69],[109,462,311,17,72],
  [138,442,306,13,71],[176,430,303,11,73],[190,432,272,17,73],[222,447,267,22,71],
  [280,456,262,18,70],[340,432,256,14,80],[397,403,251,18,103],[463,421,245,14,117],
  [543,396,238,15,111],[615,354,234,21,94],[684,331,230,13,88],[754,345,224,16,57],
  [810,372,221,14,74],[824,372,181,21,94],[863,369,178,24,101],[937,420,174,16,105],
  [1003,413,169,12,117],[1093,348,165,18,92],[1124,324,163,13,75],[1138,320,132,18,68],
  [1172,318,129,22,61],[1260,383,117,12,78],[1290,401,113,13,74],[1304,405,91,17,72],
  [1370,385,84,13,81],[1416,402,80,20,80],[1460,418,80,46,72],[1496,414,80,54,60],
  [1529,406,80,35,48],[1544,405,80,9,39]
 ]},
 {east:true,start:2072,bridge:[1722.98,-1908.13,.26173,-.96514,57.5],rows:[
  [0,-1867,281,7,16],[12,-1867,277,11,25],[24,-1862,275,18,33],[37,-1856,275,20,38],
  [49,-1853,273,14,46],[60,-1851,270,13,63],[101,-1872,266,11,73],[114,-1874,252,15,78],
  [160,-1857,249,17,74],[215,-1872,245,12,67],[230,-1876,210,17,63],
  [257,-1891,208,26,63],[302,-1910,203,20,51],[349,-1908,199,15,40],
  [391,-1919,196,14,55],[445,-1953,193,11,73],[459,-1955,168,18,83],
  [511,-1947,164,14,88],[570,-1912,160,17,69],[621,-1903,155,19,63],
  [655,-1909,155,36,76],[684,-1909,155,43,76],[715,-1913,155,30,67],[730,-1914,155,9,52]
 ]}
];
// Two cliff springs on the high eastern bank join the same western torrent.
// They face the drivers at the timberline hairpins, above the road parapet.
const summitChannels=summitCreeks.concat([
 {east:true,start:566,rows:[
  [-73,-1915,415,7,20],[-63,-1915,407,10,22],[-52,-1916,404,18,28],
  [-37,-1919,404,22,28],[-25,-1923,404,16,28],[-15,-1927,402,8,25],
  [0,-1928,382,8,24],[45,-1944,367,11,32],[84,-1959,358,12,29],[104,-1961,355,16,28],
  [125,-1964,257,19,31],[138,-1968,247,21,29],[154,-1972,185,16,25],[193,-1972,179.3,13,21]
 ]},
 {east:true,start:514,rows:[
  [-68,-1688,301,7,19],[-55,-1692,297,11,24],[-43,-1693,295,18,27],
  [-29,-1693,295,20,32],[-15,-1689,294,12,27],
  [0,-1684,287,8,21],[37,-1678,280,12,31],[80,-1690,265,12,28],[102,-1695,201,17,26],
  [123,-1699,194,15,29],[143,-1701,167,16,24],[172,-1704,163.8,11,21]
 ]}
]);
// Negative survey stations extend the four headwaters above the old
// survey datum. Keep the original bends and gravel bars fixed downstream.
for(const creek of summitChannels){
 creek.head=-creek.rows[0][0];
 creek.start+=creek.east?creek.head:-creek.head;
 for(const row of creek.rows)row[0]+=creek.head;
}
function summitReach(creek,s){
 const {rows,east,start}=creek;
 let i=0,j=rows.length-1;
 while(i+1<j){const m=(i+j)>>1;if(rows[m][0]<=s)i=m;else j=m;}
 const a=rows[i],b=rows[j],span=b[0]-a[0],u=sat((s-a[0])/span);
 const slope=(p,q)=>(q[1]-p[1])/(q[0]-p[0]);
 const v=slope(rows[i-1]||a,b),w=slope(a,rows[j+1]||b);
 const axis=lerp(a[1],b[1],smooth01(u))+span*u*(1-u)*(v*(1-u)-w*u);
 const fall=(a[2]-b[2])/span>.55;
 const h=lerp(a[2],b[2],fall?u*(.18+.82*u):u);
 const phase=s-creek.head;
 const width=lerp(a[3],b[3],u)*(1+.066*Math.sin(.21*phase)+.043*Math.cos(.133*phase));
 const offset=east?start-s:start+s;
 // Scour pools below the lips also keep a coarse mesh below the falling water.
 const prev=rows[i-1],scour=fall?(a[2]-b[2])*smooth01((s-a[0])/8):
  prev&&(prev[2]-a[2])/(a[0]-prev[0])>.55?(prev[2]-a[2])*smooth01(1-(s-a[0])/10):0;
 return {x:east?offset:axis,z:east?axis:offset,h,width,scour,run:lerp(a[4],b[4],u),fall};
}
function summitCrossing(x,z){
 const east=x>1000;
 if(east?x<1200||x>2160||z< -2110||z> -1710:x<155||x>710||z< -2954||z> -1210)return null;
 const creek=summitCreeks[east?1:0],s=east?creek.start-x:z-creek.start;
 const q=summitReach(creek,s),end=Math.max(0,-s,s-creek.rows.at(-1)[0]);
 q.bank=Math.hypot(east?z-q.z:x-q.x,end)-q.width;
 q.cut=smooth01((q.run-q.bank)/(q.run-7));
 // Keep the full paved cross section intact at the two bridge abutments.
 const [cx,cz,fx,fz,half]=creek.bridge,dx=x-cx,dz=z-cz;
 const road=smooth01((54-Math.abs(dx*fz-dz*fx))/33);
 q.cut*=lerp(1,smooth01((half-Math.abs(dx*fx+dz*fz))/22),road);
 if(!east&&x>=328&&x<710&&((z> -2030&&z< -1860)||(z> -1760&&z< -1620))){
  const feeder=summitChannels[z< -1800?2:3],u=feeder.start-x;
  const stop=feeder.rows.at(-1)[0];
  if(u<stop+12){
   const p=summitReach(feeder,u);
   p.bank=Math.hypot(z-p.z,Math.max(0,-u,u-stop))-p.width;
   p.cut=smooth01((p.run-p.bank)/(p.run-6))*smooth01((stop+12-u)/12);
   if(p.cut){p.main=q;return p;}
  }
 }
 return q;
}
function summitRavine(x,z){
 const q=summitCrossing(x,z);
 return q?100*Math.max(q.cut,q.main?.cut||0):0;
}
function summitBed(q,x,z,ground){
 if(!q||!q.cut)return ground;
 const shelf=clamp(q.bank*.80,-6,8)+smooth01(q.bank/15)*1.35*Math.sin(x*.29+z*.15);
 const bed=q.h+shelf-.24*q.scour*smooth01(-q.bank/6);
 const level=lerp(ground,bed,q.cut);
 return q.main?lerp(level,Math.min(ground,level),smooth01((7-q.main.bank)/7)):level;
}
function summitValley(x,z,ground){
 const q=summitCrossing(x,z);
 return summitBed(q,x,z,q?.main?summitBed(q.main,x,z,ground):ground);
}
// Each spur has a windward summit and a lower, offset buttress. These are
// world coordinates, shared by the valley floor, the pass and both skylines.
// x, z, half axes, crossfall of the spine, foot elevation, summit elevation.
const summitSpurs=[
 [1736,-2266,267,239,.36,224,548],[1597,-2202,188,193,-.54,228,461],
 [89,-2377,229,209,-.39,269,578],[126,-2277,185,198,.48,248,493],
 [1413,-1540,223,98,-.12,162,369],[1312,-1521,128,70,-.15,172,324],
 [124,-1436,195,151,.30,118,339],[23,-1448,119,123,.46,111,279]
];
function summitSpurHeight(x,z){
 let crest=0;
 for(const [cx,cz,rx,rz,k,foot,peak] of summitSpurs){
  const dx=(x-cx)/rx,dz=(z-cz-k*(x-cx))/rz;
  if(Math.abs(dx)>1||Math.abs(dz)>1)continue;
  const d=Math.hypot(dx,dz);
  if(d>=1)continue;
  const shoulder=smooth01((1-d)*3.3);
  const height=foot+(peak-foot)*(1-d)*(.93+.07*Math.cos(dz*11+dx*7));
  crest=Math.max(crest,shoulder*height);
 }
 if(!crest)return 0;
 // Keep the western lift, its sagging cables and the station terraces clear.
 if(x<400){
  const clearance=Math.abs(.9224*(x+83)+.3862*(z+1511));
  crest*=smooth01((clearance-22)/58);
 }
 const seam=Math.sin(.082*x+.051*z)+.6*Math.cos(.116*z-.044*x);
 return crest*(1+.021*seam+.013*Math.cos(.128*x+.049*z));
}
function ridgeMountainHeight(x,z,r=courses[11]){
 const low=ridgeSurface(x,z).h-.47;
 if(!r||z>=-1092)return low;
 const north=-z-1092,rock= Math.sin(.017*x+.008*z)*15+Math.cos(.012*z-.009*x)*24
   +Math.cos(.034*x+.027*z)*6+Math.sin(.042*z-.023*x)*4;
 const peak=(cx,cz,w,h)=>h*Math.exp(-((x-cx)**2+(z-cz)**2)/(w*w));
 const mass=74+north*.155+rock+peak(595,-1940,303,214)+peak(1014,-2140,265,92)
   +peak(820,-2810,230,155)+peak(1990,-1790,245,135)+peak(-389,-2180,260,121);
 const natural=lerp(low,mass,smooth01(north/192));
 const bins=r.mountainCells??=mountainCells(r);
 const rows=bins.get(Math.floor(x/64)*16384+Math.floor(z/64));
 let deck=0,weight=0,near=130,exposure=0;
 if(rows)for(const q of rows){
  const dx=x-q.x,dz=z-q.z,d2=dx*dx+dz*dz;
  if(d2>125*125)continue;
  const dist=Math.sqrt(d2),out=dist-drivingWidth(q);
  near=Math.min(near,out);
  const k=(1-dist/125)**2/(d2+18)**2;
  exposure+=k*q.cut*clamp((dz*q.fx-dx*q.fz)/20,-1,1);
  deck+=k*(q.h+q.bank*(dz*q.fx-dx*q.fz)+q.grade*(dz*q.fz+dx*q.fx));weight+=k;
 }
 const grade=weight?deck/weight-1.35:natural;
 const side=weight?exposure/weight:0;
 const relief=side*(side>0?68:91)*smooth01((near-14)/45)*smooth01((120-near)/55);
 const bluff=lerp(grade+relief*.65,natural+relief,smooth01((near-10)/78));
 // Keep a full terrain cell diagonal clear around every roadway. The
 // portals close this cut from above, without lifting the driveable floor.
 const spur=near>20?summitSpurHeight(x,z):0;
 let ground=summitValley(x,z,lerp(bluff,Math.max(bluff,spur),smooth01((near-20)/50)));
 if(r.viaduct)ground=pineCut(r,x,z,ground);
 const lane=loggingRoad(x,z);
 // The first row of mountain triangles starts on the foothill grid. Blend
 // the road cut as well as the natural rock across that same interval.
 const cut=lane?lerp(lane.h+lane.bank*lane.side-.75,ground,smooth01((lane.dist-9)/19)):ground;
 return north<14?lerp(low,cut,north/14):cut;
}

// The arch is a cut through the spur. Extend its two shoulders into
// the surrounding terrain, with a narrower fan on the inside of a bend.
function passRoof(r,q,p,s,start,end){
 const distance=Math.min(s-start,end-s),spread=smooth01(distance/47);
 const cover=smooth01(distance/96),bend=wrap(r.at(s+14).yaw-r.at(s-14).yaw)/28;
 const row=[];
 for(let j=-6;j<=6;j++){
  const side=Math.sign(j),t=Math.abs(j)/6;
  const run=Math.min(79,.79/Math.max(.001,bend*side));
  const radius=lerp(22,run,spread),d=side*radius*t;
  const v=p(d,0),ground=hillsideFace(r,v[0],v[2]);
  const seam=.8*Math.sin(s*.129+j*2.15)+.55*Math.cos(s*.36-j*.8);
  const breast=22-5*t-20*t**6+seam;
  const level=summitSpurHeight(v[0],v[2]);
  const crest=Math.max(q.h+54+seam*3,level+seam*3);
  const stone=lerp(v[1]+breast,crest,cover);
  v[1]=lerp(stone,ground-11,spread*smooth01((t-.60)/.40));
  row.push(v);
 }
 return row;
}

// The toe belongs to the lateral wall collider. The shelves above it
// also support a falling car, with identical rock in either detail level.
function summitCutRows(r,start,end,sign){
 const count=Math.ceil((end-start)/7),rand=rng(461923+start),rows=[];
 for(let i=0;i<=count;i++){
  const {s,q,offset:shoulder,tunnel:buried}=cliffEdge(r,start,end,i),w=drivingWidth(q);
  const rise=Math.abs(cutSide(r,s)),sample=rand(),h=rise*(17+4*Math.sin(s*.081)+7*sample);
  const crown=rise*(20+4*Math.sin(s*.081)+1.96*Math.cos(s*.183)+sample);
  const buriedToe=(1-smooth01(rise/.29))*3.6;
  const p=(out,y)=>[q.x-q.fz*sign*(w+out),q.h+q.bank*sign*w+y-buriedToe,q.z+q.fx*sign*(w+out)];
  const top=16+1.65*Math.cos(s*.132)+rand(),rear=p(top+18,0);
  rear[1]=hillsideFace(r,rear[0],rear[2])-7;
  const point=[p(shoulder,-3),p(shoulder+.6,h*.19),p(shoulder+2.8+rand(),h*.33),
   p(7+rand()*2,h*.58),p(7.4+rand()*1.6,crown*.79),p(top,crown),rear];
  rows.push({point,buried,h});
 }
 return rows;
}

// Build each course's cover once. Graphics and tyre contact use the
// same stations and the same diagonals, including both open galleries.
function summitCover(r){
 if(r.passCover)return r.passCover;
 const sections=new Map(),cuts=new Map(),surface=new Mesh();
 const join=(u,v)=>{
  for(let j=1;j<v.length;j++)surface.quad(u[j-1],v[j-1],v[j],u[j],NAVY);
 };
 for(const [start,end,type,sign] of r.tunnels){
  const count=Math.ceil((end-start)/5),rows=[];
  for(let i=0;i<=count;i++){
   const s=lerp(start,end,i/count),q=r.at(s),w=drivingWidth(q)+.85;
   const p=(x,y)=>[q.x-q.fz*x,q.h+q.bank*x+y,q.z+q.fx*x];
   const prev=rows[i-1];
   if(type==='gallery'){
    const inside=smooth01(Math.min(s-start,end-s)/26);
    const rim=[p(-w-1.1,8.96),p(-w-1.1,10.35),p(w+1.1,10.35),p(w+1.1,8.96)];
    const drift=inside*(1.3+2.8*Math.sin(s*.085)+.9*Math.cos(s*.28)),wake=p((w+37)*sign,0);
    wake[1]=hillsideFace(r,wake[0],wake[2])-8;
    const scree=[p(sign*w*.12,10.30),p(sign*w*.81,11.27+drift*.45),
     p(sign*(w+2.5),13.4+drift),p(sign*(w+8+drift*.55),22+drift),p(sign*(w+17),26+drift*1.8),wake];
    if(prev){join(prev.scree,scree);join(prev.rim.slice(1,3),rim.slice(1,3));}
    rows.push({rim,scree});
   }else{
    const outer=passRoof(r,q,p,s,start,end);
    if(prev)join(prev.outer,outer);
    rows.push({outer});
   }
  }
  sections.set(start,rows);
 }
 for(const [start,end,sign] of r.cuts){
  const rows=summitCutRows(r,start,end,sign);
  for(let i=1;i<rows.length;i++)if(!rows[i].buried&&!rows[i-1].buried)join(rows[i-1].point,rows[i].point);
  cuts.set(start,rows);
 }
 return r.passCover={sections,cuts,cells:indexGroundFaces([surface])};
}
