const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const data=catalog();
const src=[...manifest.engine,...manifest.render,'client/replay/recording.js','client/replay/playback.js'].map(read).join('\n');
const api=new Function('TideData',src+'\nreturn {VEHICLES,wheelLayouts,courses,vehicleMesh,raceKit,renderSlot,drawVehicleParts,makeMeet,FORMATS,tickMeet,RaceFilmWriter,RaceFilmReader};');
const kit={paint:'storm',wing:'swan',rim:'blade',jet:'pulse'};
const e=api(data),stock=e.raceKit();
assert.deepEqual(e.raceKit({paint:['storm'],wing:'toString',rim:'__proto__',jet:null}),stock);
assert.equal(new Set(e.VEHICLES.map(v=>v.key)).size,e.VEHICLES.length);
for(const [id,v] of e.VEHICLES.entries()){
 const snapshot=JSON.stringify(v);
 for(const lite of [true,false]){
  const parts=e.vehicleMesh(id,lite,kit),factory=e.vehicleMesh(id,lite);
  assert.ok(parts.data.every(Number.isFinite)&&factory.data.every(Number.isFinite));
  assert.equal(parts.wheels.length,e.wheelLayouts[id].length);
  assert.ok(factory.data.some((v,i)=>v!==parts.data[i]));
  const wingAt=(brake,jet)=>{
   let matrix;
   e.drawVehicleParts(parts,{m:[1,0,0,0,1,0,0,0,1],o:[0,0,0]},{brake,jet,steer:0,spin:0,land:1},true,(m,t)=>{
    if(m===parts.wing.mesh)matrix=t.m;
    assert.ok(t.m.every(Number.isFinite)&&t.o.every(Number.isFinite));
   });
   assert.ok(matrix);return matrix;
  };
  assert.notDeepEqual(wingAt(1,0),wingAt(0,1));
 }
 assert.equal(JSON.stringify(v),snapshot,'bodywork must not upgrade the motor');
}
const fleet=Object.assign(Array(e.VEHICLES.length+1),{owner:1});
assert.equal(e.renderSlot(fleet,1,0),e.VEHICLES.length);
assert.equal(e.renderSlot(fleet,1,2),1);
assert.equal(e.renderSlot(fleet,2,0),2);
const m=e.makeMeet(e.courses[0],1,e.FORMATS[0]);m.kit={...kit};
const rec=new e.RaceFilmWriter(m);rec.capture(m,true);m.kit.rim='disc';
for(let i=0;i<20;i++)e.tickMeet(m,{gas:1});
rec.capture(m,true);const tape=rec.finish(m);
assert.deepEqual(new e.RaceFilmReader(tape).at(.07,true).kit,kit);
delete tape.kit;assert.equal(new e.RaceFilmReader(tape).at(.07,true).kit,undefined);
data.vehicles.push({...data.vehicles[1],key:'guest',number:'91',name:'试验车'});
const next=api(data),added=next.vehicleMesh(next.VEHICLES.length-1,false,kit);
assert.ok(added.data.every(Number.isFinite));assert.equal(added.wheels.length,4);
console.log('Race builds, brake/jet wing positions, film ownership and an appended chassis edition passed.');
