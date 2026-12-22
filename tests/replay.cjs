const assert = require('node:assert/strict');
const {catalog, manifest, read} = require('../server/assets.cjs');
const files = [...manifest.engine, 'src/render/camera.js', 'src/render/propeller.js', 'src/render/coachwork.js', 'src/render/racing-parts.js', 'src/render/wheel-wells.js', 'src/render/vehicles.js',
  'client/replay/recording.js', 'client/replay/playback.js', 'client/replay/cameras.js'];
const engine = new Function('TideData', files.map(read).join('\n') +
  '\nreturn {courses,FORMATS,makeMeet,tickMeet,recover,useItem,standings,otherVehicles,visibleRacer,RaceFilmWriter,RaceFilmReader,filmOverview,project};')(catalog());
const {courses, FORMATS, makeMeet, RaceFilmWriter, RaceFilmReader} = engine;
const near = (a,b,eps=.003) => assert.ok(Math.abs(a-b)<=eps, a+' vs '+b);

// Check chunk boundaries, a full field and the town fork where a missed entry used to strand one car.
const race = makeMeet(courses[10],5,FORMATS[0],24);
for(const a of race.racers)a.bot=true;
const writer = new RaceFilmWriter(race);
while(!race.over && race.time<race.r.medals[2]){engine.tickMeet(race,{});writer.capture(race);}
assert.ok(race.over);
const tape=writer.finish(race),play=new RaceFilmReader(structuredClone(tape));
assert.ok(tape.blocks.length>2);
assert.throws(()=>new RaceFilmReader({...tape,blocks:tape.blocks.slice(0,-1)}),/不完整/);
for(const i of [0,127,128,tape.count-1]){assert.ok(Number.isFinite(play.time(i)));assert.equal(play.index(play.time(i)),i);}
const originalOrder=engine.standings(race).map(a=>a.slot);
const end=play.at(tape.duration,true);
assert.deepEqual(engine.standings(end).map(a=>a.slot),originalOrder);
for(const a of end.racers){
 const live=race.racers[a.slot];near(a.b.x,live.b.x);near(a.b.y,live.b.y);near(a.b.z,live.b.z);
 assert.equal(a.laps,live.laps);assert.equal(a.item,live.item);
}
const testTime=tape.duration*.54,mid=play.at(testTime,true);
const watched=mid.racers[3],pose=[watched.b.x,watched.b.y,watched.b.z];
assert.equal(engine.otherVehicles(watched,watched.seaTime).length,mid.racers.filter(a=>a!==watched&&engine.visibleRacer(a)).length);
play.at(.7,true);play.at(testTime,true);assert.deepEqual([watched.b.x,watched.b.y,watched.b.z],pose);
assert.equal(race.time,tape.duration);
while(race.time<race.r.medals[2]&&race.racers.some(a=>!a.done)){race.over=false;engine.tickMeet(race,{});}
assert.ok(race.racers.every(a=>a.done&&a.penalty===0));

// A manual rescue between normal samples must cut directly to the new pose.
const short=makeMeet(courses[0],0,FORMATS[0],8),driver=short.racers[0];
const cut=new RaceFilmWriter(short);
driver.b.x+=42;short.time=.2;cut.capture(short);
const before=driver.b.x;short.time=.221;driver.seaTime=8+short.time;
assert.ok(engine.recover(driver));const after=driver.b.x;assert.ok(Math.abs(after-before)>35);
cut.capture(short,true);driver.item='smoke';engine.useItem(short,driver);cut.capture(short,true);
short.time=.24;const clip=cut.finish(short),reader=new RaceFilmReader(clip);
near(reader.at(.2209).racers[0].b.x,before);near(reader.at(.221).racers[0].b.x,after);
assert.equal(reader.at(.23).clouds.length,1);assert.equal(reader.at(.12,true).clouds.length,0);
assert.equal(reader.at(.24,true).racers[0].penalty,2);near(reader.time(clip.count-1),.24,1e-10);
const solo=makeMeet(courses[2],2,FORMATS[2]);const single=new RaceFilmWriter(solo);
assert.equal(new RaceFilmReader(single.finish(solo)).at(0).racers.length,1);
for(const [w,h] of [[390,720],[844,390],[1920,1080]]){
 for(const r of courses){const cam=engine.filmOverview(r,w,h,72);
  for(let i=0;i<80;i++){const q=r.at(r.length*i/80),p=engine.project(cam,[q.x,Math.max(0,q.h),q.z]);
   assert.ok(p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h,r.name+' outside overview');}
 }
}
console.log('Replay passed: full field, exact finish, chunk seeking, rescue cuts, smoke, solo, and three overview aspect ratios.');
