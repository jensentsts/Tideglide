// Restore the survey used by old recordings. The two routes have the same
// length so the streams, suspension bridge and stages above the col line up.
function pineOldAlignment(r){
 const {viaduct,...old}=r,leg=r.tour.legs[0],shoe=r.tour.devices[0];
 const path=[...leg.path.slice(0,3),[1310,-1215,70],[1340,-1312,36],[1456,-1312,32],
  [1592,-1402,26],[1421,-1484,45],[1250,-1455,45],[1060,-1552,26],[1315,-1580,66],
  [1442,-1640,53],...leg.path.slice(11)];
 return {...old,tunnels:[[1015,1216,'gallery',1],...r.tunnels.slice(1)],
  cuts:[[386,777,-1],[958,1320,1],[1480,1790,-1],...r.cuts.slice(5)],
  summit:[[0,81],[250,98],[490,133],[670,142],[890,175],[1030,178],[1310,210],
    [1410,212],[1750,263],...r.summit.filter(([s])=>s>=1890)],
  network:{...r.network,crossings:[]},
  tour:{...r.tour,legs:[{...leg,path},...r.tour.legs.slice(1)],bridges:r.tour.bridges.slice(1),
    devices:[{...shoe,lane:3.2,bed:'gravel'},...r.tour.devices.slice(1)]}};
}

// At the loop the road winds around a spur, then crosses its own cut. A
// 14 m terrain grid needs a complete extra cell of level bench on each side.
function pineCut(r,x,z,ground){
 const centre=r.loopCut??=r.at(r.viaduct.lower);
 const dx=x-centre.x,dz=z-centre.z,d=Math.abs(dx*centre.fz-dz*centre.fx);
 const along=dx*centre.fx+dz*centre.fz;
 if(d>61||Math.abs(along)>58)return ground;
 const floor=centre.h+along*centre.grade-1.75+Math.max(0,d-21)*.82;
 return lerp(ground,Math.min(ground,floor),smooth01((61-d)/31)*smooth01((58-Math.abs(along))/26));
}

// Use the physical arc length of the branch to mark the outside of tight
// bends. Leave both approaches clear where the road widens into a merge.
function pineForkRails(r,solid,rails){
 for(const branch of r.topology.branches){
  if(!branch.alpine&&branch.id!=='sawmill')continue;
  const at=m=>branch.at(branch.stationAtMetres(m));
  let prev;
  for(let m=42;m<branch.length-42;m+=4.6){
   const q=at(m),bend=wrap(at(m+12).yaw-at(m-12).yaw);
   const side=-Math.sign(bend);
   const p=pavedPoint(r,q,side*(drivingWidth(q)+1.32),0,-.21);
   const other=r.nearest(p[0],p[2]);
   if(Math.abs(bend)<.39||other.dist<drivingWidth(other)+2.8){prev=null;continue;}
   if(prev?.side===side){
    const a=prev.p,b=p,dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
    const rail=solid('rail',(a[0]+b[0])*.5,(a[2]+b[2])*.5,len*.5+.22);
    Object.assign(rail,{a,b,dx,dz,invLength2:1/(len*len),base:Math.min(a[1],b[1]),
     top:Math.abs(a[1]-b[1])+.86,post:true,mark:Math.floor(m/4.6)%3===1,s:q.s,side,line:branch.id});
    setupRail(r,rail,'verge');rails.push(rail);
   }
   prev={p,side};
  }
 }
}
// Reserve the shed footprints before placing the surrounding forest.
function pineForkPlot(r,x,z){
 const b=r.topology.lines.get(r.summit?'alpineCut':'sawmill');
 if(!b)return false;
 const p=b.plot??=b.at(b.stationAtMetres(r.summit?126:80));
 const v=(z-p.z)*p.fx-(x-p.x)*p.fz,u=(x-p.x)*p.fx+(z-p.z)*p.fz;
 return Math.abs(v-(r.summit?15:17))<9&&Math.abs(u)<(r.summit?17:12);
}

