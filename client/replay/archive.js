const filmLimit=5;
const filmMemory=new Map();
let filmDatabase;
function openFilmArchive(){
 if(!filmDatabase)filmDatabase=new Promise((resolve,reject)=>{
  const request=indexedDB.open('tideglide-films',1);
  request.onupgradeneeded=()=>{
   const db=request.result;
   db.createObjectStore('races',{keyPath:'id'}).createIndex('created','created');
   db.createObjectStore('films');
  };
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('录像库被占用'));
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>{db.close();filmDatabase=undefined;};resolve(db);
  };
 }).catch(error=>{filmDatabase=undefined;throw error;});
 return filmDatabase;
}
function filmRequest(request){
 return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
}
function keepRaceFilm(tape,rank,winner=null){
 const created=Date.now(),id=globalThis.crypto?.randomUUID?.()||created+'-'+Math.random().toString(36).slice(2);
 const meta={id,created,course:tape.course,format:tape.rule.name,duration:tape.duration,rank,field:tape.grid.length,...(winner?{winner}:{})};
 const entry={meta,tape,temporary:false};filmMemory.set(id,entry);
 while(filmMemory.size>filmLimit)filmMemory.delete(filmMemory.keys().next().value);
 entry.saved=(async()=>{
  const db=await openFilmArchive();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['races','films'],'readwrite'),races=tx.objectStore('races'),films=tx.objectStore('films');
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('录像保存失败'));
   races.put(meta);films.put(tape,id);
   let n=0;const scan=races.index('created').openCursor(null,'prev');
   scan.onsuccess=()=>{const c=scan.result;if(!c)return;if(++n>filmLimit){films.delete(c.primaryKey);c.delete();}c.continue();};
  });
  // The result screen still owns this entry. Older persistent films can be paged back in.
  for(const [key,old] of filmMemory)if(key!==id&&old.persisted)filmMemory.delete(key);
  entry.persisted=true;
 })().catch(()=>{entry.temporary=true;});
 return entry;
}
async function listRaceFilms(){
 let entries=[];
 try{const db=await openFilmArchive();entries=await filmRequest(db.transaction('races').objectStore('races').getAll());}catch{}
 const found=new Map(entries.map(m=>[m.id,m]));
 for(const {meta,temporary} of filmMemory.values())found.set(meta.id,{...meta,temporary});
 return [...found.values()].sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id)).slice(0,filmLimit);
}
async function getRaceFilm(id){
 if(filmMemory.has(id))return filmMemory.get(id).tape;
 const db=await openFilmArchive();
 return filmRequest(db.transaction('films').objectStore('films').get(id));
}
