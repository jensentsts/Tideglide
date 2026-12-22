const assert=require('node:assert/strict');
const {manifest,catalog,read}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+
 '\nreturn {VEHICLES,FORMATS,courses,makeMeet,bowWaveSheet,pressureLift,waterHeight,contactSpray}')(catalog());
const base=e.makeMeet(e.courses[0],0,e.FORMATS[2]).racers[0].b;
const boat={...base,x:0,z:0,yaw:0,speed:33,slip:0,jet:0,contact:1,land:0,flight:false};
function strokes(model,b=boat,t=5.16,displaced=true){
 const out=[];
 e.bowWaveSheet(b,model,t,0,32,(...v)=>out.push(v),displaced);
 for(const q of out){
  assert.equal(q.length,4);
  assert.deepEqual(q.map(p=>p.slice(6)),[[-1,-1],[1,-1],[1,1],[-1,1]]);
  for(const [x,y,z,ink,seed,kind] of q){
   assert.ok(ink>0&&Number.isFinite(seed)&&kind===5);
   const surface=e.waterHeight(x,z,t,0)+(displaced?e.pressureLift(b,model,x,z):0);
   assert.ok(y>=surface&&y<surface+.05,'foam must meet the local waterline');
   assert.ok(Math.hypot(x-q[0][0],z-q[0][2])<1.4,'no tall or connected fan');
  }
 }
 return out;
}
for(const model of e.VEHICLES){
 for(const c of [{contact:0},{flight:true},{speed:0},{land:1}])assert.deepEqual(strokes(model,{...boat,...c}),[]);
 const wet=strokes(model),coarse=strokes(model,boat,5.16,false);
 assert.ok(wet.length>0&&wet.length===coarse.length);
 assert.deepEqual(strokes(model),wet);
 const drift=strokes(model,{...boat,slip:.5,slide:1});
 const weight=sign=>drift.reduce((n,q)=>n+(q[0][0]*sign>0?q[0][3]:0),0);
 assert.ok(weight(-1)>weight(1)*1.5);
 const seeds=new Set(wet.map(q=>q[0][4]));
 assert.equal(seeds.size,wet.length);
 const moving=strokes(model,boat,5.16+1/60);
 assert.ok(moving.filter(q=>seeds.has(q[0][4])).length>wet.length*.6);
 assert.ok(strokes(model,boat,5.80).every(q=>!seeds.has(q[0][4])));
}
const touchdown={t:2,x:0,z:0,yaw:.32,power:1,wet:true},burst=[];
e.contactSpray({r:e.courses[0],touchdown},2.23,(...q)=>burst.push(q),false);
assert.ok(burst.some(q=>q.some(([x,y,z])=>y-e.waterHeight(x,z,2.23,0)>.65)));
assert.ok(burst.every(q=>q.every(p=>Math.abs(p[6])===1&&Math.abs(p[7])===1)));
console.log('Bow pressure, independent foam, flight, slip, time continuity and landing spray passed for',e.VEHICLES.length,'vehicles.');
