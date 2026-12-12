const {Worker} = require('node:worker_threads');
const {availableParallelism} = require('node:os');
const path = require('node:path');
class RacePool {
  constructor(limit=4) {
    this.size=Math.max(1,Math.min(Math.floor(limit)||1,availableParallelism()-1));this.slots=new Set();this.waiting=[];this.closed=false;
  }
  run(job) {
    if (this.closed || this.waiting.length>=24) return Promise.reject(Object.assign(new Error('计算队列已满'),{status:503}));
    return new Promise((resolve,reject)=>{this.waiting.push({job,resolve,reject});this.dispatch();});
  }
  add() {
    const worker=new Worker(path.join(__dirname,'worker.cjs')),slot={worker,active:null};
    this.slots.add(slot);
    worker.on('message', reply=>{
      const task=slot.active;if(!task)return;slot.active=null;
      if(reply.error) task.reject(new Error(reply.error));else task.resolve(reply.result);
      this.dispatch();
    });
    const lost=()=>{if(!this.slots.delete(slot))return;slot.active?.reject(new Error('计算线程已退出'));this.dispatch();};
    worker.once('error',lost);worker.once('exit',lost);
    return slot;
  }
  dispatch() {
    while(!this.closed && this.waiting.length){
      let slot=[...this.slots].find(s=>!s.active);
      if(!slot){if(this.slots.size>=this.size)return;slot=this.add();}
      slot.active=this.waiting.shift();slot.worker.postMessage(slot.active.job);
    }
  }
  close() {
    this.closed=true;
    for(const task of this.waiting.splice(0))task.reject(new Error('服务已停止'));
    return Promise.all([...this.slots].map(s=>s.worker.terminate()));
  }
}
module.exports=RacePool;
