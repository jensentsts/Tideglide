const assert = require('node:assert/strict');
const {manifest, read, catalog} = require('../server/assets.cjs');
const files = [...manifest.engine, 'src/render/propeller.js', 'src/render/coachwork.js', 'src/render/racing-parts.js', 'src/render/wheel-wells.js', 'src/render/vehicles.js', 'src/render/jet-effects.js', 'src/render/water-effects.js'];
const names = 'courses,FORMATS,VEHICLES,makeMeet,tickMeet,readContest,tacticalItem,bowFlow,bowSection,bowWaveSheet,thrustPlumes,thrustSurface,exhaustTracers,exhaustPort,transformBoat,wakeSample';
const e = new Function('TideData', files.map(read).join('\n') + '\nreturn {' + names + '};')(catalog());

function combat() {
 const race=e.makeMeet(e.courses[0],1,{...e.FORMATS[0],grid:2},9,[{driver:'polaris'}],'volta');
 const [a,other]=race.racers;
 a.local={...a.r.at(0),fx:0,fz:-1,w:12,side:0};
 Object.assign(a.b,{x:0,z:0,y:1,yaw:0,vx:0,vz:-28,speed:28});
 function situation(along,speed,side=0) {
  Object.assign(other.b,{x:side,z:-along,y:1,yaw:0,vx:0,vz:-speed,speed});
  return e.readContest(a,race);
 }
 function use(item) {
  a.item=item;
  return e.tacticalItem(a,e.readContest(a,race),true,true,true);
 }
 assert.equal(situation(14,18).intent,'pass');
 assert.equal(use('flash'),true);
 assert.equal(use('snare'),false);
 assert.equal(use('pulse'),false);
 other.shield=1;assert.equal(use('flash'),false);other.shield=0;
 assert.equal(situation(-18,38).intent,'defend');
 assert.equal(use('smoke'),true);
 assert.equal(use('shield'),true);
 situation(-21,29);
 assert.equal(use('snare'),true);
 situation(-9,27);
 assert.equal(use('pulse'),true);
 situation(-2,35);assert.equal(use('snare'),false);
 situation(-21,29,10);assert.equal(use('smoke'),false);
 situation(80,25);assert.equal(use('shield'),false);
 race.fields.push({kind:'snare',owner:1,born:race.time-1,x:0,y:1,z:-14,struck:0});
 assert.equal(use('shield'),true);
 race.fields[0].owner=a.slot;assert.equal(use('shield'),false);
}

function racePlan() {
 const m=e.makeMeet(e.courses[0],1,e.FORMATS[2],8,[],'volta'),a=m.racers[0];
 let grip=0,slides=0,thrust=0,releases=0,plannedExits=0,held=0;
 while(!m.over&&m.time<m.r.medals[2]){
  const before=a.ai.racePlan,bank=a.bank;e.tickMeet(m,{});
  if(bank>a.bank+.05)releases++;
  if(before===a.ai.racePlan){held++;continue;}
  const p=a.ai.racePlan;
  if(p.drift)slides++;else grip++;
  thrust+=Number(p.boost);plannedExits+=Number(p.drift&&!p.nextDrift);
 }
 assert.ok(m.over&&a.finishTime>0&&a.penalty===0);
 assert.ok(grip>0&&slides>5&&thrust>5&&releases>3&&held>thrust);
 assert.ok(plannedExits>1,'The planner must schedule an exit before the slide ends');
}

