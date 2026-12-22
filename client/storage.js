function getStorage(){try{return window.localStorage;}catch(_){return null;}}
const disk=getStorage(),prefix='tideglide.v1.';
const graphicsLabels={resolution:'分辨率',clouds:'云雾',shadows:'阴影',foliage:'植被',surface:'地表材质',reflection:'水面反射'};
function graphicsProfile(values,level=1){
 return Object.fromEntries(Object.keys(graphicsLabels).map(key=>{
  const v=values?.[key];
  return [key,Number.isInteger(v)&&v>=0&&v<=2?v:level];
 }));
}
function readSettings(){let o={};try{o=JSON.parse(disk.getItem(prefix+'settings')||'{}')||{};}catch(_){}
 const pick=(v,size,fallback)=>Number.isInteger(v)&&v>=0&&v<size?v:fallback;
 return {players:Number.isInteger(o.players)?clamp(o.players,1,roomLimits.maxPlayers):null,homeDriver:driversById.has(o.homeDriver)?o.homeDriver:null,rivals:Array.from({length:clamp(Array.isArray(o.rivals)?o.rivals.length:5,5,roomLimits.maxPlayers-1)},(_,i)=>rivalSetup(o.rivals,i+1)),
  difficulty:normalizeDifficulty(o.difficulty),
  sound:o.sound!==false,music:o.music!==false,song:pick(o.song,courses.length,null),musicVolume:pick(o.musicVolume,101,DEFAULT_MUSIC_VOLUME),
  graphics:graphicsProfile(o.graphics,!o.graphics&&o.sharp===true?2:1),
  rumble:o.rumble!==false,guide:o.guide!==false,ghost:o.ghost!==false,auto:typeof o.auto==='boolean'?o.auto:!!window.matchMedia?.('(pointer: coarse)').matches,sensitivity:clamp(Number(o.sensitivity)||1,.8,1.2),track:pick(o.track,courses.length,3),car:pick(o.car,VEHICLES.length,1),rule:pick(o.rule,FORMATS.length,0)};}
function storeSettings(s){try{disk.setItem(prefix+'settings',JSON.stringify(s));}catch(_){}}
function validRecord(o,r){
 if(!o||![1,2,3].includes(o.ver)||o.course!==r.id||!Number.isFinite(o.time)||o.time<=5||o.time>=7000)return false;
 const splits=o.split,frames=o.frames,width=o.ver===1?5:7;
 if(!Array.isArray(splits)||!splits.length||splits.length>(o.ver===3?1:128)||!splits.every((v,i)=>Number.isFinite(v)&&v>0&&(!i||v>splits[i-1]))||Math.abs(splits.at(-1)-o.time)>=.01)return false;
 if(!Array.isArray(frames)||frames.length<2||frames.length>100002)return false;
 return frames.every((f,i)=>Array.isArray(f)&&f.length===width&&f.every(Number.isFinite)&&(!i||f[0]>frames[i-1][0])&&Math.abs(f[1])<2000&&Math.abs(f[2])<2000)
  &&Math.abs(frames[0][0])<.001&&Math.abs(frames.at(-1)[0]-o.time)<.02;
}
function recordPrefix(r,vehicle){return prefix+(vehicle?'car.'+vehicle+'.':'race.')+r.id+'.coast'+(r.revision||3)+'.';}
function recordKeys(r,vehicle=0){let p=recordPrefix(r,vehicle),keys=[];if(disk)for(let j=0;j<disk.length;j++){let k=disk.key(j);if(k&&k.startsWith(p)&&/^\d+$/.test(k.slice(p.length)))keys.push(k);}return keys.sort((a,b)=>Number(a.slice(p.length))-Number(b.slice(p.length)));}
function loadRecord(r,vehicle=0){try{for(let k of recordKeys(r,vehicle)){try{const o=JSON.parse(disk.getItem(k));if(validRecord(o,r)&&(o.vehicle??0)===vehicle)return o;}catch(_){}}}catch(_){}return null;}
function saveRecord(o,r){
 if(!validRecord(o,r)||!disk)return false;
 const vehicle=o.vehicle??0;try{const current=loadRecord(r,vehicle);if(current&&current.time<=o.time)return true;
  const k=recordPrefix(r,vehicle)+Math.round(o.time*1000000);
  disk.setItem(k,JSON.stringify(o));
  for(const old of recordKeys(r,vehicle))if(Number(old.split('.').pop())>Math.round(o.time*1000000))disk.removeItem(old);
  return true;
 }catch(_){return false;}
}
