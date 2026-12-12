const {catalog, manifest, read} = require('./assets.cjs');
function createEngine() {
  const code = manifest.engine.map(read).join('\n');
  return new Function('TideData', '"use strict";\n'+code+'\nreturn {courses, FORMATS, makeMeet, tickMeet, standings, planCourse, STEP};')(catalog());
}
function simulate(engine, {course, vehicle, laps, players=engine.FORMATS[0].grid, rivals, homeDriver}) {
  const {courses, FORMATS, makeMeet, tickMeet, standings} = engine;
  const race = makeMeet(courses[course], vehicle, {...FORMATS[0], laps,grid:players},0,rivals,homeDriver);
  race.spectating = true;
  for (const driver of race.racers) driver.bot = true;
  const ceiling = courses[course].medals[2]*laps*2;
  let steps = 0;
  while (race.time < ceiling && !race.over) {
    tickMeet(race, {});
    steps++;
  }
  return {steps, players:race.racers.length,seconds:race.time, standings:standings(race).map(r => ({slot:r.slot, name:r.name, displayName:r.displayName, driver:r.driver, vehicle:r.vehicle, level:r.ai.level, finish:r.finishTime, splits:r.split, penalty:r.penalty}))};
}
module.exports={createEngine, simulate};
