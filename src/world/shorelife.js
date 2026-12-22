// Wildlife follows fixed paths in world space. Use race time for every
// motion (including the ripples), so seeking a replay never depends on FPS.
const shoreLifePlans=new WeakMap();
const lifeWhite=col(0xfff8de),lifeGrey=col(0xb3c7d4),lifeDark=col(0x182c43);
function surveyShoreLife(r){
 const world=r.world,sites=[],rand=rng(71980+r.id*817);
 const nearCover=(s,margin)=>(r.caves||r.tunnels)?.some(([a,b])=>s>=a-margin&&s<=b+margin);
 // Survey road heights as well as rooftops, trees and headlands. A flight
 // crossing a hairpin needs to clear the upper road on its return leg.
 const peaks=world.cameraSolids.slice();
 const sample=q=>{
  if(q.h<=0)return;
  peaks.push({x:q.x,z:q.z,top:q.h+Math.abs(q.bank)*q.w,radius:drivingWidth(q)+3});
  if(!r.coastal||q.line!==MAIN_LINE||q.kind==='bridge'||q.kind==='dock')return;
  for(const side of [-1,1]){
   const section=shoreSection(r,q,side),[out,top]=section.rows[4],d=side*(out+section.w);
   peaks.push({x:q.x-q.fz*d,z:q.z+q.fx*d,top:top+5,radius:13});
  }
 };
 for(let s=0;s<r.length;s+=12)sample(r.at(s));
 for(const b of r.topology.branches)for(let d=0;d<b.length;d+=14)sample(b.at(b.stationAtMetres(d)));
 const roof=(x,z,radius)=>{
  let h=0;
  for(const p of peaks){
   const d=p.radius+radius,dx=x-p.x;
   if(dx*dx<d*d&&dx*dx+(z-p.z)**2<d*d)h=Math.max(h,p.top);
  }
  // Rock and ice can now rise far above the level of the road. Check
  // the flight envelope once when surveying sites, not on every frame.
  if(r.summit||world.snowCells){
   const point={x,z,y:Infinity,floor:h};
   for(let i=0;i<25;i++){
    const radiusAt=i===0?0:i<=8?radius*.51:radius;
    const angle=TAU*(i-1)/(i<=8?8:16);
    point.x=x+Math.cos(angle)*radiusAt;point.z=z+Math.sin(angle)*radiusAt;
    if(r.summit||r.frozen)point.floor=Math.max(point.floor,terrainHeight(r,point.x,point.z));
    if(world.snowCells)rideGroundFaces(point,world.snowCells,'snow');
    if(world.rockCells)rideGroundFaces(point,world.rockCells,'basalt');
   }
   h=point.floor;
  }
  return h;
 };
 const direction=r.id%2?-1:1;
 for(let s=0,i=0;s<r.length-340;s+=527+rand()*244,i++){
  const q=r.at(s),plane=r.coastal,along=i?0:plane?(r.id===3?211:164):r.district?184:149;
  const side=i?(rand()-.5)*113:direction*(plane?-7:-18);
  const x=q.x+q.fx*along-q.fz*side,z=q.z+q.fz*along+q.fx*side;
  const y=plane?Math.max(22.5,roof(x,z,88)+(i?16:11.3)):roof(x,z,34)+(i?11:6);
  if(nearCover(s,plane?88:52))continue;
  // Fly the far arc first where a high ridge rises behind the start line.
  const phase=i?rand()*TAU:plane&&y>29?-2.34:-.59-.14*(r.id%3);
  sites.push({kind:plane?'plane':'balloon',x,z,y,fx:q.fx,fz:q.fz,phase,side:direction*(i%2?-1:1),index:r.id+i});
 }
 for(let s=84,i=0;s<r.length-48;s+=136+rand()*69,i++){
  if(nearCover(s,45))continue;
  const q=r.at(s),{x,z,fx,fz}=q;
  const y=Math.max(q.h+10,roof(x,z,43)+(i?8.1:4.3));
  sites.push({kind:'gulls',x,z,y,fx,fz,phase:i?rand()*TAU:.81+.07*r.id,side:direction*(i%2?-1:1),count:4+Math.floor(rand()*3)});
 }
 // Keep plunge points away from islands, moorings, and the edges of the
 // banks. Survey the entire oval, including the shallow run before takeoff.
 const clear=(x,z,margin,low)=>{
  const items=world.cells.get(Math.floor(x/24)+','+Math.floor(z/24))||[];
  return !items.some(o=>{
   if(o.kind==='buoy'&&!low)return false;
   const gap=o.kind==='buoy'?1.35:margin;
   return (o.x-x)**2+(o.z-z)**2<(o.radius+gap)**2;
  });
 };
 if(r.coastal){
  for(let s=65,i=0;s<r.length-55;s+=97+rand()*57,i++){
   if(r.at(s).kind!=='water')continue;
   let chosen=null;
   for(const offset of [0,13,-12,28]){
    const q=r.at(s+offset);if(q.kind!=='water'||r.at(q.s-24).kind!=='water'||r.at(q.s+24).kind!=='water')continue;
    for(const side of [i%2?-1:1,i%2?1:-1]){
     const d=(q.w+5.2)*side,x=q.x-q.fz*d,z=q.z+q.fx*d;
     let free=true;
     for(let j=0;j<20;j++){
      const a=j*TAU/20,along=-13*Math.cos(a),across=side*8*Math.sin(a);
      const px=x+q.fx*along-q.fz*across,pz=z+q.fz*along+q.fx*across;
      if(!clear(px,pz,2.4,j<2||j>18)){free=false;break;}
     }
     if(!free)continue;
     const near=r.nearestCorridor(x,z);
     if(near.kind!=='water'||Math.abs(near.s-q.s)>16)continue;
     const plunge=r.nearestCorridor(x-13*q.fx,z-13*q.fz);
     if(plunge.kind!=='water'||plunge.dist<plunge.w+4.2)continue;
     chosen={kind:'pelican',x,z,fx:q.fx,fz:q.fz,side,phase:i?rand()*TAU:-.31};
     break;
    }
    if(chosen){sites.push(chosen);break;}
   }
  }
 }
 for(let s=36,i=0;s<r.length;s+=15+rand()*21,i++){
  const q=r.at(s),side=i%2?1:-1,phase=i?rand()*TAU:.11;
  if(q.kind==='water'){
   if(i%2||q.w<8||r.at(s+6).kind!=='water')continue;
   const d=side*Math.min(11,q.w*.68),x=q.x-q.fz*d,z=q.z+q.fx*d;
   if(clear(x,z,3,true))sites.push({kind:'fish',x,z,fx:q.fx,fz:q.fz,side,phase});
   continue;
  }
  if(q.h<.66||q.kind==='bridge'||q.kind==='dock'||nearCover(s,8))continue;
  const out=1.58+rand()*1.45,d=(drivingWidth(q)+out)*side;
  const x=q.x-q.fz*d,z=q.z+q.fx*d;
  if(!clear(x,z,1.25,true))continue;
  const point=r.coastal?shorePoint(r,s,side,out):[x,terrainHeight(r,x,z),z];
  if(!point||point[1]<.16||Math.abs(q.h-point[1])>3)continue;
  const kind=r.district?'petals':q.kind==='ice'||r.id===2?'snow':'reeds';
  sites.push({kind,x,y:point[1],z,fx:q.fx,fz:q.fz,side,phase});
 }
 return sites;
}

