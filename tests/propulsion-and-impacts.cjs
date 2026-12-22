const assert = require('node:assert/strict');
const {catalog, manifest, read} = require('../server/assets.cjs');
const source = [...manifest.engine, 'src/render/propeller.js', 'src/render/coachwork.js', 'src/render/racing-parts.js', 'src/render/wheel-wells.js', 'src/render/vehicles.js','src/render/software.js'].map(read).join('\n');
const e = new Function('TideData', source + '\nreturn {STEP,VEHICLES,courses,FORMATS,makeMeet,tickMeet,traffic,vehicleContact,solveContact,yawInverse,freshTrial,advance,seaAt,waterline,hydrostatics,vehicleMesh,drawVehicleParts,IDENTITY,Mesh,solidFaces};')(catalog());
const close = (a,b,tolerance=1e-8) => assert.ok(Math.abs(a-b)<tolerance, a+' / '+b);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1];
const speedAlong = b => b.vx*Math.sin(b.yaw)-b.vz*Math.cos(b.yaw);
const momentum = (b,m) => [m*b.vx,m*b.vz];
const kinetic = (b,m,I) => .5*(m*(b.vx**2+b.vz**2)+I*b.omega**2);
const angular = (b,m,I) => m*(b.x*b.vz-b.z*b.vx)+I*b.omega;
function controls(){
 const body=read('client/input.js').split('function control(){')[1];
 const drive=new Function('held','touchMap','padBrake','padGas','options',
  'const padSlide=false,padBoost=false,padAxis=0,steerPriority=0;'+body.slice(0,body.lastIndexOf('}')));
 for(const [keys,touch,lt,rt] of [[['KeyS'],[],0,0],[['ArrowDown'],[],0,0],[[],['brake'],0,0],[[],[],.9,0]]){
  const c=drive(new Set(keys),new Map(touch.map((v,i)=>[i,v])),lt,rt,{auto:true});
  assert.ok(c.brake>=.9&&c.reverse>=.9);assert.equal(c.gas,0);
 }
 const pedals=drive(new Set(['KeyW','KeyS']),new Map(),0,0,{auto:false});assert.equal(pedals.reverse,0);assert.equal(pedals.brake,1);
}
function transmission(){
 for(const vehicle of [0,1,2,3,4,5])for(const track of [0,8]){
  const r=e.courses[track],pilot=e.freshTrial(r,0,vehicle),b=pilot.b;
  const hold=(a,cmd,t)=>{for(let n=0;n<Math.round(t/e.STEP);n++)e.advance(a,cmd);};
  hold(pilot,{gas:1},.95);assert.ok(speedAlong(b)>5);
  e.advance(pilot,{brake:1,reverse:1});assert.equal(b.reverse,false);
  hold(pilot,{brake:1,reverse:1,boost:true},1.75);
  assert.ok(b.reverse&&speedAlong(b)<-2,'reverse after braking');assert.equal(pilot.boosting,false);
  const yaw=b.yaw;hold(pilot,{reverse:1,brake:1,steer:1},.18);
  assert.ok(Math.sin(b.yaw-yaw)<-.02,'steer reverses with the wheels or rudder');
  hold(pilot,{gas:1},1.5);assert.ok(!b.reverse&&speedAlong(b)>1);
  const trials=[0,1,2].map(()=>e.freshTrial(r,0,vehicle));
  for(const a of trials){a.b.driveBlend=.5;a.b.throttle=1;a.energy=1;}
  hold(trials[0],{},.18);hold(trials[1],{gas:1},.18);hold(trials[2],{gas:1,boost:true},.18);
  close(trials[0].b.speed,trials[1].b.speed);assert.ok(trials[2].b.speed>trials[1].b.speed+1);
  assert.notEqual(trials[1].b.driveBlend,trials[1].b.driveTarget);
  hold(trials[1],{gas:1},1.38);assert.equal(trials[1].b.driveBlend,trials[1].b.driveTarget);assert.ok(trials[1].b.speed>5);
  assert.equal(trials[1].b.driveTarget,track===8?1:0);
 }
}
function immersion(){
 for(const [id,model] of e.VEHICLES.entries()){
  const a=e.freshTrial(e.courses[0],2,id),b=a.b,water=e.seaAt(b.x,b.z,2,a.r.id);
  close(water.h-b.y,e.waterline(id));close(e.hydrostatics[id].restVolume,1.4*model.mass);
  assert.ok(e.waterline(id)>e.waterline(id,36));
  const mesh=e.vehicleMesh(id,true);
  function pose(wet){
   const pieces=[];e.drawVehicleParts(mesh,{m:e.IDENTITY,o:[0,0,0]},{...b,driveBlend:wet?0:1,land:wet?0:1,propSpin:.87,flight:true},true,(part,tr,first)=>{
    let low=Infinity,high=-Infinity;
    for(let i=0;i<part.data.length;i+=9){const y=tr.o[1]+part.data[i]*tr.m[1]+part.data[i+1]*tr.m[4]+part.data[i+2]*tr.m[7];low=Math.min(low,y);high=Math.max(high,y);}
    pieces.push({first,low,high});
   });return pieces;
  }
  const wet=pose(true),dry=pose(false),h=e.waterline(id);
  assert.ok(wet[0].low<h&&wet[0].high>h+.6,'hull crosses water');
  const rotor=p=>p.find(v=>v.first===mesh.prop.split);
  assert.ok(rotor(wet).high<h+.10&&rotor(dry).low>rotor(wet).low+.45,'screw deploys into water');
  for(const tire of mesh.wheels){const w=wet.find(v=>v.first===tire.first),d=dry.find(v=>v.first===tire.first);
   assert.ok(w.low>d.low+.02);if(id===1||id===3)assert.ok(w.low<h&&w.high>h,'exposed tire is partly submerged');}
 }
}
function softwareWaterline(){
 const mat={m:e.IDENTITY,o:[0,0,0]},v={eye:[0,0,0],rt:[1,0,0],u:[0,1,0],f:[0,0,1],w:256,h:160,tx:1,ty:1},sky=[[0,0,0],[.5,.6,.7],[1,1,1]],white=[1,1,1];
 const project=(points,water)=>{const mesh=new e.Mesh();mesh.tri(...points,white);mesh.seal();const faces=[];e.solidFaces(faces,mesh,mat,1,false,v,sky,[0,1,0],true,water);return faces;};
 const plane={x:0,z:0,h:0,dx:0,dz:0};
 assert.equal(project([[-1,-1,3],[1,-1,3],[.5,-.3,3]],plane).length,0);
 const face=project([[-1,-1,3],[1,1,3],[-1,1,3]],plane)[0];assert.ok(face&&face[1].length===4);
 assert.ok(face[1].every(p=>p[1]<=80.00001));assert.equal(face[1].filter(p=>Math.abs(p[1]-80)<.00001).length,2);
 const dry=project([[-1,-1,3],[1,1,3],[-1,1,3]],null)[0];assert.ok(dry[1].some(p=>p[1]>80));
}
function impulses(){
 // Impulse and angular momentum at a single eccentric contact, before penetration correction.
 for(const modelA of e.VEHICLES)for(const modelB of e.VEHICLES)for(const f of [.075,.18,.38]){
  const a={x:1,z:0,vx:-12,vz:7,omega:.28},b={x:-1,z:.15,vx:3,vz:-2,omega:-.19};
  const m=modelA.mass,n=modelB.mass,I=1/e.yawInverse(modelA),K=1/e.yawInverse(modelB);
  const energy=kinetic(a,m,I)+kinetic(b,n,K),L=angular(a,m,I)+angular(b,n,K),pa=momentum(a,m),pb=momentum(b,n);
  const hit=e.solveContact(a,b,{x:0,z:.73,nx:1,nz:0},1/m,1/n,1/I,1/K,.30,f);
  assert.ok(hit.normal>0&&Math.abs(hit.tangent)<=f*hit.normal+1e-9);
  const afterA=momentum(a,m),afterB=momentum(b,n);
  for(let j=0;j<2;j++)close(afterA[j]-pa[j],pb[j]-afterB[j]);
  close(afterA[0]-pa[0],hit.normal);close(afterA[1]-pa[1],hit.tangent);
  close(angular(a,m,I)+angular(b,n,K),L);assert.ok(kinetic(a,m,I)+kinetic(b,n,K)<=energy+1e-8);
  assert.ok(Math.abs(a.omega-.28)>.1||Math.abs(b.omega+.19)>.1);
 }
 const car={x:0,z:0,vx:-15,vz:2,omega:0};
 const wall={x:-1,z:0,nx:1,nz:0};e.solveContact(car,null,wall,1,0,1,0,.2,0);close(car.vx,3);
 const again=e.solveContact(car,null,wall,1,0,1,0,.2,.38);assert.equal(again.normal,0);
 const float={x:0,z:0,vx:0,vz:0},h={x:0,z:0,nx:1,nz:0};car.vx=-20;car.z=car.vz=0;
 e.solveContact(car,float,h,1,1/.64,1,0,.14,.18);close(car.vx+.64*float.vx,-20);assert.ok(float.vx<0);
 for(const track of [0,8])for(const shield of [false,true])for(const boost of [false,true]){
  const m=e.makeMeet(e.courses[track],3,e.FORMATS[0]),[a,b]=m.racers;m.racers=[a,b];m.time=2;
  for(const [r,x,z,v] of [[a,.65,4.7,34],[b,0,0,17]])Object.assign(r.b,{x,z,y:0,yaw:0,vx:0,vz:-v,speed:v,omega:0,land:track===8?1:0});
  a.boosting=boost;b.shield=shield?4:0;const p=a.b.vz*a.model.mass+b.b.vz*b.model.mass;
  e.traffic(m);close(a.b.vz*a.model.mass+b.b.vz*b.model.mass,p);
  close(a.b.vx*a.model.mass+b.b.vx*b.model.mass,0);
  assert.ok(a.b.vz>-34&&b.b.vz<-17);assert.ok(a.hitSpot&&b.hitSpot);
  close(dot([a.hitSpot.nx,a.hitSpot.nz],[b.hitSpot.nx,b.hitSpot.nz]),-1);
  assert.equal(a.hitSpot.wet,track===0);if(track===0)assert.ok(a.spray.length&&b.spray.length);
  if(shield&&boost)assert.equal(b.shield,0);
 }
 const m=e.makeMeet(e.courses[8],3,e.FORMATS[0]),[high,low]=m.racers;m.racers=[high,low];
 Object.assign(low.b,{x:0,z:0,y:4,vx:0,vz:0,vy:0,land:1,flight:false});Object.assign(high.b,{x:0,z:0,y:5.30,vx:0,vz:0,vy:-9,land:0,flight:true});
 const p=high.model.mass*high.b.vy,groundHeight=low.b.y;e.traffic(m);
 close(high.model.mass*high.b.vy+low.model.mass*low.b.vy,p);close(low.b.y,groundHeight);
 assert.ok(high.b.vy>low.b.vy&&low.b.vy<0&&high.hitSpot&&!high.hitSpot.wet);
 high.b.y=low.b.y+6;assert.equal(e.vehicleContact(high,low),null);
}
controls();transmission();immersion();softwareWaterline();impulses();
console.log('Reverse, split propulsion, six hydrostatic waterlines and 108 eccentric impulse pairs passed.');
