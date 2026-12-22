const {catalog,manifest,read}=require('../server/assets.cjs');
const assert = require('node:assert/strict');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+
 ';return {courses,FORMATS,makeMeet,freshTrial,hullMotion,refreshSurface,STEP,VEHICLES,hydrostatics,waterline,hullVolume,pressureLift,contactLoad,waterSupport,volumeContact,pairImpulse,dot3,add,sub,mul,cross};')(catalog());
function plane(vehicle,deg=0,speed=0,kind='asphalt'){
 const slope=Math.tan(deg*Math.PI/180),base={...e.courses[0].at(0),x:0,z:0,fx:0,fz:-1,bank:0,grade:slope,h:90,kind,w:500,dist:0,side:0,yaw:0,s:0,line:'main'};
 const locate=(x,z)=>({...base,x,z,h:90-z*slope});
 const track={...e.courses[0],world:null,at:()=>base,locate,rejoin:locate};
 const g=e.freshTrial(track,0,vehicle),b=g.b;
 Object.assign(b,{speed,vx:0,vz:-speed,vy:speed*slope,y:90.4});
 g.mechanisms=false;g.energy=1;e.refreshSurface(g);return g;
}
function run(g,n,input={},boost=0){
 for(let j=0;j<n;j++){
  Object.assign(g.prev,g.b);g.t+=e.STEP;g.seaTime=g.t;
  e.hullMotion(g,input,e.STEP,boost);
 }
 return g.b;
}
// Flat, constant-grade and cliff rigs exercise the actual fixed-step
// controls without letting a bot, checkpoint or assistance mask a fault.
for(const id of e.VEHICLES.keys()){
 const flat=plane(id),up=plane(id,20);
 run(flat,120,{gas:1});run(up,120,{gas:1});
 assert.ok(flat.b.speed>up.b.speed&&up.b.speed>4);
 for(const grade of [60,65,70]){
  const g=plane(id,grade),b=run(g,240,{gas:1});
  assert.ok(b.z>.5&&b.vz>.5&&b.y<90,id+' failed to slide on '+grade+' degrees');
  assert.ok([b.pitch,b.roll,b.ax,b.ay,b.az,b.jerkX,b.jerkY,b.jerkZ].every(Number.isFinite));
  const load=e.contactLoad(b,g.model);
  assert.ok(Math.abs(load.normal-9.81*Math.cos(grade*Math.PI/180))<1e-10);
 }
 const launch=plane(id);
 run(launch,1,{gas:1});
 assert.ok(launch.b.axleJerk>0&&launch.b.axleJerk<=420);
 const air=(steer)=>{
  const g=plane(id,0,24),b=g.b;
  Object.assign(b,{flight:true,y:125,vy:3,pitchRate:.49,omega:.19,rollRate:-.36});
  run(g,120,{gas:1,steer});
  assert.ok(Math.abs(b.y-(125+3-9.81/2))<1e-7);
  assert.ok(Math.abs(b.vy+6.81)<1e-7&&Math.abs(b.ay+9.81)<1e-7);
  assert.ok(b.pitch>.28&&b.roll<-.23&&b.omega>.1);
  return [b.x,b.z,b.vz,b.yaw,b.roll,b.pitch];
 };
 assert.deepEqual(air(-1),air(1));
 const drop=plane(id,0,20);
 run(drop,1);
 const locate=drop.r.locate;
 drop.r.locate=drop.r.rejoin=(x,z)=>({...locate(x,z),h:77});
 const start=drop.b.y;
 run(drop,60);
 assert.ok(drop.b.flight&&Math.abs(drop.b.y-start+9.81*.125)<.001);
 run(drop,160);assert.ok(!drop.b.flight&&Math.abs(drop.b.y-77.4)<.02);
 const vol=e.hullVolume(id,e.waterline(id));
 assert.ok(Math.abs(vol-e.hydrostatics[id].restVolume)<.00001);
 const boat=plane(id),b=boat.b;b.land=0;
 assert.equal(e.pressureLift(b,boat.model,1,0),0);
 b.speed=34;
 const p=boat.model.width*1.55;
 assert.ok(e.pressureLift(b,boat.model,p,0)>.05&&e.pressureLift(b,boat.model,0,0)<0);
 b.slip=.43;assert.ok(e.pressureLift(b,boat.model,-p,0)>e.pressureLift(b,boat.model,p,0));
 b.flight=true;assert.equal(e.pressureLift(b,boat.model,p,0),0);
 const idle=e.waterline(id,34);
 assert.ok(Math.abs(e.waterSupport(boat,idle,0)-1)<1e-5&&e.waterSupport(boat,idle+.10,0)>1);
}
// Two tumbling cars strike at different heights. Check both conserved
// momenta about a fixed world origin, including the spin of each body.
const a=plane(3),d=plane(4);
Object.assign(a.b,{x:-1,y:92,z:.4,vx:8,vy:-5,vz:2,flight:true,roll:.5,pitch:.25,omega:.21});
Object.assign(d.b,{x:1.1,y:91.6,z:0,vx:-6,vy:3,vz:-1,flight:true,roll:-.21,pitch:-.22,rollRate:.54});
const hit=e.volumeContact(a,d);
assert.ok(hit&&hit.overlap>0);
function balance(){
 let linear=[0,0,0],angular=[0,0,0],energy=0;
 for(const body of [hit.one,hit.two]){
  const {b,axes,centre,spin,inv}=body;
  const v=[b.vx,b.vy,b.vz],p=e.mul(v,1/inv);
  linear=e.add(linear,p);angular=e.add(angular,e.cross(centre,p));energy+=.5*e.dot3(p,v);
  const w=[b.pitchRate,-b.omega,b.rollRate];
  for(let i=0;i<3;i++){
   angular=e.add(angular,e.mul(axes[i],w[i]/spin[i]));
   energy+=.5*w[i]**2/spin[i];
  }
 }
 return {linear,angular,energy};
}
const before=balance();
assert.ok(e.pairImpulse(hit)>0);
const after=balance();
for(const key of ['linear','angular'])assert.ok(Math.hypot(...e.sub(before[key],after[key]))<1e-7);
assert.ok(after.energy<before.energy);
d.b.y+=12;assert.equal(e.volumeContact(a,d),null);
console.log('Six chassis passed grades, angular momentum, free fall and hull displacement.');