// Local forward, vertical and starboard axes, including the actual bank
// and pitch of a turning aircraft or a bird folding into its plunge.
function lifeAxes(x,y,z,fx,fz,pitch,bank){
 const a=Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(bank),d=Math.sin(bank);
 return (u,h,v=0)=>{
  const across=v*c-h*d,up=h*c+v*d,forward=u*a-up*b;
  return [x+fx*forward-fz*across,y+b*u+a*up,z+fz*forward+fx*across];
 };
}
function shorePlane(m,o,t,lite){
 const theta=t*.287+o.phase,c=Math.cos(theta),s=Math.sin(theta);
 const across=o.side*72*s,along=-40*c,dx=40*s,dz=o.side*72*c,len=Math.hypot(dx,dz);
 const x=o.x+o.fx*along-o.fz*across,z=o.z+o.fz*along+o.fx*across;
 const p=lifeAxes(x,o.y+2.5*Math.sin(theta*2),z,(o.fx*dx-o.fz*dz)/len,(o.fz*dx+o.fx*dz)/len,.08*Math.cos(theta*2),o.side*(.24+.48*s*s));
 const paint=[0xf55b36,0xffb326,0x2da9bb,0xe94339][o.index%4],ink=col(paint);
 const body=(a,w,h)=>[p(a,h),p(a,.04,w),p(a,-.80*h),p(a,.04,-w)];
 const segments=[body(-6.7,.25,.32),body(-.3,.99,1.08),body(3.73,.84,.91),body(4.87,.42,.49)];
 for(let j=1;j<segments.length;j++)for(let k=0;k<4;k++){
  const a=segments[j-1],b=segments[j],l=(k+1)%4;
  m.quad(a[k],a[l],b[l],b[k],j===3?ink:k===1||k===2?tone(ink,k===1?.75:.88):lifeWhite);
 }
 m.quad(...segments[0],ink);m.quad(...segments[3],lifeDark);
 for(const side of [-1,1]){
  const w=(u,h,v)=>p(u,h,side*v);
  // High wing, contrasting tips, a glazed cabin and twin stepped floats.
  m.quad(w(-1,1.38,0),w(2.65,1.38,0),w(2.09,1.78,7.55),w(-.42,1.78,7.55),ink);
  m.quad(w(-.42,1.78,7.55),w(2.09,1.78,7.55),w(1.93,1.84,8.53),w(-.35,1.84,8.53),lifeWhite);
  m.quad(w(-.35,1.84,8.53),w(1.93,1.84,8.53),w(1.38,1.91,9.29),w(-.25,1.91,9.29),ink);
  m.quad(w(-1,1.18,0),w(-1,1.38,0),w(-.42,1.78,7.54),w(-.42,1.55,7.54),tone(ink,.67));
  m.quad(w(-.44,.13,.95),w(3.63,.14,.85),w(2.42,1.37,.68),w(-.44,1.37,.69),lifeWhite);
  m.quad(w(-.44,.48,.91),w(3.63,.40,.85),w(2.42,1.37,.69),w(-.44,1.37,.70),lifeDark);
  m.quad(w(2.42,1.37,0),w(2.42,1.37,.68),w(3.63,.4,.58),w(3.63,.4,0),col(0x448fa0));
  m.quad(w(-6.85,.43,0),w(-4.27,.43,0),w(-5.04,.58,3.18),w(-6.54,.58,3.18),lifeWhite);
  for(const u of [-1.2,2.06])m.quad(w(u,-.17,.54),w(u+.24,-.17,.54),w(u+.24,-1.87,1.78),w(u,-1.87,1.78),lifeDark);
  const a=w(-3.68,-1.69,1.8),tip=w(4.64,-1.42,1.8),keel=w(1.26,-2.32,1.8);
  const fore=v=>w(3.05,-1.64,v);
  for(const v of [1.37,2.23]){
   const mid=w(-1.50,-1.64,v);
   m.tri(a,mid,keel,lifeGrey);m.tri(keel,mid,fore(v),lifeDark);m.tri(keel,fore(v),tip,lifeWhite);
  }
  m.tri(fore(1.37),fore(2.23),tip,ink);
  if(!lite){
   m.quad(w(-.52,.12,.71),w(-.29,.12,.71),w(.45,1.61,5.49),w(.25,1.61,5.49),lifeDark);
   m.quad(w(.78,.4,.94),w(1,.4,.94),w(1,1.37,.725),w(.78,1.37,.725),lifeWhite);
   const stern=v=>w(-1.50,-1.64,v);
   m.tri(a,stern(1.37),stern(2.23),ink);m.quad(stern(1.37),stern(2.23),fore(2.23),fore(1.37),ink);
  }
 }
 m.quad(p(-6.68,.1),p(-3.76,.38),p(-5.49,2.41),p(-6.92,2.44),ink);
 m.quad(p(-6.92,2.44),p(-5.49,2.41),p(-5.88,2.96),p(-6.98,2.86),lifeWhite);
 for(let j=0;j<3;j++){
  const a=t*27+j*TAU/3,b=Math.cos(a),c=Math.sin(a),blade=(r,w)=>p(4.93,r*c-w*b,r*b+w*c);
  m.quad(blade(0,-.13),blade(0,.13),blade(1.82,.19),blade(1.82,-.12),lifeDark);
  if(!lite)m.quad(blade(1.82,.19),blade(1.82,-.12),blade(2.08,-.09),blade(2.08,.17),GOLD);
 }
}