// Dress each service road in its own pavement batch, so a distant
// switchback, including the logging yard, can still be culled as a unit.
function pineTurnout(m,r,branch,road,lite){
 const at=d=>branch.at(branch.stationAtMetres(d));
 const has=d=>{const s=branch.stationAtMetres(d);return s>=road.start&&s<road.end;};
 const shoulder=(d,v)=>{
  const q=at(d),x=q.x-q.fz*v,z=q.z+q.fx*v;
  return venueFrame(q,v,hillsideFace(r,x,z));
 };
 const pine=col(0x25634d),cedar=col(0x975334),steel=col(0x354753),sand=col(0xe6b776);
 if(branch.id==='sawmill'){
  // The loading bay sits inside the first bend. Bundles are chocked
  // across the slope with the sawn faces visible from the approach.
  if(has(80)){
   const p=shoulder(80,17);
   venueBox(m,p,0,0,-2.8,9,4.8,3.5,col(0x78654f));
   for(const x of [-8.55,-3,3,8.55]){
    for(const d of [-4,4])venueBox(m,p,x,d,.6,.24,.24,6,cedar);
    for(const sign of [-1,1])tube(m,p(x,sign*4,6.23),p(x,0,8.38),.26,.26,sand,4);
   }
   for(const d of [-5.2,5.2]){
    m.quad(p(-9.7,d,6.18),p(9.7,d,6.18),p(9.7,0,8.8),p(-9.7,0,8.8),d>0?pine:col(0x278874));
    tube(m,p(-9.7,d,6.18),p(9.7,d,6.18),.2,.2,steel,4);
   }
   for(let j=0;j<4;j++)venueBox(m,p,0,1,.7+j*.83,7-j*.8,2.33,.67,j%2?cedar:sand);
  }
  for(const d of [54,151,207,265,348]){
   if(!has(d))continue;
   const p=shoulder(d,d===265?-9:9);
   venueBox(m,p,0,0,-1.5,4.1,2.1,1.94,col(0x755537));
   for(let j=0;j<3;j++)for(let i=0;i<3-j;i++){
    const y=.99+j*.94,v=(i-1+j*.5)*1.1;
    tube(m,p(4,v,y),p(-4,v,y),.54,.54,cedar,6);
    tube(m,p(-4,v,y),p(-4.07,v,y),.46,.46,sand,6);
   }
   for(const v of [-1.83,1.83])for(const x of [-3,3])venueBox(m,p,x,v,.37,.14,.14,1.72,steel);
  }
 }else if(branch.id==='alpineCut'){
  // A snow-fence store with a steep roof and banks of spare slats.
  if(has(126)){
   const p=shoulder(126,15);
   venueBox(m,p,0,0,-4,13.4,5.7,4.7,col(0x796d62));
   venueBox(m,p,0,4.7,.59,13.1,.46,6.95,cedar);
   for(const x of [-12.6,-6.3,0,6.3,12.6]){
    venueBox(m,p,x,-4.6,.54,.28,.28,4.6,steel);
    tube(m,p(x,-5.9,4.8),p(x,5.6,8),.34,.34,sand,4);
    tube(m,p(x,-4.6,3.18),p(x,-1.95,5.94),.21,.21,cedar,4);
    if(x<12)venueBox(m,p,x+3.18,.55,.65,2.7,2,2.8,x<0?steel:col(0xc87a39));
   }
   m.quad(p(-13.5,-6,5.03),p(13.5,-6,5.03),p(13.5,6,8.28),p(-13.5,6,8.28),col(0xb14a35));
   tube(m,p(-13.5,-6,5.03),p(13.5,-6,5.03),.28,.28,sand,5);
   for(const x of [-9.5,-3,3,9.5])venueBox(m,p,x,-4.62,4.52,1.6,.26,.19,CHALK,true);
  }
  for(let d=86;d<344;d+=17){
   if(!has(d))continue;
   const p=shoulder(d,-6.42);
   tube(m,p(0,0,-.6),p(0,0,3.48),.13,.095,CHALK,5);
   for(const y of [2.2,3.03])tube(m,p(0,0,y),p(0,0,y+.39),.14,.13,RED,5);
  }
 }else if(branch.id==='switchyard'){
  // A stone-lined runnel follows the steep descent. Low transverse
  // weirs break the fall, paired with rumble strips before the hairpin.
  const wet=col(0x56b6b6),rock=col(0x776d5e);
  const pt=(s,v,y)=>pavedPoint(r,at(s),v,0,y);
  for(let d=50;d<250;d+=2){
   if(!has(d))continue;
   const band=(v,w,a,b,ink)=>m.quad(pt(d,v,a),pt(d+2,v,a),pt(d+2,w,b),pt(d,w,b),ink);
   band(-6,-6.47,-.55,-.54,rock);
   band(-6.47,-6.7,-.54,-.76,steel);
   band(-6.7,-7.83,-.76,-.76,d%16?wet:MINT);
   band(-7.83,-8.1,-.76,-.6,steel);
   band(-8.1,-8.62,-.6,-.64,rock);
   band(-8.62,-8.62,-.64,-3.5,rock);
   if(d%16===0)tube(m,pt(d,-6.41,-.69),pt(d,-8.05,-.69),.14,.14,CHALK,4);
  }
  for(const d of [67,71,75,162,166,170,260,264,268]){
   if(!has(d))continue;
   for(const v of [-2.55,.58])m.quad(pt(d,v,.018),pt(d+.48,v,.018),pt(d+.48,v+1.97,.018),pt(d,v+1.97,.018),GOLD);
  }
 }else if(branch.id==='cloudGarden'){
  // Rhododendron terraces sit below the cable line on the sunny slope.
  const colors=[0xe47578,0xffbf9c,0xf6aeac,0xf2dcc0].map(col);
  for(let d=61;d<365;d+=14){
   if(!has(d))continue;
   const rand=rng(d*799),side=d%28===5?1:-1;
   const p=shoulder(d,side*(8.35+rand()*2.1)),base=p(0,0,0);
   const main=r.nearest(base[0],base[2]);
   if(main.dist<drivingWidth(main)+6)continue;
   const tall=rand()>.48,height=tall?3.2+rand()*2:.38;
   if(!lite){gardenRhododendron(m,p,height,d);continue;}
   if(tall)tube(m,p(0,0,-1.2),p(.32,0,height),.39,.21,cedar,6);
   for(let i=0;i<(lite?3:5);i++){
    const u=Math.sin(i*2.4)*1.69,v=Math.cos(i*2.4)*1.23;
    const h=height+rand()*(tall?2.1:.64),w=(tall?1.5:.86)+rand()*.56;
    if(tall)tube(m,p(.14,0,height*.66),p(u,v,h),.16,.1,cedar,4);
    tube(m,p(u,v,tall?h-.83:-1.14),p(u,v,h),w*.58,w,pine,6);
    tube(m,p(u,v,h),p(u,v,h+w*.77),w,w*.53,colors[(i+d)%4],6);
   }
  }
  // The lower tier follows the road cut. Plants on the far shoulder
  // root independently so a steep bank cannot lift a whole bed.
  if(!lite)for(let d=52;d<376;d+=3){
   if(!has(d))continue;
   const q=at(d),random=rng(d*39827);
   for(const side of [-1,1]){
    if(random()<.13)continue;
    const offset=side*(drivingWidth(q)+2.55+random()*3.45);
    const base=shoulder(d,offset)(0,0,0),main=r.nearest(base[0],base[2]);
    if(main.dist<drivingWidth(main)+3||Math.abs(base[1]-q.h)>4.3)continue;
    const bush=random()>.61,red=Math.sin(.049*d+2*side)>.03;
    const tile=bush?(red?foliageTiles.rose:foliageTiles.peach):random()<.38?foliageTiles.fern:foliageTiles.meadow;
    const h=(bush?1.35:.85)*(.75+.57*random());
    const tier=random()<.32?0:1;
    if(bush){
     // Small separate crowns trail down the slope from a taller centre.
     for(let j=0;j<6;j++){
      const a=j*2.4+d,off=j===0?0:h*.58;
      const x=base[0]+Math.cos(a)*off,z=base[2]+Math.sin(a)*off;
      const root=[x,hillsideFace(r,x,z)-.12,z];
      plantClump(m,root,h*(j?.46:.72),h*(j?.72:1.19),j===3?foliageTiles.leaves:tile,
       [1.01,.83+.032*j,.91],a,j>=4?2:j===0?0:tier);
     }
    }else plantClump(m,add(base,[0,-.2*h,0]),h*.86,h,tile,[1.02,.94,.94],d,tier);
    for(const shift of [-.74,.87]){
     const x=base[0]+q.fx*shift,z=base[2]+q.fz*shift;
     plantClump(m,[x,hillsideFace(r,x,z)-.08,z],.72,.53+.45*random(),foliageTiles.grass,[.9,.92,1],d+shift,2);
    }
   }
  }
 }
}

