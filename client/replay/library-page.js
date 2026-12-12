const filmArchive=document.createElement('section');
filmArchive.className='filmArchive';filmArchive.hidden=true;filmArchive.setAttribute('aria-label','比赛录像');
filmArchive.innerHTML='<div class="archiveArt" aria-hidden="true"></div>'+
 '<header class="archiveMast">'+tideMark()+'<button data-do="leaveArchive">'+icon('prev')+'返回房间</button></header>'+
 '<div class="archiveFeature"><div class="archiveKicker" hidden>'+icon('film')+'比赛录像</div><h1></h1><p class="archiveMeta"></p>'+
 '<button class="archivePlay" hidden>'+filmSvg('<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>')+'播放回放</button></div>'+
 '<footer class="archiveShelf" hidden><h2>最近比赛</h2><nav class="filmList" aria-label="已保存的比赛"></nav></footer>'+
 '<p class="archiveError" role="status"></p>';
root.append(filmArchive);
const archiveUI=Object.fromEntries(['archiveArt','archiveKicker','archiveMeta','archivePlay','archiveShelf','filmList','archiveError'].map(key=>[key,filmArchive.querySelector('.'+key)]));
const archiveTitle=filmArchive.querySelector('h1'),archiveExit=filmArchive.querySelector('[data-do=leaveArchive]');
const filmDate=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
let featuredFilm=null,archiveEntries=[];
function featureFilm(meta){
 featuredFilm=meta;
 const course=courses[meta?meta.course:index],ui=archiveUI;
 if(ui.archiveArt.dataset.course!==String(course.id)){ui.archiveArt.innerHTML=poster(course.id);ui.archiveArt.dataset.course=course.id;}
 filmArchive.dataset.empty=String(!meta);
 ui.archiveKicker.hidden=ui.archivePlay.hidden=!meta;
 archiveTitle.textContent=meta?course.name:'比赛录像';
 ui.archiveMeta.replaceChildren();
 if(meta){
  const placing=meta.winner?(meta.field>1?meta.winner+' 夺冠':meta.winner):meta.field>1&&meta.rank!=null?'第 '+meta.rank+' 名':'';
  for(const label of [meta.format,placing,filmClock(meta.duration),meta.temporary?'仅本次':''].filter(Boolean)){
   const part=document.createElement('span');part.textContent=label;ui.archiveMeta.append(part);
  }
 }else ui.archiveMeta.textContent='完赛后，可以在这里重看比赛。';
 for(const button of ui.filmList.children)button.setAttribute('aria-current',String(button.dataset.filmId===meta?.id));
}
function previewArchiveRace(e){
 const button=e.target.closest('[data-film-id]');
 if(!button||button.dataset.filmId===featuredFilm?.id)return;
 const meta=archiveEntries.find(entry=>entry.id===button.dataset.filmId);if(meta)featureFilm(meta);
}
archiveUI.filmList.addEventListener('pointerover',previewArchiveRace);
archiveUI.filmList.addEventListener('focusin',previewArchiveRace);
archiveUI.archivePlay.addEventListener('click',()=>{if(featuredFilm)watchSavedFilm(featuredFilm.id);});
function showFilmArchive(){
 if(mode!=='menu')return;
 return changeScene('archive',()=>{
  if(pickerOpen)setTrackPicker(false,false);
  featuredFilm=null;mode='archive';clearInput();renderMode();archiveExit.focus({preventScroll:true});
 });
}
async function showFilmList(){
 const version=++filmListVersion,selected=featuredFilm?.id;
 archiveUI.archiveError.textContent='';filmArchive.setAttribute('aria-busy','true');
 if(!archiveEntries.length)featureFilm(null);
 const films=await listRaceFilms();if(mode!=='archive'||version!==filmListVersion)return;
 archiveEntries=films.filter(meta=>courses[meta.course]);
 const raceButtons=archiveEntries.map(meta=>{
  const course=courses[meta.course],button=document.createElement('button');
  button.className='archiveRace';button.dataset.filmId=meta.id;
  button.innerHTML='<span class="archiveThumb">'+poster(course.id)+'</span><span class="archiveRaceCopy"><strong></strong><time></time></span>'+filmSvg('<path d="m9 5 9 7-9 7z" fill="currentColor" stroke="none"/>');
  button.querySelector('strong').textContent=course.name;
  const date=button.querySelector('time');date.textContent=filmDate.format(meta.created);date.dateTime=new Date(meta.created).toISOString();
  button.setAttribute('aria-label','播放'+course.name+'，'+meta.format+'，'+date.textContent);
  return button;
 });
 archiveUI.filmList.replaceChildren(...raceButtons);archiveUI.archiveShelf.hidden=!raceButtons.length;
 featureFilm(archiveEntries.find(meta=>meta.id===selected)||archiveEntries[0]||null);filmArchive.removeAttribute('aria-busy');
}
function archiveKey(event){
 if(sceneChange||event.ctrlKey||event.altKey||event.metaKey||!root.contains(document.activeElement))return;
 if(event.code==='Escape'){event.preventDefault();leaveFilmArchive();return;}
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.code))return;
 const buttons=[...archiveUI.filmList.children];if(!buttons.length)return;
 event.preventDefault();
 const current=buttons.findIndex(button=>button.dataset.filmId===featuredFilm?.id);
 const i=event.code==='Home'?0:event.code==='End'?buttons.length-1:mod(current+(event.code==='ArrowRight'?1:-1),buttons.length);
 buttons[i].focus({preventScroll:true});buttons[i].scrollIntoView({block:'nearest',inline:'nearest'});
}
function leaveFilmArchive(){
 if(mode!=='archive')return;
 return changeScene('filmBack',()=>{
  filmListVersion++;mode='menu';renderMode();h.mast.querySelector('[data-do=films]').focus({preventScroll:true});
 });
}
async function watchSavedFilm(id){
 if(mode!=='archive'||sceneChange)return;
 const version=++filmListVersion;
 try{
  const tape=await getRaceFilm(id);if(mode!=='archive'||version!==filmListVersion)return;
  if(!tape)throw Error('missing film');
  await openRaceFilm(tape);
 }catch{
  if(mode==='archive'&&version===filmListVersion)archiveUI.archiveError.textContent='这场录像暂时无法读取。';
 }
}