function shoreBalloon(m,o,t,lite){
 const theta=t*.12+o.phase;
 const x=o.x+14*Math.sin(theta),z=o.z+11*Math.cos(theta*.71),y=o.y+4.5+3.5*Math.sin(theta*1.26);
 const fire=smooth01((Math.cos(theta*5)-.41)*2);
 const ink=col([0xe64a38,0x229eb6,0xf48338,0x408367][o.index%4]);
 const n=lite?6:10,a=t*.11,rows=lite?[[1.9,4],[7.9,13],[6.3,19],[.1,22]]:[[1.65,4],[5.8,9],[8.06,14.4],[6.8,19],[3.86,21.72],[.05,22.38]];
 const point=(r,h,i)=>[x+Math.cos(i*TAU/n+a)*r+.067*h,y+h,z+Math.sin(i*TAU/n+a)*r];
 for(let j=0;j<n;j++){
  const stripe=tone(j%2?lifeWhite:ink,.83+.18*Math.cos(a+TAU*j/n));
  for(let k=1;k<rows.length;k++){
   const p=i=>point(...rows[k-1],i),q=i=>point(...rows[k],i);
   m.quad(p(j),p(j+1),q(j+1),q(j),k===1?blend(stripe,GOLD,fire*.61):stripe);
  }
  if(!lite&&j%2===0){
   const tip=point(8.16,14.4,j),v=point(8.16,14.4,j+1);
   m.tri(tip,v,point(7.53,17.89,j+.5),lifeWhite);
   m.tri(tip,v,point(7.12,11.26,j+.5),blend(lifeWhite,GOLD,.57));
  }
 }
 box(m,x,y,z,1.17,1.48,1.17,col(0x773e28));
 if(!lite)box(m,x,y+1.23,z,1.24,.27,1.24,col(0xb76d36));
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const a=[x+sx,y+1.47,z+sz],b=[x+sx*1.39+.27,y+4.54,z+sz*1.39];
  m.quad(a,b,add(b,[.11,0,.084]),add(a,[.11,0,.084]),NAVY);
 }
 m.tri([x-.46,y+1.52,z],[x+.47,y+1.52,z],[x,y+2.47+fire*2.21,z],GOLD);
}

