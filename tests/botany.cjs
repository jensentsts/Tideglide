const assert=require('node:assert/strict');
const {manifest,catalog,read}=require('../server/assets.cjs');
const e=new Function('TideData',[...manifest.engine,...manifest.render].map(read).join('\n')+
 '\nreturn {Mesh,STRIDE,tree,PALETTES,gardenRhododendron,plantClump,foliageTiles,foliageBlocks,joined}')(catalog());
const stand=()=>{
 const m=new e.Mesh();
 e.tree(m,1,38,2,14,e.PALETTES[11],8);
 e.gardenRhododendron(m,(u,v,y)=>[u+7,y+39,v+13],3.5,218);
 e.plantClump(m,[4,39,1],.8,.99,e.foliageTiles.meadow,[1,.9,.85],3,2);
 return m.seal();
};
const tree=stand(),repeat=stand(),bare=new e.Mesh(),soft=new e.Mesh();
assert.deepEqual(tree.data,repeat.data);
assert.deepEqual(tree.botany,repeat.botany);
bare.tri([0,0,0],[1,0,1],[0,1,1],[.33,.55,.22]);bare.seal();
e.tree(soft,1,38,2,14,e.PALETTES[11],8,true);
assert.ok(!soft.botany&&soft.data.length);
const parts=[bare,tree,bare,repeat,bare],counts=[];
for(const quality of [0,1,2]){
 const land=e.joined(parts),blocks=e.foliageBlocks(parts,land,quality);
 let sum=0,marked=0;
 for(const block of blocks){
  assert.equal(block.first,sum);
  assert.equal(block.count%3,0);
  sum+=block.count;
 }
 assert.equal(sum*e.STRIDE,land.data.length);
 for(const k of [0,2,4]){
  const pos=blocks[k].first*e.STRIDE;
  assert.deepEqual(land.data.subarray(pos,pos+bare.data.length),bare.data,'adjacent scenery moved');
 }
 for(let j=0;j<land.data.length;j+=e.STRIDE){
  if(land.data[j+8]<31)continue;
  assert.ok(land.data[j+6]>=0&&land.data[j+6]<=1&&land.data[j+7]>=0&&land.data[j+7]<=1);
  marked++;
 }
 assert.ok(land.data.every(Number.isFinite));
 assert.equal(marked,12*tree.botany.filter((tag,i)=>i%2&&(tag>>4)<=quality).length);
 counts.push(marked/6);
}
assert.ok(counts[0]>0&&counts[0]<counts[1]&&counts[1]<counts[2]);
assert.deepEqual(tree.data,stand().data,'GPU upload mutated CPU cache');
console.log('Seeded fir, flowering crown and upload levels passed:',counts);
