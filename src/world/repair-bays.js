// Centre station, side of travel and half-length including the tapers.
// The harbour and atoll pontoons sit just before the finish stripe.
const serviceSites=[
 [2025,-1,59],[2432,1,59],[2992,-1,59],[2648,-1,59],
 [3000,-1,56],[6994,-1,49],[6840,-1,54],[7520,1,49],
 [5712,-1,59],[3584,-1,59],[3168,1,49],[6136,-1,59]
];
const servicePlans=new WeakMap(),bayLane=6.4,bayEdge=12.6;
function repairBay(r){
 let bay=servicePlans.get(r);
 if(bay)return bay;
 const site=serviceSites[r.id];
 if(!site||!r.at||r.revision<9||site[0]+site[2]>r.length)return null;
 const [s,sign,run]=site,q=r.at(s),water=q.kind==='water';
 const offset=sign*(drivingWidth(q)+bayLane);
 bay={s,sign,water,run,offset,start:s-run,end:s+run,x:q.x-q.fz*offset,z:q.z+q.fx*offset};
 servicePlans.set(r,bay);
 return bay;
}
function bayReach(bay,u){
 return bayEdge*sat((bay.run-Math.abs(u))/(bay.run-18));
}
// Same cross-section for the road mesh and each hull sample. A town
// pavement has a raised kerb; the entrance uses its existing bevel.
function apronRise(r,out){
 return r.district ? .35*sat(out/.56) : .078*sat(out/.65);
}
function rideBay(g,n){
 if(n.line!==MAIN_LINE||n.remote!==undefined||n.detached)return;
 const r=g.r,bay=repairBay(r);
 if(!bay||n.s<bay.start||n.s>bay.end)return;
 const b=g.b,out=bay.sign*n.side-drivingWidth(n);
 if(out<-.16||out>bayReach(bay,n.s-bay.s)+.12)return;
 if(!bay.water&&out>0){
  const height=surfaceAt(r,n,b.x,b.z)+apronRise(r,out);
  if(b.y<height-.78)return;
  const cross=bay.sign*(apronRise(r,out+.01)-apronRise(r,out-.01))*50;
  const bed=r.id===8?ridgeSurface(b.x,b.z,1,0):null;
  b.floor=height;
  b.floorX=(bed?bed.grade:n.fx*n.grade-n.fz*n.bank)-n.fz*cross;
  b.floorZ=(bed?bed.bank:n.fz*n.grade+n.fx*n.bank)+n.fx*cross;
  b.surface=n.kind==='ice'?'asphalt':n.kind;
  b.onBank=false;
 }
 n.bay=true;
}
function bayState(g){
 const n=g.local,b=g.b;
 if(!n?.bay||b.flight||b.tumbling||g.done)return false;
 const bay=repairBay(g.r);
 return Math.abs(n.s-bay.s)<=13.5&&Math.abs(bay.sign*n.side-drivingWidth(n)-bayLane)<3.8&&
  (bay.water?Math.abs(b.y)<1.85:Math.abs(b.y-b.floor)<1.5);
}
function servicePoint(r,bay,u,out,h,q=r.at(bay.s+u)){
 const d=(drivingWidth(q)+out)*bay.sign;
 const x=q.x-q.fz*d,z=q.z+q.fx*d;
 return [x,h+(bay.water?0:surfaceAt(r,q,x,z)+apronRise(r,out)),z];
}
function serviceSolid(r,bay,solid){
 // A cantilever carries the roof, leaving a clear entry on the inside.
 const type=bay.water?'pier':'house';
 const sign=-bay.run+19,post=servicePoint(r,bay,sign,bayReach(bay,sign)-.3,0);
 const pole=solid(type,post[0],post[2],.18);
 pole.base=post[1]-.82;pole.top=6.71;
 // The floating breakwater is low enough to clear on a jump.
 if(bay.water)for(const side of [-1,1]){
  const count=Math.ceil((bay.run-19)/5);
  const point=(u,k)=>servicePoint(r,bay,u,Math.max(0,bayReach(bay,u)-k),0);
  for(let j=0;j<count;j++){
   const at=i=>side*lerp(12,bay.run-7,i/count);
   const edge=[point(at(j),0),point(at(j+1),0),point(at(j+1),1.17),point(at(j),1.17)];
   const [x,,z]=point(at(j+.5),.59);
   const wall=solid(type,x,z,Math.max(...edge.map(p=>Math.hypot(p[0]-x,p[2]-z))),edge.map(p=>[p[0],p[2]]));
   wall.base=-1.16;wall.top=2.07;
  }
 }
 for(let i=-3;i<3;i++){
  const u=i*4,v=u+4;
  const pt=(a,b)=>servicePoint(r,bay,a,b,0);
  const base=pt(u+2,11.88);
  const points=[pt(u,11.15),pt(v,11.15),pt(v,12.61),pt(u,12.61)];
  const hit=solid(type,base[0],base[2],2.95,points.map(p=>[p[0],p[2]]));
  hit.base=base[1]-1;hit.top=6.7;
 }
}
function serviceGround(m,r,bay,lite){
 const sections=Math.ceil(2*bay.run/(lite?3:1.8));
 let prev;
 for(let i=0;i<=sections;i++){
  const u=lerp(-bay.run,bay.run,i/sections),reach=bayReach(bay,u);
  const frame=r.at(bay.s+u),p=(out,up=0)=>servicePoint(r,bay,u,out,up,frame);
  const edge=Math.min(.65,reach),row=[p(-.13,.045),p(edge,.012),p(reach,.012),p(reach,-.52)];
  if(prev){
   const join=(j,c)=>m.quad(prev[j],prev[j+1],row[j+1],row[j],c);
   const dock=bay.water;
   if(!dock){
    join(0,col(0x455663));join(1,col(0x3c5058));
    const rock=r.frozen||r.id===6?col(0xa0b8be):col(0x736e60);
    const sideWidth=r.summit?3.6:2.2,outer=p(reach+sideWidth);
    const bed=r.landOnly||r.district?terrainHeight(r,outer[0],outer[2]):shorePoint(r,bay.s+u,bay.sign,reach+sideWidth)?.[1];
    outer[1]=Math.min(outer[1]-.4,(bed??-1)-.16);
    row[3]=outer;
    join(2,rock);
   }
   const line=(off,width,y,k)=>{
    const q=prev.point(Math.max(0,prev.reach-off),y);
    const b=prev.point(Math.max(0,prev.reach-off-width),y);
    m.quad(q,b,p(Math.max(0,reach-off-width),y),p(Math.max(0,reach-off),y),k);
   };
   if(dock){
    line(0,1.17,.91,NAVY);
    line(.27,.59,.94,i%4<2?MINT:CHALK);
    for(const width of [0,1.17]){
     const d=Math.max(0,reach-width),a=Math.max(0,prev.reach-width);
     m.quad(prev.point(a,-1.16),p(d,-1.16),p(d,.91),prev.point(a,.91),NAVY);
    }
   }else{
    line(.17,.34,.056,MINT);line(.59,.14,.061,CHALK);
    if(reach>8&&i%3)m.quad(prev.point(.89,.065),p(.89,.065),p(1.15,.065),prev.point(1.15,.065),CHALK);
   }
  }else if(!bay.water){
   const outer=p(reach+2.2);outer[1]-=1.9;row[3]=outer;
  }
  row.point=p;row.reach=reach;prev=row;
 }
}