// A gull bends at the wrist on every downstroke. The pelican has broader
// primaries, an extended throat pouch and a shorter, folded diving pose.
function coastBird(m,p,flap,fold,pelican,lite){
 const span=pelican?2.48:1.74,neck=pelican?.68:.47;
 const nose=p(neck,.1),tail=p(-neck,-.03),breast=p(.16,-(pelican?.29:.15));
 for(const side of [-1,1]){
  const pt=(u,y,v)=>p(u,y,v*side);
  const root=pt(.05,.06,pelican?.31:.17);
  m.tri(nose,tail,root,lifeWhite);m.tri(nose,root,breast,lifeGrey);m.tri(root,tail,breast,lifeGrey);
  const tip=span*(1-.72*fold),h=(.12+flap*.28)*span*(1-fold);
  const wrist=pt(.19-.42*fold,h,tip*.58),joint=pt(pelican?-.5:-.32,h-.085,tip*.52);
  const high=(.015+flap*.54)*span*(1-fold);
  const end=pt(-.45-.63*fold,high,tip),back=pt(-.69-.51*fold,high-.07,tip*.88);
  m.quad(pt(.26,.05,.06),wrist,joint,pt(pelican?-.56:-.36,.01,.05),lifeWhite);
  m.tri(wrist,end,joint,lifeWhite);m.tri(joint,end,back,lifeDark);
  if(!lite){
   m.tri(pt(-.54,.02,.16),joint,pt(-.68,h-.15,tip*.47),pelican?lifeDark:lifeGrey);
   m.tri(joint,back,pt(-.77,h-.16,tip*.66),lifeDark);
   if(pelican)m.tri(joint,pt(-.85,high-.14,tip*.76),pt(-.67,h-.15,tip*.43),lifeDark);
   m.tri(pt(-.18,-.06,.013),pt(-neck-.21,-.06,.23),tail,lifeWhite);
  }
 }
 if(!pelican){m.tri(nose,p(.72,.09),p(.34,-.035),GOLD);return;}
 const raised=.34+.18*(1-fold),back=p(.41,raised),fore=p(.95,raised+.04),bill=p(1.86,raised-.14),throat=p(1.19,raised-.38);
 for(const sign of [-1,1]){
  const cheek=p(.74,raised,sign*.23),shoulder=p(.12,.11,sign*.24);
  m.quad(nose,shoulder,cheek,fore,lifeWhite);
  m.tri(shoulder,back,cheek,lifeGrey);m.tri(cheek,back,p(.74,raised+.26),lifeWhite);
  m.tri(cheek,p(.74,raised+.26),fore,lifeWhite);
  const rim=p(.91,raised-.065,sign*.18);
  m.tri(fore,rim,bill,col(0xffc334));m.tri(rim,throat,bill,col(0xf47b22));m.tri(rim,nose,throat,col(0xe96121));
  if(!lite)m.tri(p(.74,raised+.098,sign*.204),p(.852,raised+.056,sign*.204),p(.752,raised-.016,sign*.244),lifeDark);
 }
}
function shoreGulls(m,o,t,noise,lite){
 const a=o.phase+.371*t,s=Math.sin(a),c=Math.cos(a);
 const along=19*c,across=23*s*o.side,dx=-19*s,dz=23*c*o.side,len=Math.hypot(dx,dz);
 const fx=(dx*o.fx-dz*o.fz)/len,fz=(dx*o.fz+dz*o.fx)/len;
 for(let i=0;i<(lite?3:o.count);i++){
  const row=Math.ceil(i*.5),phase=o.phase+i*1.83;
  const u=-row*(3.18+noise)+Math.sin(phase+t)*.62,v=(i%2?1:-1)*row*(3.5+noise);
  const x=o.x+o.fx*along-o.fz*across+fx*u-fz*v,z=o.z+o.fz*along+o.fx*across+fz*u+fx*v;
  const beat=Math.sin(12.7*t+phase),h=o.y+noise*(4+.24*i)+1.4*Math.sin(.83*t+phase)+.12*beat;
  const p=lifeAxes(x,h,z,fx,fz,.13*noise,-o.side*.23+.11*Math.sin(phase+2*t));
  const flap=beat*(.16+.72*smooth01(.46+noise+.8*Math.sin(t*1.9+phase)));
  coastBird(m,p,flap,0,false,lite);
 }
}

