function livingCoast(m,g,k,t,b){
 const world=g.r.world;if(!world)return;
 for(const flag of world.flags){
  const p=flag.p;let previous=null;
  for(let i=0;i<=5;i++){
   const u=i/5,wave=Math.sin(t*5.1-u*5+flag.phase)*u*.29;
   const top=[p[0]+u*1.8,p[1]-.13*u+wave*.40,p[2]+u*.46+wave],bottom=add(top,[0,-.53*(1-.75*u),0]);
   if(previous)m.quad(previous[0],top,bottom,previous[1],i===3?CHALK:RED);
   previous=[top,bottom];
  }
 }
 if(g.r.revision<8)for(const flock of world.flocks){
  if((flock.x-b.x)**2+(flock.z-b.z)**2>180*180)continue;
  const distance=Math.hypot(flock.x-b.x,flock.z-b.z);
  const flee=smooth01((60-distance)/37)*sat((b.speed-6)/23);
  for(let i=0;i<4;i++){
   const a=t*.17+flock.phase+i*.21,x=flock.x+Math.sin(a)*(9+i*1.4+flee*6),z=flock.z+Math.cos(a)*(10+i*1.1+flee*6),y=flock.h+i*.61+.53*Math.sin(a*2+i)+flee*(7+i);
   const flap=.19+.36*Math.sin(t*4.6+i*1.8)+.17*flee*Math.sin(t*11+i),rt=[Math.sin(a),0,Math.cos(a)],f=[Math.cos(a),0,-Math.sin(a)],p=[x,y,z];
   for(const side of [-1,1]){
    const elbow=add(add(p,mul(rt,side*.63)),[0,flap,0]),tip=add(add(add(p,mul(rt,side*1.26)),mul(f,-.25)),[0,flap*1.3-.16,0]);
    m.tri(add(p,mul(f,.19)),add(p,mul(f,-.22)),elbow,CHALK);
    m.tri(elbow,add(elbow,mul(f,-.21)),tip,blend(NAVY,CHALK,.33));
   }
  }
 }
 for(const reef of world.coastalRocks||world.rocks){
  if((reef.x-b.x)**2+(reef.z-b.z)**2>90*90)continue;
  if(reef.propKey&&g.meet?.roadState?.changed.get(reef.propKey)?.broken)continue;
  const waves=.55+.45*Math.sin(t*1.15+reef.seed);
  for(let j=1;j<reef.rings.length;j+=2){
   const a=reef.rings[j-1][0],d=reef.rings[j][0];
   const edge=(v,s)=>{const x=reef.x+(v[0]-reef.x)*s,z=reef.z+(v[2]-reef.z)*s;return [x,waterHeight(x,z,t,g.r.id)+.024,z];};
   m.quad(edge(a,1),edge(d,1),edge(d,1.05+waves*.08),edge(a,1.04+waves*.07),blend(k[7],k[9],.32+waves*.33));
  }
 }
}
function contactShadows(mesh,g,b){
 if(!g.meet)return;
 propShadows(mesh,g,b);
 for(const a of g.meet.racers){
  const car=a===g?b:a.b,clearance=car.y-car.floor;
  if(!visibleRacer(a)||car.land<.45||clearance>3.2||Math.hypot(car.x-b.x,car.z-b.z)>95)continue;
  const fx=Math.sin(car.yaw),fz=-Math.cos(car.yaw),opacity=(.39+.10*car.land)/(1+Math.max(0,clearance-.4)*1.8);
  const position=(angle,scale)=>{
   const f=2.75*a.model.length*Math.cos(angle)*scale,s=1.51*a.model.width*Math.sin(angle)*scale;
   const x=fx*f-fz*s+.12,z=fz*f+fx*s+.10;
   return [car.x+x,car.floor+car.floorX*x+car.floorZ*z+.046,car.z+z];
  };
  for(let j=0;j<14;j++){
   const p=position(j*TAU/14,1),q=position((j+1)*TAU/14,1),inner=position(j*TAU/14,.64),next=position((j+1)*TAU/14,.64);
   for(const [v,alpha] of [[position(0,0),opacity],[inner,opacity],[next,opacity],[inner,opacity],[p,0],[q,0],[inner,opacity],[q,0],[next,opacity]])
    mesh.data.push(...v,alpha,0,0,0,1,0);
  }
 }
}
// The loaded chine pushes water sideways. Roll up the crest as a series of
// short tongues that fall back onto a single, much lower trough.
function driftWake(history,model,now,surface,quad){
 let prior=null;
 for(const s of history){
  const age=Math.max(0,now-s.t),side=-Math.sign(s.slip);
  const load=smooth01((Math.abs(s.slip)-.12)/.78)*s.slide*sat((s.speed-5)/21)*s.wet;
  if(load<.04||age>.72){prior=null;continue;}
  const yaw=motionHeading(s),fx=Math.sin(yaw),fz=-Math.cos(yaw);
  const path=turn(yaw,s.travel??yaw,smooth01(age/.40)*.70),outX=Math.cos(path)*side,outZ=Math.sin(path)*side;
  const sx=s.x-.91*model.length*fx,sz=s.z-.91*model.length*fz;
  const phase=s.t*28+side,noise=.35*Math.sin(phase)+.25*Math.sin(phase*2.61)+.40*Math.cos(phase*1.33);
  const fade=1-smooth01((age-.14)/.55),a=fade*load;
  const width=(1.1+age*2.9)*(.72+.43*a),port=model.width*1.10+age*(4.2+5.3*load);
  const crest=a*3.56*Math.sin(PI*sat((age+.025)/.55))**.82*(.84+.23*noise);
  const hill=a*(.27+.61*Math.sin(PI*sat(age/.58)))*(.88+.23*noise);
  const point=(d,h,ink,u,kind)=>surface(sx+outX*(port+d*width),sz+outZ*(port+d*width),a*ink,u,kind,h+.049);
  const face=[point(-.86,0,.12,-1,3),point(-.27,.66*hill,.62,-.47,3),
   point(.07,hill,.88,.11,3),point(.58,.21*hill,.17,.7,3),point(.83,0,0,1,3)];
  const crestTop=hill*(1.18+.22*noise);
  const lip=[point(-.21,.69*hill,.52,-1,4),point(.07,hill,.94,-.49,4),
   point(.24+.09*noise,crestTop,.93,.17,4),point(.37+.21*noise,crestTop*.86,.38,.79,4),
   point(.54+.24*noise,crestTop*.43,0,1,4)];
  if(prior&&side===prior.side&&s.t-prior.t<.23){
   for(const [strip,old] of [[face,prior.face],[lip,prior.lip]])
    for(let j=1;j<strip.length;j++)quad(old[j-1],old[j],strip[j],strip[j-1]);
  }
  // Separated fragments keep moving out after the lip falls. Do not join
  // them across samples: a turn would otherwise stretch them into a wall.
  if(crest>hill*1.3){
   for(let i=0;i<4;i++){
    const jitter=Math.sin(phase*9.74+i*3.8),offset=Math.cos(phase*6.3+i*1.17);
    const high=lerp(hill,crest,.54+.32*jitter),span=.04+.065*(offset+1);
    const px=sx+outX*(port+(.15+.44*jitter)*width)+fx*offset*.55;
    const pz=sz+outZ*(port+(.15+.44*jitter)*width)+fz*offset*.55;
    const point=(up,along,u,opacity)=>{
     const spread=(up-high)*age*1.85;
     return surface(px+fx*along+outX*spread,pz+fz*along+outZ*spread,a*opacity,u,4,up);
    };
    quad(point(high-.21,0,-.85,.05),point(high,-span,.09,.78),
     point(high+span*1.7,0,.76,.24),point(high,span,.09,.81));
   }
  }
  prior={face,lip,side,t:s.t};
 }
}
// Reconstruct the wash on the surface from the direction and speed at the
// instant each sample was shed. Never bridge a flight, reversal or rescue.
// Vertex layout: opacity, cross-section coordinate, material, age, side.
function breakingWake(history,model,now,id,quad,rival,coarse){
 let last=null,prior=null,onset=0;
 const section=coarse?[-1,0,1]:[-1,-.57,-.17,.12,.34,.57,1];
 const wash=coarse?[-1,0,1]:[-1,-.47,0,.47,1];
 const join=(a,b)=>{for(let i=1;i<a.length;i++)quad(a[i-1],a[i],b[i],b[i-1]);};
 for(const s of history){
  const age=now-s.t,flow=sat((s.speed-1.5)/24);
  if(age<0||age>2.26||s.wet<.09||!flow){last=null;continue;}
  if(!last||prior.reverse!==s.reverse||s.t-prior.t>.32||
     Math.hypot(s.x-prior.x,s.z-prior.z)>2+Math.max(s.speed,prior.speed)*(s.t-prior.t)*1.35){
   last=null;onset=s.t;
  }
  const power=s.wet*flow,fade=smooth01((2.26-age)/1.79)*smooth01((s.t-onset)/.13);
  const thrust=Math.max(s.jet,s.accel),ink=power*fade*(rival?.64:1);
  const yaw=motionHeading(s),fx=Math.sin(yaw),fz=-Math.cos(yaw);
  const path=turn(yaw,s.travel,smooth01(age/.33)),rx=Math.cos(path),rz=Math.sin(path);
  const sx=s.x-fx*model.length*1.94,sz=s.z-fz*model.length*1.94;
  const wave=Math.sin(s.t*13.7+.8)+.38*Math.sin(s.t*26.3-1.1);
  const near=smooth01((.71-age)/.66);
  const point=(x,z,h,a,u,kind,side)=>[x,waterHeight(x,z,now,id)+.032+h,z,a,u,kind,age,side];
  // The propeller leaves a dense, aerated boil that widens into scattered islands of foam.
  const half=(.63+.59*flow+.32*thrust+age*(1.88+.72*flow))*(1+.08*wave);
  const churn=wash.map(u=>{
   const port=u*half+age*(.22*wave+.51*s.slip),aft=.24+age*.72;
   const bubble=near*power*(.09+.10*thrust)*(.84+.22*wave)*(1-Math.abs(u));
   return point(sx+rx*port-fx*aft,sz+rz*port-fz*aft,bubble,
    ink*(.58+.19*near+.10*thrust)*(1-.29*Math.abs(u)),u,12,0);
  });
  const bands=[churn];
  // Two asymmetric, outward travelling shoulders. The leading edge rises
  // sharply. The broken water on the inside takes longer to settle.
  for(const side of [-1,1]){
   const outside=Math.max(0,-side*s.slip),inside=Math.max(0,side*s.slip);
   const beat=Math.sin(s.t*16+side*1.7)+.6*Math.sin(s.t*34.7-side);
   const push=2.45+.137*s.speed+1.8*outside+.64*thrust;
   const radius=1.15*model.width+age*push*(1-.073*age)+.077*beat;
   const width=(.68+.84*flow+.61*outside+age*1.22)*(.98+.10*beat);
   const start=smooth01(age/.106);
   const lift=(.12+.16*near+.07*thrust)*power*fade*start*(1+outside*.6)*(.91+.29*beat);
   const strength=ink*(1-.52*inside+.28*outside)*(.88+.085*beat)*start;
   const x=s.x-fx*model.length*.72,z=s.z-fz*model.length*.72;
   bands.push(section.map(u=>{
    const d=side*(radius+u*width),roll=Math.max(0,1-Math.abs(u-.09)*(u>.09?2.75:1.15));
    return point(x+rx*d,z+rz*d,lift*roll*roll,strength,u,11,side);
   }));
  }
  if(last)for(let j=0;j<bands.length;j++)join(last[j],bands[j]);
  last=bands;prior=s;
 }
}
// Dual cells of an icosphere. Every car shares the same unit shell and edge topology.
function buildShieldCells(){
 const phi=(1+Math.sqrt(5))/2,verts=[];
 for(const a of [-1,1])for(const b of [-phi,phi])verts.push(unit([0,a,b]),unit([a,b,0]),unit([b,0,a]));
 const faces=[],edgeDots=dot3(verts[0],verts[1]),midpoints=new Map();
 function midway(i,j){const key=Math.min(i,j)*12+Math.max(i,j);if(!midpoints.has(key)){midpoints.set(key,verts.length);verts.push(unit(add(verts[i],verts[j])));}return midpoints.get(key);}
 for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
  if([dot3(verts[i],verts[j]),dot3(verts[i],verts[k]),dot3(verts[j],verts[k])].some(v=>Math.abs(v-edgeDots)>.0001))continue;
  const a=midway(i,j),b=midway(j,k),c=midway(k,i);faces.push([i,a,c],[j,b,a],[k,c,b],[a,b,c]);
 }
 const corners=verts.map(()=>[]);
 for(const f of faces){const p=unit(add(add(verts[f[0]],verts[f[1]]),verts[f[2]]));for(const i of f)corners[i].push(p);}
 return verts.map((normal,i)=>{
  const u=unit(cross(normal,Math.abs(normal[1])>.85?[1,0,0]:[0,1,0])),v=cross(normal,u);
  corners[i].sort((a,b)=>Math.atan2(dot3(a,v),dot3(a,u))-Math.atan2(dot3(b,v),dot3(b,u)));
  return {normal,corners:corners[i],offset:(i*.61803399)%1};
 });
}
const shieldCells=buildShieldCells();
function drawShield(mesh,racer,pose,t,eye,distant){
 const hitAge=Math.max(0,t-racer.shieldHit),shattering=racer.shield<=0;
 if(shattering&&hitAge>=.48)return;
 const shape=garageModel(racer.vehicle),tr=transformBoat(pose,t,false,racer.r.id),m=tr.m,o=tr.o;
 const radii=[shape.halfWidth*1.31+.14,shape.height*.68+.20,shape.halfLength*1.22+.16],pivot=shape.pivot,age=Math.max(0,t-racer.shieldOn);
 function world(n,s){
  const x=pivot[0]+n[0]*radii[0]*s,y=pivot[1]+n[1]*radii[1]*s,z=pivot[2]+n[2]*radii[2]*s;
  return [o[0]+m[0]*x+m[3]*y+m[6]*z,o[1]+m[1]*x+m[4]*y+m[7]*z,o[2]+m[2]*x+m[5]*y+m[8]*z];
 }
 const d=sub(eye,world([0,0,0],1)),view=unit([dot3(d,m.slice(0,3))/radii[0],dot3(d,m.slice(3,6))/radii[1],dot3(d,m.slice(6,9))/radii[2]]);
 const wave=shattering?hitAge/.48:hitAge/.52;
 for(const cell of shieldCells){
  const n=cell.normal,facing=dot3(n,view);if(facing<-.10)continue;
  const assembly=sat((age-.17*(n[1]+1))/.22),life=shattering?1:sat((racer.shield-.32*cell.offset)/.32);
  if(assembly*life<.01)continue;
  const dist=hitAge<.55?Math.acos(clamp(dot3(n,racer.shieldNormal),-1,1))/PI:2;
  const ripple=sat(1-Math.abs(dist-wave)*5.6),fracture=shattering?sat(1-(wave-dist*.55)*2.5):1;
  if(fracture<.015)continue;
  const scan=racer.reduced?.15:Math.max(0,1-Math.abs(mod(t*.63-cell.offset*.06,1)-(n[1]+1)*.50)*9);
  const rim=(1-Math.max(0,facing))**2,power=assembly*life*fracture,scale=.90+.10*assembly+(shattering?.14*wave:0)+.022*ripple;
  const center=world(n,scale),outer=cell.corners.map(q=>world(q,scale)),skin=(.024+.09*rim+.07*scan+.34*ripple)*power;
  const edge=(.28+.55*rim+.29*scan+.75*ripple)*power,bright=sat(.08+.25*rim+.24*scan+.85*ripple);
  const inner=outer.map(v=>v.map((x,i)=>lerp(x,center[i],.09+.12*ripple+.05*scan)));
  // The RGB vertex channels in this transparent material carry opacity, edge strength and excitation.
  const film=[skin,0,bright],line=[Math.min(.96,edge),1,bright];
  for(let i=0;i<outer.length;i++){const j=(i+1)%outer.length;
   if(!distant||ripple>.1)mesh.tri(center,inner[i],inner[j],film);
   if(!distant||i%2===0)mesh.quad(outer[i],outer[j],inner[j],inner[i],line);
  }
 }
}
function vortexMist(out,id,t,eye,reduced){
 const v=nearbyWhirl(eye[0],eye[2],t,id,138);
 if(!v?.spin)return;
 const range=Math.hypot(eye[0]-v.x,eye[2]-v.z),far=smooth01((range-40)/63);
 const n=reduced?42:Math.round(205-97*far);
 for(let i=0;i<n;i++){
  const seed=mod(i*.618034,1),life=.66+seed*.60,age=mod(t+i*.372,life);
  const u=age/life,scatter=Math.sin(i*17.273),mist=i%4===0;
  const r=.43+.36*seed-.31*u,th=(i%3)*TAU/3+v.spin*(v.angle+2.73*Math.log(r+.18)+.64*u+.26*scatter);
  const cx=Math.cos(th),cz=Math.sin(th),x=v.x+cx*v.radius*r,z=v.z+cz*v.radius*r;
  const arc=(2.32+v.power*2.34)*(.78+.30*scatter),inward=.31*v.radius/life;
  const size=mist?.46+.47*v.power:.036+.069*seed;
  out.push({x,z,y:waterHeight(x,z,t,id)+.24+4*arc*u*(1-u),vx:-cz*v.spin*8-cx*inward,vy:4*arc*(1-2*u)/life,vz:cx*v.spin*8-cz*inward,
   r:size*(1+.62*far)*smooth01((138-range)/24),phase:seed,age,life,mist});
 }
}
function whirlBreakers(v,t,surface,quad,distant){
 const n=distant?28:53,section=distant?[-1,-.26,.23,1]:[-1,-.47,0,.38,1];
 // Positive log pitch draws each breaker toward the eye of the whirl.
 for(let arm=0;arm<3;arm++){
  let last;
  for(let j=0;j<=n;j++){
   const u=.12+.96*j/n;
   const wave=Math.sin(26*u+t*4.1+arm)+.67*Math.sin(43*u+t*2.7+arm*2);
   const th=arm*TAU/3+v.spin*(v.angle+2.73*Math.log(u+.18)+.054*wave);
   const dx=Math.cos(th),dz=Math.sin(th),fade=smooth01((u-.12)/.17)*smooth01((1.08-u)/.39);
   const width=(.54+u*1.29)*(.97+.16*wave),ink=(.84+.16*v.power)*fade;
   const lift=(1.29+1.23*v.power)*(.66+.19*wave)*fade;
   const row=section.map(k=>{
    const roll=1-k*k,r=u*v.radius+k*width-.26*lift*roll;
    const p=surface(v.x+dx*r,v.z+dz*r,ink,k,11,.076+lift*roll);
    p[6]=u*.56;p[7]=v.spin;return p;
   });
   if(last)for(let i=1;i<row.length;i++)quad(last[i-1],last[i],row[i],row[i-1]);
   last=row;
  }
 }
 // The mint shoal moves along the tangent that carries an approaching boat.
 let last;
 const steps=distant?15:27;
 for(let j=0;j<=steps;j++){
  const a=1.91*(j/steps-.5),fade=smooth01((.955-Math.abs(a))/.36);
  const dx=v.fx*Math.sin(a)+v.fz*v.spin*Math.cos(a),dz=v.fz*Math.sin(a)-v.fx*v.spin*Math.cos(a);
  const phase=a*11.3-t*10.4,crest=.5+.5*Math.cos(phase);
  const row=[-1,0,1].map(k=>{
   const r=v.radius*(.78+k*.135+.022*Math.sin(phase*.5));
   const p=surface(v.x+dx*r,v.z+dz*r,fade*(.62+.38*crest),k,13,.15+fade*(.17+.24*crest)*(1-Math.abs(k)));
   p[6]=crest;p[7]=v.spin;return p;
  });
  if(last)for(let i=1;i<3;i++)quad(last[i-1],last[i],row[i],row[i-1]);
  last=row;
 }
}
function vortexFoam(f,t,id,surface,quad,distant){
 if(f.spin){whirlBreakers(f,t,surface,quad,distant);return;}
 const n=distant?20:36,arms=distant?3:5;
 for(let arm=0;arm<arms;arm++){
  let last=null;const offset=arm*TAU/arms+Math.sin(arm*7.78)*.12;
  for(let j=0;j<=n;j++){
   const u=j/n,r=.72+u*(whirlRadius-.45),phase=offset+t*(1.49+.25/(u+.23))/3-2.83*Math.log(u+.19);
   const broken=.60+.40*Math.sin(10.7*u+arm*4.23-.68*t)*Math.cos(15.3*u-arm*.85+.30*t);
   const width=(.19+u*.34)*broken,dx=Math.cos(phase),dz=Math.sin(phase);
   const ink=(.48+.39*broken)*smooth01(u/.12)*smooth01((1-u)/.19);
   const row=[-1,0,1].map(k=>surface(f.x+dx*(r+k*width),f.z+dz*(r+k*width),ink*(k===0?1:.53),k,1,.082));
   if(last&&broken>.35)for(let i=0;i<2;i++)quad(last[i],last[i+1],row[i+1],row[i]);last=row;
  }
 }
}
// Each short stroke has its own signed local coordinates, seed and soft
// boundary. A stroke never shares vertices with another crest or frame.
function foamStroke(quad,x,z,dx,dz,r,w,ink,seed,level,rise=0){
 const tip=(u,v)=>{
  const px=x+dx*r*u-dz*w*v,pz=z+dz*r*u+dx*w*v;
  return [px,level(px,pz)+u*rise,pz,ink,seed,5,u,v];
 };
 quad(tip(-1,-1),tip(1,-1),tip(1,1),tip(-1,1));
}
function bowWaveSheet(boat,model,now,id,segments,quad,displaced=true){
 const surface=(x,z)=>waterHeight(x,z,now,id)+.026+(displaced?pressureLift(boat,model,x,z):0);
 for(const sign of [-1,1]){
  const f=bowFlow(boat,model,sign,now);if(!f)continue;
  // Index packets by their emission time. Each follows the hull aft once,
  // then disappears. Left and right have independent timings and breaking.
  const clock=now*(sign<0?4.32:4.61)*segments+sign*5.3;
  const rx=-sign*f.fz,rz=sign*f.fx;
  for(let j=0;j<segments;j++){
   const stamp=Math.floor(clock)-j,age=(clock-stamp)/segments;
   const random=rng(Math.imul(stamp,0x9e3779b1)+sign*167763);
   const u=.12+random()*.31+(.34+random()*.25)*age,s=bowSection(f,u);
   const ink=s.ink*smooth01(age/.12)*smooth01((1-age)/.45);
   if(ink<.012)continue;
   const slip=.20+.64*random()+age*(.33+.39*random());
   const centerX=s.x+s.dx*slip,centerZ=s.z+s.dz*slip;
   const peel=.15+.47*random()+.48*age,stretch=1/Math.hypot(peel,1);
   const dx=(rx*peel-f.fx)*stretch,dz=(rz*peel-f.fz)*stretch;
   const size=(.62+.52*f.load)*(.82+.34*random());
   // The dense head leaves a few smaller strings of bubbles in its lee.
   const count=segments<12?3:5;
   for(let k=0;k<count;k++){
    const lag=(random()-.6)*.5,spread=(random()-.5)*(.35+.51*age);
    const x=centerX+dx*lag+rx*spread,z=centerZ+dz*lag+rz*spread;
    const r=size*(k?.09+.21*random():.23+.17*random());
    const w=r*(.26+.47*random());
    foamStroke(quad,x,z,dx,dz,r,w,ink*(.74+.39*random()),random(),surface);
   }
  }
 }
}