function pineRailGap(r,s,side){
 if(r.revision<8)return false;
 if(r.id===8)return side<0&&s>3611&&s<3639;
 if(r.summit)return side>0&&(s>159&&s<193||!!r.viaduct&&s>=r.viaduct.start&&s<=r.viaduct.end);
 return false;
}

// Two ribs support the two continuous lanes. The outer lane has a real
// break in the deck, including the stringers, kerbs and expansion joints.
function pineLoopBridge(r){
 const m=new Mesh(),{start,end,upper,edge}=r.viaduct;
 const [a,b]=r.tour.bridges[0],w=drivingWidth(r.at(upper));
 const iron=col(0x273745),red=col(0xb84528),sun=col(0xffb34d);
 const p=(s,v,y)=>pavedPoint(r,r.at(s),v,0,y);
 const beam=(a,b,k,c)=>tube(m,a,b,k,k,c,5);
 const ribs=[-w+.7,edge-.8];
 const arch=s=>-4.6-36*((s-upper)/43)**2;
 for(const sign of [-1,1]){
  // Stone shoulders key the steel arch into both sides of the cutting.
  const s=upper+sign*34,seat=arch(s);
  const foot=(u,v,y)=>p(s+u,v,seat+y);
  venueBox(m,foot,sign*2,-3.55,-20,3.45,8.1,19.2,col(0x776b5d));
  venueBox(m,foot,sign*2,-3.55,-1.7,3.7,8.34,1.22,col(0xb39f83));
  for(const v of ribs)venueBox(m,foot,.16*sign,v,-.52,1.56,1.68,1.35,iron);
 }
 for(let i=-8;i<8;i++){
  const x=upper+i*5.4,y=x+5.4;
  for(const v of ribs){
   const q=p(x,v,arch(x));
   beam(q,p(y,v,arch(y)),1.13,red);
   beam(q,p(x,v,-1),.36,iron);
   beam(q,p(y,v,-1.4),.24,red);
  }
  beam(p(x,ribs[0],arch(x)),p(x,ribs[1],arch(x)),.36,iron);
 }
 for(const [from,to,right] of [[a,start,w],[start,end,edge],[end,b,w]]){
  const n=Math.ceil((to-from)/7);
  for(let i=0;i<n;i++){
   const s=lerp(from,to,i/n),t=lerp(from,to,(i+1)/n);
   beam(p(s,-w,-1.65),p(s,right,-1.65),.44,iron);
   for(const d of [-w,right]){
    beam(p(s,d,-1.21),p(t,d,-1.21),.68,red);
    beam(p(s,d,-.42),p(t,d,-.42),.24,sun);
   }
  }
 }
 for(const s of [start,end]){
  // Keep the painted lip on the outside face of the end diaphragm.
  const stripe=(v,h)=>p(s+(s===start?.04:-.04),v,h);
  m.quad(p(s,edge,-.85),p(s,w,-.85),p(s,w,0),p(s,edge,0),iron);
  for(let j=0;j<5;j++){
   const v=edge+.12+j*1.35;
   m.quad(stripe(v,.06),stripe(v+.68,.06),stripe(v+.68,-.78),stripe(v,-.78),sun);
  }
 }
 for(let i=0;i<4;i++){
  const s=end+3+i*6;
  for(const sign of [-1,1]){
   const tip=(u,v)=>p(s+u,r.viaduct.lane+sign*v,.068);
   m.quad(tip(0,1.65),tip(-1,2.72),tip(.15,2.72),tip(1.15,1.65),MINT);
  }
 }
 return m.seal();
}

