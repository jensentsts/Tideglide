// Hull stations are in model metres. The central body and both watertight sponsons
// use the same stations for rendering and displacement.
function hullProfile(id){
 const family=VEHICLES[id].platform;
 if(family==='hydro')return {vee:true,offset:1.25,
  centre:[[-3.35,.045,.30,.36],[-2.10,.55,.03,.58],[-.9,.90,-.04,.71],[.28,1.13,-.04,.74],[1.54,1.08,.01,.65],[2.36,.79,.09,.55]],
  float:[[-2.61,.04,.26,.31],[-1.65,.18,.035,.39],[-.57,.28,-.05,.45],[1.43,.28,-.025,.42],[1.88,.16,.03,.32]]};
 const truck=family==='raid',cat=family==='cat',dart=family==='dart',height=truck?1.12:family==='rally'?.88:dart?.58:.67,w=cat?.77:dart?.68:1;
 return {vee:false,offset:cat?1.32:dart?.98:1.06,
  centre:[[-3.04,(dart?.17:truck?.87:family==='rally'?.67:.49)*w,.16,height*.71],[-1.65,1.04*w,.04,height],[-.45,1.18*w,0,height+.04],[1.46,1.21*w,.02,height],[2.34,.96*w,.13,height*.85]],
  float:cat||dart?[[-3.2,.035,.18,.29],[-1.65,.26,-.04,.48],[.5,.28,-.07,.48],[2.02,.23,.01,.4]]:
    [[-2.60,.1,.04,.33],[-1.5,.24,-.1,.47],[1.6,.25,-.09,.46],[2.12,.13,.02,.37]]};
}
const hullProfiles=VEHICLES.map((_,i)=>hullProfile(i));
function stationShape(rows,z){
 const i=rows.findIndex(p=>p[0]>=z);
 if(i<1)return null;
 const p=rows[i-1],q=rows[i],u=(z-p[0])/(q[0]-p[0]);
 return [lerp(p[1],q[1],u),lerp(p[2],q[2],u),lerp(p[3],q[3],u)];
}
function sectionWidth(section,y,vee){
 if(!section)return 0;
 const [w,bottom,top]=section;if(y<bottom||y>=top)return 0;
 const h=top-bottom,v=(y-bottom)/h,a=vee?.24:Math.min(.47,.15/h),b=vee?.69:Math.max(a+.01,1-.09/h);
 if(v<a)return w*lerp(vee?0:.68,vee?.83:1,v/a);
 if(v<b)return w*lerp(vee?.83:1,vee?1:.94,(v-a)/(b-a));
 return w*lerp(vee?1:.94,vee?.66:.61,(v-b)/(1-b));
}
const waterDensity=1000,referenceMassKg=1400;
const hydrostatics=hullProfiles.map((h,id)=>{
 const model=VEHICLES[id],sections=[],dz=.06,dy=.009,base=-.11;
 for(let z=-3.36+dz/2;z<2.38;z+=dz)sections.push([stationShape(h.centre,z),stationShape(h.float,z)]);
 let volume=0;const slices=[0];
 for(let j=1;j<=150;j++){
  const y=base+(j-.5)*dy;let area=0;
  for(const [c,p] of sections){
   const main=sectionWidth(c,y,h.vee),float=sectionWidth(p,y,h.vee);
   const union=main+2*float-clamp(main-(h.offset-float),0,2*float);
   area+=2*union*model.width*model.length*dz;
  }
  volume+=area*dy;slices.push(volume);
 }
 const restVolume=referenceMassKg*model.mass/waterDensity,drafts=[];
 for(let i=0;i<=20;i++){
  const required=restVolume*(1-.38*i/20),j=slices.findIndex(v=>v>=required);
  if(j<1)throw Error('Hull displacement exceeds sealed volume');
  drafts.push(base+dy*(j-1+(required-slices[j-1])/(slices[j]-slices[j-1])));
 }
 return {restVolume,drafts,slices,base,dy};
});
function waterline(id=0,speed=0){
 const samples=hydrostatics[id].drafts,u=smooth01(speed/34)*20,i=Math.min(19,Math.floor(u));
 return lerp(samples[i],samples[i+1],u-i);
}

