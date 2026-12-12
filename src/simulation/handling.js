function refreshSurface(g){
 const b=g.b,r=g.r,direction=g.local&&b.vx*g.local.fx+b.vz*g.local.fz<-.4?-1:1,local=r.locate(b.x,b.z,g.progress,g.line,direction);
 const onFlyway=r.id===8&&local.line===MAIN_LINE&&local.s>=flyway.start&&local.s<=flyway.end&&(b.highLane||b.flight);
 const n=b.supportHeight===null||b.rampId>=0||onFlyway||b.flight&&b.vy>0?local:r.rejoin(b.x,b.z,b.y,local);g.line=n.line;g.edge=r.edgeAt(n.s,n.line).id;
 const bed=r.id===8?ridgeSurface(b.x,b.z,1,0):null,deckHeight=bed?bed.h:n.h+n.bank*n.side,previousRamp=b.rampId;
 const width=drivingWidth(n),onDeck=n.kind!=='water'&&n.dist<=width&&(b.supportHeight===null||deckHeight<=b.y+.76);
 b.rampId=-1;b.floor=onDeck?deckHeight:-2;b.floorX=bed?bed.grade:onDeck?n.fx*n.grade-n.fz*n.bank:0;b.floorZ=bed?bed.bank:onDeck?n.fz*n.grade+n.fx*n.bank:0;
 b.surface=onDeck?n.kind:'water';
 b.onBank=false;
 if(!onDeck)rideShoulder(g,n,width,deckHeight,bed);
 if(r.world?.snowCells&&(!onDeck||b.y>deckHeight+2))rideGlacierGround(b,r.world.snowCells);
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
 if(r.caves)caveContact(g,n);
 g.local=n;return n;
}
function freshBoat(r,s=0,t=0,line=MAIN_LINE,vehicle=0){
 const a=r.at(s,line),w=seaAt(a.x,a.z,t,r.id),dry=a.kind!=='water'&&a.h>.6;
 return {x:a.x,z:a.z,y:dry?a.h+.40:w.h-waterline(vehicle),yaw:a.yaw,travel:a.yaw,speed:0,vx:0,vz:0,vy:w.vertical,
  omega:0,nitroLoad:0,pitch:Math.atan(dry?a.grade:w.dx*a.fx+w.dz*a.fz),pitchRate:0,roll:Math.atan(dry?a.bank:-w.dx*a.fz+w.dz*a.fx),rollRate:0,
  steer:0,slide:0,jet:0,throttle:0,reverse:false,driveBlend:dry?1:0,driveTarget:dry?1:0,propSpin:0,shaftRate:0,slip:0,spin:0,slam:0,forwardAccel:0,sideAccel:0,
  flight:false,tumbling:false,rightingTime:0,righting:0,edgeBias:0,onBank:false,rampId:-1,supportHeight:null,brake:0,contact:1,bowLoad:1,portLoad:1,starboardLoad:1,land:dry?1:0,surface:dry?a.kind:'water',highLane:0,floor:dry?a.h:-2,floorX:dry?a.fx*a.grade-a.fz*a.bank:0,floorZ:dry?a.fz*a.grade+a.fx*a.bank:0};
}
function frame(g){const b=g.b;return [g.t,b.x,b.z,b.yaw,b.roll,b.y-waterHeight(b.x,b.z,g.seaTime,g.r.id),b.pitch];}
function freshTrial(r,seaTime=0,vehicle=0){
 const b=freshBoat(r,0,seaTime,MAIN_LINE,vehicle);
 const g={r,b,vehicle,model:VEHICLES[vehicle],prev:{...b},t:0,seaTime,laps:0,lapDistance:0,safeDistance:0,goalLaps:1,driftPoints:0,pendingPoints:0,energy:.58,bank:0,line:MAIN_LINE,safeLine:MAIN_LINE,returnLine:MAIN_LINE,edge:r.edgeAt(0).id,safe:0,progress:0,off:0,offTime:0,penalty:0,
  mechanisms:true,iceUntil:-1,powderUntil:-1,dragUntil:-1,gravelUntil:-1,expressUntil:-1,currentUntil:-1,nitroCutUntil:-1,smokeUntil:-1,nextSmoke:-1,bumpUntil:-1,respawnUntil:-1,alertHeat:0,alertPhase:0,rescueCarry:false,turbo:0,shield:0,shieldOn:-Infinity,shieldHit:-Infinity,shieldNormal:[0,0,-1],flash:0,fog:0,item:null,reserveItem:null,shiftedAt:-Infinity,nextItemAt:0,usedItem:false,cool:new Map(),finishTime:null,outAt:null,
  boosting:false,boostAt:-10,lastKick:-10,kickScale:1,miniTimer:0,launchUntil:-10,offKind:'',returnS:0,wetness:1-b.land,shoreAt:-10,landAt:-10,landStrength:0,landWet:true,hitSpot:null,
  done:false,lock:false,wake:[],replay:[],snap:0,foam:0,split:[],lastEvent:'',eventAt:-10,
  buoyMotion:new Map(),spray:[],ripples:[],propWashDebt:0,sprayDebt:0,grit:[],gritDebt:0,sprayRandom:rng(23837+r.id+vehicle*277),lastImpact:-2,impact:0,impactSide:0,lastLanding:-2};
 g.replay.push(frame(g));return g;
}
function recover(g,automatic=false){
 if(g.done||!automatic&&g.seaTime<g.respawnUntil)return false;
 if(g.meet?.rule.freeRoam&&(automatic||g.bot||g.offKind!=='edge'))return false;
 const s=mod(g.safe,g.r.length);g.lapDistance=g.safeDistance;g.line=g.r.at(s,g.safeLine).line;
 g.b=freshBoat(g.r,s,g.seaTime,g.line,g.vehicle);g.respawnUntil=g.seaTime+respawnProtection;g.rescueCarry=true;g.alertHeat=Math.max(.72,g.alertHeat);
 const roaming=!!g.meet?.rule.freeRoam;
 if(!roaming){g.t+=2;g.penalty+=2;}g.relocations=(g.relocations||0)+1;
 g.turbo=g.flash=g.fog=0;g.nitroCutUntil=g.smokeUntil=g.nextSmoke=-1;
 g.bank=g.pendingPoints=g.off=g.offTime=g.impact=0;g.offKind='';g.boosting=false;g.boostAt=-10;g.hitSpot=g.pickFx=null;g.miniTimer=0;g.launchUntil=-10;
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
const hullSections=[[2.22,.86],[.47,1.32],[-1.42,1.24]];
function hullContact(b,o,offset){
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),cx=o.x+(offset?.x||0),cz=o.z+(offset?.z||0);
 if((b.x-cx)**2+(b.z-cz)**2>(o.radius+3.6)**2)return null;
 let deepest=null;
 for(const [station,radius] of hullSections){
  const x=b.x+fx*station,z=b.z+fz*station;
  let nx=x-cx,nz=z-cz,d=Math.hypot(nx,nz),penetration=radius+o.radius-d;
  if(o.outline){
   const poly=o.outline;let best=Infinity,nearX=0,nearZ=0,inside=false;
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
function drop(g,x,y,z,vx,vy,vz,radius,life){
 const focused=g.meet?.viewSlot===g.slot;
 if(g.spray.length>=(g.bot&&!focused?70:300))return;
 g.spray.push({x,y,z,vx,vy,vz,r:radius,age:0,life,phase:g.sprayRandom()});
}
function splashRing(g,x,z,size){
 if(g.ripples.length>=24)g.ripples.shift();
 g.ripples.push({x,z,size,t:g.seaTime});
}
function resolveContacts(g){
 const b=g.b,world=g.r.world;
 if(!world)return false;
 const cells=world.cells.get(Math.floor(b.x/24)+','+Math.floor(b.z/24))||[];
 let strongest=0,hit=null;
 for(let pass=0;pass<2;pass++)for(const o of cells){
  if(o.kind!=='rail'&&(b.y<(o.base??0)-2.0||b.y>(o.base??0)+(o.top??(o.kind==='buoy'?1.9:4))))continue;
  let motion=g.buoyMotion.get(o.id);const c=o.kind==='rail'?guardrailContact(g,o):hullContact(b,o,motion);
  if(!c)continue;
  const floating=o.kind==='buoy',invA=1/g.model.mass,invB=floating?1/(o.base>.65?.08:.64):0,sep=(c.depth+.003)/(invA+invB);
  if(floating&&!motion){motion={x:0,z:0,vx:0,vz:0};g.buoyMotion.set(o.id,motion);}
  const impact=solveContact(b,motion,c,invA,invB,yawInverse(g.model),0,floating?.14:.19,contactFriction(b));
  b.x+=c.nx*sep*invA;b.z+=c.nz*sep*invA;
  if(motion){motion.x-=c.nx*sep*invB;motion.z-=c.nz*sep*invB;}
  if(!impact.normal)continue;
  const kick=Math.hypot(impact.normal,impact.tangent)*invA,side=c.nx*Math.cos(b.yaw)+c.nz*Math.sin(b.yaw);
  const contactY=c.y??clamp(b.y+(floating?.20:.35)*roofHeight[g.vehicle],o.base??0,(o.base??0)+(o.top??4));
  rollImpact(g,c.x,contactY,c.z,(impact.normal*c.nx-impact.tangent*c.nz)*invA,0,(impact.normal*c.nz+impact.tangent*c.nx)*invA);
  if(kick>strongest){strongest=kick;hit={...c,side,kind:o.kind};}
 }
 if(!hit||strongest<1.8||g.seaTime-g.lastImpact<.22)return false;
 g.lastImpact=g.seaTime;g.impact=sat(strongest/19);g.impactSide=hit.side;
 const rand=g.sprayRandom,h=waterHeight(hit.x,hit.z,g.seaTime,g.r.id);g.hitSpot={x:hit.x,z:hit.z,nx:hit.nx,nz:hit.nz,y:hit.y??b.y+.31,wet:b.land<.5,strength:g.impact,t:g.seaTime};
 if(b.land<.5&&!b.flight)for(let i=0;i<Math.round(8+23*g.impact);i++){
  const a=rand()*TAU,v=1.1+rand()*(2.7+g.impact*4);
  drop(g,hit.x,h+.07,hit.z,(Math.cos(a)+.85*hit.nx)*v+b.vx*.16,2+rand()*(2+g.impact*3),(Math.sin(a)+.85*hit.nz)*v+b.vz*.16,.025+rand()**2*.088,.48+rand()*.38);
 }
 if(b.land<.5&&!b.flight)splashRing(g,hit.x,hit.z,1+g.impact*2.1);
 g.lastEvent=hit.kind==='rail'?'擦到护栏':hit.kind==='buoy'?'擦过浮标':hit.kind==='pier'?'擦到栈桥':hit.kind==='mooring'?'擦到系泊船':hit.kind==='house'?'擦到墙面':hit.kind==='rock'?'碰到礁石':'';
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
 for(let i=0;i<7+Math.round(17*strength);i++){
  const side=hit.across===0?(i%2?1:-1):Math.sign(hit.across);
  const out=side*(1.2+random()*(1.9+3.8*strength)),aft=1.1+random()*2.6;
  drop(g,hit.x,hit.h+.035,hit.z,b.vx*.27-fz*out-fx*aft,1.0+random()*(1.9+3.0*strength),b.vz*.27+fx*out-fz*aft,.025+random()**2*.068,.32+random()*.43);
 }
}
function rideWaves(g,dt,fx,fz){
 const b=g.b,roadHeight=b.floor,water=seaAt(b.x,b.z,g.seaTime,g.r.id);
 const ground=smooth01((roadHeight-water.h+.18)/.40),load=Math.sqrt(g.model.mass);
 const onRoad=b.land>.5;b.land=lerp(b.land,ground,ease(20,dt));
 let height=0,grade=0,bank=0,vertical=0;
 for(const p of foilSupports){
  const ox=fx*p.along-fz*p.across,oz=fz*p.along+fx*p.across,w=seaAt(b.x+ox,b.z+oz,g.seaTime,g.r.id);
  height+=w.h*p.weight;grade+=(w.dx*fx+w.dz*fz)*p.weight;bank+=(-w.dx*fz+w.dz*fx)*p.weight;
  vertical+=(w.vertical+w.dx*b.vx+w.dz*b.vz)*p.weight;
 }
 const plane=smooth01(b.speed/32),wetHeight=height-waterline(g.vehicle,b.speed);
 height=lerp(wetHeight,roadHeight+.40,ground);
 grade=lerp(grade,b.floorX*fx+b.floorZ*fz,ground);bank=lerp(bank,-b.floorX*fz+b.floorZ*fx,ground);
 vertical=clamp(lerp(vertical,b.floorX*b.vx+b.floorZ*b.vz,ground),-12,12);
 const previous=b.supportHeight;b.supportHeight=height;
 const bias=b.edgeBias;b.edgeBias=exposedWheels(g,g.local);
 const drop=previous-height,depart=drop>1.18&&b.y-height>1.05||b.onBank&&drop>.027&&b.vy-vertical>3.1&&b.y>height+.026;
 if(!b.flight&&Number.isFinite(previous)&&depart){
  b.flight=true;
  if(Math.abs(bias)>.17){
   const sideSpeed=Math.abs(b.vx*(-g.local.fz)+b.vz*g.local.fx);
   b.rollRate=clamp(b.rollRate-bias*(1.36+.16*sideSpeed),-10,10);b.tumbling=true;
  }
 }
 const rollAngle=wrap(b.roll-Math.atan(bank));
 if(b.tumbling)height+=ground*(supportDepth(g,rollAngle)-.40);
 const hadAir=b.flight;let closing=0;
 if(b.flight){
  b.vy-=9.81*dt;b.y+=b.vy*dt;
  if(b.y<=height+.025&&b.vy<=vertical+.5){
   closing=Math.max(0,vertical-b.vy);b.y=height;b.vy=vertical;b.flight=false;
   landingSpray(g,{x:b.x,z:b.z,h:water.h,across:0,closing});
   g.landAt=g.seaTime;g.landStrength=sat(closing/8);g.landWet=ground<.5;
  }
 }else{
  // Suspension follows continuous road grade. A one-sided water spring absorbs chop without launching the hull.
  const rate=lerp(12,25,ground)/Math.pow(load,.25),targetVelocity=vertical+(height-b.y)*rate;
  b.vy=lerp(b.vy,targetVelocity,ease(rate*1.8,dt));b.y+=b.vy*dt;
  b.y=clamp(b.y,height-lerp(.12,.035,ground),height+lerp(.15,.055,ground));
 }
 const contact=b.flight?0:lerp(.94,1,ground);
 b.contact=lerp(b.contact,contact,ease(b.flight?32:22,dt));
 b.bowLoad=b.flight?0:clamp(contact-b.forwardAccel*.002,0,1);
 b.portLoad=b.flight?0:clamp(contact+b.sideAccel*.003,0,1);b.starboardLoad=b.flight?0:clamp(contact-b.sideAccel*.003,0,1);
 const pitch=b.flight?clamp(.26*Math.atan2(b.vy,Math.max(5,b.speed)),-.16,.19):Math.atan(grade)*lerp(.73,1,ground)+clamp(b.forwardAccel*.0023,-.076,.081)+.032*plane*(1-ground);
 const roll=b.flight?-.16*b.steer:Math.atan(bank)*lerp(.76,1,ground)+clamp(b.sideAccel*lerp(-.0044,.0028,ground),-.16,.16)-.19*b.edgeBias;
 const hz=b.flight?5.4:lerp(10,15,ground)/Math.pow(load,.30);
 b.pitchRate+=((pitch-b.pitch)*hz*hz-2*.92*hz*b.pitchRate)*dt;b.pitch+=b.pitchRate*dt;
 if(b.tumbling){
  tumbleStep(g,dt,ground,bank,closing);
  if(!b.flight&&ground>.8)b.y=Math.max(b.y,roadHeight+supportDepth(g,wrap(b.roll-Math.atan(bank)))-.035);
 }else{
  b.rollRate+=((roll-b.roll)*hz*hz-2*.93*hz*b.rollRate)*dt;b.roll+=b.rollRate*dt;
 }
 b.slam*=Math.exp(-5.8*dt);
 if(!b.flight&&!hadAir&&onRoad!==(b.land>.5)&&g.t>.4){
  g.shoreAt=g.seaTime;g.landWet=b.land<.5;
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
function hullMotion(g,input,dt,boost){
 const b=g.b,model=g.model,road=b.land,speed=b.speed,st=clamp(input.steer||0,-1,1);
 const reversePedal=sat(input.reverse||0),forwardPedal=Math.max(sat(input.gas||0),input.boost&&!reversePedal?1:0);
 const wheelsDown=b.tumbling?clamp((Math.cos(b.roll)-.14)/.65,0,1):1;
 const changing=reversePedal>0?!b.reverse:b.reverse&&forwardPedal>0;
 if(changing&&!b.flight){
  const along=b.vx*Math.sin(b.yaw)-b.vz*Math.cos(b.yaw);
  if(speed<.35||(reversePedal>0?-along:along)>.72*speed){b.reverse=!b.reverse;b.throttle=0;}
 }
 const brake=b.reverse?(reversePedal?0:Math.max(sat(input.brake||0),forwardPedal)):Math.max(sat(input.brake||0),reversePedal);
 b.brake=brake;const vxBefore=b.vx,vzBefore=b.vz,inertia=.66+.34*model.mass,ice=b.surface==='ice';
 const shifting=shiftDrive(b,model,dt);
 const slide=!!input.drift&&!b.reverse&&!reversePedal&&speed>7&&brake<.76&&!b.flight;
 b.steer=lerp(b.steer,st,ease(b.steer*st<0?61:st===0?49:38,dt));
 const jetPower=Number(boost)||0;b.slide=lerp(b.slide,slide?1:0,ease(slide?11:13,dt));b.jet=lerp(b.jet,jetPower,ease(boost?32:7.2,dt));
 const age=Math.max(0,g.seaTime-g.boostAt),kick=(g.kickScale??1)*Math.exp(-age*4.9)*(1-Math.exp(-age*37));
 const weightTransfer=jetPower*(.32+.95*kick)/Math.pow(inertia,.28);
 b.nitroLoad=lerp(b.nitroLoad,weightTransfer,ease(weightTransfer>b.nitroLoad?24:9,dt));
 const power=(b.reverse?reversePedal:Math.max(sat(input.gas||0),boost?1:0))*(1-brake);
 b.throttle=lerp(b.throttle,power,ease(power>b.throttle?28:20,dt));
 const steering=1+(model.steer-1)*.76,wheelbase=2.95*model.length;
 const wheelRate=Math.min(1.78,speed*.53/(wheelbase+.19*speed));
 const rudderRate=1.62*speed/(speed+4.4)+.18*b.throttle*(1-sat(speed/6));
 const authority=b.flight?1.05:lerp(rudderRate,wheelRate,road);
 const yawTarget=authority*b.steer*(b.reverse&&!b.flight?-1:1)*steering*(1+.38*b.slide)*clamp(input.sensitivity||1,.78,1.22);
 const counter=b.steer*b.slip<-.012,turnRate=b.flight?9.4:counter?26:st===0?23:20;
 b.omega=lerp(b.omega,yawTarget,ease(turnRate/inertia,dt));b.yaw=wrap(b.yaw+b.omega*dt);
 const fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),rx=-fz,rz=fx;
 const normalCap=lerp(model.water,model.land,road)*(1-.23*g.off),cap=b.reverse?normalCap*lerp(.21,.24,road):normalCap*(1+.51*jetPower)*(g.seaTime<g.expressUntil?1.19:g.seaTime<g.currentUntil?1.33:1);
 const burst=boost?sat(1-(g.seaTime-g.boostAt)/.25):0;
 const drag=(.62+.066*speed+.0019*speed*speed)*(1-.27*road);
 const drive=(g.seaTime<g.dragUntil?.57:1)*(b.reverse?lerp(8.7,11,road):17.5+jetPower*(13.5+25*burst))*model.power/inertia*(1-(boost?.32:.46)*sat(speed/cap));
 // The clutch is open while the wheel train and propeller exchange drive. The nozzle is independent.
 const nozzle=jetPower*(13.5+25*burst)*model.power/inertia;
 const thrust=shifting?Math.min(nozzle,Math.max(0,(cap-speed)*3.6+drag))*(b.flight?.61:1):
  b.throttle*Math.max(0,Math.min(drive+drag,(cap-speed)*3.6+drag))*(b.reverse?(b.flight?0:-1):b.flight?(boost?.61:.19):1);
 const shaft=!shifting&&b.driveTarget===0?(b.reverse?-1:1)*(b.throttle*38+Math.min(3.6,speed*.12)):0;
 b.shaftRate=lerp(b.shaftRate,shaft,ease(shifting?5.8:11,dt));b.propSpin=wrap(b.propSpin+b.shaftRate*dt);
 const driveForce=b.flight?thrust:lerp(Math.min(Math.max(0,thrust),nozzle),thrust,wheelsDown);
 b.vx+=fx*driveForce*dt;b.vz+=fz*driveForce*dt;
 const moving=Math.hypot(b.vx,b.vz),heading=motionHeading(b),bearing=moving>.025?Math.atan2(b.vx,-b.vz):heading;
 const slip=wrap(heading-bearing),traction=(1+.58*(model.grip-1))/Math.pow(inertia,.30);
 const grip=lerp(lerp(7.9,ice?3.05:13.4,road),lerp(2.05,ice?1.04:2.36,road),b.slide)*traction*(g.seaTime<g.iceUntil?.61:g.seaTime<g.gravelUntil?.62:1)*(counter?1.27:1);
 const feed=lerp(lerp(.52,ice?.18:.73,road),ice?.015:.05,b.slide);
 const lateralRate=b.flight?clamp(4.6*Math.sin(slip)+5.5*b.steer,-6.6,6.6)/Math.max(8,moving):
  wheelsDown*clamp(feed*b.omega+Math.sin(slip)*grip,-2.38,2.38);
 const lateral=Math.abs(b.vx*rx+b.vz*rz);
 const resistance=b.flight?.22:drag+(1-wheelsDown)*road*3.1+(g.seaTime<g.dragUntil?11+.15*speed:0)+brake*(21+road*7)*traction*(ice?.62:1)+lateral*(.045+.095*b.slide)+Math.max(0,speed-cap)*.54;
 const hill=b.flight?0:-9.81*road*(b.floorX*Math.sin(bearing)-b.floorZ*Math.cos(bearing))/(1+b.floorX*b.floorX+b.floorZ*b.floorZ);
 const v=Math.max(0,moving+(hill-resistance)*dt),travel=bearing+lateralRate*dt;
 b.vx=Math.sin(travel)*v;b.vz=-Math.cos(travel)*v;
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 if(!g.bot)stepBuoys(g,dt);g.impact*=Math.exp(-6*dt);
 const hit=resolveContacts(g);
 b.speed=Math.hypot(b.vx,b.vz);b.travel=b.speed>.10?Math.atan2(b.vx,-b.vz):heading;b.slip=wrap(heading-b.travel);
 const ax=(b.vx-vxBefore)/dt,az=(b.vz-vzBefore)/dt;
 b.forwardAccel=lerp(b.forwardAccel,clamp(ax*fx+az*fz,-22,22),ease(9,dt));
 b.sideAccel=lerp(b.sideAccel,clamp(ax*rx+az*rz,-42,42),ease(9,dt));
 const n=refreshSurface(g);g.local=n;
 rideWaves(g,dt,fx,fz);
 b.spin=wrap(b.spin-(b.vx*fx+b.vz*fz)*dt*b.driveBlend/wheelRadius(g.vehicle));
 return hit;
}