// Pictograms point up to the summit and down to the river crossing.
// They stay in place outside race hours, unlike the event barricades.
function pineWaymark(m,r,s,side){
 const q=r.at(s),v=side*(drivingWidth(q)+3.35),main=pavedPoint(r,q,v);
 const y=main[1],p=venueFrame(q,v,y);
 const steel=col(0x354854),blue=col(0x134967),green=col(0x127365);
 tube(m,p(0,0,-2.5),p(0,0,4.42),.22,.145,steel,6);
 tube(m,p(0,0,.12),p(0,0,.71),.26,.22,GOLD,6);
 venueBox(m,p,0,0,2.54,.16,2.87,2.98,CHALK);
 venueBox(m,p,-.065,0,2.64,.135,2.77,2.78,r.summit?green:blue);
 const tip=(d,h)=>p(-.225,side*d,h+4);
 const paint=(a,b,c,d,ink)=>m.quad(tip(...a),tip(...b),tip(...c),tip(...d),ink);
 paint([.44,-.54],[.78,-.87],[1.87,.21],[1.53,.54],CHALK);
 m.tri(tip(1.16,1),tip(2.35,1),tip(2.35,-.19),CHALK);
 if(r.summit){
  paint([-2.43,.27],[.02,.27],[.02,.54],[-2.43,.54],CHALK);
  for(const x of [-2.04,-.69])paint([x,-.31],[x+.28,-.31],[x+.28,.3],[x,.3],CHALK);
  paint([-2.48,-.77],[.08,-.77],[.08,-.51],[-2.48,-.51],MINT);
 }else{
  m.tri(tip(-2.51,-.71),tip(-1.48,.98),tip(-.45,-.71),CHALK);
  m.tri(tip(-1.55,-.71),tip(-.72,.56),tip(.12,-.71),MINT);
 }
}

