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
 for(const flock of world.flocks){
  if((flock.x-b.x)**2+(flock.z-b.z)**2>180*180)continue;
  for(let i=0;i<4;i++){
   const a=t*.17+flock.phase+i*.21,x=flock.x+Math.sin(a)*(9+i*1.4),z=flock.z+Math.cos(a)*(10+i*1.1),y=flock.h+i*.61+.53*Math.sin(a*2+i);
   const flap=.19+.36*Math.sin(t*4.6+i*1.8),rt=[Math.sin(a),0,Math.cos(a)],f=[Math.cos(a),0,-Math.sin(a)],p=[x,y,z];
   for(const side of [-1,1]){
    const elbow=add(add(p,mul(rt,side*.63)),[0,flap,0]),tip=add(add(add(p,mul(rt,side*1.26)),mul(f,-.25)),[0,flap*1.3-.16,0]);
    m.tri(add(p,mul(f,.19)),add(p,mul(f,-.22)),elbow,CHALK);
    m.tri(elbow,add(elbow,mul(f,-.21)),tip,blend(NAVY,CHALK,.33));
   }
  }
 }
 for(const reef of world.rocks){
  if((reef.x-b.x)**2+(reef.z-b.z)**2>90*90)continue;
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
function driftWake(history,model,now,surface,quad){
 let previous=null,lastSide=0;
 for(const s of history){
  const age=Math.max(0,now-s.t),side=-Math.sign(s.slip),load=smooth01((Math.abs(s.slip)-.12)/.78)*s.slide*sat((s.speed-5)/21)*s.wet;
  if(load<.04||age>.78){previous=null;continue;}
  const yaw=motionHeading(s),fx=Math.sin(yaw),fz=-Math.cos(yaw),outX=-fz*side,outZ=fx*side;
  const sx=s.x-.97*model.length*fx,sz=s.z-.97*model.length*fz,fade=1-smooth01((age-.20)/.55);
  const chop=.87+.18*Math.sin(s.t*23+side)+.11*Math.sin(s.t*39.5),width=load*(1.9+age*3.8)*fade;
  const height=load*(.62+2.53*Math.sin(PI*sat(age/.46))**.78)*fade*chop;
  const port=model.width*.97+age*(4.6+8.6*load),ink=fade*s.wet*smooth01(load*2.5);
  const point=(across,up,a,band,kind)=>surface(sx+outX*(port+across),sz+outZ*(port+across),a,band,kind,up+.055);
  const face=[point(-width*.40,0,ink*.56,-.95,3),point(.18*width,height*.64,ink*.84,-.13,3),point(.48*width,height,ink,.76,3)];
  const crest=[point(.35*width,height*.88,ink*.68,-.86,4),point(.54*width,height*1.02,ink,0,4),point((.73+.19*chop)*width,height*(.60+.15*chop),ink*.45,.94,4)];
  if(previous&&side===lastSide)for(const [strip,old] of [[face,previous[0]],[crest,previous[1]]])for(let j=0;j<2;j++)quad(old[j],old[j+1],strip[j+1],strip[j]);
  previous=[face,crest];lastSide=side;
 }
}
function sternPlumes(history,model,now,surface,quad){
 for(const side of [-1,1]){
  let last=null;
  for(const s of history){
   const age=Math.max(0,now-s.t),flow=sat((s.speed-3)/24),load=flow*s.wet;
   if(age>.70||load<.08){last=null;continue;}
   const thrust=Math.max(s.jet,s.accel||0),out=Math.max(0,-side*s.slip),yaw=motionHeading(s),fx=Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
   const travelX=Math.sin(s.travel),travelZ=-Math.cos(s.travel),along=-2.18*model.length-age*(1.4+1.6*thrust);
   const flowX=travelX*s.speed*.26*age,flowZ=travelZ*s.speed*.26*age,spread=.64*model.width+age*(2.1+out*3.6+thrust*1.6);
   const x=s.x+fx*along+rx*side*spread+flowX,z=s.z+fz*along+rz*side*spread+flowZ;
   const ripple=Math.sin(s.t*19.5+side*.85)*.12+Math.sin(s.t*37.7-side*2)*.065,launch=3.85+flow*.85+thrust*2.7+out*1.1;
   const height=.055+Math.max(0,age*(launch-8.65*age))*(1+ripple),wide=(.24+age*(1.05+1.35*thrust))*(1+ripple);
   const fade=smooth01((.70-age)/.36),ink=load*fade*(.78+.28*thrust),p=(w,h,a,v)=>surface(x+rx*side*w,z+rz*side*w,a,v,2,h);
   const row=[p(-wide,.06+height*.37,ink*.48,-1),p(-wide*.12,height,ink,0),p(wide*.67,height*(.71+ripple*.4),ink*.75,.53),p(wide,.06+height*.23,ink*.30,1)];
   if(last)for(let j=0;j<3;j++)quad(last[j],last[j+1],row[j+1],row[j]);last=row;
  }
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
function vortexFoam(f,t,id,surface,quad,distant){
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
function bowWaveSheet(boat,model,now,id,segments,quad){
 for(const sign of [-1,1]){
  const flow=bowFlow(boat,model,sign,now);if(!flow)continue;
  let last=null;
  for(let i=0;i<=segments;i++){
   const u=i/segments,s=bowSection(flow,u);
   const base=waterHeight(s.x,s.z,now,id),lip=waterHeight(s.x+s.dx,s.z+s.dz,now,id);
   const point=(spread,rise,ink)=>{
    const wash=lerp(base,lip,spread);
    return [s.x+s.dx*spread,wash+.043+s.height*rise,s.z+s.dz*spread,s.ink*ink,spread,5,u,sign];
   };
   // The outer lip turns over and falls. The surface under the roll stays translucent.
   const row=[point(0,.025,.69),point(.32,.25,.78),point(.64,.77,.91),
    point(.83,1,1),point(.97,.90+.07*s.roll,.92),point(1.10+.13*s.roll,.48+.22*s.roll,.17)];
   if(last)for(let j=0;j<row.length-1;j++)quad(last[j],last[j+1],row[j+1],row[j]);
   last=row;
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
 const vortex=courseWhirls[id];if(vortex&&g.mechanisms){const distance=Math.hypot(eye[0]-vortex.x,eye[2]-vortex.z);if(distance<135)vortexFoam(vortex,t,id,surface,quad,distance>56);}
 const racers=g.meet?g.meet.racers:[g],focus=g.meet?.spectatorEye||b,alpha=sat(1-(g.seaTime-t)/STEP);
 for(const racer of racers){
  if(g.meet&&!visibleRacer(racer))continue;
  const distance=racer===g?0:Math.hypot(racer.b.x-focus.x,racer.b.z-focus.z);
  if(distance>85)continue;
  const distant=distance>48,boat=racer===g?b:competitorPose(racer,alpha);
  const model=racer.model,rival=racer!==g,stride=rival?(distant?3:2):1,w=[];
  for(let i=Math.max(0,racer.wake.length-(rival?30:67));i<racer.wake.length;i+=stride)w.push(racer.wake[i]);
  if(w.length&&w.at(-1).t>t)w.pop();
  if(w.length&&t>w.at(-1).t+.001)w.push(wakeSample(boat,t,racer.wetness));
  if(!distant){
   driftWake(w,model,t,surface,quad);sternPlumes(w,model,t,surface,quad);
  }
  for(const sign of distant?[-1,1]:[-1,1,0]){
   let last=null;
   for(const s of w){
    const age=Math.max(0,t-s.t),sp=sat((s.speed-1.8)/24),fade=sat(1-age/2.15);
    if(!sp||!fade||s.wet<.10){last=null;continue;}
    const yaw=motionHeading(s),fx=Math.sin(yaw),fz=-Math.cos(yaw),bearing=turn(yaw,s.travel,smooth01(age/.40)),rx=Math.cos(bearing),rz=Math.sin(bearing);
    const outside=Math.max(0,-sign*s.slip),chop=Math.sin(s.t*19+sign*2.7)+.42*Math.sin(s.t*37-.4);
    const spread=sign*age*(2.30+.135*s.speed+1.65*outside+1.35*s.jet)+chop*(.045+age*(sign?.15:.32));
    const x=s.x-fx*(sign?1.0:2.22)*model.length-fz*sign*model.width+rx*spread,z=s.z-fz*(sign?1.0:2.22)*model.length+fx*sign*model.width+rz*spread;
    const width=(sign?.25+age*.49+outside*.30:.70+1.0*s.jet+age*1.24)*sp*(1+.16*chop);
    const ink=fade**.76*sp*s.wet*(sign?.82+.19*outside:.76+.36*s.jet)*(.92+.085*chop),kind=sign?1:0;
    const p=surface(x-rx*width,z-rz*width,ink,-1,kind),q=surface(x+rx*width,z+rz*width,ink,1,kind);
    if(last)quad(last[0],last[1],q,p);last=[p,q];
   }
  }
  if(distant)continue;
  const eyeDistance=Math.hypot(eye[0]-boat.x,eye[1]-boat.y,eye[2]-boat.z);
  if(eyeDistance>85)continue;
  const coarse=rival||lite||eyeDistance>32;
  thrustSurface(racer,w,t,id,quad);
  if(!boat.flight&&boat.land<.75)bowWaveSheet(boat,model,t,id,coarse?8:16,quad);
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
