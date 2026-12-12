const {parentPort} = require('node:worker_threads');
const {createEngine, simulate} = require('./engine.cjs');
const engine = createEngine();
parentPort.on('message', job => {
  try {
    const r=engine.courses[job.course];
    const lines=r.racingLines ||= engine.planCourse(r);
    const result=job.type==='lines'?lines:simulate(engine,job);
    parentPort.postMessage({result});
  } catch (error) {parentPort.postMessage({error:error.message});}
});