function lifeRipple(m,r,x,z,t,age,size,lite){
 const water=waterHeight(x,z,t,r.id);
 for(let i=0;i<(lite?4:9);i++){
  const a=i*2.4,dx=Math.sin(a)*size,dz=Math.cos(a)*size;
  const reach=age*1.44+.24,high=(age-age*age)*size*(i%2?2.46:3.48);
  const tip=[x+dx*reach,water+high,z+dz*reach],foot=[tip[0]-dx*.14,water+high*.62,tip[2]-dz*.14];
  const w=.081*size*(1-age);
  m.tri(foot,add(tip,[w,0,w]),add(tip,[-w*.6,w,-w]),i%2?lifeWhite:MINT);
 }
 for(let i=0;i<6;i++){
  const point=(a,u)=>{
   const d=size*(.24+1.5*age+u*(1-age)),px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d;
   return [px,waterHeight(px,pz,t,r.id)+.075,pz];
  };
  m.tri(point(i,0),point(i+.76,0),point(i+.28,.19),i%2?lifeWhite:MINT);
 }
}
function shorePelican(m,rider,o,t,noise,lite){
 const r=rider.r;
 const a=wrap(t*.71+o.phase),s=Math.sin(a),c=Math.cos(a),dip=Math.exp(-a*a/.38);
 const along=-13*c,across=o.side*(8*s+noise*2),dx=13*s,dz=o.side*8*c,len=Math.hypot(dx,dz);
 const x=o.x+along*o.fx-across*o.fz,z=o.z+along*o.fz+across*o.fx;
 const flap=(.11+.78*Math.max(noise,a>0&&a<1.92?1:.48))*Math.sin(9*t+o.phase);
 // A slow or reversing racer can reach the plunge point without making
 // much noise. Even then the bird veers up before crossing the cockpit.
 const b=rider.b,near=smooth01((22-Math.hypot(b.x-x,b.z-z))/16);
 const height=.13+4.7*(1-dip)+1.16*(1-c)+Math.max(noise,near)*5.3;
 const pitch=Math.atan2(9.4*a*dip/.38+1.16*s,len)-.50*dip+.12*noise;
 const p=lifeAxes(x,waterHeight(x,z,t,r.id)*smooth01(dip)+height,z,(o.fx*dx-o.fz*dz)/len,(o.fz*dx+o.fx*dz)/len,pitch,o.side*(.42-.32*dip));
 coastBird(m,p,flap,dip*(1-Math.max(noise,near)),true,lite);
 if(a>-.13&&a<.58&&Math.max(noise,near)<.31){
  const px=o.x-13*o.fx,pz=o.z-13*o.fz;
  lifeRipple(m,r,px,pz,t,(a+.13)/.71,1.34,lite);
 }
}

