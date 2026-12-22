function refreshSurface(g){
 const b=g.b,r=g.r,direction=g.local&&b.vx*g.local.fx+b.vz*g.local.fz<-.4?-1:1,local=r.locate(b.x,b.z,g.progress,g.line,direction,b.speed>6?b.yaw:null);
 const onFlyway=r.id===8&&local.line===MAIN_LINE&&local.s>=flyway.start&&local.s<=flyway.end&&(b.highLane||b.flight);
 const crossing=local.line===MAIN_LINE&&(r.decks||r.flights).find(f=>local.s>=f.start&&local.s<=f.end);
 const home=crossing||b.missedDeck||b.supportHeight===null||b.rampId>=0||onFlyway||b.flight&&b.vy>0?local:r.rejoin(b.x,b.z,b.y,local);
 const n=r.landOnly?pinePavement(g,home):home,away=n.remote!==undefined;
 const ground=away&&n.remote!==-1?courses[n.remote]:r;
 if(!away){g.line=n.line;g.edge=r.edgeAt(n.s,n.line).id;}
 const bed=ground.id===8&&n.remote!==-1&&b.z>=-1092?ridgeSurface(b.x,b.z,1,0):null,deckHeight=bed?bed.h:n.h+n.bank*n.side,previousRamp=b.rampId;
 const gap=crossing&&n===local&&n.side>crossing.edge;
 if(gap&&b.y<deckHeight-.76)b.missedDeck=true;
 const width=drivingWidth(n),onDeck=!gap&&n.kind!=='water'&&n.dist<=width&&(b.supportHeight===null||deckHeight<=b.y+.76);
 if(onDeck||n.kind==='water')b.missedDeck=false;
 if(b.missedDeck)n.detached=true;
 b.rampId=-1;b.floor=onDeck?deckHeight:-2;b.floorX=bed?bed.grade:onDeck?n.fx*n.grade-n.fz*n.bank:0;b.floorZ=bed?bed.bank:onDeck?n.fz*n.grade+n.fx*n.bank:0;
 b.surface=onDeck?n.kind:'water';
 b.onBank=false;
 const onIceVerge=!onDeck&&rideShoulder(g,n,width,deckHeight,bed);
 if(ground.tunnels)caveContact(g,n,ground);
 if(r.world?.rockCells&&b.z< -1092&&(!onDeck||b.y>deckHeight+2))
  rideGroundFaces(b,r.world.rockCells,'basalt');
 if(pinePartner(r))pineRoadContact(g,n);
 if(away){g.local=n;return n;}
 if(r.world?.snowCells){
  // A raised ice road already has a continuous bevel in rideShoulder.
  // The faceted rock beneath it must not repeatedly replace that contact
  // with a different normal as a tyre crosses the painted edge.
  if((!onDeck&&!onIceVerge)||b.y>deckHeight+2)rideGroundFaces(b,r.world.snowCells,'snow');
 }
 if(g.mechanisms&&r.world)for(const f of r.world.ramps){
  if(f.line!==n.line||Math.abs(trackDelta(n.s,f.s,r))>15)continue;
  const p=featureCoords(f,b.x,b.z);
  if(Math.abs(p.side)>4.3||p.along< -rampRun/2||p.along>rampRun/2)continue;
  const h=featurePoint(f,p.along,p.side,rampRise*(p.along/rampRun+.5))[1];
  const motion=b.vx*f.fx+b.vz*f.fz,atToe=p.along<-rampRun/2+1.45&&motion>.25&&b.y+.80>=h;
  const canLand=b.flight&&b.vy<=0&&b.y>h+.12;
  if(h>b.floor&&(previousRamp===f.id||atToe||canLand)){b.rampId=f.id;b.floor=h;b.surface='ramp';b.floorX=f.fx*(f.grade+rampRise/rampRun)-f.fz*f.bank;b.floorZ=f.fz*(f.grade+rampRise/rampRun)+f.fx*f.bank;}
 }
 if(r.id===8&&g.mechanisms)rideFlyway(g,n);
 if(g.mechanisms&&r.tour?.devices)rideKicker(g,n);
 if(r.caves)caveContact(g,n);
 rideBay(g,n);
 g.local=n;return n;
}
// Signed load beyond the pavement. Include both axles while sideways,
// but leave junctions open and let raised decks use exposedWheels().
function shoulderLoad(a){
 const n=a.local,b=a.b;
 if(n?.bay||!n?.lanes||n.line!==MAIN_LINE||n.remote!==undefined||b.flight||b.tumbling||
    n.kind!=='asphalt'&&n.kind!=='street'||b.surface==='ramp'||b.highLane||b.land<.7)return 0;
 const clearance=drivingWidth(n)-Math.abs(n.side);
 if(clearance>2.9||clearance< -2.2||a.r.openSide(n,n.side))return 0;
 const angle=b.yaw-n.yaw,track=.84*a.model.halfWidth*Math.abs(Math.cos(angle));
 const wheelbase=1.47*a.model.length*Math.abs(Math.sin(angle));
 const axle=gap=>smooth01((track+.22-gap)/.79);
 return Math.sign(n.side)*.5*(axle(clearance-wheelbase)+axle(clearance+wheelbase));
}
function freshBoat(r,s=0,t=0,line=MAIN_LINE,vehicle=0){
 const a=r.at(s,line),w=seaAt(a.x,a.z,t,r.id),dry=a.kind!=='water'&&a.h>.6;
 return {x:a.x,z:a.z,y:dry?a.h+.40:w.h-waterline(vehicle),yaw:a.yaw,travel:a.yaw,speed:0,vx:0,vz:0,vy:w.vertical,
  omega:0,ax:0,ay:0,az:0,jerkX:0,jerkY:0,jerkZ:0,axleAccel:0,axleJerk:0,nitroLoad:0,pitch:Math.atan(dry?a.grade:w.dx*a.fx+w.dz*a.fz),pitchRate:0,roll:Math.atan(dry?a.bank:-w.dx*a.fz+w.dz*a.fx),rollRate:0,
  steer:0,slide:0,jet:0,throttle:0,reverse:false,driveBlend:dry?1:0,driveTarget:dry?1:0,propSpin:0,shaftRate:0,slip:0,spin:0,slam:0,forwardAccel:0,sideAccel:0,
  flight:false,tumbling:false,rightingTime:0,righting:0,edgeBias:0,onBank:false,rampId:-1,supportHeight:null,brake:0,contact:1,bowLoad:1,portLoad:1,starboardLoad:1,land:dry?1:0,surface:dry?a.kind:'water',highLane:0,floor:dry?a.h:-2,floorX:dry?a.fx*a.grade-a.fz*a.bank:0,floorZ:dry?a.fz*a.grade+a.fx*a.bank:0};
}
function frame(g){const b=g.b;return [g.t,b.x,b.z,b.yaw,b.roll,b.y-waterHeight(b.x,b.z,g.seaTime,g.r.id),b.pitch];}
function freshTrial(r,seaTime=0,vehicle=0){
 const b=freshBoat(r,0,seaTime,MAIN_LINE,vehicle);
 const g={r,b,vehicle,model:VEHICLES[vehicle],prev:{...b},t:0,seaTime,laps:0,lapDistance:0,safeDistance:0,goalLaps:1,driftPoints:0,pendingPoints:0,energy:.80,bank:0,line:MAIN_LINE,safeLine:MAIN_LINE,returnLine:MAIN_LINE,edge:r.edgeAt(0).id,safe:0,progress:0,off:0,offTime:0,penalty:0,
  mechanisms:true,apexLaps:new Map(),apexFx:null,surfaceUntil:-1,surfaceLabel:'',iceUntil:-1,powderUntil:-1,dragUntil:-1,gravelUntil:-1,wetUntil:-1,expressUntil:-1,currentUntil:-1,nitroCutUntil:-1,smokeUntil:-1,nextSmoke:-1,bumpUntil:-1,respawnUntil:-1,alertHeat:0,alertPhase:0,rescueCarry:false,turbo:0,shield:0,shieldOn:-Infinity,shieldHit:-Infinity,shieldNormal:[0,0,-1],flash:0,fog:0,item:null,reserveItem:null,shiftedAt:-Infinity,nextItemAt:0,usedItem:false,cool:new Map(),finishTime:null,outAt:null,
  chain:0,linkUntil:-1,driftSide:0,driftTime:0,chainAt:-1,chainSpray:0,
  turboUntil:-1,boosting:false,boostAt:-10,lastKick:-10,kickScale:1,miniTimer:0,launchUntil:-10,offKind:'',returnS:0,wetness:1-b.land,shoreAt:-10,landAt:-10,landStrength:0,landWet:true,hitSpot:null,
  done:false,lock:false,wake:[],replay:[],snap:0,foam:0,split:[],lastEvent:'',eventAt:-10,
  buoyMotion:new Map(),spray:[],ripples:[],propWashDebt:0,sprayDebt:0,grit:[],gritDebt:0,sprayRandom:rng(23837+r.id+vehicle*277),lastImpact:-2,impact:0,impactSide:0,lastLanding:-2};
 g.replay.push(frame(g));return g;
}
function recover(g,automatic=false){
 if(g.done||!automatic&&g.seaTime<g.respawnUntil)return false;
 if(g.meet?.rule.freeRoam&&(automatic||g.bot||g.offKind!=='edge'&&!g.excursion))return false;
 g.excursion=null;
 const s=mod(g.safe,g.r.length);g.lapDistance=g.safeDistance;g.line=g.r.at(s,g.safeLine).line;
 const previousDamage=g.b.dent;
 g.b=freshBoat(g.r,s,g.seaTime,g.line,g.vehicle);g.b.dent=previousDamage;g.repairing=false;g.respawnUntil=g.seaTime+respawnProtection;g.rescueCarry=true;g.alertHeat=Math.max(.72,g.alertHeat);
 const roaming=!!g.meet?.rule.freeRoam;
 if(!roaming){g.t+=2;g.penalty+=2;}g.relocations=(g.relocations||0)+1;
 g.nitroOn=false;g.boostSource=0;g.turboUntil=-1;g.turbo=g.flash=g.fog=0;g.wetUntil=-1;g.nitroCutUntil=g.smokeUntil=g.nextSmoke=g.dragUntil=-1;
 clearItemEffects(g.meet,g);
 resetDrift(g);
 g.bank=g.pendingPoints=g.off=g.offTime=g.impact=0;g.offKind='';g.boosting=false;g.boostAt=-10;g.hitSpot=g.pickFx=g.apexFx=g.touchdown=null;g.surfaceUntil=-1;g.outsideRun=null;g.miniTimer=0;g.launchUntil=-10;
 g.wake.length=g.spray.length=g.grit.length=g.ripples.length=0;g.propWashDebt=g.gritDebt=g.sprayDebt=g.foam=0;g.lastLanding=g.seaTime;g.progress=s;
 g.local=refreshSurface(g);if(g.b.surface!=='water'&&g.b.floor>-.2){g.b.y=g.b.floor+.40;g.b.land=g.b.driveBlend=g.b.driveTarget=1;}
 g.prev={...g.b};if(!g.bot&&!roaming)g.replay.push(frame(g));
 g.lastEvent=roaming?'':'救援 +2.00 s';g.eventAt=g.t;return true;
}
function stepBuoys(g,dt){
 for(const [id,p] of g.buoyMotion){
  p.vx+=(-19*p.x-4.2*p.vx)*dt;p.vz+=(-19*p.z-4.2*p.vz)*dt;
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  if(Math.abs(p.x)+Math.abs(p.z)+Math.abs(p.vx)+Math.abs(p.vz)<.017)g.buoyMotion.delete(id);
 }
}
// Three overlapping hull sections keep an angled bow or an outside sponson from cutting a corner.
const contactSections=VEHICLES.map(v=>{
 const bow=.58*v.halfWidth;
 return [[v.nose-bow,bow],[.47*v.length,.96*v.halfWidth],[-1.35*v.length,.88*v.halfWidth]];
});
function hullContact(b,o,offset,vehicle){
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),cx=o.x+(offset?.x||0),cz=o.z+(offset?.z||0);
 if((b.x-cx)**2+(b.z-cz)**2>(o.radius+4)**2)return null;
 let deepest=null;
 const extension=b.flight||b.tumbling?Math.cos(b.pitch||0):1;
 for(const [station,radius] of contactSections[vehicle]){
  const x=b.x+fx*station*extension,z=b.z+fz*station*extension;
  let nx=x-cx,nz=z-cz,d=Math.hypot(nx,nz),penetration=radius+o.radius-d;
  if(o.outline){
   const poly=o.face&&b.y+(roofHeight[vehicle]||1.3)>o.ground+o.board?o.face:o.outline;let best=Infinity,nearX=0,nearZ=0,inside=false;
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],c=poly[i],ex=c[0]-a[0],ez=c[1]-a[1];
    const u=sat(((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1));
    const px=a[0]+u*ex,pz=a[1]+u*ez,sq=(x-px)**2+(z-pz)**2;
    if(sq<best){best=sq;nearX=px;nearZ=pz;}
    if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])inside=!inside;
   }
   d=Math.sqrt(best);nx=(x-nearX)*(inside?-1:1);nz=(z-nearZ)*(inside?-1:1);
   penetration=radius+(inside?d:-d);
  }
  if(penetration<=0||(deepest&&deepest.depth>=penetration))continue;
  if(d<.0001){nx=-fx;nz=-fz;}else {nx/=d;nz/=d;}
  deepest={depth:penetration,nx,nz,x:x-nx*radius,z:z-nz*radius,station};
 }
 return deepest;
}
function drop(g,x,y,z,vx,vy,vz,radius,life,mist=false){
 const focused=g.meet?.viewSlot===g.slot;
 if(g.spray.length>=(g.bot&&!focused?70:300))return;
 g.spray.push({x,y,z,vx,vy,vz,r:radius,age:0,life,mist,phase:g.sprayRandom()});
}
function splashRing(g,x,z,size){
 if(g.ripples.length>=24)g.ripples.shift();
 g.ripples.push({x,z,size,t:g.seaTime});
}
// A passing wake pushes a floating marker outward once. The shared spring
// then carries it back into place. Do not apply a collision impulse to the car.
function passBuoy(g,o){
 const b=g.b;
 if(o.base>.30||b.flight||b.land>.3||b.speed<12||g.buoyMotion.has(o.id))return;
 const dx=o.x-b.x,dz=o.z-b.z,d2=dx*dx+dz*dz;
 if(d2>49||d2<6.25)return;
 const along=(dx*b.vx+dz*b.vz)/b.speed;
 if(along>.08||along<-1.1)return;
 const d=Math.sqrt(d2),push=(7-d)*.96*sat((b.speed-9)/28);
 if(push<.13)return;
 g.buoyMotion.set(o.id,{x:0,z:0,vx:push*dx/d,vz:push*dz/d});
 splashRing(g,o.x,o.z,.62+.25*push);
}
const unmappedWall={kind:'structure',id:-1};
function resolveContacts(g){
 const b=g.b,remote=g.local?.remote,region=remote>0?courses[remote]:g.r;
 const world=region===g.r?g.r.world:(region.world??=makeChart(region));
 if(!world)return false;
 const cells=world.cells.get(Math.floor(b.x/24)+','+Math.floor(b.z/24))||[];
 const hull=b.flight||b.tumbling?chassisBounds(g):null;
 const grid=typeof cameraIndex==='function'?cameraIndex(g.r.world):null;
 let strongest=0,hit=null;
 for(let pass=0;pass<2;pass++){
  // Treat contiguous rail spans as a single surface. Resolve the deepest
  // contact once, then re-query after pushing out of the corner.
  let rail=null,span=null;
  for(const o of cells){
   if(o.kind!=='rail')continue;
   const c=railContact(g,o);
   if(c&&(!rail||c.depth>rail.depth)){rail=c;span=o;}
  }
  // Mesh-derived contacts fill holes between the authored bodies. Do
  // not resolve a wall behind a breakaway post twice in one solver pass.
  const fallback=!pass&&!span&&grid?.contact(g,hull);
  for(let i=fallback?-2:span?-1:0;i<cells.length;i++){
   if(i===-1&&!span)continue;
   const o=i===-2?unmappedWall:i===-1?span:cells[i];
   if(i>=0&&o.kind==='rail')continue;
   if(i>=0){
    const y=o.base??0,top=y+(o.top??(o.kind==='buoy'?1.9:4));
    if(hull?hull[1]<y||hull[0]>top:b.y<y-2||b.y>top)continue;
   }
   let motion=g.buoyMotion.get(o.id);const c=i===-2?fallback:i===-1?rail:hullContact(b,o,motion,g.vehicle);
   if(!c){if(!pass&&o.kind==='buoy')passBuoy(g,o);continue;}
   if(o.kind==='sensor'){tripSensor(g,o,c);continue;}
   if(o.prop&&g.meet?.roadState?.changed.get(o.railKey)?.broken)continue;
   const floating=o.kind==='buoy',invA=1/g.model.mass,invB=floating?1/(o.base>.65?.08:.64):0,sep=(c.depth+.003)/(invA+invB);
   if(floating&&!motion){motion={x:0,z:0,vx:0,vz:0};g.buoyMotion.set(o.id,motion);}
   const impact=o.prop?strikeRoadProp(g,o,c):o.kind==='rail'?strikeRail(g,o,c):floating||b.land<.5?solveContact(b,motion,c,invA,invB,yawInverse(g.model),0,floating?.14:.19,contactFriction(b)):roadImpact(g,c,o.kind);
   if(!impact.broken){b.x+=c.nx*sep*invA;b.z+=c.nz*sep*invA;}
   if(motion){motion.x-=c.nx*sep*invB;motion.z-=c.nz*sep*invB;}
   if(!impact.normal||impact.scrape)continue;
   const kick=Math.hypot(impact.normal,impact.tangent)*invA,side=c.nx*Math.cos(b.yaw)+c.nz*Math.sin(b.yaw);
   const contactY=c.y??clamp(b.y+(floating?.20:.35)*roofHeight[g.vehicle],o.base??0,(o.base??0)+(o.top??4));
   rollImpact(g,c.x,contactY,c.z,(impact.normal*c.nx-impact.tangent*c.nz)*invA,0,(impact.normal*c.nz+impact.tangent*c.nx)*invA);
   crashDose(g,c.x,c.z,kick,o.kind);
   if(kick>strongest){strongest=kick;hit={...c,side,kind:o.kind,broken:impact.broken};}
  }
 }
 if(!hit||strongest<1.8||g.seaTime-g.lastImpact<.22)return false;
 g.lastImpact=g.seaTime;g.impact=sat(strongest/19);g.impactSide=hit.side;
 const rand=g.sprayRandom,h=waterHeight(hit.x,hit.z,g.seaTime,g.r.id);g.hitSpot={kind:hit.kind,broken:hit.broken,x:hit.x,z:hit.z,nx:hit.nx,nz:hit.nz,y:hit.y??b.y+.31,wet:b.land<.5&&!b.flight,strength:g.impact,t:g.seaTime};
 if(b.land<.5&&!b.flight)for(let i=0;i<Math.round(8+23*g.impact);i++){
  const a=rand()*TAU,v=1.1+rand()*(2.7+g.impact*4);
  drop(g,hit.x,h+.07,hit.z,(Math.cos(a)+.85*hit.nx)*v+b.vx*.16,2+rand()*(2+g.impact*3),(Math.sin(a)+.85*hit.nz)*v+b.vz*.16,.025+rand()**2*.088,.48+rand()*.38);
 }
 if(b.land<.5&&!b.flight)splashRing(g,hit.x,hit.z,1+g.impact*2.1);
 g.lastEvent=hit.broken?'':hit.kind==='rail'?'擦到护栏':hit.kind==='buoy'?'擦过浮标':hit.kind==='pier'?'擦到栈桥':hit.kind==='mooring'?'擦到系泊船':hit.kind==='house'?'擦到墙面':hit.kind==='rock'?'碰到礁石':'';
 g.eventAt=g.t;return true;
}
// The forward foil carries 40% of the static weight. The two aft supports carry 30% each.
// Their moments cancel at rest. Compression and encounter velocity are local to each support.
const foilSupports=[
 {along:1.65,across:0,weight:.40,load:'bowLoad'},
 {along:-1.10,across:-1.12,weight:.30,load:'portLoad'},
 {along:-1.10,across:1.12,weight:.30,load:'starboardLoad'}
];
function landingSpray(g,hit){
 const b=g.b,random=g.sprayRandom,fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 const strength=sat((hit.closing-.8)/3.3);
 b.slam=Math.max(b.slam,strength);g.lastLanding=g.seaTime;
 if(b.land>.55)return;
 splashRing(g,hit.x,hit.z,.7+strength*1.9);
 for(let i=0;i<11+Math.round((g.bot?16:51)*strength);i++){
  const side=hit.across===0?(i%2?1:-1):Math.sign(hit.across);
  const out=side*(2.3+random()*(2.4+4.7*strength)),along=1.4-random()*2.8;
  const offset=side*(g.model.width+.17+random()*.51),mist=i%4===0;
  drop(g,hit.x-fz*offset+fx*along,hit.h+.085,hit.z+fx*offset+fz*along,
   b.vx*.46-fz*out,1.7+random()*(2.4+3.8*strength),b.vz*.46+fx*out,mist?.26:.017+random()**2*.048,mist?.43:.32+random()*.43,mist);
 }
}
function markTouchdown(g,wet,power,shore){
 const b=g.b;
 if(power<.08||shore&&g.touchdown&&g.seaTime-g.touchdown.t<.42)return;
 g.touchdown={t:g.seaTime,x:b.x,y:wet?0:b.floor,z:b.z,yaw:b.yaw,wet,shore,power,gx:b.floorX,gz:b.floorZ,material:tireMaterial(g)};
}
function rideWaves(g,dt,fx,fz){
 const b=g.b,roadHeight=b.floor,water=seaAt(b.x,b.z,g.seaTime,g.r.id);
 const ground=smooth01((roadHeight-water.h+.18)/.40),load=Math.sqrt(g.model.mass);
 const onRoad=b.land>.5;b.land=lerp(b.land,ground,ease(20,dt));
 let height=0,grade=0,bank=0,vertical=0,buoyancy=0,trim=0,heel=0;
 for(const p of foilSupports){
  const along=p.along*g.model.length,side=p.across*g.model.width;
  const ox=fx*along-fz*side,oz=fz*along+fx*side,w=seaAt(b.x+ox,b.z+oz,g.seaTime,g.r.id);
  if(ground<.99&&!b.tumbling&&!b.flight){
   w.h+=passingWaves(g,b.x+ox,b.z+oz);
   const draft=w.h-b.y-along*Math.sin(b.pitch)-side*Math.sin(b.roll);
   const rate=w.vertical+w.dx*b.vx+w.dz*b.vz-b.vy-along*b.pitchRate-side*b.rollRate;
   const reaction=waterSupport(g,draft,rate),force=reaction*p.weight;
   buoyancy+=force;trim+=force*along;heel+=force*side;
   b[p.load]=lerp(b[p.load],clamp(reaction,0,1.4),ease(24,dt));
  }
  height+=w.h*p.weight;grade+=(w.dx*fx+w.dz*fz)*p.weight;bank+=(-w.dx*fz+w.dz*fx)*p.weight;
  vertical+=(w.vertical+w.dx*b.vx+w.dz*b.vz)*p.weight;
 }
 const plane=smooth01(b.speed/32),wetHeight=height-waterline(g.vehicle,b.speed);
 height=lerp(wetHeight,roadHeight+.40,ground);
 grade=lerp(grade,b.floorX*fx+b.floorZ*fz,ground);bank=lerp(bank,-b.floorX*fz+b.floorZ*fx,ground);
 vertical=lerp(vertical,b.floorX*b.vx+b.floorZ*b.vz,ground);
 const previous=b.supportHeight;b.supportHeight=height;
 if(!Number.isFinite(previous)&&ground>.85&&!b.flight)b.vy=vertical;
 const bias=b.edgeBias;b.edgeBias=exposedWheels(g,g.local);
 const drop=previous-height,gap=b.y-height;
 // Small seams between two connected decks are within axle travel.
 const stepHeight=b.onBank||b.surface==='grass'||b.surface==='basalt'?.22:.61;
 const unsupported=gap>stepHeight&&drop>stepHeight-.06&&gap+b.vy*dt>.13;
 const crest=ground>.85&&drop<.15&&gap+b.vy*dt>.053&&b.vy-vertical>3.5&&drop>.005&&b.rampId<0&&!b.onShoe&&!b.highLane;
 const depart=unsupported||crest||b.onBank&&drop>.027&&b.vy-vertical>3.1&&gap>.026;
 if(!b.flight&&Number.isFinite(previous)&&depart){
  b.flight=true;
  if(Math.abs(bias)>.17){
   const sideSpeed=Math.abs(b.vx*(-g.local.fz)+b.vz*g.local.fx);
   const arm=.84*g.model.halfWidth,inertia=rollInertia(g)+arm*arm;
   const kick=bias*arm*(Math.min(3.2,drop*1.4)+sideSpeed*.48)/inertia;
   b.rollRate=clamp(b.rollRate-kick,-10,10);
   // Let the wheel unload without locking the controls on every ramp.
   if(Math.abs(b.rollRate)>.94)b.tumbling=true;
  }
 }
 const rollAngle=wrap(b.roll-Math.atan(bank));
 if(b.tumbling)height+=ground*(supportDepth(g,rollAngle)-.40);
 const hadAir=b.flight;let closing=0;
 if(b.flight){
  b.y+=(b.vy-.5*gravityMS*dt)*dt;b.vy-=gravityMS*dt;
  if(b.y<=height+.025&&b.vy<=vertical+.5){
   closing=Math.max(0,vertical-b.vy);
   vertical=compressSlope(g,vertical,ground);
   if(ground>.7)touchdownTorque(g,grade,closing);
   b.y=height;b.vy=vertical;b.flight=false;
   if(g.r.revision>=8)landingRoll(g,ground,bank,closing);
   landingSpray(g,{x:b.x,z:b.z,h:water.h,across:0,closing});
   g.landAt=g.seaTime;g.landStrength=sat(closing/8);g.landWet=ground<.5;
   markTouchdown(g,g.landWet,g.landStrength,false);
   if(b.jump){
    const {end,lane}=b.jump;
    if(!b.tumbling&&!g.landWet&&g.local.s>=end&&g.local.s<end+57&&Math.abs(g.local.side-lane)<4.3){
     g.energy=sat(g.energy+.26);g.miniTimer=.54;g.kickScale=.72;g.boostAt=g.seaTime;
     g.lastEvent='飞跃 +26%';g.eventAt=g.t;
    }
    b.jump=null;
   }
  }
 }else if(ground<.01&&!b.tumbling&&b.land<.45){
  // Three buoyancy forces act at their actual lever arms. The small
  // planing hull can skim a short trough without being pinned to it.
  b.vy+=gravityMS*(buoyancy-1)*dt;
  b.y+=b.vy*dt;
  b.pitchRate+=gravityMS*trim/pitchInertia(g)*dt;
  b.rollRate+=gravityMS*heel/rollInertia(g)*dt;
 }else{
  // Tyre suspension on a supported axle and partial slipway contact.
  vertical=compressSlope(g,vertical,ground);
  // Axle travel takes up a kerb or a change of supporting corner. Position
  // correction is not momentum to carry off the next edge or into a collision.
  const rate=lerp(12,25,ground)/Math.pow(load,.25),stroke=height-b.y;
  b.vy=lerp(b.vy,vertical+stroke*rate*(1-ground),ease(rate*1.8,dt));
  b.y+=b.vy*dt+(stroke-b.vy*dt)*ground*ease(rate,dt);
  b.y=clamp(b.y,height-lerp(.12,.035,ground),height+lerp(.15,.055,ground));
 }
 const contact=b.flight?0:lerp(b.tumbling?.94:clamp(.81+.13*buoyancy,.81,1),1,ground);
 b.contact=lerp(b.contact,contact,ease(b.flight?32:22,dt));
 if(b.flight||ground>=.99||b.tumbling){
  b.bowLoad=b.flight?0:clamp(contact-b.forwardAccel*.002,0,1);
  b.portLoad=b.flight?0:clamp(contact+b.sideAccel*.003,0,1);b.starboardLoad=b.flight?0:clamp(contact-b.sideAccel*.003,0,1);
 }
 const pitch=Math.atan(grade)*lerp(.73,1,ground)+clamp(b.forwardAccel*.0023,-.076,.081)+.032*plane*(1-ground);
 const roll=Math.atan(bank)*lerp(.76,1,ground)+clamp(b.sideAccel*lerp(-.0044,.0028,ground),-.16,.16)-.19*b.edgeBias+(b.shoulder||0)*(g.r.district?.066:-.045);
 const hz=lerp(10,15,ground)/Math.pow(load,.30);
 if(b.flight)coastAttitude(g,dt);
 else{
  b.pitchRate+=(wrap(pitch-b.pitch)*hz*hz-2*.92*hz*b.pitchRate)*dt;
  b.pitch=wrap(b.pitch+b.pitchRate*dt);
 }
 if(b.tumbling){
  tumbleStep(g,dt,ground,bank,closing);
  if(!b.flight&&ground>.8)b.y=Math.max(b.y,roadHeight+supportDepth(g,wrap(b.roll-Math.atan(bank)))-.035);
 }else if(!b.flight){
  b.rollRate+=((roll-b.roll)*hz*hz-2*.93*hz*b.rollRate)*dt;b.roll+=b.rollRate*dt;
 }
 b.slam*=Math.exp(-5.8*dt);
 if(!b.flight&&!hadAir&&onRoad!==(b.land>.5)&&g.t>.4){
  g.shoreAt=g.seaTime;g.landWet=b.land<.5;
  markTouchdown(g,g.landWet,sat((b.speed-5)/48),true);
  if(g.landWet&&b.speed>8)landingSpray(g,{x:b.x,z:b.z,h:water.h,across:0,closing:1.7+b.speed*.082});
 }
 g.wetness=b.land<.35&&!b.flight?1:Math.max(0,g.wetness-dt*.32);
}
function shiftDrive(b,model,dt){
 if(!b.flight&&b.contact>.58){
  if(b.land>.70)b.driveTarget=1;
  else if(b.land<.30)b.driveTarget=0;
 }
 const difference=b.driveTarget-b.driveBlend;
 if(!difference)return false;
 const duration=(b.driveTarget?.62:.70)*Math.sqrt(.72+.28*model.mass);
 b.driveBlend+=clamp(difference,-dt/duration,dt/duration);
 return true;
}
function motionHeading(b){return b.reverse?wrap(b.yaw+Math.PI):b.yaw;}
// Project the support plane onto the actual path, including a slide across
// a bank. A tilted car in mid-air or on waves has no hill load.
function travelGrade(b,x,z){
 if(b.flight||b.surface==='water'||b.surface==='ramp'||b.speed<.1)return 0;
 return clamp(b.floorX*x+b.floorZ*z,-.25,.25)*b.land*sat(b.contact)*smooth01(b.speed/5);
}
// Under power the old governor cancelled gravity close to top speed.
// Give the downhill car some headroom. Only speed it has actually earned
// on the descent can carry onto the flat. No bonus from releasing nitro.
function gradeLimit(b,model,dt){
 if(b.reverse||b.tumbling||b.flight||b.surface==='ramp'||b.surface==='water'||b.brake>.1){
  b.runout=0;return 0;
 }
 const speed=Math.max(.1,b.speed),grade=travelGrade(b,b.vx/speed,b.vz/speed);
 const downhill=Math.max(0,-grade)*model.land*.96;
 b.runout=Math.max(0,Math.min(speed-model.land,Math.max(downhill,(b.runout||0)-dt*(2.1+40*Math.max(0,grade)))));
 return Math.max(downhill,b.runout)-Math.max(0,grade)*model.land*1.08;
}
function hullMotion(g,input,dt,boost){
 const b=g.b,model=g.model,road=b.land,speed=b.speed;
 const vectoring=b.flight&&(g.nitroOn??g.boosting)&&input.boost&&g.energy>0&&!g.lock&&!b.tumbling;
 const st=b.flight&&!vectoring?0:clamp(input.steer||0,-1,1);
 const reversePedal=sat(input.reverse||0),forwardPedal=Math.max(sat(input.gas||0),input.boost&&!reversePedal?1:0);
 const wheelsDown=b.tumbling?clamp((Math.cos(b.roll)-.14)/.65,0,1):1;
 const changing=reversePedal>0?!b.reverse:b.reverse&&forwardPedal>0;
 if(changing&&!b.flight){
  const along=b.vx*Math.sin(b.yaw)-b.vz*Math.cos(b.yaw);
  if(speed<.35||(reversePedal>0?-along:along)>.72*speed){b.reverse=!b.reverse;b.throttle=0;}
 }
 const brake=b.reverse?(reversePedal?0:Math.max(sat(input.brake||0),forwardPedal)):Math.max(sat(input.brake||0),reversePedal);
 b.brake=brake;const vxBefore=b.vx,vyBefore=b.vy,vzBefore=b.vz,inertia=.66+.34*model.mass,ice=b.surface==='ice';
 const shifting=shiftDrive(b,model,dt);
 const plane=road>.5&&!b.flight&&b.surface!=='water'?contactLoad(b,model):null;
 const steeringLoad=plane?lerp(1,plane.cos*Math.min(1,plane.limit/10),plane.steep):1;
 const slide=!!input.drift&&!b.reverse&&!reversePedal&&speed>7&&brake<.76&&!b.flight&&!b.tumbling;
 const counter=st*b.slip<-.012;
 b.steer=lerp(b.steer,st,ease(b.steer*st<0||counter?72:st===0?70:38,dt));
 const setting=Number(boost)||0,item=g.boostSource===3;
 // Pressure rises over several solver steps. A separate reservoir drives
 // the race turbo. Neither source assigns a velocity to the chassis.
 const pressure=b.pressure=lerp(b.pressure||0,setting,ease(setting?item?36:28:24,dt));
 const jetPower=setting?pressure:0;
 b.slide=lerp(b.slide,slide?1:0,ease(slide?15:18,dt));b.jet=lerp(b.jet,setting,ease(boost?32:7.2,dt));
 const age=Math.max(0,g.seaTime-g.boostAt),kick=(g.kickScale??1)*Math.exp(-age*4.9)*(1-Math.exp(-age*37));
 const weightTransfer=jetPower*(item?1.25:1)*(.32+.95*kick)/Math.pow(inertia,.28);
 b.nitroLoad=lerp(b.nitroLoad,weightTransfer,ease(weightTransfer>b.nitroLoad?24:9,dt));
 const power=(b.reverse?reversePedal:Math.max(sat(input.gas||0),boost?1:0))*(1-brake);
 b.throttle=lerp(b.throttle,power,ease(power>b.throttle?28:20,dt));
 const steering=1+(model.steer-1)*.76,wheelbase=2.95*model.length;
 const pivot=g.seaTime<b.pinnedUntil&&!b.reverse?1.62*b.throttle*sat(1-speed/11):0;
 const wheelRate=Math.max(pivot,Math.min(1.78,speed*.53/(wheelbase+.19*speed)));
 const rudderRate=1.62*speed/(speed+4.4)+.18*b.throttle*(1-sat(speed/6));
 const authority=b.flight?1.05:lerp(rudderRate,wheelRate,road);
 // At high speed the available lateral acceleration limits how much
 // steering lock can turn the vehicle. Drifting restores yaw authority,
 // while airborne only the nitro jets have directional authority.
 const powerSlide=slide?jetPower*b.slide:0;
 const requested=authority*b.steer*steeringLoad*(b.reverse&&!b.flight?-1:1)*steering*(1+.35*b.slide+.075*powerSlide)*clamp(input.sensitivity||1,.78,1.22);
 // Load from the rear wing helps the front studs hold at speed.
 // Preserve the low-speed steering and breakaway on ice.
 const iceLoad=ice?smooth01((speed-43)/20):0;
 const gripLimit=lerp(46,52,road)*(1+.115*iceLoad)*steering*(1+1.45*b.slide+.19*powerSlide)/Math.max(1,speed);
 let yawTarget=b.flight||g.r.revision<7?requested:clamp(requested,-gripLimit,gripLimit);
 // When the driver releases the handbrake, recovering front grip brings
 // the nose back towards the actual velocity. Never aim for the road.
 if(!slide&&!b.flight&&!b.tumbling&&!b.reverse&&b.slide>.01){
  const settle=sat(b.slide*2.7)*(1-sat(st*Math.sign(b.slip)));
  yawTarget-=settle*clamp(b.slip*3.8,-1.38,1.38);
 }
 const turnRate=b.flight?9.4:counter?34:st===0?36:22;
 // Preserve launch momentum. Only an actively directed jet supplies yaw torque in flight.
 if(b.tumbling||b.flight&&!vectoring)b.omega*=Math.exp(-dt*(b.flight?.12+.002*b.speed:1.32));
 else b.omega=lerp(b.omega,yawTarget,ease(turnRate/inertia,dt));b.yaw=wrap(b.yaw+b.omega*dt);
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),rx=-fz,rz=fx;
 const gradeDelta=g.r.revision>=8?gradeLimit(b,model,dt):0;
 const flowDelta=g.r.tour?.devices?flowDrive(g,dt):0;
 const airborne=b.flight&&g.boosting&&!b.tumbling&&g.r.revision>=8;
 const normalCap=lerp(model.water,model.land,road)*(1-.23*g.off),cap=b.reverse?normalCap*lerp(.21,.24,road):
  normalCap*(1+(item?(airborne?1.46:1.04):airborne?1.15:.69)*jetPower)*(g.seaTime<g.expressUntil?1.19:g.seaTime<g.currentUntil?1.33:1)+gradeDelta+flowDelta;
 const burst=boost?1-smooth01(age/(item?.43:.28)):0;
 const drag=(.62+.066*speed+.0019*speed*speed)*(1-.27*road);
 // Exhaust impulse falls away with speed, pressure and the remaining
 // headroom under drag. Only the thrust component bypasses the axle.
 const jetDrive=jetPower*(item?33+45*burst:19+35*burst)*(1-.14*sat(speed/cap)**2),launch=6*(1-sat(speed/31))+5.8*(1-smooth01(speed/23));
 const drive=(g.seaTime<g.dragUntil?.57:1)*(b.reverse?lerp(8.7,11,road):17.5+launch+jetDrive)*model.power/inertia*(1-(boost?.32:.46)*sat(speed/cap));
 // The clutch is open while the wheel train and propeller exchange drive. The nozzle is independent.
 const nozzle=jetDrive*model.power/inertia;
 // Airborne jets are independent of the drivetrain. Keep vertical motion
 // ballistic so a mid-air burn extends range without changing hang time.
 const thrust=airborne?Math.min(pressure*(item?79+55*burst:64+42*burst)*model.power/inertia,Math.max(0,(cap-speed)*5.2)):
  shifting?Math.min(nozzle,Math.max(0,(cap-speed)*3.6+drag))*(b.flight?.61:1):
  b.throttle*Math.max(0,Math.min(drive+drag,(cap-speed)*3.6+drag))*(b.reverse?(b.flight?0:-1):b.flight?(boost?.61:.19):1);
 const shaft=!shifting&&b.driveTarget===0?(b.reverse?-1:1)*(b.throttle*38+Math.min(3.6,speed*.12)):0;
 b.shaftRate=lerp(b.shaftRate,shaft,ease(shifting?5.8:11,dt));b.propSpin=wrap(b.propSpin+b.shaftRate*dt);
 const damage=b.dent,loss=damage ? .09*damage[0]+.12*damage[1] : 0;
 const request=b.tumbling||b.flight?0:lerp(Math.min(Math.max(0,thrust),nozzle),thrust,wheelsDown)*(1-loss);
 const available=axleForce(b,request,nozzle,inertia,dt);
 const driveForce=b.flight?(airborne?thrust:0):wheelThrust(b,plane,available,fx,fz);
 const coast=b.flight&&!vectoring&&speed>.1;
 b.vx+=(coast?b.vx/speed:fx)*driveForce*dt;b.vz+=(coast?b.vz/speed:fz)*driveForce*dt;
 const moving=Math.hypot(b.vx,b.vz),heading=motionHeading(b),bearing=moving>(plane?.steep>.5?1e-7:.025)?Math.atan2(b.vx,-b.vz):heading;
 const lastShoulder=b.shoulder||0;
 b.shoulder=shoulderLoad(g);
 const rough=Math.abs(b.shoulder),crossing=Math.max(0,rough-Math.abs(lastShoulder));
 if(crossing>0)b.slam=sat(b.slam+crossing*sat(speed/32)*(g.r.district?.77:.38));
 const slip=wrap(heading-bearing),traction=(1+.58*(model.grip-1))/Math.pow(inertia,.30)*(1-.21*rough)*(damage?1-.058*(damage[2]+damage[3]):1);
 // Front tyres (or the redirected jet on water) carve the arc while the
 // rear steps out. Restore lateral force progressively near breakaway.
 const limit=lerp(.56,ice?.74:.44,road);
 const catchUp=smooth01((Math.abs(slip)-limit*.74)/.39);
 const bite=lerp(2.53,ice?1.49:3.13,road)+catchUp*2.5+powerSlide*.18;
 const grip=(1+.41*iceLoad)*lerp(lerp(7.9,ice?3.05:13.4,road),bite,b.slide)*traction*(g.seaTime<g.iceUntil?.61:g.seaTime<g.gravelUntil?.62:g.seaTime<g.wetUntil?.48:1)*(counter?1.27:1);
 const feed=lerp(lerp(.52,ice?.18:.73,road),lerp(.24,ice?.16:.32,road),b.slide);
 const lateralRate=b.flight?(vectoring?clamp(6*Math.sin(slip)+12*b.steer,-15,15)/Math.max(8,moving):0):
  steeringLoad*wheelsDown*clamp(feed*b.omega+Math.sin(slip)*grip,-2.38,2.38);
 const lateral=Math.abs(b.vx*rx+b.vz*rz);
 // Engine braking acts on a coupled transmission when the pedal lifts.
 const engineBrake=!shifting&&plane&&!b.tumbling?(1-b.throttle)*Math.min(4.9,speed*.275)*smooth01((b.floorX*Math.sin(bearing)-b.floorZ*Math.cos(bearing)-.065)/.058):0;
 const resistance=b.flight?.22:drag+engineBrake+(1-wheelsDown)*road*3.1+(g.seaTime<g.dragUntil?11+.15*speed:0)+brake*lerp((27+road*8)*traction*(ice?.62:1),plane?plane.limit*plane.cos:0,plane?.steep||0)+lateral*(.045+.095*b.slide)+Math.max(0,speed-cap)*.54;
 const gx=Math.sin(bearing),gz=-Math.cos(bearing);

 const scrape=b.tumbling&&!b.flight?(1-wheelsDown)*(road*(4+.32*speed)+(1-road)*speed*.88):0;
 const rimLoss=speed*(rough*.16*dt+crossing*(g.r.district?.052:.023));
 const v=Math.max(0,moving-(resistance+scrape)*dt-rimLoss),travel=bearing+lateralRate*dt;
 b.vx=Math.sin(travel)*v;b.vz=-Math.cos(travel)*v;
 if(plane&&(v>.001||plane.steep>0))slopeVelocity(b,plane,gx,gz,brake,driveForce,dt);
 const fromX=b.x,fromZ=b.z,oldFloor=b.floor,oldX=b.floorX,oldZ=b.floorZ,oldSurface=b.surface;
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 if(!g.bot)stepBuoys(g,dt);g.impact*=Math.exp(-6*dt);
 let hit=resolveContacts(g);
 b.speed=Math.hypot(b.vx,b.vz);b.travel=b.speed>.10?Math.atan2(b.vx,-b.vz):heading;b.slip=wrap(heading-b.travel);
 const ax=(b.vx-vxBefore)/dt,az=(b.vz-vzBefore)/dt;
 b.forwardAccel=lerp(b.forwardAccel,clamp(ax*fx+az*fz,-22,22),ease(9,dt));
 b.sideAccel=lerp(b.sideAccel,clamp(ax*rx+az*rz,-42,42),ease(9,dt));
 const n=refreshSurface(g);g.local=n;
 hit=terrainStep(g,fromX,fromZ,oldFloor,oldX,oldZ,oldSurface,dt)||hit;
 rideWaves(g,dt,fx,fz);
 accelerationSample(b,vxBefore,vyBefore,vzBefore,dt);
 b.spin=wrap(b.spin-(b.vx*fx+b.vz*fz)*dt*b.driveBlend/wheelRadius(g.vehicle));
 return hit;
}