// The active waterplane is integrated from the sealed cross-sections.
// At planing speed part of the weight is carried by dynamic pressure.
function hullVolume(id,draft){
 const h=hydrostatics[id],s=h.slices;
 const q=clamp((draft-h.base)/h.dy,0,s.length-1),i=Math.min(s.length-2,Math.floor(q));
 return lerp(s[i],s[i+1],q-i);
}
function waterSupport(g,draft,rate){
 const b=g.b,volume=hullVolume(g.vehicle,draft),rest=hydrostatics[g.vehicle].restVolume;
 const lift=volume/(rest*(1-.38*smooth01(b.speed/34)));
 const damping=9.6*clamp(rate,-5,5)*Math.min(1,lift);
 // Unilateral force. Once clear of the water, gravity acts alone.
 return clamp(lift+damping/gravityMS,0,5.5);
}
function bowHead(b,model){
 if(b.flight||b.land>=1)return 0;
 const wet=(1-b.land)*(b.contact??1);
 const speed=smooth01((b.speed-1.8)/33);
 return wet*speed*(.147+.045*model.mass+.037*(b.slam||0))*(.74+.26*sat(b.bowLoad??1));
}
// Moving pressure minimum at the hull with a narrow positive crest at
// the chine. Keep the free-surface solve in SEA_FS in the same frame.
function pressureLift(b,model,x,z){
 const power=bowHead(b,model);if(power<.001)return 0;
 const yaw=motionHeading(b),fx=Math.sin(yaw),fz=-Math.cos(yaw);
 const a=((x-b.x)*fx+(z-b.z)*fz)/model.length;
 const s=((z-b.z)*fx-(x-b.x)*fz)/model.width;
 const d=Math.abs(s)-1.55+.32*a+.074*a*a;
 const along=Math.exp(-.177*(a-.55)**2),wind=1-.42*Math.sign(s)*clamp((b.slip||0)*2,-1,1);
 return power*along*(wind*Math.exp(-3.45*d*d)-.49*Math.exp(-.52*s*s));
}
// Short-range bow pressure and the two faces of the stern wake feed
// other hulls' individual support samples. Read the previous tick so
// changing the update order of the field cannot change the result.
function passingWaves(g,x,z){
 if(!g.meet||g.r.landOnly)return 0;
 let lift=0;
 for(const car of g.meet.racers){
  if(car===g||car.done)continue;
  const b=car.seaPose;
  if(!b||Math.abs(x-b.x)>35||Math.abs(z-b.z)>35||b.land>.75||b.flight||b.speed<3)continue;
  const dx=x-b.x,dz=z-b.z,along=-(dx*b.vx+dz*b.vz)/b.speed;
  if(along< -4||along>32)continue;
  if(along<6)lift+=pressureLift(b,car.model,x,z);
  if(along>1.8){
   const age=(along-1.8)/b.speed;if(age>2)continue;
   const across=Math.abs(dx*b.vz-dz*b.vx)/b.speed;
   const wet=sat((b.speed-3)/23)*(1-b.land);
   const dist=(across-1.16-(2.45+4.9*wet)*age*(1-.073*age))/(.46+.25*age);
   lift+=wet*(.13*Math.exp(-dist*dist)-.062*Math.exp(-((dist-1.42)**2)))*(1-smooth01(age/2));
  }
 }
 return clamp(lift,-.16,.25);
}
function sampleSeaPoses(m){
 if(m.r.landOnly||m.racers.length<2)return;
 for(const a of m.racers){
  const b=a.b,p=a.seaPose??={};
  p.x=b.x;p.z=b.z;p.vx=b.vx;p.vz=b.vz;p.speed=b.speed;p.land=b.land;
  p.yaw=b.yaw;p.slip=b.slip;p.reverse=b.reverse;p.flight=b.flight;
  p.bowLoad=b.bowLoad;p.slam=b.slam;p.contact=b.contact;
 }
}
