const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+
 '\nreturn {packPassingWaves,passingWaves,VEHICLES,waterHeight,seaAt,courses};')(catalog());
const pos=new Float32Array(20),travel=new Float32Array(20),eye=[0,3,10];
const boat=(x=0)=>({pose:{x,z:0,vx:0,vz:-30,speed:30,land:0,flight:false,yaw:0}});
const first=boat(),car={model:e.VEHICLES[0],seaPose:first.pose},rider={r:e.courses[0],meet:{racers:[car]}};
assert.equal(e.packPassingWaves([first],eye,pos,travel),1);
const age=.44,aft=age/travel[2]+1.8,width=.46+.25*age;
const crest=1.16+(2.45+4.9*pos[2])*age*(1-.073*age);
const height=x=>e.passingWaves(rider,x,aft);
assert.ok(height(crest)>.10&&height(crest+1.42*width)<-.03);
assert.equal(height(crest),height(-crest));
assert.ok(Math.abs(height(crest+6*width))<1e-6);
for(const change of [{flight:true},{land:1},{speed:2},{x:133}]){
 const other=boat();
 Object.assign(other.pose,change);
 car.seaPose=other.pose;
 assert.equal(height(crest),0);
 assert.equal(e.packPassingWaves([other],eye,pos,travel),0);
}
assert.equal(e.packPassingWaves([44,3,6,7,4,2,41,12].map(boat),eye,pos,travel),5);
assert.deepEqual([0,4,8,12,16].map(i=>pos[i]).sort((a,b)=>a-b),[2,3,4,6,7]);
const eps=.001;
for(const r of e.courses){
 if(r.landOnly)continue;
 for(let t=0;t<12;t+=.25){
  const {x,z}=r.at(16*t),w=e.seaAt(x,z,t,r.id);
  const diff=(dx,dz)=> (e.waterHeight(x+dx,z+dz,t,r.id)-e.waterHeight(x-dx,z-dz,t,r.id))/(2*eps);
  assert.ok(Math.abs(w.dx-diff(eps,0))<1e-5&&Math.abs(w.dz-diff(0,eps))<1e-5);
 }
}
console.log('Moving crest, following trough, visibility cutoff and dynamic water normals checked.');