// A recessed spanner, open jaw at the top and a ring at the bottom.
// Modelling this on the fascia keeps the sign legible in both renderers.
function serviceEmblem(m,p,u,d,h,k){
 const [ink,,,mint,white]=venuePaint;
 const point=(a,b)=>p(u,d+k*a,h+k*b);
 const corners=[[-1.45,-.84],[-.85,-1.43],[.85,-1.43],[1.45,-.84],[1.45,.84],[.85,1.43],[-.85,1.43],[-1.45,.84]];
 for(let i=0;i<8;i++){
  const a=corners[i],b=corners[(i+1)%8],A=point(...a),B=point(...b);
  m.tri(point(0,0),A,B,ink);
  tube(m,A,B,.075*k,.075*k,mint,4);
 }
 const v=(x,y)=>p(u-.042*k,d+k*(x+y)*.707,h+k*(y-x)*.707);
 m.quad(v(-.17,-.72),v(.17,-.72),v(.17,.46),v(-.17,.46),white);
 for(let j=0;j<8;j++){
  const ring=(i,r)=>v(Math.sin(i*PI/4)*r,Math.cos(i*PI/4)*r-.76);
  m.quad(ring(j,.37),ring(j+1,.37),ring(j+1,.14),ring(j,.14),white);
 }
 m.quad(v(-.50,.60),v(-.22,.30),v(.22,.30),v(.50,.60),white);
 for(const sign of [-1,1]){
  m.quad(v(.5*sign,.60),v(.43*sign,1.06),v(.24*sign,1.23),v(.24*sign,.60),white);
 }
}
function serviceMesh(r,bay,lite){
 const m=new Mesh();
 serviceGround(m,r,bay,lite);
 const [ink,teal,green,mint,white,,gold,glass,,dark]=venuePaint;
 const p=(u,d,h)=>servicePoint(r,bay,u,d,h);
 const box=(...a)=>venueBox(m,p,...a),line=(...a)=>venueLine(m,p,...a);
 const wet=bay.water,top=wet?.93:.29;
 // Keep the collision ledge flush with the crane base.
 box(0,11.88,wet?-1.3:-.29,12,.73,top+(wet?1.3:.29),ink);
 box(0,11.9,top-.2,12,.71,.22,wet?white:green);
 for(const j of [-10,0,10]){
  box(j,11.92,top,.43,.49,6.62-top,ink);
  box(j,11.89,top+.62,.47,.53,.45,gold);
  box(j,11.89,top+1.17,.47,.53,.12,white);
  line([j,11.8,3.85],[j,8.45,6.42],.31,teal);
  box(j,6.91,6.44,.38,5.29,.38,teal,true);
  box(j,6.66,6.39,.20,3.43,.1,mint,true);
 }
 // A projecting gantry, with gaps between the rails so the chase camera
 // can follow the roof as it opens back to the landscape.
 for(const side of [1.75,10.8])box(0,side,6.78,10.66,.34,.42,green,true);
 for(const j of [-10,10]){
  box(j,6.54,6.70,.55,5.15,1.14,ink,true);
  box(j,6.54,7.78,.59,5.21,.22,mint);
  for(const d of [2.8,3.72,9.4,10.32]){
   const ft=(x,y)=>p(j-.59,d+x,y);
   m.quad(ft(-.43,6.85),ft(.04,6.85),ft(.43,7.62),ft(-.04,7.62),green);
  }
 }
 serviceEmblem(m,p,-10.68,bayLane,7.8,1.36);
 // First approach sign projects in from the outside of the taper.
 const pos=-bay.run+19,edge=bayReach(bay,pos);
 line([pos,edge-.3,-.82],[pos,edge-.3,5.8],.16,ink);
 line([pos,edge-.3,3.6],[pos,edge-1.85,5.22],.12,teal);
 line([pos,edge-.3,5.27],[pos,edge-3.2,5.27],.14,teal);
 serviceEmblem(m,p,pos-.26,edge-2.9,5.29,1.02);
 for(let j=-2;j<=2;j++){
  const u=j*4;
  box(u,11.91,top+.12,1.19,.63,1.43,teal);
  box(u,11.25,top+.29,.95,.05,.92,glass);
  box(u,11.18,top+1.32,.71,.07,.15,mint);
  if(!lite){
   for(let n=0;n<4;n++)box(u-.60+.41*n,11.17,top+.61,.072,.065,.43,n%2?dark:gold);
   box(u,11.91,top+1.58,1.2,.76,.15,white);
   if(wet)line([u,11.12,-.73],[u,11.12,.62],.35,dark);
  }
 }
 // Recessed crew positions between the cabinets, outside the driving lane.
 for(const u of [-6,6]){
  const d=11.74;
  box(u,d,top,.23,.18,.76,dark);
  box(u,d,top+.76,.31,.24,.73,gold);
  box(u,d,top+.96,.32,.25,.13,white);
  box(u,d,top+1.47,.21,.22,.39,ink);
  box(u,d-.24,top+1.56,.18,.045,.14,mint);
  box(u,d,top+1.81,.27,.28,.16,white);
  line([u+.32,d,top+1.42],[u+.38,d-.18,top+.95],.09,teal);
  line([u-.3,d,top+1.42],[u-.53,d-.25,top+(u<0?1.82:.98)],.1,teal);
 }
 if(!wet){
  serviceArrows(m,(u,d)=>p(u,d,.098));
  for(const d of [2.31,10.45]){
   box(0,d,.028,12,.09,.034,mint);
   for(const j of [-11.4,11.4])box(j,d+(d>6?-.9:.9),.028,.14,.94,.035,mint);
  }
 }
 return m.seal();
}
// Painted arrows on the apron, tide-following markers in the harbour.
function serviceArrows(m,p){
 for(const u of [-24,-20,16,20])for(const side of [-1,1]){
  const d=bayLane+1.87*side;
  m.quad(p(u,d),p(u+.82,d),p(u+2.14,bayLane),p(u+1.32,bayLane),venuePaint[3]);
 }
}
function serviceMotion(mesh,r,g,t,lite,bay){
 const [ink,teal,green,mint,white,,gold]=venuePaint;
 const active=g.repairing?g:g.meet?.racers?.find(a=>a.repairing);
 const n=active?.local,scan=Math.sin(t*(active?5.9:1.7)),up=active?4.76:6.09;
 const a=n?.bay?clamp(n.s-bay.s+scan*1.67,-10.2,10.2):scan*3.2;
 const center=n?.bay?bay.sign*n.side-drivingWidth(n):bayLane;
 // Reuse each longitudinal sample across crossbeam, rollers and sparks.
 const frames=new Map();
 const p=(u,d,h)=>{
  if(!frames.has(u))frames.set(u,r.at(bay.s+u));
  return servicePoint(r,bay,u,d,h,frames.get(u));
 };
 if(bay.water)serviceArrows(mesh,(u,d)=>{
  const v=p(u,d,0);
  v[1]=waterHeight(v[0],v[2],t,r.id)+.17;
  return v;
 });
 venueBox(mesh,p,a,6.31,up,.31,3.76,.25,ink,true);
 venueBox(mesh,p,a,6.31,up-.08,.22,3.43,.10,active?gold:mint,true);
 for(const sign of [-1,1]){
  const d=bayLane+sign*3.38;
  venueLine(mesh,p,[a,d,up],[a,d,6.81],.089,ink);
  venueBox(mesh,p,a,d,up-.33,.36,.28,.47,active?gold:teal);
  if(active){
   const tip=clamp(center+sign*(active.model?.halfWidth??1.6),.7,10.84);
   const h=bay.water&&n?.bay?active.b.y+.63:.91;
   venueLine(mesh,p,[a,d,up-.22],[a,tip,h+.37],.11,green);
   venueLine(mesh,p,[a,tip,h+.37],[a,tip,h],.17,white);
   const sparks=lite?2:5;
   for(let i=0;i<sparks;i++){
    const v=mod(t*3.8+i/sparks,1),x=a+v*Math.cos(i*7.3),y=h+1.38*v-1.82*v*v;
    mesh.tri(p(x,tip+v*sign,y),p(x+.072,tip+v*sign,y+.13),p(x-.08,tip+v*sign,y+.22),i%2?gold:white);
   }
  }
 }
 for(const i of [-1,0,1])venueBox(mesh,p,-10.05,3+i*0.77,7.94,.18,.19,.28,active?gold:Math.sin(6*t-2*i)>-.35?mint:green);
}
