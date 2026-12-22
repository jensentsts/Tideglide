const assert=require('node:assert/strict');
const {catalog,manifest,read}=require('../server/assets.cjs');
const files=[...manifest.engine,...manifest.render,'client/atlas.js'];
const e=new Function('TideData',files.map(read).join('\n')+`
 return {courses,practiceBookmark,practiceSites,sectionPractice,cloudDensity,routePlate,freshBoat,refreshSurface,
   FORMATS,makeMeet,repairBay,timingLines,deviceNames};
`)(catalog());

const rule={...e.FORMATS.find(f=>f.freeRoam),grid:1};
let forks=0,switches=0,plots=0;
for(const r of e.courses){
 const sites=e.practiceSites(r),all=new Map(sites.map(p=>[p.key,p]));
 assert.equal(all.size,sites.length);
 assert.deepEqual(e.practiceBookmark('#practice='+r.id),{index:r.id,spot:undefined});
 assert.equal(e.practiceBookmark('#practice='+r.id+'-0').spot,'0');
 for(const p of sites){
  assert.deepEqual(e.practiceBookmark('#practice='+r.id+'-'+p.key),{index:r.id,spot:p.key});
  assert.ok(p.point.s>=0&&p.point.s<r.length&&p.title&&!p.title.includes('undefined'));
 }
 // Preserve old timing, pit and power-outage practice rules.
 for(const [i,q] of e.timingLines(r).entries())assert.equal(all.get('cp'+i).point.s,q.s-64);
 const bay=e.repairBay(r);
 if(bay)assert.deepEqual(all.get('pit').point,{label:'带伤进站',s:bay.start-38,damaged:true});
 for(const [i,[s]] of (r.tunnels||r.caves||[]).entries()){
  const p=all.get('t'+i).point;
  assert.equal(p.item,'flash');assert.equal(p.s,s-10);assert.equal(p.aim,s+24);
 }
 function checkApproach(key,s,name){
  const {point}=all.get(key);
  assert.ok(name&&point.label.includes(name));
  assert.equal(point.s,s-75);
  const g=e.makeMeet(r,0,rule,0).racers[0];
  g.b=e.freshBoat(r,point.s);g.safe=g.progress=g.lapDistance=g.safeDistance=point.s;
  const q=e.refreshSurface(g);
  assert.ok(Math.abs(q.s-point.s)<.5&&!q.detached&&q.line==='main',r.name+' '+key);
 }
 for(const [i,b] of r.topology.branches.entries()){
  checkApproach('f'+i,b.start,b.name);forks++;
 }
 for(const [i,d] of (r.tour?.devices||[]).entries()){
  checkApproach('d'+i,d.s,e.deviceNames[d.kind]);switches++;
 }
 for(let section=-1;section<r.topology.sections.length;section++){
  const seg=r.topology.sections[section],svg=e.routePlate(r,section,'atlas');
  const pins=[...svg.matchAll(/data-post="([^"]+)"[^>]*transform="translate\(([\d.]+) ([\d.]+)\)"/g)];
  const expected=sites.filter(p=>!seg||p.s<seg.end&&(p.s>=seg.start||p.end>seg.start));
  assert.deepEqual(pins.map(p=>p[1]),expected.map(p=>p.key));
  for(const [i,[,key,x,y]] of pins.entries())for(const [,other,a,b] of pins.slice(0,i)){
   assert.ok(Math.hypot(x-a,y-b)>=15.6,`${r.name} overlap ${key} / ${other}`);
  }
  plots++;
 }
}
// A segment bookmark leads to the advertised bend even when another
// branch begins later in the segment. A fork pin still owns its own start.
const pine=e.courses[11];
for(const [section,label,s] of [[-1,'跨路飞跃',1544],[1,'东坡回头弯',928],[2,'鹰嘴涧',2044],[4,'云顶吊桥',4035],[5,'溪谷折返',5538]]){
 const point=e.sectionPractice(pine,section);
 assert.equal(point.label,label);assert.equal(point.s,s);
 const g=e.makeMeet(pine,0,rule,0).racers[0];
 g.b=e.freshBoat(pine,s);g.safe=g.progress=g.lapDistance=g.safeDistance=s;
 const q=e.refreshSurface(g);assert.ok(Math.abs(q.s-s)<.5&&!q.detached&&q.line==='main',label);
}
const mist=e.practiceSites(pine).find(p=>p.key==='mist'),q=pine.at(mist.s);
assert.ok(mist.point.s<mist.s&&e.cloudDensity(pine,{...q,y:q.h},12)>.5);
assert.equal(e.practiceBookmark('#practice=11-f0-extra'),null);
assert.equal(e.practiceBookmark('#practice=99-d2'),null);
console.log(forks+' fork entries and '+switches+' switch approaches checked across '+plots+' atlas views.');
