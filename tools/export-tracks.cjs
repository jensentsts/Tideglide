// Bake route geometry without DOM/WebGL. A native host can read one line at
// a time using the byte ranges in index.json. Branch s uses main lap metres.
const fs=require('node:fs'),path=require('node:path');
const {manifest,read,catalog}=require('../server/assets.cjs');
const data=catalog();
const {courses,HZ,drivingWidth}=new Function('TideData',
 manifest.engine.map(read).join('\n')+'\nreturn {courses,HZ,drivingWidth}')(data);
const out=path.resolve(process.argv[2]||'build/tracks');
const fields=['station','x','y','z','forwardX','forwardZ','halfWidth','bank'];
const index={version:1,hz:HZ,units:'m',format:'float32-le',fields,tracks:[]};
const stride=fields.length*4;
fs.mkdirSync(out,{recursive:true});
for(const r of courses){
 const file='track-'+r.id+'.bin',lines=[],blocks=[];
 let offset=0;
 for(const line of [null,...r.topology.branches]){
  const start=line?.start??0,end=line?.end??r.length;
  const steps=Math.ceil((end-start)/2),count=steps+1;
  const bytes=Buffer.alloc(count*stride);
  for(let j=0;j<count;j++){
   const s=start+(end-start)*j/steps,q=line?line.at(s):r.at(s);
   const values=[s,q.x,q.h,q.z,q.fx,q.fz,drivingWidth(q),q.bank];
   values.forEach((v,k)=>{
    if(!Number.isFinite(v))throw Error(file+' '+s+' '+fields[k]);
    bytes.writeFloatLE(v,j*stride+k*4);
   });
  }
  lines.push({id:line?.id??'main',start,end,offset,count});
  blocks.push(bytes);offset+=bytes.length;
 }
 fs.writeFileSync(path.join(out,file),Buffer.concat(blocks));
 index.tracks.push({id:r.id,name:r.name,revision:data.courses[r.id].revision,file,length:r.length,lines});
}
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2));
console.log(index.tracks.length+' tracks exported');
