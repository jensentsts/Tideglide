const {ALL_TRACKS,fileNames}=require('../music-preview/render-wav.cjs');
const fs=require('fs'),run=(...args)=>require('child_process').execFileSync('ffmpeg',['-loglevel','error','-y',...args]);
const list=[],chapters=[];
fs.mkdirSync('mix',{recursive:true});
let elapsed=0;
for(const t of ALL_TRACKS){
 const f=fileNames[t.id], src='music-preview/'+f;
 if(fs.statSync(src).mtimeMs<=fs.statSync('music-preview/engine.js').mtimeMs)throw Error('Render the latest '+f);
 const dur=240/t.bpm*8;
 run('-i',src,'-metadata','title='+t.style+' · '+t.name,'-metadata','album=掠潮 · 赛道配乐','-metadata','track='+(1+t.courseIndex),'-b:a','192k','mix/'+f.replace('.wav','.mp3'));
 run('-i',src,'-t',String(dur),'-af','afade=t=in:d=0.008,afade=t=out:st='+(dur-.43)+':d=0.42','mix/'+t.id+'.wav');
 list.push("file '"+t.id+".wav'");
 const stamp=new Date(1000*Math.round(elapsed)).toISOString().slice(14,19);
 chapters.push([stamp,t.name,t.style,t.desc].join('  '));
 elapsed+=dur;
}
fs.writeFileSync('Themes.txt',chapters.join('\n'));
fs.writeFileSync('mix/list.txt',list.join('\n'));
run('-f','concat','-safe','0','-i','mix/list.txt','-metadata','title=掠潮 · '+ALL_TRACKS.length+' 条赛道','-b:a','192k','Tideglide-Final.mp3');
