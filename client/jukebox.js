function jukeboxOpen(){return mode==='help'&&helpPanel==='jukebox';}
function jukeboxSheet(){
 const rows=TIDE_MUSIC_TRACKS.courseIds.map(id=>{
  const song=TIDE_MUSIC_TRACKS.getTrack(id);
  return '<button data-juke="'+id+'" data-song="'+id+'">'+
   '<span class="songIndex">'+String(id+1).padStart(2,'0')+'</span>'+
   '<strong>'+song.style+'</strong><span class="songCourse">'+song.name+'</span>'+
   '<span class="songTime">'+filmClock(sounds._trackDuration(song))+'</span></button>';
 });
 h.sheet.innerHTML='<header class="tuneHead">'+icon('music')+'<h2>点歌</h2>'+
  '<button class="songFollow" data-juke="follow">'+icon('track')+'跟随赛道</button>'+
  '<button class="closeRoom" data-do="back" aria-label="返回" title="返回">'+icon('close')+'</button></header>'+
  '<div class="jukeboxBody"><section class="songPlayer" aria-label="播放器">'+
   '<div class="songCover"></div><div class="songInfo" aria-live="polite"><small></small><h3></h3><span></span></div>'+
   '<div class="songProgress" aria-hidden="true"><span></span><i><b></b></i><span></span></div>'+
   '<div class="songControls"><button data-juke="prev" title="上一首" aria-label="上一首">'+icon('prevSong')+'</button>'+
    '<button data-juke="play"></button><button data-juke="next" title="下一首" aria-label="下一首">'+icon('nextSong')+'</button></div>'+
   '<label class="songVolume">'+icon('sound')+'<input class="sensitivityRange" aria-label="音乐音量" type="range" min="0" max="100" step="1"><output></output></label>'+
  '</section><div class="songList" role="group" aria-label="赛道曲目">'+rows.join('')+'</div></div>';
 paintJukebox(true);
}
function paintJukebox(reveal=false){
 const id=options.song??r.id,song=TIDE_MUSIC_TRACKS.getTrack(id);
 const cover=$('.songCover'),play=$('[data-juke=play]'),info=$('.songInfo');
 if(cover.dataset.id!==String(id)){
  cover.dataset.id=String(id);
  cover.innerHTML=poster(id);
  info.querySelector('h3').textContent=song.style;
  info.querySelector('span').textContent=song.name+'　·　'+song.bpm+' BPM';
  $('.songProgress span:last-child').textContent=filmClock(sounds._trackDuration(song));
 }
 const enabled=options.sound&&options.music&&options.musicVolume>0;
 info.querySelector('small').textContent=sounds.failed?'无法启动音频':!options.sound?'游戏已静音':!options.music?'音乐已暂停':
  !options.musicVolume?'音乐音量为零':options.song===null?'正在播放':'单曲循环';
 const label=!options.sound?'开启声音并播放':enabled?'暂停背景音乐':'播放背景音乐';
 play.title=label;play.setAttribute('aria-label',label);
 play.innerHTML=icon(enabled?'pauseSong':'playSong');
 $('.songFollow').setAttribute('aria-pressed',String(options.song===null));
 for(const row of h.sheet.querySelectorAll('[data-song]')){
  const selected=Number(row.dataset.song)===id;
  row.setAttribute('aria-pressed',String(selected));
  if(selected&&reveal)row.scrollIntoView({block:'nearest'});
 }
 const slider=$('.songVolume input');
 slider.value=options.musicVolume;
 slider.style.setProperty('--fill',options.musicVolume+'%');
 slider.setAttribute('aria-valuetext',options.musicVolume+'%');
 $('.songVolume output').textContent=options.musicVolume+'%';
 tickJukebox();
}
function setSongVolume(value){
 options.musicVolume=value;
 sounds.setMusicVolume(value);
 storeSettings(options);
 paintJukebox();
}
function jukeboxAction(action){
 const ids=TIDE_MUSIC_TRACKS.courseIds,id=options.song??r.id;
 let restart=false;
 if(action==='play'){
  if(options.sound&&options.music&&options.musicVolume>0)options.music=false;
  else{
   options.sound=options.music=true;
   if(!options.musicVolume)setSongVolume(DEFAULT_MUSIC_VOLUME);
  }
 }else if(action==='follow'){
  options.song=options.song===null?r.id:null;
 }else{
  const step=action==='prev'?-1:action==='next'?1:0;
  const target=step?ids[mod(ids.indexOf(id)+step,ids.length)]:Number(action);
  if(!ids.includes(target))return;
  options.song=target;
  if(options.sound)options.music=true;
  restart=true;
 }
 storeSettings(options);
 if(!options.sound||!options.music){
  if((options.song??r.id)!==sounds.musicCourse)sounds.stopMusic();
 }else{
  sounds.on=true;sounds.musicOn=true;sounds.arm();
 }
 syncGameMusic(restart);
 paintJukebox(true);
}
let songTickAt=-Infinity;
function tickJukebox(stamp){
 if(stamp!==undefined&&stamp-songTickAt<100)return;
 songTickAt=stamp??performance.now();
 const track=sounds.musicTrack,position=track?sounds.musicPosition():0;
 $('.songProgress span').textContent=filmClock(position);
 $('.songProgress b').style.transform='scaleX('+(track?position/sounds._trackDuration(track):0)+')';
}
