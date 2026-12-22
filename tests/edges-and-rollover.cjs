const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const sources=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'];
const e=new Function('TideData',sources.map(read).join('\n')+'\nreturn {courses,FORMATS,makeMeet,tickMeet,flyway,ridgeSurface,drivingWidth,refreshSurface,vehicleContact,traffic,wrap,guardrailContact,guardrailMeshes,railScreensArc,supportDepth,caveContact,tunnelRows,RaceFilmWriter,RaceFilmReader}')(catalog());

const radians=d=>d*Math.PI/180;
const exhibition={...e.FORMATS.find(f=>f.freeRoam),grid:1};
function onFlyway(a,sign,sideSpeed=0){
 const r=a.r,f=e.flyway,s=f.landing+39,q=r.at(s),d=q.w*f.lane+sign*(f.half-.7),x=q.x-q.fz*d,z=q.z+q.fx*d,b=a.b;
 Object.assign(b,{x,z,y:e.ridgeSurface(x,z).h+f.deck+.40,yaw:q.yaw,travel:q.yaw,highLane:2,vx:q.fx*12-q.fz*sign*sideSpeed,vz:q.fz*12+q.fx*sign*sideSpeed,speed:Math.hypot(12,sideSpeed),supportHeight:null});
 a.progress=a.safe=s;e.refreshSurface(a);Object.assign(a.prev,b);
 b.supportHeight=b.floor+.40;return q;
}
function dropFromDeck(sign,rammed){
 const m=e.makeMeet(e.courses[8],1,{...exhibition,grid:2},0,[{vehicle:3}]),[a,d]=m.racers;
 const q=onFlyway(a,sign,rammed?0:11),b=a.b;
 if(rammed){
  const rx=-q.fz*sign,rz=q.fx*sign,offset=3.45;
  Object.assign(d.b,{x:b.x-rx*offset,z:b.z-rz*offset,y:b.y,yaw:Math.atan2(rx,-rz),vx:b.vx+rx*32,vz:b.vz+rz*32,speed:34,land:1,flight:false});
  assert.ok(e.vehicleContact(a,d));e.traffic(m);assert.ok(b.vx*rx+b.vz*rz>10);assert.ok(a.hitSpot);
 }
 m.racers=[a];let air=0,landed=false,maxRoll=0,prev=b.roll,peakHeight=0;
 for(let i=0;i<530;i++){
  e.tickMeet(m,{});if(b.flight){air++;peakHeight=Math.max(peakHeight,b.y-e.ridgeSurface(b.x,b.z).h);}
  if(air&&!b.flight)landed=true;
  const rotation=e.wrap(b.roll-prev);assert.ok(Math.abs(rotation)<.15);prev=b.roll;maxRoll=Math.max(maxRoll,Math.abs(b.roll));
 }
 assert.ok(air>85&&landed&&peakHeight>6);assert.ok(maxRoll>2.1);assert.equal(b.highLane,0);assert.equal(a.penalty,0);
}
function openEdges(){
 const r=e.courses[8],m=e.makeMeet(r,1,exhibition),a=m.racers[0],q=r.at(100),w=e.drivingWidth(q);
 for(const sign of [-1,1]){
  const rx=-q.fz*sign,rz=q.fx*sign,x=q.x+rx*(w-2),z=q.z+rz*(w-2);
  const b=a.b;Object.assign(b,{x,z,y:e.ridgeSurface(x,z).h+.40,yaw:Math.atan2(rx,-rz),vx:rx*23,vz:rz*23,speed:23,flight:false,supportHeight:null});
  a.progress=100;for(let i=0;i<90;i++)e.tickMeet(m,{gas:.6});
  assert.ok((b.x-q.x)*rx+(b.z-q.z)*rz>w+10);
 }
}
function guardrails(){
 const r=e.courses[3],m=e.makeMeet(r,1,exhibition),a=m.racers[0],b=a.b;
 const rail=r.world.rails.find(o=>o.base>8&&Math.abs(o.a[1]-o.b[1])<.05);assert.ok(rail);
 const t=.52,px=rail.a[0]+t*rail.dx,pz=rail.a[2]+t*rail.dz,base=rail.a[1]*(1-t)+rail.b[1]*t;
 const len=1/Math.sqrt(rail.invLength2),rx=-rail.dz/len,rz=rail.dx/len;
 for(const sign of [-1,1]){
  Object.assign(b,{x:px+rx*sign*.81,z:pz+rz*sign*.81,y:base+.4,yaw:Math.atan2(rail.dx,-rail.dz),roll:0});
  const hit=e.guardrailContact(a,rail);assert.ok(hit);assert.ok((hit.nx*rx+hit.nz*rz)*sign>.85);
  b.y+=3;assert.equal(e.guardrailContact(a,rail),null);b.y=base-3;assert.equal(e.guardrailContact(a,rail),null);
 }
 const source={x:px-rx*3,z:pz-rz*3,y:base-.10},target={x:px+rx*3,z:pz+rz*3,y:base-.10};
 assert.ok(e.railScreensArc(rail,source,target));source.y+=2;target.y+=2;assert.equal(e.railScreensArc(rail,source,target),false);
 assert.ok(e.guardrailMeshes(r.world.rails).every(mesh=>mesh.data.length));
 // Only the two spans over the ravine have railings. The remaining
 // mountain shoulders must stay open to free driving.
 const alpine=e.courses[8].world.rails;
 assert.ok(alpine.length>0);
 for(const o of alpine)assert.ok(Math.abs(o.z+938)<91&&Math.min(Math.abs(o.x-648),Math.abs(o.x-1157))<34);
 for(const x of [648,1157])for(const sign of [-1,1]){
  assert.ok(alpine.some(o=>Math.abs(o.z+938)<5&&(o.x-x)*sign>6&&(o.x-x)*sign<18));
 }
}
function waterLanding(){
 const m=e.makeMeet(e.courses[0],0,exhibition),a=m.racers[0],b=a.b;Object.assign(b,{y:12,flight:true,roll:1.5,rollRate:4.2,tumbling:true});
 let air=0,maxRoll=0;
 for(let i=0;i<120*9;i++){e.tickMeet(m,{});if(b.flight)air++;maxRoll=Math.max(maxRoll,Math.abs(b.roll));}
 assert.ok(air>140&&maxRoll>radians(170));assert.ok(a.landWet&&a.landStrength>.9);assert.equal(b.flight,false);assert.ok(!b.tumbling&&Math.abs(b.roll)<.21);
}
function playback(){
 const m=e.makeMeet(e.courses[0],0,exhibition),a=m.racers[0];a.b.roll=radians(174);
 const w=new e.RaceFilmWriter(m);m.time=.1;a.b.roll=radians(-174);const tape=w.finish(m),play=new e.RaceFilmReader(tape);
 assert.ok(Math.cos(play.at(.05,true,true).racers[0].b.roll)<-.998);
}
function rightingOnRoad(){
 const m=e.makeMeet(e.courses[8],3,exhibition),a=m.racers[0],b=a.b,road=a.r.at(30);
 Object.assign(b,{x:road.x,z:road.z,yaw:road.yaw,roll:Math.PI-.02,tumbling:true});
 a.progress=30;e.refreshSurface(a);b.y=b.floor+e.supportDepth(a,b.roll);b.supportHeight=b.floor+.4;
 for(let i=0;i<120;i++)e.tickMeet(m,{});
 assert.ok(Math.cos(b.roll)<-.75);
 for(let i=0;i<120*6;i++)e.tickMeet(m,{gas:.8});
 assert.ok(!b.tumbling&&Math.cos(b.roll)>.95&&b.speed>6);
}
function tunnelClearance(){
 const m=e.makeMeet(e.courses[9],1,exhibition),a=m.racers[0],b=a.b,q=a.r.at(428);
 const n={...q,side:0};Object.assign(b,{x:q.x,z:q.z,y:q.h+6.6,yaw:q.yaw,roll:0,flight:true,vy:4});
 e.caveContact(a,n);assert.equal(b.vy,4);
 const [start,end]=a.r.caves[0],sections=e.tunnelRows(a.r,start,end),pos=(n.s-start)/(end-start)*(sections.length-1);
 const ceilingAt=row=>{const left=row[3],right=row[4];return left.y+(right.y-left.y)*(-left.d)/(right.d-left.d);};
 const i=Math.floor(pos),ceiling=ceilingAt(sections[i])*(i+1-pos)+ceilingAt(sections[i+1])*(pos-i);
 b.y=ceiling-.40;b.vy=6;e.caveContact(a,n);assert.ok(b.vy<0&&b.y<ceiling-1);
 b.y=ceiling+3;b.vy=3;e.caveContact(a,n);assert.equal(b.vy,3);
}

rightingOnRoad();tunnelClearance();openEdges();for(const sign of [-1,1])for(const ram of [false,true])dropFromDeck(sign,ram);guardrails();waterLanding();playback();
console.log('Open shoulders, falls and side impacts on both deck edges, guardrail clearance, water landings and rollover playback passed.');