function shoreFish(m,r,o,t,noise,lite){
 for(let j=0;j<(lite?2:4);j++){
  const age=mod(t*.56+o.phase+j*.081,1)/.56;
  const peak=.72+noise*.65+.10*Math.cos(o.phase+j),flight=Math.sqrt(8*peak/9.81);
  if(age>flight+.23)continue;
  const f=sat(age/flight),v=o.side*((f-.5)*3.71+j*.18),a=(j-1.5)*1.4+f*.64;
  const x=o.x+o.fx*a-o.fz*v,z=o.z+o.fz*a+o.fx*v;
  if(age<flight){
   const h=peak*4*f*(1-f),pitch=Math.atan2(4*peak*(1-2*f),3.71);
   const p=lifeAxes(x,waterHeight(x,z,t,r.id)+h,z,-o.fz*o.side,o.fx*o.side,pitch,.43*Math.sin(t*17+j));
   const top=p(-.08,.148),tail=p(-.33,0,.085*Math.sin(28*t+j)),nose=p(.41,0);
   m.tri(nose,top,tail,col(0x49b7d0));m.tri(nose,tail,p(0,-.126),lifeWhite);
   m.tri(tail,p(-.52,.16),p(-.49,-.12),MINT);
  }else if(!lite&&j%2===0)lifeRipple(m,r,x,z,t,(age-flight)/.23,.55,true);
 }
}
function shoreBreeze(m,o,t,noise,lite){
 const sway=Math.sin(o.phase+t*2.35),wind=.39+.30*sway+.81*noise;
 for(let i=0;i<(lite?3:5);i++){
  const seed=o.phase+i*1.89,puff=Math.sin(seed+t*.84);
  if(o.kind==='reeds'){
   const a=i*.53-1.07,v=.60*Math.sin(seed),x=o.x+o.fx*a-o.fz*v,z=o.z+o.fz*a+o.fx*v;
   const height=(1.15+.43*Math.sin(seed*5))*(1-noise*.28);
   const tip=[x+wind+.26*Math.cos(seed),o.y+height,z+wind*.47];
   const foot=[x,o.y-.26,z],bend=add(blend(foot,tip,.57),[-wind*.23,.087,-wind*.1]);
   const left=[o.fx*.04,0,o.fz*.04];
   m.quad(sub(foot,left),add(foot,left),add(bend,left),sub(bend,left),col(0x67843a));
   m.tri(sub(bend,left),add(bend,left),tip,col(0x99ae4e));
   if(!lite){
    const anchor=add(tip,[-.044,-.14,-.035]),head=add(tip,[.066,.18,.052]);
    m.quad(sub(anchor,left),add(anchor,left),add(head,mul(left,.37)),sub(head,mul(left,.37)),col(0xe4bf78));
   }
  }else{
   const snow=o.kind==='snow',u=mod(t*.31+i*.19+o.phase,1),d=-o.side*(1.15+2.7*puff);
   const x=o.x+o.fx*(12*u-6)-o.fz*d,z=o.z+o.fz*(12*u-6)+o.fx*d;
   const y=o.y+.72+Math.sin(u*PI)*(1.4+noise*1.48+Math.cos(t*2.79+seed)*.78);
   const w=(snow?.17:.22)*Math.sin(u*PI),dy=w*Math.sin(t*9+seed);
   m.tri([x-w,y-dy,z],[x+w,y+dy,z],[x+w*.26,y+w,z+w],snow?lifeWhite:i%2?col(0xff9e7a):col(0xffdd7c));
  }
 }
}
function drawShoreLife(mesh,g,focus,t,lite){
 const r=g.r,world=r.world,b=g.b;
 let sites=shoreLifePlans.get(world);
 if(!sites){sites=surveyShoreLife(r);shoreLifePlans.set(world,sites);}
 const racers=g.meet?.racers||[g],camera=g.meet?.spectatorEye;
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 for(const o of sites){
  const x=o.x-focus.x,z=o.z-focus.z,d=x*x+z*z;
  const air=o.kind==='plane'||o.kind==='balloon',bird=o.kind==='gulls'||o.kind==='pelican';
  const radius=air?(lite?300:416):bird?(lite?153:208):o.kind==='fish'?82:68;
  if(d>radius*radius||!camera&&x*fx+z*fz<(air?-106:bird?-48:-21))continue;
  if(air){
   if(o.kind==='plane')shorePlane(mesh,o,t,lite||d>275*275);
   else shoreBalloon(mesh,o,t,lite||d>265*265);
   continue;
  }
  // A pack of opponents can flush the birds before the player arrives.
  let noise=0;
  for(const racer of racers){
   const v=racer.b;if(v.speed<=6||racer.done)continue;
   const dist=(v.x-o.x)**2+(v.z-o.z)**2;
   if(dist<57*57)noise=Math.max(noise,smooth01((v.speed-6)/24)*smooth01((57-Math.sqrt(dist))/41));
  }
  if(o.kind==='gulls')shoreGulls(mesh,o,t,noise,lite||d>121*121);
  else if(o.kind==='pelican')shorePelican(mesh,g,o,t,noise,lite||d>99*99);
  else if(o.kind==='fish')shoreFish(mesh,r,o,t,noise,lite);
  else shoreBreeze(mesh,o,t,noise,lite);
 }
}
