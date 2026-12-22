(async function boot() {
  const local = id => JSON.parse(document.getElementById(id).textContent);
  const mount = document.getElementById('tideglide');
  mount.inert = true;
  mount.setAttribute('aria-busy','true');
  let data;
  if (location.protocol !== 'file:') {
    try {
      const response = await fetch('/api/catalog', {signal: AbortSignal.timeout(1800)});
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        data = await response.json();
      }
    } catch {}
  }
  const packaged=local('local-catalog');
  // A running service can still have the previous catalog while a new client is loading.
  const compatible=!!packaged.room&&!!data?.room&&data.room.maxPlayers===packaged.room.maxPlayers&&data.room.gridColumns===packaged.room.gridColumns&&packaged.formats.every((f,i)=>data.formats?.[i]?.id===f.id)&&data?.vehicles?.length===packaged.vehicles.length&&packaged.vehicles.every((v,i)=>data.vehicles[i]?.key===v.key&&data.vehicles[i]?.platform===v.platform&&data.vehicles[i]?.halfWidth===v.halfWidth&&data.vehicles[i]?.nose===v.nose)&&data.drivers&&packaged.drivers.every(p=>data.drivers.some(d=>d.id===p.id&&d.level===p.level));
  window.tideService=!!compatible;
  const aligned=data?.courses?.length===packaged.courses.length&&
    packaged.courses.every((r,i)=>data.courses[i]?.revision===r.revision);
  window.TideData=compatible?{...data,formats:packaged.formats,courses:aligned?data.courses:packaged.courses}:packaged;
  const files = local('game-files');
  const sources = new Set(files.map(src => new URL(src, document.baseURI).href));
  let failure;
  // Classic scripts also fire load after a parse or initialization error.
  const failed = event => {if(sources.has(event.filename)) failure ??= new Error(event.filename.split('/').pop());};
  window.addEventListener('error', failed);
  try {
    await Promise.all(files.map(src => new Promise(ready => {
      const script = document.createElement('script');
      script.async = false;
      script.onload = ready;
      script.onerror = () => {failure ??= new Error(src);ready();};
      script.src = src;
      document.head.appendChild(script);
    })));
    if(failure)throw failure;
  } finally {
    window.removeEventListener('error',failed);
    mount.inert=false;mount.removeAttribute('aria-busy');
  }
})().catch(error => {
  const mount=document.getElementById('tideglide'),retry=document.createElement('button');
  mount.inert=false;mount.removeAttribute('aria-busy');
  retry.textContent='重新加载';retry.onclick=()=>location.reload();
  mount.replaceChildren('游戏资源加载失败 · '+error.message+' ',retry);
});