// Use the same grade and bank as loggingRoad(), then clip both tie-ins
// at the actual motorway edges. The centre dashes stop before the join.
function pineJunctionMesh(lite=false){
 const m=new Mesh(),{points}=pineLane(),asphalt=col(roadPaint.asphalt);
 const gravel=col(0xa18c70),w=lanePitch+pavedShoulder;
 const row=q=>{
  const uphill=q.t>.5,r=courses[uphill?11:8];
  const p=(d,h=0)=>[q.x-q.fz*d,q.h+d*q.bank+h,q.z+q.fx*d];
  const mouth=uphill?{s:215,side:1}:{s:3600,side:-1};
  return trimApproach(r,{p,w,q,r,mouth,lo:-w,hi:w},mouth,lite);
 };
 let a=row(points[0]);
 for(let i=1;i<points.length;i++){
  const b=row(points[i]);
  if(a.lo===a.hi&&b.lo===b.hi){a=b;continue;}
  flareStripe(m,b.r,a,b,b.mouth,lite,true);
  apronTip(m,a,b,asphalt);
  const band=(l,v,y,ink)=>{
   if(Math.max(a.hi,b.hi)<=l||Math.min(a.lo,b.lo)>=v)return;
   m.quad(a.p(l,y),b.p(l,y),b.p(v,y),a.p(v,y),ink);
  };
  for(let d=-w;d<w;d+=w/2)band(d,d+w/2,0,asphalt);
  if(Math.max(a.lo,b.lo)<-1.35&&Math.min(a.hi,b.hi)>1.35&&Math.floor((a.q.d+b.q.d)/10.8)%2===0)band(-.13,.13,.044,GOLD);
  for(const side of [-1,1]){
   if(Math.min(a.hi-a.lo,b.hi-b.lo)<1.24||a.inner===side&&a.clear<.25||b.inner===side&&b.clear<.25)continue;
   const v=side*lanePitch;
   band(v-.135,v+.135,.04,CHALK);
   const start=a.p(side*(w+2),-.88),end=b.p(side*(w+2),-.88);
   m.quad(a.p(side*w),b.p(side*w),end,start,gravel);
   bedSkirt(m,courses[11],start,end,tone(gravel,.73));
   if(i<20||i>46||i%6!==1)continue;
   const d=side*(w+.42);
   tube(m,b.p(d,-.66),b.p(d,1.12),.16,.11,CHALK,5);
   tube(m,b.p(d,.6),b.p(d,.99),.16,.138,NAVY,5);
   tube(m,b.p(d,.76),b.p(d,.93),.17,.15,GOLD,5);
  }
  a=b;
 }
 return m.seal();
}