function wakeMesh(g,b,k,t,menu,eye,lite=false){
 const m=(g.fxMesh??=new FrameMesh()).reset(),id=g.r.id;livingCoast(m,g,k,t,b);raceFurniture(m,g,b,t,menu,eye,lite);m.coastCount=m.data.length/STRIDE;
 if(!menu)contactShadows(m,g,b);m.shadowEnd=m.data.length/STRIDE;
 if(menu){m.shieldStart=m.shadowEnd;return m.seal();}
 const surface=(x,z,strength,across,kind,high=.035)=>[x,waterHeight(x,z,t,id)+high,z,strength,across,kind];
 const quad=(a,b,c,d)=>{
  for(const p of [a,b,c,a,c,d]){
   m.data.push(p[0],p[1],p[2],p[3],p[4],p[5],p[6]??0,p[7]??1,0);
   for(let j=0;j<3;j++){if(p[j]<m.bounds[j])m.bounds[j]=p[j];if(p[j]>m.bounds[j+3])m.bounds[j+3]=p[j];}
  }
 };
 const vortex=nearbyWhirl(eye[0],eye[2],t,id,144);
 if(vortex&&g.mechanisms)vortexFoam(vortex,t,id,surface,quad,lite||Math.hypot(eye[0]-vortex.x,eye[2]-vortex.z)>61);
 const racers=g.meet?g.meet.racers:[g],focus=g.meet?.spectatorEye||b,alpha=sat(1-(g.seaTime-t)/STEP);
 for(const racer of racers){
  if(g.meet&&!visibleRacer(racer))continue;
  const distance=racer===g?0:Math.hypot(racer.b.x-focus.x,racer.b.z-focus.z);
  if(distance>85)continue;
  const distant=distance>48,boat=racer===g?b:competitorPose(racer,alpha);
  const model=racer.model,rival=racer!==g,stride=rival?(distant?3:2):1,w=[];
  for(let i=Math.max(0,racer.wake.length-(rival?31:70));i<racer.wake.length;i+=stride)w.push(racer.wake[i]);
  if(w.length&&w.at(-1).t>t)w.pop();
  if(w.length&&t>w.at(-1).t+.001)w.push(wakeSample(boat,t,racer.wetness));
  breakingWake(w,model,t,id,quad,rival,rival||lite);
  // Only the wake connects successive samples. Propeller spray is made of
  // individual ballistic drops, without a second raised ribbon in the air.
  if(!distant&&(!rival||distance<32))driftWake(w,model,t,surface,quad);
  if(distant)continue;
  const eyeDistance=Math.hypot(eye[0]-boat.x,eye[1]-boat.y,eye[2]-boat.z);
  if(eyeDistance>85)continue;
  const coarse=rival||lite||eyeDistance>32;
  contactSpray(racer,t,quad,coarse);
  thrustSurface(racer,w,t,id,quad);
  if(!boat.flight&&boat.land<.75)bowWaveSheet(boat,model,t,id,coarse?9:32,quad,!rival&&!lite);
  thrustPlumes(racer,boat,t,quad,coarse);
  exhaustTracers(racer,w,t,eye,quad,coarse);
 }
 for(const ring of g.ripples){
  const age=Math.max(0,t-ring.t),radius=ring.size*(.21+age*1.65),ink=sat(1-age/1.25)*.78,width=.05+.13*(1-age/1.25);
  for(let j=0;j<16;j++){if(j===4||j===11)continue;
   const a=j*TAU/16,c=(j+1)*TAU/16,pt=(u,r,v)=>surface(ring.x+Math.cos(u)*r,ring.z+Math.sin(u)*r,ink,v,1);
   quad(pt(a,radius,-1),pt(c,radius,-1),pt(c,radius+width,1),pt(a,radius+width,1));}
 }
 m.shieldStart=m.data.length/STRIDE;
 for(const a of racers){
  if(a.shield<=0&&t-a.shieldHit>=.48||a!==g&&!visibleRacer(a))continue;
  const distance=Math.hypot(a.b.x-b.x,a.b.z-b.z);if(distance>88)continue;
  const pose=a===g?b:competitorPose(a,sat(1-(g.seaTime-t)/STEP));
  drawShield(m,a,pose,t,eye,distance>36);
 }
 return m.seal();
}
