// Race infrastructure sits outside the carriageway. Distances are from
// the timing stripe, in metres, with negative side on the driver's left.
const spectatorSites=[
 [3950,1],[2870,-1],[5110,1],[3960,1],[2840,1],[3130,1],
 [5789,1],[6410,1],[4200,1],[4080,1],[4660,-1],[3940,-1]
];
const venuePaint=[0x164252,0x116d79,0x30b7ab,0x79ffdd,0xfff3d2,0xf25938,0xffb746,0x36708b,0x76463e,0x252f43].map(col);
const venueColors=[0x2e9a96,0xd44f2d,0x3879ad,0x009c91,0xc97824,0xcd5238,0x236d99,0xe56632,0x177169,0x369ab7,0x175967,0x217869].map(col);
function venueFrame(q,d,y,sign=1){
 const x=q.x-q.fz*d,z=q.z+q.fx*d;
 return (u,v,h)=>[x+u*q.fx-v*sign*q.fz,y+h,z+u*q.fz+v*sign*q.fx];
}
// Oriented local half-length, half-width and height; no hidden underside
// where a platform, quay or roof is visible from the road below.
function venueBox(m,p,a,d,y,l,w,h,c,bottom=false){
 const row=(up)=>[p(a-l,d-w,up),p(a+l,d-w,up),p(a+l,d+w,up),p(a-l,d+w,up)];
 const b=row(y),t=row(y+h);
 for(let j=0;j<4;j++){
  const k=(j+1)%4;
  m.quad(b[j],b[k],t[k],t[j],j===0?c:tone(c,j%2?.86:.75));
 }
 m.quad(...t,tone(c,1.08));
 if(bottom)m.quad(...b,tone(c,.69));
}
function venueLine(m,p,a,b,w,ink){
 tube(m,p(...a),p(...b),w,w,ink,4);
}
// Free only the assigned plots. Removing a town wall also removes its
// balconies and their residents. No global change to the scenery RNG.
function venuePlot(r,world,q,sign,near,far,length){
 const x0=q.x,z0=q.z;
 const overlaps=(x,z,radius=0)=>{
  const dx=x-x0,dz=z-z0,v=sign*(dz*q.fx-dx*q.fz);
  const dv=Math.max(0,near-v,v-far),du=Math.max(0,Math.abs(dx*q.fx+dz*q.fz)-length);
  return du*du+dv*dv<=radius*radius;
 };
 const occupied=new Set();
 const reach=far+length+10;
 for(let x=Math.floor((x0-reach)/24);x<=Math.floor((x0+reach)/24);x++){
  for(let z=Math.floor((z0-reach)/24);z<=Math.floor((z0+reach)/24);z++){
   for(const o of world.cells.get(x+','+z)||[]){
    if(!overlaps(o.x,o.z,o.radius))continue;
    if(o.kind==='buoy'||o.kind==='tree'||r.district&&o.kind==='house'&&o.radius>3)occupied.add(o);
    else return false;
   }
  }
 }
 if(r.district){
  const free=(x,z,d=0)=>!overlaps(x,z,d);
  world.lamps=world.lamps.filter(([x,,z])=>free(x,z,.55));
  world.residents=world.residents.filter(v=>free(v.x,v.z,1.1+v.length));
 }
 if(!occupied.size)return true;
 for(const [id,list] of world.cells){
  if(list.some(o=>occupied.has(o)))world.cells.set(id,list.filter(o=>!occupied.has(o)));
 }
 world.floats=world.floats.filter(o=>!occupied.has(o));
 const displaced=[...occupied].filter(o=>o.kind==='house'||o.kind==='tree');
 if(displaced.length){
  const remain=a=>!displaced.some(o=>a.x===o.x&&a.z===o.z);
  world.cameraSolids=world.cameraSolids.filter(remain);
  if(world.trees)world.trees=world.trees.filter(remain);
  if(world.houses){
   const cleared=world.houses.filter(h=>!remain(h));
   world.houses=world.houses.filter(remain);
   world.residents=world.residents.filter(a=>!cleared.some(h=>{
    const dx=a.x-h.x,dz=a.z-h.z;
    return Math.abs(h.fx*dx+h.fz*dz)<h.front+1&&Math.abs(h.fx*dz-h.fz*dx)<h.depth+1.2;
   }));
  }
 }
 return true;
}
// A shopfront, flower box or parked car must not grow back across the
// workshop approach after town streets have been dressed.
function venueReserved(r,n){
 const bay=repairBay(r);
 if(bay&&Math.abs(n.s-bay.s)<bay.run+2&&bay.sign*n.side<drivingWidth(n)+bayReach(bay,n.s-bay.s)+3&&bay.sign*n.side>0)return true;
 return r.world?.venues?.some(site=>site.sign*n.side>0&&Math.abs(trackDelta(n.s,site.q.s,r))<site.a+3.2&&n.dist<site.d+site.b+3.2);
}
function venueSolids(r,world,solid){
 const sites=world.venues=[];
 if(r.revision<9)return;
 const bay=repairBay(r);
 if(bay){
  // Remove only floats intersecting the two mouths. Keep the markers
  // outside both tapers, so the racing line is still readable.
  const count=Math.ceil(2*bay.run/7);
  for(let i=0;i<count;i++){
   const u=lerp(-bay.run,bay.run,(i+.5)/count),q=r.at(bay.s+u),w=drivingWidth(q);
   venuePlot(r,world,q,bay.sign,w-1.2,w+bayReach(bay,u)+1.4,i===0||i===count-1?11.5:4.6);
  }
  serviceSolid(r,bay,solid);
 }
 const reserve=(s,sign,role)=>{
  const q=r.at(s),water=q.kind==='water',tower=role==='judge';
  const width=drivingWidth(q),a=tower?5.3:role==='grid'?13:10;
  const b=tower?2.85:4.28,d=width+(tower?3.1:3.95)+b;
  const p=venueFrame(q,d*sign,0,sign),corners=[p(-a,-b,0),p(a,-b,0),p(a,b,0),p(-a,b,0)];
  let hi=-1e3,lo=1e3;
  for(const [x,,z] of [...corners,p(0,0,0)]){
   const n=r.nearestCorridor(x,z);
   if(n.dist<drivingWidth(n)+2.03)return;
   const h=water?0:r.coastal?shorePoint(r,n.s,sign,n.dist-drivingWidth(n))?.[1]:terrainHeight(r,x,z);
   if(!Number.isFinite(h))return;
   hi=Math.max(hi,h);lo=Math.min(lo,h);
  }
  if(hi-lo>4.5||!venuePlot(r,world,q,sign,d-b,d+b,a))return;
  const [x,,z]=p(0,0,0),y=hi+(water?.99:.48),base=lo-(water?1.1:1.25);
  const hit=solid(water?'mooring':'house',x,z,Math.hypot(a,b),corners.map(v=>[v[0],v[2]]));
  hit.base=base;hit.top=y-base+6.7;
  world.cameraSolids.push({x,z,radius:b,top:y+7.3});
  sites.push({x,z,y,base,a,b,d,q,sign,water,role,p:venueFrame(q,d*sign,y,sign),seed:r.id*43+sites.length*113});
 };
 reserve(r.summit?16:29,1,'grid');reserve(r.id===2?-12:8,-1,'judge');
 const spec=spectatorSites[r.id];
 if(spec)for(const offset of [0,28,-28,56,-56,84,-84]){
  const before=sites.length;
  reserve(spec[0]+offset,spec[1],'turn');
  if(sites.length>before)break;
 }
 const flight=r.flights?.[0],air=flight?flight.end+61:r.id===8?flyway.end+58:r.summit?2178:null;
 if(air!==null)world.airCrew=r.at(air);
}
// A regatta barge carries the waterfront bleachers. The small timing
// vessel has its own wheelhouse, flying bridge, radio mast and pennant.
function venueHull(m,site,accent,lite){
 const {p,a,b,water,y,base}=site;
 const [ink,,green,,white,,gold,,,dark]=venuePaint;
 const block=(...args)=>venueBox(m,p,...args);
 if(water){
  const frame=(j,h)=>{
   const u=a*(1+.14*h),v=b*(1+.09*h);
   const [x,z]=[[-u,-v*.71],[-u*.9,-v],[u*.65,-v],[u*.97,-v*.47],[u,0],[u*.97,v*.47],[u*.65,v],[-u*.90,v],[-u,v*.71]][j%9];
   return p(x,z,h);
  };
  for(let i=0;i<9;i++){
   m.quad(frame(i,-1.91),frame(i+1,-1.91),frame(i+1,-.54),frame(i,-.54),ink);
   m.quad(frame(i,-.54),frame(i+1,-.54),frame(i+1,-.07),frame(i,-.07),white);
   m.quad(frame(i,-.35),frame(i+1,-.35),frame(i+1,-.23),frame(i,-.23),accent);
   m.tri(frame(i,-.07),frame(i+1,-.07),p(0,0,-.07),green);
  }
  for(let u=-a*.76;u<a*.65;u+=lite?4.9:3.1){
   venueLine(m,p,[u,-b-.11,-1.12],[u,-b-.11,-.3],.23,dark);
   venueLine(m,p,[u,-b-.11,-.46],[u,-b+.12,.24],.04,gold);
  }
  block(0,0,-.115,a*.9,b*.965,.115,white);
 }else{
  const gap=y-base;
  block(0,0,-gap,a,b,gap-.35,ink);
  block(0,0,-.36,a+.23,b+.19,.36,white);
  block(0,0,-.56,a+.08,b+.08,.22,accent);
  for(let u=-a+.28;u<a;u+=3.2)block(u,-b,-gap,.16,.15,gap,accent);
 }
}
const fanCoats=[0x3ac8b1,0xf95738,0x364d69,0xf9b945,0xffefc7,0x429db5,0xd34a35,0xe3e9ed,0x26847b,0xef8b55].map(col);
const fanFaces=[0xe09c6f,0x96634e,0xf3c297,0xc78963].map(col);
function venueCrowd(m,site,lite,rows){
 const {seed,p,a}=site,rand=rng(12577+seed),fans=site[lite?'liteFans':'fans']=[];
 for(let j=0;j<rows;j++){
  const count=Math.floor((a-1.25)*1.71);
  const base=.54+j*.92,d=-2.18+j*1.68;
  for(let i=0;i<count;i++){
   const side=i<count/2?-1:1;
   const u=side*.68+((i+.5)/count-.5)*2*(a-2.66)+.16*(rand()-.5);
   const h=1.49+.51*rand(),w=.235+rand()*.069;
   const jump=rand(),coat=fanCoats[Math.floor(rand()*fanCoats.length)],skin=fanFaces[Math.floor(rand()*4)];
   const hair=jump>.78?fanCoats[(i+j*2+3)%10]:jump>.16?venuePaint[9]:venuePaint[8];
   if(jump<.057||lite&&i%3===2)continue;
   if(jump>=.65)fans.push({u,d,base,h,w,sign:-side,skin,coat,phase:jump*17});
   const at=(x,y,z=0)=>p(u+x,d+z,base+y*h);
   const torso=(y1,y2,w1,w2,color)=>{
    const row=(y,k)=>[at(-k,y,-k*.65),at(k,y,-k*.65),at(k,y,k*.65),at(-k,y,k*.65)];
    const low=row(y1,w1),high=row(y2,w2);
    for(let k=0;k<4;k++)m.quad(low[k],low[(k+1)%4],high[(k+1)%4],high[k],k===0?color:tone(color,.86));
    m.quad(...high,color);
   };
   if(lite){
    m.quad(at(-w,.05),at(w,.05),at(w,.73),at(-w,.73),coat);
    m.quad(at(-.16,.73),at(.16,.73),at(.16,.99),at(-.16,.99),skin);
    m.quad(at(-w,.5,-.18),at(w,.5,-.18),at(w,.68,.1),at(-w,.68,.1),coat);
   }else{
    torso(.35,.76,w*.75,w,coat);torso(.77,.95,.145,.174,skin);
    torso(.91,1.02,.20,.155,hair);
    // Dark shades, a scarf or a contrast stripe and an occasional sun visor.
    const strip=(w,y,h,z,c)=>m.quad(at(-w,y,z),at(w,y,z),at(w,y+h,z),at(-w,y+h,z),c);
    strip(.153,.851,.038,-.121,venuePaint[9]);
    if(jump<.35)strip(w*.91,.56,.063,-.202,CHALK);
    else if(jump<.65)strip(w*.8,.715,.051,-.213,fanCoats[(i+2*j)%10]);
    else if(jump>.78)m.quad(at(-.19,.924,-.121),at(.19,.924,-.121),at(.16,.905,-.32),at(-.16,.905,-.32),hair);
    for(const sign of [-1,1]){
     const foot=sign*.128;
     m.quad(at(foot-.088,0),at(foot+.088,0),at(foot+.077,.42,.06),at(foot-.077,.42,.06),venuePaint[9]);
     if(jump<.65||sign===side)m.quad(at(sign*w,.72),at(sign*w,.56),at(sign*(w+.09),.47,-.24),at(sign*(w+.17),.61,-.24),skin);
    }
   }
  }
 }
}
function standLights(a){return [-a+.16,-a*.39,a*.39,a-.16];}
function grandstand(m,site,accent,lite,night,racing){
 const {p,a,role}=site;
 const [ink,teal,,mint,white,,,,,dark]=venuePaint;
 const block=(...args)=>venueBox(m,p,...args),bar=(...args)=>venueLine(m,p,...args);
 const rows=role==='grid'?4:3;
 for(let i=0;i<rows;i++){
  const d=-2.18+1.68*i,h=.54+i*.92;
  block(0,d,0,a-1,.87,h,ink);
  block(0,d,h-.14,a-.96,.87,.14,i%2?white:accent);
  block(0,d,h,.78,.84,.035,white);
  block(0,d-.39,h,.61,.43,.47,teal);
 }
 for(let j=0;j<3;j++){
  const u=(j-1)*(a-1.15),back=rows===4?3.48:1.92;
  bar([u,back,.1],[u,back,6.84],.16,dark);
  bar([u,back,4.8],[u,-2.42,6.88],.115,ink);
  bar([u,-4.3,6.99],[u,back+.45,6.63],.13,dark);
 }
 // Alternating canvas panels curve down towards a gutter at the back.
 const roof=(u,d)=>p(u,d,7.05-.068*d-.038*Math.abs(u/a));
 const stripes=role==='grid'?12:8;
 for(let k=0;k<stripes;k++){
  const u=a*(2*k/stripes-1),v=u+2*a/stripes;
  const color=k%3===0?white:k%3===1?accent:tone(accent,.87);
  m.quad(roof(u,-4.34),roof(v,-4.34),roof(v,4.14),roof(u,4.14),color);
  m.quad(roof(u,-4.34),roof(v,-4.34),p(v,-4.34,6.93),p(u,-4.34,6.93),color);
 }
 block(0,-4.23,6.68,a,.14,.26,ink,true);
 const lamps=m.data.length;
 for(const u of standLights(a))block(u,-4.25,6.73,.84,.15,.10,mint);
 if(night)lightBand(m,lamps,12);
 block(0,-3.47,.08,a-.57,.09,1.03,accent);
 block(0,-3.47,1.09,a-.52,.15,.12,white);
 for(let i=-a+1.1;i<a-1.1;i+=1.28){
  const front=(u,y)=>p(i+u,-3.59,y);
  for(const y of [.14,.60])m.quad(front(0,y),front(.59,y),front(.59,y+.4),front(0,y+.4),y<.5?ink:white);
  for(const y of [.14,.60])m.quad(front(.59,y),front(1.18,y),front(1.18,y+.4),front(.59,y+.4),y<.5?white:ink);
 }
 for(const sign of [-1,1]){
  const u=sign*(a-.56);
  bar([u,-2.87,0],[u,-2.87,8.8],.105,white);
  bar([u,3.39,.1],[u,3.39,7],.10,teal);
  block(u,-2.85,2.16,.16,.16,2.6,accent);
  if(!lite)for(const l of [0,.66,1.32])bar([u,-3.05,.42+l],[u,3.52,3.87+l],.055,ink);
 }
 if(site.water&&!lite)for(const u of [-a*.66,a*.66]){
  // Rescue rings are secured to the spectator side rail, above the fenders.
  const rim=(j,r)=>p(u+r*Math.cos(j*PI/6),-3.72,.65+r*Math.sin(j*PI/6));
  for(let i=0;i<12;i++)m.quad(rim(i,.51),rim(i+1,.51),rim(i+1,.31),rim(i,.31),i%3?venuePaint[5]:white);
 }
 if(racing)venueCrowd(m,site,lite,rows);
 else for(let i=0;i<rows;i++){
  // Folded seats. A closed facility keeps its structure and collision.
  const d=-2.18+i*1.68,h=.54+i*.92;
  for(const sign of [-1,1])block(sign*a*.50,d+.18,h,a*.5-1.18,.18,.36,i%2?teal:ink);
 }
}
function timingBooth(m,site,accent,lite,racing){
 const {p,water}=site;
 const [ink,teal,,mint,white,red,gold,glass,,dark]=venuePaint;
 const box=(...args)=>venueBox(m,p,...args),line=(...args)=>venueLine(m,p,...args);
 box(-.32,.12,0,3.2,1.92,1.14,accent);
 box(-.32,.12,1.12,3.25,1.95,.23,white);
 box(-.32,.12,1.35,3.09,1.77,1.63,glass);
 for(const u of [-3.43,-1.43,.57,2.85])box(u,-1.69,1.34,.08,.09,1.72,ink);
 for(const side of [-1,1])box(-.32+side*3.14,.27,1.36,.07,.09,1.58,ink);
 box(-.36,.13,2.93,3.45,1.98,.26,ink,true);
 box(-.36,.13,3.16,3.68,2.07,.26,white);
 box(-.36,.13,3.39,3.64,2.05,.12,accent);
 for(const u of [-3.31,-1.37,.73,2.67])line([u,-1.74,3.48],[u,-1.74,4.46],.066,dark);
 for(const h of [3.84,4.45])line([-3.4,-1.74,h],[2.79,-1.74,h],.052,white);
 // Official in a high-visibility jacket monitors the holding line.
 if(racing){
 box(-1.24,-1.00,3.5,.26,.18,.82,dark);box(-1.24,-1.00,4.25,.34,.23,.71,gold);
 box(-1.24,-1.00,4.50,.35,.24,.13,white);box(-1.24,-1.01,4.95,.21,.18,.37,fanFaces[2]);
 box(-1.24,-1.08,5.28,.25,.29,.12,red);
 }
 box(1.2,-.48,3.51,.25,.2,1.11,ink);
 box(1.2,-.48,4.61,.45,.36,.32,dark);line([1.2,-.78,4.78],[1.2,-1.36,4.78],.17,glass);
 line([-2.69,1.26,3.51],[-2.69,1.26,9.41],.124,white);
 line([-3.72,1.26,6.85],[-1.68,1.26,6.85],.089,red);
 box(-2.69,1.26,9.39,.17,.17,.26,mint);
 for(const sign of [-1,1])box(-.32+sign*1.57,-1.91,1.32,1.42,.12,.17,teal);
 if(!lite)for(let i=0;i<4;i++)box(-3.14+i*1.54,-1.82,2.71,.54,.10,.055,mint);
 if(water)for(let i=0;i<5;i++)box(-2.63+i*1.12,-1.86,.5,.32,.07,.24,ink);
 else for(let i=0;i<5;i++)box(-4.55,.31+i*.59,i*.33,.57,.31,.31,ink,true);
}
function venueMeshes(r,lite,racing=true){
 const bay=repairBay(r);
 if(!bay||r.revision<9)return [];
 const parts=[serviceMesh(r,bay,lite)];
 for(const site of r.world.venues||[]){
  const m=new Mesh(),accent=site.role==='turn'?venuePaint[5]:venueColors[r.id];
  venueHull(m,site,accent,lite);
  if(site.role==='judge')timingBooth(m,site,accent,lite,racing);
  else grandstand(m,site,accent,lite,racing&&NIGHT(r.id),racing);
  m.venue=r.id;m.racing=racing;
  parts.push(m.seal());
 }
 return parts;
}
// Cloth and the hands are the only moving parts of the bleachers. Keep
// the rest in four static, separately culled buffers on each circuit.
function venueFlag(m,p,u,d,h,t,k,accent,checker=false){
 const cloth=(i,j)=>{
  const x=i/6,wave=Math.sin(t*4.9+u-7*x);
  return p(u+k*2.52*x,d+k*x*(.32*wave-.64),h+k*(.41*j-.1*x+.097*wave*x));
 };
 for(let i=0;i<6;i++)for(let j=0;j<3;j++){
  const band=checker?(i+j)%2===0:j===1&&i>2;
  m.quad(cloth(i,j),cloth(i+1,j),cloth(i+1,j+1),cloth(i,j+1),band?CHALK:accent);
 }
}
function spectatorMotion(mesh,site,accent,t,lite,near){
 const {p,a,role}=site;
 if(role==='judge'){
  venueFlag(mesh,p,-2.69,1.26,8.01,t,1.08,accent);
  const y=5.21+.31*Math.sin(3.9*t),u=-.61+.45*Math.sin(2.3*t+.6);
  venueLine(mesh,p,[-1.56,-1.04,4.78],[-1.79,-1.62,4.49],.114,GOLD);
  venueLine(mesh,p,[-1.0,-1.1,4.78],[u,-1.61,y],.114,GOLD);
  venueLine(mesh,p,[u,-1.61,y],[u,-1.61,y+1.45],.05,NAVY);
  venueFlag(mesh,p,u,-1.61,y+.59,t,.68,NAVY,true);
  return;
 }
 venueFlag(mesh,p,a-.56,-2.87,7.46,t,1,accent);
 venueFlag(mesh,p,-a+.56,-2.87,7.46,t+.3,1,NAVY,true);
 if(!near)return;
 const fans=site[lite?'liteFans':'fans'];
 for(const fan of fans||[]){
  const {u,d,base,h,w,sign,skin,coat,phase}=fan;
  const wave=Math.sin(4.2*t+phase),z=d-.27;
  const y=base+h*(.99+wave*.15),x=u+sign*(w+.22+Math.cos(4.2*t+phase)*.19);
  mesh.quad(p(u+sign*w,d,base+h*.71),p(u+sign*w,d,base+h*.58),p(x+sign*.062,z,y),p(x-sign*.062,z,y),skin);
  if(phase>13.85&&phase<15.5){
   const tip=x+.2*wave;
   mesh.quad(p(x-.029,z,y),p(x+.029,z,y),p(tip+.027,z,y+.91),p(tip-.027,z,y+.91),CHALK);
   mesh.tri(p(tip,z,y+.91),p(tip,z,y+.46),p(tip+.63,z-.09,y+.61+.11*wave),phase<14.5?GOLD:accent);
  }else if(phase>15.5){
   const high=y+.19;
   mesh.quad(p(x-.16,z,y),p(x+.73,z,y+.10),p(x+.73,z,high+.14),p(x-.16,z,high),coat);
  }
 }
}
// The camera airship patrols the landing side of a jump, well above the
// flight path. A bicolour tail, belly camera and red light aid depth judgement.
function cameraShip(m,q,t,accent,lite){
 const p=venueFrame(q,33*Math.sin(t*.134),q.h+28+1.42*Math.sin(t*.5));
 const [ink,,,mint,white,red,,glass]=venuePaint;
 const ring=(i,k)=>{
  const a=TAU*i/sides,c=Math.cos(a),s=Math.sin(a),w=width[k];
  return p(1.4+6*Math.cos(t*.26)+w*c*.79,x[k],w*s);
 };
 const sides=lite?7:12,width=[.2,3.9,5.28,5.43,4.7,2.85,.72],x=[-16,-13.2,-7,2,9,14,17];
 for(let i=0;i<sides;i++)for(let k=0;k<x.length-1;k++){
  const c=k===0||k===4?red:i===0||i===sides-1||i===Math.floor(sides/2)||i===Math.floor(sides/2)-1?accent:white;
  m.quad(ring(i,k),ring(i+1,k),ring(i+1,k+1),ring(i,k+1),c);
 }
 const u=1.4+6*Math.cos(t*.26);
 for(const sign of [1,-1]){
  const mark=(x,h)=>p(u+sign*4.33,x,h);
  for(const x of [-5,-2.3])for(const y of [-1.36,1.36])
   m.quad(mark(x,0),mark(x+1.51,0),mark(x+2.85,y),mark(x+1.42,y),white);
  m.quad(p(u,10,sign*2),p(u,14,sign*7),p(u,17.5,sign*7),p(u,16,sign*1),accent);
  m.quad(p(u+sign,10,0),p(u+sign*6.5,13.75,0),p(u+sign*6.5,17,0),p(u+sign,16,0),red);
 }
 venueBox(m,p,u,-2,-6.47,1.35,3.39,1.81,ink,true);
 venueBox(m,p,u,-2,-6.02,1.39,3.43,.79,glass);
 venueBox(m,p,u,-4,-7.15,.68,.76,.81,ink,true);
 venueBox(m,p,u,-4,-7.26,.48,.51,.15,Math.sin(4*t)>0?red:mint,true);
}
function venueMotion(mesh,r,g,t,lite){
 const bay=repairBay(r),world=r.world,focus=g.meet?.spectatorEye||g.b;
 if(!bay||r.revision<9||!world?.venues)return;
 const dist=o=>(o.x-focus.x)**2+(o.z-focus.z)**2;
 if(dist(bay)<155**2)serviceMotion(mesh,r,g,t,lite,bay);
 if(g.meet?.rule?.freeRoam||g.meet?.r&&g.meet.r!==r)return;
 for(const site of world.venues){
  const d=dist(site);
  if(d<185**2)spectatorMotion(mesh,site,site.role==='turn'?venuePaint[5]:venueColors[r.id],t,lite,d<95**2);
 }
 if(world.airCrew&&dist(world.airCrew)<(lite?225:410)**2)cameraShip(mesh,world.airCrew,t,venueColors[r.id],lite);
}
