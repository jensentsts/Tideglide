const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const data=catalog();
const courses=new Function('TideData',manifest.engine.map(read).join('\n')+'\nreturn courses')(data);
const loaded=()=>Object.values(Object.getOwnPropertyDescriptors(courses)).filter(d=>d.enumerable&&!d.get).length;
assert.equal(loaded(),0);
const first=courses[0];
assert.equal(first,courses[0]);
assert.equal(loaded(),1);
assert.equal(courses.length,data.courses.length);
const summit=courses[11];
assert.equal(summit.name,data.courses[11].name);
assert.equal(first,courses[0]);
console.log('Cold catalog and lazy track identity passed.');