// A race closes only its own exit. The temporary leaves swing away on
// impact, stay open for following cars, then reset. A negative station
// keeps this event distinct from every trigger pad on either course.
function pineGate(r){
 return pineLane().points[r.id===8?22:42];
}
const pineGateId=-91306,pineLatchEnergy=53;
function pineRoadContact(g,n){
 const m=g.meet;
 if(n.remote!==-1||!m||m.rule.freeRoam||g.b.flight||g.b.tumbling)return;
 const q=pineGate(g.r),b=g.b,velocity=b.vx*q.fx+b.vz*q.fz,offset=n.s-q.d;
 if(Math.abs(offset)>2.9||b.y>q.h+1.78||offset*velocity>0||
    m.time-(m.signals.get(pineGateId)?.start??-Infinity)<deviceCycle)return;
 const side=clamp(n.side,-q.w,q.w),pivot=q.w+.35;
 // Project the rotational inertia of the struck leaf at the contact
 // radius. A hit near the hinge transfers more momentum to the vehicle.
 const arm=Math.max(1.7,pivot-Math.max(0,Math.abs(side)-.8));
 const mass=.115*pivot*pivot/(3*arm*arm)*(Math.abs(side)<1.55?2:1);
 const sign=-Math.sign(velocity),energy=.5*velocity*velocity*g.model.mass;
 const latch=anchorLoad(g,pineGateId,pineLatchEnergy,{closing:Math.abs(velocity),energy,inv:1/g.model.mass},
  q.fx*sign,q.fz*sign,1.85);
 const released=latch.breaks;
 const residual=released?Math.sign(velocity)*Math.sqrt(2*(energy-latch.remaining)/g.model.mass):0;
 const kick=released?velocity-residual*g.model.mass/(g.model.mass+mass):velocity*1.18;
 b.vx-=kick*q.fx;b.vz-=kick*q.fz;b.speed=Math.hypot(b.vx,b.vz);
 b.omega+=clamp(kick*side*.006,-.22,.22);
 if(released)m.signals.set(pineGateId,{s:pineGateId,start:m.time,owner:g.slot,
   direction:Math.sign(velocity),omega:clamp((velocity-kick)/arm*Math.sign(velocity),2.5,12)});
 else{
  // A slow nudge cannot unlatch the gate. Keep clearance for reversing.
  const back=(Math.sign(offset)||-Math.sign(velocity))*(2.91-Math.abs(offset));
  b.x+=q.fx*back;b.z+=q.fz*back;
 }
 contactFeedback(g,q.x-q.fz*side,q.z+q.fx*side,q.fx*sign,q.fz*sign,Math.abs(kick),q.h+1);
}

function drawPineRoads(mesh,g,focus,t,lite){
 const m=g.meet,r=g.r;
 if(!m)return;
 // In a foothill race there is no staffed jump on the other circuit.
 // A removable steel panel carries traffic over its disarmed right lane.
 if(r.id===8&&courses[11].viaduct){
  const upper=courses[11],gap=upper.viaduct,c=upper.at(gap.upper),w=drivingWidth(c);
  if((focus.x-c.x)**2+(focus.z-c.z)**2<340**2){
   const p=(s,v)=>pavedPoint(upper,upper.at(s),v);
   for(let i=0;i<8;i++){
    const a=lerp(gap.start,gap.end,i/8),b=lerp(gap.start,gap.end,(i+1)/8);
    mesh.quad(p(a,gap.edge),p(b,gap.edge),p(b,w),p(a,w),i%2?col(0x53616b):col(0x60707b));
   }
  }
 }
 const q=pineGate(r);
 if((focus.x-q.x)**2+(focus.z-q.z)**2>(lite?180:252)**2)return;
 const signal=m.signals.get(pineGateId),age=m.time-(signal?.start??-Infinity);
 const open=m.rule.freeRoam?1:age<deviceCycle?Math.min(1,age*signal.omega*.637)*smooth01((deviceCycle-age)/.9):0;
 const turn=open*PI/2,sn=Math.sin(turn)*(signal?.direction??1),cs=Math.cos(turn);
 const post=col(0x344854),amber=col(0xffad35);
 const light=open>.84?MINT:Math.cos(t*10)>-.2?amber:RED;
 for(const sign of [-1,1]){
  const hinge=sign*(q.w+.35);
  const p=(u,v,h)=>[q.x+u*q.fx-v*q.fz,q.h+q.grade*u+q.bank*v+h,q.z+u*q.fz+v*q.fx];
  venueBox(mesh,p,0,hinge,-.6,.48,.39,2.37,post);
  venueBox(mesh,p,0,hinge,.05,.54,.46,.31,amber);
  venueBox(mesh,p,0,hinge,1.56,.44,.41,.24,CHALK);
  tube(mesh,p(0,hinge,1.8),p(0,hinge,2.35),.31,.24,light,6);
  const leaf=(u,v,h)=>p(sn*v+cs*u,hinge-sign*(cs*v-sn*u),h);
  const end=Math.abs(hinge)-.16;
  venueBox(mesh,leaf,0,end/2,.72,.155,end/2,.64,RED,true);
  for(const face of [-.166,.166]){
   const tip=(v,h)=>leaf(face,v,h);
   for(let v=.44;v<end-.95;v+=1.48){
    mesh.quad(tip(v,.76),tip(v+.75,.76),tip(v+1.08,1.32),tip(v+.33,1.32),CHALK);
   }
  }
  if(!lite){
   venueBox(mesh,leaf,0,end-.52,1.36,.155,.53,.08,post);
   tube(mesh,leaf(0,end-.51,1.44),leaf(0,end-.51,1.72),.2,.17,light,6);
  }
 }
}
