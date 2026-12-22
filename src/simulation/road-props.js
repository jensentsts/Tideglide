// The renderer and the solid grid must use exactly the same verge survey.
// In particular the light source and the foot of an overhanging arm differ.
const fixturePlans=new WeakMap();
function lightPlan(r){
 if(fixturePlans.has(r))return fixturePlans.get(r);
 const road=r.id===8?pinePartner(r)||r:r,sites=[],keys=[];
 const addSite=(q,d,y,warm,circuit,kind,sign)=>{
  const at=(side,up,u=0)=>[q.x-q.fz*side+q.fx*u,q.h+q.bank*side+up+q.grade*u,q.z+q.fx*side+q.fz*u];
  const [x,h,z]=at(d,y);
  const bridge=q.kind==='bridge'||q.kind==='dock';
  const post=kind==='street'||kind==='shore'?sign*(drivingWidth(q)+(bridge?.82:1.45)):d;
  sites.push({x,y:h,z,d,height:y,at,warm,circuit,kind,sign,bridge,post});
 };
 for(const [start,end,type] of road.tunnels||road.caves||[]){
  const circuit=keys.push(circuitKey(road,start))-1,steps=Math.ceil((end-start)/5);
  for(let i=1;i<steps;i+=3){
   const q=road.at(lerp(start,end,i/steps));
   for(const sign of [-1,1]){
    const width=drivingWidth(q)+.85;
    if(!type)addSite(q,sign*(drivingWidth(q)+.65),2.25,false,circuit,'ice',sign);
    else if(type==='gallery')addSite(q,sign*width*.86,6.35,true,circuit,type,sign);
    else addSite(q,sign*width*.68,6.98,type==='granite',circuit,type,sign);
   }
  }
 }
 if(NIGHT(r.id)){
  // Stagger the high lamps. The low lamps on the basalt shore follow
  // the outer verge, leaving the junctions and jump runouts clear.
  const line=(at,start,end)=>{
   let sign=1;
   for(let s=start+14;s<end-5;s+=r.id===2?27:23){
    const q=at(s),w=drivingWidth(q);
    if(q.kind==='water'||q.h<.35||r.openSide(q,sign*w)||r.flights.some(f=>s>=f.start-8&&s<=f.landing+9))continue;
    const high=q.lanes||q.kind==='bridge'||q.kind==='dock';
    addSite(q,sign*(high?w-2.12:w-.58),high?6.85:3.95,r.id===2||!high,-1,high?'street':'shore',sign);
    sign=-sign;
   }
  };
  line(s=>r.at(s),0,r.length);
  for(const b of r.topology.branches)line(s=>b.at(s),b.start,b.end);
 }
 const plan={sites,keys};fixturePlans.set(r,plan);return plan;
}

function attachRoadProp(r,world,hit,site,prop,kg,work,radius2){
 hit.railKey=site.propKey=r.id*1000000+hit.id+1;
 hit.prop=prop;hit.mass=kg/referenceMassKg;
 hit.anchorWork=work;hit.yawInv=1/(hit.mass*radius2);
 (world.roadProps??=[]).push(hit);
}
function breakableSpan(mesh,begin,site){
 if(site.propKey)(mesh.railSpans??=[]).push({id:site.propKey,begin,end:mesh.data.length,prop:true});
}
function looseOutcrop(r,world,hit,site,length,width){
 const ice=site.shape==='ice',post=site.shape==='milestone';
 // Exclude solid loading aprons, reefs and cliffs. A loose shoreline
 // boulder and its inland counterpart fail at the same seam.
 if(!ice&&!post&&site.shape!=='stone'||!site.wet&&
    (r.id===5&&site.seed%3!==0||r.id===3&&site.seed%4===1))return;
 const size=length*width*site.h;
 if(!post&&(size>(ice?16:10.8)||length>3.42||width>2.45))return;
 // Only the loose crest above the fractured foot is ejected. The
 // embedded base is represented by the work needed to crack the seam.
 const kg=post?74:ice?54+size*34:98+size*77;
 const work=post?8:ice?7+size*4:17+size*12;
 attachRoadProp(r,world,hit,site,site.shape,kg,work,(length*length+width*width)/4);
 hit.ground=site.y;hit.height=site.h;hit.wet=site.wet;
}
function surveyLamps(r,world,solid){
 const lamp=(site,x,y,z,h,arm)=>{
  const near=r.nearestCorridor(x,z);
  if(near.dist<drivingWidth(near)+.45)return;
  // On a split coastal road the verge starts descending immediately
  // outside the painted edge. Plant the shoe on the actual sloping face.
  if((arm||site.kind==='ice')&&!site.bridge){
   const b={x,z,y:y+.3,supportHeight:y,floor:-Infinity};
   rideShoulder({r,b},near,drivingWidth(near),surfaceAt(r,near,x,z));
   if(Math.abs(y-b.floor)<2){
    site.foot=b.floor-y;h-=site.foot;y=b.floor;
   }else site.bracket=true;
  }
  const hit=solid('lamp',x,z,.195);
  hit.base=hit.ground=y-.08;hit.top=hit.height=h+.18;
  hit.arm=arm;hit.head=arm?Math.atan2(site.z-z,site.x-x):0;
  const kg=32+h*6+arm*5;
  attachRoadProp(r,world,hit,site,'lamp',kg,9+kg*.085,.18+arm*arm*.22);
 };
 for(const site of lightPlan(r).sites){
  const {kind,d,post,at,height}=site;
  if(kind==='street'||kind==='shore'||kind==='ice')lamp(site,...at(post,0),kind==='ice'?2.92:height,Math.abs(post-d));
 }
 for(const p of world.lamps||[])lamp(p,...p,4.72,0);
}

function strikeRoadProp(g,o,c){
 const m=g.meet;
 if(!m?.roadState)return roadImpact(g,c,o.kind);
 const load=partLoading(g,c),{energy,closing}=load;
 if(closing<=0)return roadImpact(g,c,o.kind);
 const anchor=anchorLoad(g,o.railKey,o.anchorWork,load,c.nx,c.nz,o.prop==='stone'?1.92:1.45);
 if(!anchor.breaks)return roadImpact(g,c,o.kind);
 const {impact,part}=releaseRoadPart(g,o,c,load,anchor.remaining);
 const speed=Math.hypot(part.vx,part.vz);
 const up=Math.min(8,speed*(o.prop==='ice'?.32:o.prop==='stone'?.19:.16));
 // Take the launch energy out of the horizontal impulse.
 const k=speed?Math.sqrt(1-(up/speed)**2):0;
 setRoadPart(m.roadState,{id:o.railKey,at:m.time,broken:true,x:c.x,z:c.z,nx:c.nx,nz:c.nz,
  vx:part.vx*k,vz:part.vz*k,omega:part.omega,up,split:energy>o.anchorWork*(o.prop==='ice'?1.35:1.95)});
 return impact;
}