function quads(run) {
 const output=[];
 run((...v)=>output.push(v));
 assert.ok(output.every(q=>q.length===4&&q.every(vertex=>vertex.every(Number.isFinite))));
 return output;
}
function spray() {
 const m=e.makeMeet(e.courses[0],4,e.FORMATS[2]),a=m.racers[0];
 const b={...a.b,x:0,z:0,y:1,yaw:0,speed:32,jet:0,land:0,slide:0,slip:0,forwardAccel:0,contact:1},model=a.model;
 const side=(pose,sign)=>e.bowFlow(pose,model,sign,1);
 const calm=side(b,1),boost=side({...b,jet:1},1);
 assert.ok(boost.lift>calm.lift&&boost.fan>calm.fan);
 assert.equal(side({...b,speed:0},1),null);assert.equal(side({...b,flight:true},1),null);
 assert.equal(side({...b,land:1},1),null);
 const drift={...b,slide:1,slip:.48};
 assert.ok(side(drift,-1).lift>2*side(drift,1).lift);
 for(const sign of [-1,1]){
  const f=side(drift,sign),entry=e.bowSection(f,0),middle=e.bowSection(f,.55),tail=e.bowSection(f,1);
  assert.equal(entry.height,0);assert.ok(middle.height>0&&middle.dx*sign>0);
  assert.ok(tail.dx*sign>middle.dx*sign&&tail.height<middle.height&&tail.ink<.001);
 }
 assert.ok(quads(q=>e.bowWaveSheet(b,model,1,0,8,q)).length<quads(q=>e.bowWaveSheet(b,model,1,0,16,q)).length);
}

function jets() {
 const m=e.makeMeet(e.courses[0],4,e.FORMATS[2]),a=m.racers[0];
 for(let id=0;id<e.VEHICLES.length;id++){
  a.vehicle=id;a.boostAt=.6;
  const b={...a.b,x:6,y:2,z:8,yaw:.71,pitch:.13,roll:-.12,speed:36,jet:1,slip:0,nitroLoad:.3};
  assert.equal(quads(q=>e.thrustPlumes(a,{...b,jet:0},1,q,false)).length,0);
  const groups=quads(q=>e.thrustPlumes(a,b,1,q,false)),lite=quads(q=>e.thrustPlumes(a,b,1,q,true));
  assert.ok(lite.length<groups.length&&groups.length<=128);
  const tr=e.transformBoat(b,1,false,a.r.id);
  for(const side of [-1,1]){
   const port=e.exhaustPort(id,side),offset=side<0?0:groups.length/2;
   const rim=groups.slice(offset,offset+8).map(q=>q[0]);
   for(let n=0;n<3;n++){
    const centre=rim.reduce((sum,v)=>sum+v[n]/8,0);
    const expected=tr.o[n]+port[0]*tr.m[n]+port[1]*tr.m[3+n]+port[2]*tr.m[6+n];
    assert.ok(Math.abs(centre-expected)<1e-6);
   }
  }
 }
 const b={...a.b,y:1,pitch:.1,roll:.05,land:0,nitroLoad:.2,yaw:0,speed:30,vx:0,vy:0,vz:-30,jet:1,contact:1,floor:0};
 a.boostAt=1;
 const front=t=>quads(q=>e.thrustPlumes(a,b,t,q,false)).flat().filter(v=>v[5]===10&&v[4]===0);
 const first=front(1.06),next=front(1.19);
 assert.ok(first.length&&next.length&&next[0][2]>first[0][2]+1);
 assert.equal(front(1.34).length,0);
 const history=Array.from({length:20},(_,i)=>e.wakeSample({...b,x:0,z:-i},i/30));
 const now=.62,eye=[3,5,0];
 const trace=()=>quads(q=>e.exhaustTracers(a,history,now,eye,q,false));
 const original=trace();assert.ok(original.length>0&&original.length<=12);
 a.b.yaw=2;a.b.x+=40;assert.deepEqual(trace(),original);
 const surface=h=>quads(q=>e.thrustSurface(a,h,now,0,q)).flat();
 assert.ok(surface(history).every(v=>v[5]===7)&&surface(history).length>0);
 const dirt=surface(history.map(s=>({...s,wet:0,land:1,surface:'sand'})));
 assert.ok(dirt.length>0&&dirt.every(v=>v[5]===8));
 assert.equal(surface(history.map(s=>({...s,grip:0}))).length,0);
 assert.equal(quads(q=>e.exhaustTracers(a,history,now+1,eye,q,false)).length,0);
 assert.equal(quads(q=>e.thrustSurface(a,history,now+1,0,q)).length,0);
}
combat();racePlan();spray();jets();
console.log('Predictive driving, item targeting, asymmetric bow spray, six nozzle alignments and exhaust release passed.');
