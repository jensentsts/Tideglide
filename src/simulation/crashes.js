// State belongs to the meet. In particular, cached scenery can be shared
// between the two Pine routes, a replay, and the next race.
function newRoadState(){
 return {changed:new Map(),moving:new Map(),strain:new Map(),version:0};
}
function setRoadPart(state,event){
 state.version++;
 state.changed.set(event.id,event);
 state.moving.set(event.id,event);
}
function stepRoadParts(m){
 for(const [id,e] of m.roadState.moving){
  if(m.time<e.at+(e.broken?3.2:.92))continue;
  m.roadState.moving.delete(id);
  if(!e.broken&&!e.bend){m.roadState.changed.delete(id);m.roadState.version++;}
 }
}
function setupRail(r,o,style){
 const length=1/Math.sqrt(o.invLength2);
 const kg=style==='float'?28*length+32:style==='bridge'?92*length+145:51*length+76;
 o.railKey=r.id*1000000+o.id+1;o.railStyle=style;
 o.mass=kg/referenceMassKg;
 o.yawInv=12/(o.mass*(length*length+.35));
 // This is the work to tear a rail free, not to demolish its abutment.
 // In units of J / referenceMassKg the square root of twice this number
 // gives the head-on threshold for a reference car at the centre.
 o.anchorWork=style==='float'?37:style==='bridge'?218+8*Math.min(length,6):146+6*Math.min(length,6);
}
function bendBarriers(r,world,solid){
 for(const rail of world.rails)setupRail(r,rail,'bridge');
 const rails=[],bay=repairBay(r);
 if(!r.tour||r.revision<9)return rails;
 // Consecutive arcs on the same hillside share one continuous guard.
 // Otherwise the approach and exit extensions would double up.
 const stretches=[],covered=new Set();
 // The forestry approach is a continuous 90° bend in the original
 // spline. It has no corner record. End its rail before the turnoff.
 const mill=r.topology.lines.get('sawmill');
 if(mill)stretches.push({sign:1,begin:flyway.landing+64,end:flyway.end-9,elevated:true},
  {sign:1,begin:flyway.descent,end:mill.start-63});
 for(const c of r.corners){
  if(Math.abs(c.angle)<1.06||c.radius>66)continue;
  const sign=-Math.sign(c.angle),begin=c.start-8,end=c.end+21,last=stretches.at(-1);
  if(last?.sign===sign&&last.end>=begin)last.end=Math.max(last.end,end);
  else stretches.push({sign,begin,end});
 }
 for(const {begin,end,sign,elevated} of stretches){
  const span=end-begin;
  const count=Math.ceil(span/5.4);
  let prev=null;
  for(let i=0;i<=count;i++){
   const s=begin+i*span/count,q=r.at(s),sea=q.kind==='water',d=sign*drivingWidth(q);
   const blocked=(bay&&bay.sign===sign&&s>=bay.start-6&&s<=bay.end+6)||
    (pinePartner(r)&&pineRailGap(r,s,sign))||r.openSide(q,d)||
    (!r.district&&(q.kind==='bridge'||q.kind==='dock'))||!sea&&q.h<1.75||
    (r.decks||r.flights).some(f=>s>(f.ramp??f.start)-12&&s<f.end+25)||
    (r.tunnels||r.caves||[]).some(([a,b])=>s>a-6&&s<b+6);
   if(blocked){prev=null;continue;}
   const off=sign*(sea?1.1:r.district?.45:.32);
   const p=pavedPoint(r,q,elevated?q.w*flyway.lane+flyway.half:d+off);
   if(elevated)p[1]+=flywayProfile(s).h;
   if(sea)p[1]=-.48;
   else if(r.district)p[1]+=.09;
   else p[1]-=.08;
   if(prev&&prev.sea===sea){
    let a=prev.p,b=p,duplicate=false;
    // The gorge decks already have a load-bearing rail on each side.
    // Terminate the outer bend at its post so there is only one row to hit.
    if(r.id===8&&r.gorges)for(const [start,end] of r.gorges){
     if(prev.s>=end||s<=start)continue;
     const edge=t=>{const q=r.at(t);return pavedPoint(r,q,sign*drivingWidth(q));};
     if(prev.s<start)b=edge(start);
     else if(s>end)a=edge(end);
     else duplicate=true;
    }
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
    if(len>1&&len<14&&Math.abs(b[1]-a[1])<4){
     const o=solid('rail',(b[0]+a[0])*.5,(b[2]+a[2])*.5,len*.5+.22);
     Object.assign(o,{a,b,dx,dz,invLength2:1/(len*len),base:Math.min(a[1],b[1]),top:Math.abs(a[1]-b[1])+.86,post:!sea,mark:i%3===1,s,side:sign});
     if(duplicate)covered.add(o);
     else{setupRail(r,o,sea?'float':'verge');rails.push(o);}
    }
   }
   prev={p,sea,s};
  }
 }
 // Reserve the old IDs for recordings, but remove the covered sections
 // from collision queries as well as the rendered rail list.
 if(covered.size)for(const [key,cell] of world.cells){
  if(cell.some(o=>covered.has(o)))world.cells.set(key,cell.filter(o=>!covered.has(o)));
 }
 if(pinePartner(r))pineForkRails(r,solid,rails);
 return rails;
}
// Resolve the next impact against the bent centre, including the spring
// deflection visible to the following driver. Posts stay anchored.
function railMidpoint(o,e,elapsed){
 const d=e.bend+e.flex*Math.sin(19*elapsed)*Math.exp(-5*elapsed);
 return [o.x-e.nx*d,(o.a[1]+o.b[1])*.5-.23*d,o.z-e.nz*d];
}
function railContact(g,o){
 const state=g.meet?.roadState,e=state?.changed.get(o.railKey);
 if(!e)return guardrailContact(g,o);
 if(e.broken)return null;
 const mid=railMidpoint(o,e,g.meet.time-e.at);
 function half(a,b,post){
  const dx=b[0]-a[0],dz=b[2]-a[2];
  return guardrailContact(g,{...o,a,b,post,dx,dz,invLength2:1/(dx*dx+dz*dz)});
 }
 const left=half(o.a,mid,false),right=half(mid,o.b,o.post);
 return left&&(!right||left.depth>right.depth)?left:right;
}
function crashDose(a,x,z,kick,kind,roof=false){
 const b=a.b;
 // Kick is the velocity change of this car, not its speedometer reading.
 // Side scrapes and a heavy nose impact at the same road speed differ.
 if(kick<5||a.seaTime<(a.nextDent??-1)&&kick<(a.lastDentKick||0)*1.35)return;
 const f=Math.sin(b.yaw),c=Math.cos(b.yaw);
 const along=(x-b.x)*f-(z-b.z)*c,side=(x-b.x)*c+(z-b.z)*f;
 const part=roof?4:Math.abs(along)>1.56*Math.abs(side)?(along>0?0:1):(side<0?2:3);
 const dose=sat((kick-5)/30)**1.25*(kind==='buoy'?.24:kind==='roof'?.80:1);
 if(dose<.021)return;
 const panels=(b.dent??[0,0,0,0,0]).slice();
 panels[part]=sat(panels[part]+dose);
 if(dose>.5&&part<2&&Math.abs(side)>.55){
  const wing=side<0?2:3;panels[wing]=sat(panels[wing]+dose*.42);
 }
 b.dent=panels;a.lastDentKick=kick;a.nextDent=a.seaTime+.28;a.repairing=false;
 a.dentAt=a.seaTime;
}
function serviceCar(a,dt){
 const b=a.b;
 a.repairing=false;
 if(!b.dent||a.bot&&a.done||b.tumbling||b.flight||b.speed>14||!bayState(a))return;
 const next=b.dent.map(v=>Math.max(0,v-dt*(b.speed<4?1.15:.77)));
 a.repairing=true;
 if(next.some(v=>v>0))b.dent=next;
 else{b.dent=null;a.repairComplete=a.seaTime;a.repairing=false;}
}
// Relative velocity at the strike point includes both angular motion
// and the moment arm. Only its normal part can pull out the anchors.
function partLoading(g,c){
 const b=g.b;
 const va=b.vx-b.omega*(c.z-b.z),vz=b.vz+b.omega*(c.x-b.x);
 const closing=-(va*c.nx+vz*c.nz);
 const mass=g.model.mass,arm=(c.x-b.x)*c.nz-(c.z-b.z)*c.nx;
 const invA=1/mass,invI=yawInverse(g.model),inv=invA+arm*arm*invI;
 return {closing,arm,invA,invI,inv,energy:.5*closing*closing/inv};
}
// A strike costs the normal kinetic energy at the point of contact. Small
// hits can loosen the same anchors over a race. Sustained pressure needs a
// different measure: summing the impulse carried by a yielding support is
// independent of how many contact solves a frame happens to contain.
function anchorLoad(g,key,work,load,nx,nz,resistance,retained=false){
 const {energy,closing,inv}=load,state=g.meet.roadState.strain;
 const before=state.get(key)||0,remaining=work*(1-before);
 if(closing<=0)return {remaining,strain:before};
 if(energy>remaining&&!retained){
  state.delete(key);return {remaining,breaks:true};
 }
 const b=g.b,yaw=motionHeading(b);
 const alignment=-Math.sin(yaw)*nx+Math.cos(yaw)*nz;
 const push=!b.flight&&!b.tumbling&&Math.hypot(b.vx,b.vz)<7&&alignment>.45?
  sat((b.throttle-.12)/.65)*sat(alignment)*(1-b.brake):0;
 const impulse=closing/inv;
 let strain=before+.76*Math.max(0,energy/work-.045)+push*impulse/(resistance*Math.sqrt(2*work));
 if(retained)strain=Math.min(.84,strain);
 if(strain>=1){
  state.delete(key);return {remaining:0,breaks:true};
 }
 if(strain>before)state.set(key,strain);
 return {remaining,strain,push};
}
function releaseRoadPart(g,o,c,load,work){
 // Spend the fracture work before transferring the remaining momentum
 // to the loose part about its own centre of mass.
 const b=g.b,{closing,energy,inv,arm,invA,invI}=load;
 const anchor=(closing-Math.sqrt(2*Math.max(0,energy-work)*inv))/inv;
 b.vx+=anchor*c.nx*invA;b.vz+=anchor*c.nz*invA;b.omega+=anchor*arm*invI;
 const part={x:o.x,z:o.z,vx:0,vz:0,omega:0};
 const impact=solveContact(b,part,c,invA,1/o.mass,invI,o.yawInv,.12,.21);
 impact.normal+=anchor;impact.closing=closing;impact.broken=true;
 return {impact,part};
}
function strikeRail(g,o,c){
 const m=g.meet,b=g.b,state=m?.roadState;
 if(!state||!o.railKey)return roadImpact(g,c,'rail');
 const old=state.changed.get(o.railKey),load=partLoading(g,c);
 const {closing,energy,invA}=load;
 // A sliding car spreads the force over neighbouring posts. A bridge
 // line has a second catch: on an intact span a blow below its shear
 // speed can buckle the rail, then the next blow or sustained push tears it out.
 const sliding=Math.abs(b.vx*c.nz-b.vz*c.nx),incidence=closing/Math.max(1,Math.hypot(b.vx,b.vz));
 const spread=1+1.2*smooth01((.7-incidence)/.29)*smooth01((sliding-10)/17);
 const bridge=o.railStyle==='bridge';
 const retained=bridge&&closing<160/3.6&&(state.strain.get(o.railKey)||0)<.12;
 const anchor=anchorLoad(g,o.railKey,o.anchorWork*spread,load,c.nx,c.nz,
  bridge?2.65:o.railStyle==='float'?1.65:2.1,retained);
 if(!anchor.breaks&&closing<1.2&&!anchor.push)return roadImpact(g,c,'rail');
 const ratio=energy/Math.max(.001,anchor.remaining);
 const born={id:o.railKey,at:m.time,nx:c.nx,nz:c.nz,x:c.x,z:c.z,y:c.y};
 if(!anchor.breaks){
  if(!old||m.time-old.at>.22||ratio>old.ratio*1.6){
   const bend=Math.min(.84,Math.max(anchor.strain*.62,(old?.bend||0)+Math.max(0,ratio-.14)*.9));
   setRoadPart(state,{...born,ratio,bend,flex:Math.min(.4,closing*.019+.052*anchor.push)});
  }
  return roadImpact(g,c,'rail');
 }
 const {impact,part}=releaseRoadPart(g,o,c,load,anchor.remaining);
 const kick=impact.normal*invA;
 // The span breaks at its anchors. Its fragments can lift, but the contact
 // normal is horizontal. Only a loss of wheel support can launch the car.
 const launch=Math.hypot(part.vx,part.vz),up=Math.min(launch*.34,1.4+Math.min(7,kick*.22));
 const horizontal=launch?Math.sqrt(1-(up/launch)**2):0;
 setRoadPart(state,{...born,broken:true,vx:part.vx*horizontal,vz:part.vz*horizontal,omega:part.omega,up});
 return impact;
}
