const MASTER_LEVEL=.86,DEFAULT_MUSIC_VOLUME=80;
const MUSIC_MIX_PRESETS={
 paddock:{level:.43,ramp:.45,lanes:{lead:.83,counter:.68,harmony:.82,arp:.88,pad:.92,bass:.78,drums:.60}},
 countdown:{level:.50,ramp:.22,lanes:{lead:1,counter:1,harmony:1,arp:1,pad:1,bass:1,drums:1}},
 race:{level:.54,ramp:.24,lanes:{lead:1,counter:1,harmony:1,arp:1,pad:1,bass:1,drums:1}},
 boost:{level:.58,ramp:.16,lanes:{lead:1.08,counter:1.06,harmony:1.05,arp:1.08,pad:1,bass:1.04,drums:1.05}},
 pause:{level:.46,ramp:0,levelRamp:.18,lanes:{lead:0,counter:0,harmony:0,arp:0,pad:1,bass:1,drums:1}},
 flash:{level:.42,ramp:.14,lanes:{lead:.35,counter:.35,harmony:.45,arp:.55,pad:1,bass:.72,drums:.45}},
 finish:{level:.32,ramp:.45,lanes:{lead:.24,counter:.24,harmony:.78,arp:.72,pad:.94,bass:.62,drums:.22}},
 overview:{level:.44,ramp:.32,lanes:{lead:.64,counter:.64,harmony:.90,arp:.94,pad:1,bass:.80,drums:.65}},
 broadcast:{level:.50,ramp:.28,lanes:{lead:1,counter:1,harmony:1,arp:1,pad:1,bass:1,drums:1}}
};
function isBottomQuarterRank(subject,meet){
 if(!subject||!meet?.racers||meet.racers.length<=1||typeof standings!=='function')return false;
 const active=standings(meet).filter(r=>r.outAt===null);
 if(active.length<=1)return false;
 const rank=active.indexOf(subject)+1;
 return rank>0&&rank>active.length*.75;
}
function computeRaceMusicState(subject,meet,casting=false,fromPause=false){
 const b=subject?.b||{};
 let preset=casting?'broadcast':'race';
 if((subject?.flash||0)>.25)preset='flash';
 else if((b.jet||0)>.35||b.flight)preset='boost';
 const finalPush=!meet?.rule?.freeRoam&&((Number.isFinite(subject?.goalLaps)&&subject.goalLaps>1&&subject.laps+1>=subject.goalLaps)||(Number.isFinite(meet?.deadline)&&meet.deadline-meet.time<=15));
 const backPack=isBottomQuarterRank(subject,meet);
 const heat=sat(subject?.alertHeat||0);
 const leadTrack=heat>1e-4?lerp(.035,1,Math.pow(1-heat,2.2)):1;
 let stemMods=null;
 if(finalPush||backPack||heat>1e-4){
  stemMods={
   lead:(finalPush?1.08:1)*leadTrack,
   arp:finalPush?1.06:1,
   bass:backPack?1.42:1,
   drums:(finalPush?1.06:1)*(backPack?1.38:1)
  };
 }
 const ramp=fromPause?.50:(heat>1e-4?.06:null);
 return {preset,stemMods,ramp};
}
// Relative to the current race mix. Only the accompaniment and effects returns
// move, so boost, rank, off-track and pause controls still own their stems.
const COURSE_MUSIC_PLACES={
 '灯塔大弯':{counter:1.40,arp:1.20,space:1.15},
 '港口长弧':{harmony:1.32,pad:1.18,space:1.26},
 '北岸回头弯':{harmony:1.38,pad:.72,space:1.38},
 '赤礁双水道':{arp:1.28,counter:1.35,space:1.48},
 '外海长弧':{pad:1.35,space:.82},
 '灯船折线':{arp:1.38,counter:1.20,space:1.15},
 '北港外弧':{pad:1.50,arp:.76,space:1.36},
 '内港 S 弯':{harmony:1.26,pad:.80,space:.84},
 '上层桥面':{harmony:1.35,arp:1.32,space:.78},
 '桥下航道':{harmony:.74,counter:1.22,space:2.15},
 '盐台外弯':{pad:1.28,counter:1.26,space:1.45},
 '南岸折返':{harmony:1.43,arp:1.30,pad:.72,space:.72},
 '西栈桥':{arp:1.46,harmony:1.24,space:.82},
 '船坞盆地':{arp:.77,counter:1.45,space:1.56},
 '外港双桥':{arp:1.26,harmony:1.2,space:.92},
 '冰脊长坡':{pad:1.43,counter:1.23,space:1.22},
 '雪峰折返':{counter:1.50,pad:1.34,space:1.35},
 '西侧熔岩脊':{harmony:1.35,arp:1.25,pad:.76,space:.80},
 '火山回头弯':{counter:1.28,harmony:1.40,space:1.45},
 '黑沙海湾':{arp:.64,harmony:.77,pad:1.40,space:1.25},
 '林场发卡':{arp:1.38,harmony:1.17,space:.78},
 '山口折返':{counter:1.40,pad:1.26,space:1.36},
 '山麓双线':{harmony:1.34,arp:1.27,space:.82},
 '松风垭口':{arp:1.22,harmony:1.12,space:.90},
 '鹰嘴涧':{counter:1.46,arp:1.23,space:1.68},
 '云顶吊桥':{pad:1.48,counter:1.24,harmony:.85,space:1.40},
 '林场归途':{harmony:1.34,arp:1.36,pad:.82,space:.85},
 '冰川开阔地':{pad:1.40,arp:.82,space:.72},
 '冰湖大弧':{counter:1.26,space:.82},
 '钟楼大街':{counter:1.37,harmony:1.12,space:1.15},
 '拱廊市集':{arp:1.34,space:1.54},
 '钟楼直道':{counter:1.37,pad:1.18,space:1.15}
};
const CAVE_MUSIC={counter:1.34,arp:1.30,harmony:.72,pad:.88,space:1.76};
const CREEK_MUSIC={counter:1.28,arp:.80,pad:1.30,space:1.37};
function courseMusicPlace(subject){
 const {r,progress,line}=subject;
 if(line===MAIN_LINE&&r.caves?.some(([start,end])=>progress>=start&&progress<end))return CAVE_MUSIC;
 if(line!==MAIN_LINE&&r.topology.lines.get(line)?.surface==='creek')return CREEK_MUSIC;
 return COURSE_MUSIC_PLACES[r.topology.sectionAt(progress).name]??null;
}
class Sound{
 constructor(){
  this.ctx=null;this.on=true;this.musicOn=true;this.failed=false;this.musicVolume=DEFAULT_MUSIC_VOLUME;
  this.musicLanes=TideMusicEngine.LANES.slice();
  this.directorMix=Object.fromEntries(this.musicLanes.map(k=>[k,1]));
  this.laneControl=Object.fromEntries(this.musicLanes.map(k=>[k,null]));
  this.laneApplied=Object.fromEntries(this.musicLanes.map(k=>[k,1]));
  this.musicPreset='race';this.musicTargetLevel=.54;this.resumeFadeUntil=0;this.resumeLanes=null;
  this.musicCourse=-1;this.musicTrack=null;this.musicPlaying=false;this.musicPaused=false;
  this.desiredCourse=-1;this.desiredPlay=false;this.desiredRestart=false;
  this.schedTimer=null;this.playAnchorCtx=0;this.playOffsetSec=0;this.schedCursor=0;this.scheduledCycle=0;
  this.pulseWaves=new Map();this.irCache=new Map();
  this.musicComp=null;this.musicGain=null;this.musicSession=null;this.laneBuses=null;
  this.duckBus=null;this.delayIn=null;this.reverbIn=null;this.metalBuf=null;this.rideMetalBuf=null;
  this.duckDepth=0;this.space=1;this.wetGains=null;
 }
 arm(){
  if(!this.on||this.failed)return;
  try{if(!this.ctx){
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC){this.failed=true;return;}
   const c=this.ctx=new AC(),master=this.master=c.createGain();master.gain.value=MASTER_LEVEL;
   // Catch peaks when race cues, motor and music coincide.
   const limiter=c.createDynamicsCompressor();
   limiter.threshold.value=-4;limiter.knee.value=0;limiter.ratio.value=20;
   limiter.attack.value=.001;limiter.release.value=.1;
   master.connect(limiter);limiter.connect(c.destination);
   const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=640;
   const motor=this.motor=c.createOscillator();motor.type='sawtooth';motor.frequency.value=42;
   const gain=this.gain=c.createGain();gain.gain.value=0;motor.connect(lp);lp.connect(gain);gain.connect(master);motor.start();
   const n=c.createBuffer(1,c.sampleRate*2,c.sampleRate),a=n.getChannelData(0),rr=rng(583103);
   for(let i=0;i<a.length;i++)a[i]=rr()*2-1;this.foamNoise=n;
   const src=c.createBufferSource(),filter=this.filter=c.createBiquadFilter(),water=this.water=c.createGain();
   src.buffer=n;src.loop=true;filter.type='bandpass';filter.frequency.value=860;filter.Q.value=.55;water.gain.value=0;
   const hullFilter=c.createBiquadFilter(),hull=this.hull=c.createGain();
   hullFilter.type='lowpass';hullFilter.frequency.value=520;hullFilter.Q.value=.85;hull.gain.value=0;
   src.connect(hullFilter);hullFilter.connect(hull);hull.connect(master);
   src.connect(filter);filter.connect(water);water.connect(master);src.start();
   this._initMusicBus();
  }
  if(this.master)this.master.gain.setTargetAtTime(MASTER_LEVEL,this.ctx.currentTime,.02);
  if(this.ctx.state==='suspended')this.ctx.resume().then(()=>this._flushDesiredMusic()).catch(()=>{});
  else this._flushDesiredMusic();
  }catch(_){this.failed=true;}
 }
 _makeMetalBuffer(ratios,rand){
  const c=this.ctx,len=Math.floor(c.sampleRate*1.5),buf=c.createBuffer(1,len,c.sampleRate),ch=buf.getChannelData(0);
  for(let i=0;i<len;i++){const t=i/c.sampleRate;let m=0;for(let r=0;r<ratios.length;r++)m+=((t*ratios[r])%1)<.5?1:-1;ch[i]=(rand()*2-1)*.55+m*.16;}
  return buf;
 }
 _initMusicBus(){
  const c=this.ctx,comp=this.musicComp=c.createDynamicsCompressor();
  comp.threshold.value=-10;comp.knee.value=12;comp.ratio.value=3.2;comp.attack.value=.008;comp.release.value=.14;
  const g=this.musicGain=c.createGain();g.gain.value=0;
  g.connect(comp);comp.connect(this.master);
  const rand=TideMusicEngine.rng(918273);
  this.metalBuf=this._makeMetalBuffer([205.3,304.4,369.6,522.7,540.4,800.0],rand);
  this.rideMetalBuf=this._makeMetalBuffer([282.0,415.0,512.0,710.0,745.0,1105.0],rand);
 }
 _pulseWave(duty){
  const key=duty.toFixed(2);if(this.pulseWaves.has(key))return this.pulseWaves.get(key);
  const h=32,real=new Float32Array(h+1),imag=new Float32Array(h+1);
  for(let n=1;n<=h;n++)imag[n]=(2/(n*Math.PI))*Math.sin(n*Math.PI*duty)*Math.cos((n/h)*Math.PI*.5);
  const w=this.ctx.createPeriodicWave(real,imag,{disableNormalization:false});
  this.pulseWaves.set(key,w);return w;
 }
 _reverbBuffer(dampHz){
  const key=Math.round(dampHz||4400)+'-'+this.ctx.sampleRate;
  if(this.irCache.has(key))return this.irCache.get(key);
  const ir=TideMusicEngine.generateReverbIR(this.ctx.sampleRate,2.0,dampHz);
  const buf=this.ctx.createBuffer(2,ir.length,this.ctx.sampleRate);
  buf.getChannelData(0).set(ir.left);buf.getChannelData(1).set(ir.right);
  this.irCache.set(key,buf);return buf;
 }
 _effectiveLane(lane){
  return this.laneControl[lane]!==null?this.laneControl[lane]:(this.directorMix[lane]??1);
 }
 _rampParam(param,target,now,rampSec){
  if(rampSec<=.008){
   if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
   else{param.cancelScheduledValues?.(now);param.setValueAtTime(param.value,now);}
   param.linearRampToValueAtTime(target,now+.004);
  }else{
   if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
   else param.cancelScheduledValues?.(now);
   param.setTargetAtTime(target,now,Math.max(.012,rampSec/3));
  }
 }
 _applyLaneGains(rampSec=.25,force=false){
  if(!this.ctx||!this.laneBuses)return;
  const now=this.ctx.currentTime;
  if(this.resumeLanes&&now>=this.resumeFadeUntil)this.resumeLanes=null;
  for(const lane of this.musicLanes){
   const bus=this.laneBuses[lane];if(!bus)continue;
   const target=this._effectiveLane(lane);
   if(!force&&Math.abs((this.laneApplied[lane]??target)-target)<=1e-4)continue;
   let r=rampSec;
   if(r>.008){
    if(this.resumeLanes?.has(lane)&&now<this.resumeFadeUntil)r=Math.max(r,Math.max(.18,this.resumeFadeUntil-now));
    else if(lane!=='lead')r=Math.max(r,.28);
   }
   this.laneApplied[lane]=target;
   this._rampParam(bus.dry.gain,target,now,r);
   this._rampParam(bus.del.gain,target,now,r);
   this._rampParam(bus.rev.gain,target,now,r);
  }
 }
 _applyMusicLevel(rampSec=.25){
  if(!this.ctx||!this.musicGain)return;
  const target=this.on&&this.musicOn&&this.musicPlaying?this.musicTargetLevel*2*this.musicVolume/100:0;
  this._rampParam(this.musicGain.gain,target,this.ctx.currentTime,Math.max(.02,rampSec));
 }
 setMusicVolume(percent){
  if(!Number.isFinite(percent))return;
  this.musicVolume=clamp(percent,0,100);
  this._applyMusicLevel(.07);
 }
 // Internal game-system API for programmatic per-stem scheduling (not player-facing).
 setMusicLane(lane,level,rampSec=.22){
  if(!Object.hasOwn(this.laneControl,lane))return false;
  this.laneControl[lane]=level===null||level===undefined||level==='auto'?null:clamp(typeof level==='boolean'?(level?1:0):Number(level),0,1.60);
  this._applyLaneGains(rampSec);return true;
 }
 setMusicMix(mix,rampSec=.25){
  if(!mix||typeof mix!=='object')return;
  for(const [lane,val] of Object.entries(mix))if(Object.hasOwn(this.laneControl,lane)){
   this.laneControl[lane]=val===null||val===undefined||val==='auto'?null:clamp(typeof val==='boolean'?(val?1:0):Number(val),0,1.60);
  }
  this._applyLaneGains(rampSec);
 }
 releaseMusicLane(lane,rampSec=.25){
  if(!Object.hasOwn(this.laneControl,lane))return;
  this.laneControl[lane]=null;this._applyLaneGains(rampSec);
 }
 releaseMusicMix(rampSec=.25){
  for(const lane of this.musicLanes)this.laneControl[lane]=null;
  this._applyLaneGains(rampSec);
 }
 setMusicPreset(name,rampSec=null){
  const preset=MUSIC_MIX_PRESETS[name];if(!preset)return false;
  this.musicPreset=name;this.musicTargetLevel=preset.level;
  for(const lane of this.musicLanes)this.directorMix[lane]=preset.lanes[lane]??1;
  const r=rampSec??preset.ramp;
  this._applyLaneGains(r);this._applyMusicLevel(rampSec??preset.levelRamp??preset.ramp);return true;
 }
 getMusicState(){
  const effectiveLanes={};
  for(const lane of this.musicLanes)effectiveLanes[lane]=this._effectiveLane(lane);
  return {
   courseId:this.musicCourse,trackId:this.musicTrack?.id??null,
   playing:this.musicPlaying,paused:this.musicPaused,
   preset:this.musicPreset,level:this.musicTargetLevel,
   directorMix:{...this.directorMix},laneControl:{...this.laneControl},effectiveLanes
  };
 }
 _teardownSession(fadeSec=.03){
  if(this.schedTimer){clearInterval(this.schedTimer);this.schedTimer=null;}
  if(this.musicSession&&this.ctx){
   const old=this.musicSession,now=this.ctx.currentTime;
   try{
    old.gain.cancelScheduledValues(now);old.gain.setValueAtTime(old.gain.value,now);
    old.gain.linearRampToValueAtTime(0,now+fadeSec);
    setTimeout(()=>{try{old.disconnect();}catch(_){}},Math.round(fadeSec*1000)+45);
   }catch(_){}
  }
  this.musicSession=null;this.laneBuses=null;this.duckBus=null;this.delayIn=null;this.reverbIn=null;this.wetGains=null;
 }
 _buildSession(track){
  const c=this.ctx,now=c.currentTime;
  const session=c.createGain();session.gain.setValueAtTime(.0001,now);session.gain.linearRampToValueAtTime(track.fx.trim??1,now+.035);
  session.connect(this.musicGain);
  const dryBus=c.createGain();dryBus.connect(session);
  const duckBus=c.createGain();duckBus.gain.value=1;duckBus.connect(dryBus);

  // Tempo-synced ping-pong stereo delay
  const delayIn=c.createGain(),split=c.createChannelSplitter(2),merge=c.createChannelMerger(2);
  const dSec=track.fx.delayTimeBeats*(60/track.bpm);
  const delL=c.createDelay(2),delR=c.createDelay(2);delL.delayTime.value=delR.delayTime.value=dSec;
  const dampL=c.createBiquadFilter(),dampR=c.createBiquadFilter();
  dampL.type=dampR.type='lowpass';dampL.frequency.value=dampR.frequency.value=3000;
  const fbL=c.createGain(),fbR=c.createGain();fbL.gain.value=fbR.gain.value=track.fx.delayFeedback;
  const delWet=c.createGain();delWet.gain.value=track.fx.delayWet*this.space;
  delayIn.connect(split);split.connect(delL,0);split.connect(delR,1);
  delL.connect(dampL);delR.connect(dampR);
  dampL.connect(fbL);dampR.connect(fbR);fbL.connect(delR);fbR.connect(delL);
  dampL.connect(merge,0,0);dampR.connect(merge,0,1);merge.connect(delWet);delWet.connect(session);

  // Cached Schroeder-Moorer convolution reverb
  const reverbIn=c.createGain(),conv=c.createConvolver(),revWet=c.createGain();
  conv.normalize=false;conv.buffer=this._reverbBuffer(track.fx.reverbDamp);
  revWet.gain.value=track.fx.reverbWet*this.space;
  this.wetGains={delay:delWet.gain,reverb:revWet.gain};
  reverbIn.connect(conv);conv.connect(revWet);revWet.connect(session);

  // Dedicated per-lane gain buses (dry + delay + reverb) for click-free internal stem control
  const laneBuses={};
  for(const lane of this.musicLanes){
   const lvl=this._effectiveLane(lane);
   this.laneApplied[lane]=lvl;
   const dry=c.createGain(),del=c.createGain(),rev=c.createGain();
   dry.gain.value=del.gain.value=rev.gain.value=lvl;
   dry.connect(lane==='pad'||lane==='arp'||lane==='bass'?duckBus:dryBus);
   del.connect(delayIn);rev.connect(reverbIn);
   laneBuses[lane]={dry,del,rev};
  }
  this.musicSession=session;this.laneBuses=laneBuses;this.duckBus=duckBus;
  this.delayIn=delayIn;this.reverbIn=reverbIn;this.duckDepth=track.fx.duckDepth||0;
 }
 _scheduleMelodic(ev,when,bpm){
  const c=this.ctx,p=TideMusicEngine.PATCHES[ev.patch],bus=this.laneBuses?.[ev.lane];
  if(!c||!p||!bus)return;
  const dur=Math.max(.03,ev.durBeats*(60/bpm)),env=p.env,peak=Math.max(.0001,ev.vel*p.gain);
  const atkEnd=when+Math.min(Math.max(.002,env.a),dur),relStart=when+dur,relDur=Math.max(.02,env.r);
  const tailEnd=env.s<=0?atkEnd+Math.max(.04,env.d):relStart+relDur,stopAt=Math.max(relStart+relDur,tailEnd)+.04;
  const vg=c.createGain();vg.gain.setValueAtTime(.0001,when);vg.gain.linearRampToValueAtTime(peak,atkEnd);
  if(env.s<=0){
   vg.gain.exponentialRampToValueAtTime(.0001,tailEnd);
  }else{
   const susLvl=Math.max(.0001,peak*env.s),decEnd=atkEnd+Math.max(.005,env.d);
   if(relStart>=decEnd){
    vg.gain.linearRampToValueAtTime(susLvl,decEnd);
    vg.gain.setValueAtTime(susLvl,relStart);
   }else if(relStart>atkEnd){
    vg.gain.linearRampToValueAtTime(Math.max(.0001,lerp(peak,susLvl,(relStart-atkEnd)/(decEnd-atkEnd))),relStart);
   }
   vg.gain.exponentialRampToValueAtTime(.0001,relStart+relDur);
  }
  const panner=c.createStereoPanner();panner.pan.value=clamp(ev.pan||0,-.9,.9);
  let out=vg;
  if(p.filter){
   const f=p.filter,flt=c.createBiquadFilter(),scale=(.65+.45*ev.vel)*(ev.cutoffScale||1);
   flt.type='lowpass';flt.Q.value=f.q;
   flt.frequency.setValueAtTime(clamp(f.f0*scale,30,18000),when);
   flt.frequency.linearRampToValueAtTime(clamp(f.fPeak*scale,30,18000),when+Math.max(.002,f.fAttack));
   flt.frequency.exponentialRampToValueAtTime(clamp(f.fSustain*scale,30,18000),when+Math.max(.002,f.fAttack)+Math.max(.02,f.fDecay));
   if(p.lfoRate){const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=p.lfoRate;lg.gain.value=p.lfoDepth||180;lfo.connect(lg);lg.connect(flt.frequency);lfo.start(when);lfo.stop(stopAt);}
   vg.connect(flt);out=flt;
  }
  out.connect(panner);panner.connect(bus.dry);
  let ds=null,rs=null;
  if(p.delaySend){ds=c.createGain();ds.gain.value=p.delaySend;panner.connect(ds);ds.connect(bus.del);}
  if(p.reverbSend){rs=c.createGain();rs.gain.value=p.reverbSend;panner.connect(rs);rs.connect(bus.rev);}
  const cleanup=()=>{try{panner.disconnect();ds?.disconnect();rs?.disconnect();}catch(_){}};
  const startHz=ev.slideHz||ev.hz,slideSec=ev.slideSec||.06;
  const setWave=(osc,t)=>{if(t.startsWith('pulse'))osc.setPeriodicWave(this._pulseWave(Number(t.slice(5))/100||.5));else osc.type=t;};
  if(p.kind==='dualOsc'||p.kind==='pad'||p.kind==='bass'||p.kind==='flute'||p.kind==='musette'||p.kind==='bowed'||p.kind==='choir'){
   const count=(p.kind==='pad'||p.kind==='musette'||p.kind==='choir')?3:(p.kind==='flute'||p.kind==='bowed')?2:(p.subTri||p.snapOct?3:2),det=p.detune||0;
   for(let i=0;i<count;i++){
    const osc=c.createOscillator(),g=c.createGain();let ratio=1,stopVoice=stopAt;
    if(p.kind==='dualOsc'){
     if(i===0){setWave(osc,p.oscA);ratio=Math.pow(2,-det/1200);g.gain.value=p.mixA*.65;}
     else if(i===1){setWave(osc,p.oscB);ratio=Math.pow(2,det/1200);g.gain.value=p.mixB*.65;}
     else{osc.type='triangle';ratio=.5;g.gain.value=p.subTri*.65;}
    }else if(p.kind==='musette'){
     if(i===0){setWave(osc,'pulse35');ratio=1;g.gain.value=.36;}
     else{osc.type='sawtooth';ratio=Math.pow(2,(i===1?-det:det)/1200);g.gain.value=.28;}
    }else if(p.kind==='bowed'){
     osc.type=i===0?'sawtooth':'triangle';ratio=Math.pow(2,(i===0?-det:det)/1200);g.gain.value=i===0?.44:.36;
    }else if(p.kind==='choir'){
     if(i<2){osc.type='sawtooth';ratio=Math.pow(2,(i===0?-det:det)/1200);g.gain.value=.32;}
     else{osc.type='triangle';ratio=2;g.gain.value=.16;}
    }else if(p.kind==='pad'){
     if(i<2){osc.type='sawtooth';ratio=Math.pow(2,(i?det:-det)/1200);g.gain.value=.34;}
     else{osc.type='triangle';ratio=2;g.gain.value=(p.octMix||.25)*.45;}
    }else if(p.kind==='bass'){
     if(i===0){setWave(osc,p.oscA);g.gain.value=p.mixA*.65;}
     else if(i===1){osc.type='sine';g.gain.value=p.mixB*.65;}
     else{osc.type='triangle';ratio=2;g.gain.setValueAtTime(p.snapOct*.65,when);g.gain.exponentialRampToValueAtTime(.0001,when+.08);stopVoice=when+.09;}
    }else{osc.type=i===0?'sine':'triangle';g.gain.value=i===0?.74:.26;}
    osc.frequency.setValueAtTime(startHz*ratio,when);
    if(ev.slideHz)osc.frequency.linearRampToValueAtTime(ev.hz*ratio,when+slideSec);
    if(p.vibrato&&i<2){
     const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=p.vibrato.rate;
     lg.gain.setValueAtTime(0,when);lg.gain.setValueAtTime(0,when+p.vibrato.delay);
     lg.gain.linearRampToValueAtTime(ev.hz*ratio*p.vibrato.depth,when+p.vibrato.delay+.14);
     lfo.connect(lg);lg.connect(osc.frequency);lfo.start(when);lfo.stop(stopAt);
    }
    osc.connect(g);g.connect(vg);osc.start(when);osc.stop(stopVoice);
    if(i===0)osc.onended=cleanup;
   }
   if(((p.kind==='flute'&&p.breath)||(p.kind==='bowed'&&p.rosin))&&this.foamNoise){
    const ns=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();
    ns.buffer=this.foamNoise;bp.type='bandpass';
    bp.frequency.value=p.kind==='bowed'?2450:ev.hz*(p.chiff?3.1:2.1);bp.Q.value=p.kind==='bowed'?1.8:2.2;
    ng.gain.setValueAtTime(p.kind==='bowed'?p.rosin:p.breath,when);
    ng.gain.exponentialRampToValueAtTime(.0001,when+(p.kind==='bowed'?.10:.12));
    ns.connect(bp);bp.connect(ng);ng.connect(vg);ns.start(when);ns.stop(when+.15);
   }
   if(p.click&&p.kind==='dualOsc'&&this.foamNoise){
    const ns=c.createBufferSource(),ng=c.createGain();ns.buffer=this.foamNoise;
    ng.gain.setValueAtTime(p.click,when);ng.gain.exponentialRampToValueAtTime(.0001,when+.012);
    ns.connect(ng);ng.connect(vg);ns.start(when);ns.stop(when+.018);
   }
  }else if(p.kind==='mallet'){
   const det=p.shimmerDetune?Math.pow(2,p.shimmerDetune/1200):1;
   for(let i=0;i<p.partials.length;i++){
    const [ratio,amp,tau]=p.partials[i],f=ev.hz*ratio;if(f>18000)continue;
    const osc=c.createOscillator(),pg=c.createGain();osc.type='sine';osc.frequency.setValueAtTime(f,when);
    pg.gain.setValueAtTime(Math.max(.0001,amp),when);pg.gain.exponentialRampToValueAtTime(.0001,when+Math.max(.04,tau*3.5));
    osc.connect(pg);pg.connect(vg);osc.start(when);osc.stop(Math.min(stopAt,when+Math.max(.06,tau*3.6)));
    if(i===0)osc.onended=cleanup;
    if(i===0&&p.shimmerDetune){
     const sh=c.createOscillator(),sg=c.createGain();sh.type='sine';sh.frequency.setValueAtTime(f*det,when);
     sg.gain.setValueAtTime(Math.max(.0001,amp*.35),when);sg.gain.exponentialRampToValueAtTime(.0001,when+Math.max(.04,tau*3.5));
     sh.connect(sg);sg.connect(vg);sh.start(when);sh.stop(Math.min(stopAt,when+Math.max(.06,tau*3.6)));
    }
   }
   if(p.click&&this.foamNoise){
    const ns=c.createBufferSource(),ng=c.createGain();ns.buffer=this.foamNoise;
    ng.gain.setValueAtTime(p.click,when);ng.gain.exponentialRampToValueAtTime(.0001,when+.015);
    ns.connect(ng);ng.connect(vg);ns.start(when);ns.stop(when+.02);
   }
  }
 }
 _scheduleDrum(ev,when){
  const c=this.ctx,k=ev.drum,bus=this.laneBuses?.drums;if(!c||!bus)return;
  const g=c.createGain(),pan=c.createStereoPanner();pan.pan.value=clamp(ev.pan||0,-.9,.9);
  g.connect(pan);pan.connect(bus.dry);
  const rs=c.createGain();rs.gain.value=k==='kick'?.03:k==='cannon'?.45:k==='shipBell'?.40:k==='cymbal'||k==='timpani'?.36:k==='taiko'?.28:k==='sleigh'?.26:.18;pan.connect(rs);rs.connect(bus.rev);
  const cleanup=()=>{try{pan.disconnect();rs.disconnect();}catch(_){}};
  if(k==='kick'){
   const o=c.createOscillator();o.frequency.setValueAtTime(170,when);o.frequency.exponentialRampToValueAtTime(48,when+.042);
   g.gain.setValueAtTime(.86*ev.vel,when);g.gain.exponentialRampToValueAtTime(.0001,when+.23);
   o.connect(g);o.start(when);o.stop(when+.25);o.onended=cleanup;
   const clk=c.createOscillator(),cg=c.createGain();clk.type='triangle';clk.frequency.setValueAtTime(1250,when);clk.frequency.exponentialRampToValueAtTime(220,when+.014);
   cg.gain.setValueAtTime(.22*ev.vel,when);cg.gain.exponentialRampToValueAtTime(.0001,when+.018);
   clk.connect(cg);cg.connect(pan);clk.start(when);clk.stop(when+.02);
   if(this.duckBus&&this.duckDepth>.01&&this._effectiveLane('drums')>.15){
    const dip=Math.max(.35,1-this.duckDepth*ev.vel*Math.min(1,this._effectiveLane('drums')));
    this.duckBus.gain.setValueAtTime(1,when);this.duckBus.gain.linearRampToValueAtTime(dip,when+.007);
    this.duckBus.gain.exponentialRampToValueAtTime(1,when+.18);
   }
  }else if(k==='snare'||k==='brush'||k==='clap'||k==='shaker'||k==='tamb'){
   const ns=c.createBufferSource(),flt=c.createBiquadFilter();ns.buffer=this.foamNoise;
   flt.type=k==='snare'||k==='brush'||k==='clap'?'bandpass':'highpass';
   flt.frequency.value=k==='snare'?2250:k==='brush'?2650:k==='clap'?1650:k==='shaker'?6400:7600;
   flt.Q.value=k==='brush'?1.35:1;
   const dur=k==='snare'?.165:k==='brush'?.125:k==='clap'?.185:k==='tamb'?.115:.065;
   const peak=(k==='shaker'||k==='tamb'?.24:k==='snare'?.60:.55)*ev.vel;
   g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(peak,when+(k==='brush'||k==='shaker'?.010:.002));
   g.gain.exponentialRampToValueAtTime(.0001,when+dur);
   ns.connect(flt);flt.connect(g);ns.start(when);ns.stop(when+dur+.02);ns.onended=cleanup;
   if(k==='snare'){
    const body=c.createOscillator(),bg=c.createGain();
    body.frequency.setValueAtTime(215,when);body.frequency.exponentialRampToValueAtTime(132,when+.038);
    bg.gain.setValueAtTime(.36*ev.vel,when);bg.gain.exponentialRampToValueAtTime(.0001,when+.095);
    body.connect(bg);bg.connect(pan);body.start(when);body.stop(when+.11);
   }
  }else if(k==='ch'||k==='oh'||k==='ride'||k==='cymbal'){
   const ns=c.createBufferSource(),hp=c.createBiquadFilter();
   ns.buffer=k==='ride'?this.rideMetalBuf:this.metalBuf;hp.type='highpass';
   hp.frequency.value=k==='ch'?7400:k==='oh'?6800:4600;
   const dur=k==='ch'?.055:k==='oh'?.18:k==='ride'?.34:1.15,peak=(k==='ch'?.27:k==='cymbal'?.30:.24)*ev.vel;
   g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(peak,when+(k==='cymbal'?.01:.002));
   g.gain.exponentialRampToValueAtTime(.0001,when+dur);
   ns.connect(hp);hp.connect(g);ns.start(when);ns.stop(when+dur+.02);ns.onended=cleanup;
   if(k==='ride'){const bell=c.createOscillator(),bg=c.createGain();bell.frequency.value=492;bg.gain.setValueAtTime(.06*ev.vel,when);bg.gain.exponentialRampToValueAtTime(.0001,when+.35);bell.connect(bg);bg.connect(pan);bell.start(when);bell.stop(when+.36);}
  }else if(k==='rim'||k==='wood'||k.startsWith('tom')||k==='taiko'||k==='timpani'){
   const o=c.createOscillator();
   const fHi=k==='rim'?880:k==='wood'?685:k==='taiko'?116:k==='timpani'?99:k==='tomH'?245:k==='tomM'?182:136;
   const fLo=k==='rim'?540:k==='wood'?685:k==='taiko'?54:k==='timpani'?65:k==='tomH'?128:k==='tomM'?92:68;
   const dur=k==='rim'?.045:k==='wood'?.06:k==='timpani'?.52:k==='taiko'?.36:.22;
   o.frequency.setValueAtTime(fHi,when);if(fLo!==fHi)o.frequency.exponentialRampToValueAtTime(fLo,when+(k==='timpani'?.06:.04));
   g.gain.setValueAtTime((k==='taiko'||k==='timpani'?.64:.36)*ev.vel,when);g.gain.exponentialRampToValueAtTime(.0001,when+dur);
   o.connect(g);o.start(when);o.stop(when+dur+.02);o.onended=cleanup;
  }else if(k==='marchSnare'||k==='castanet'||k==='sleigh'){
   const ns=c.createBufferSource(),flt=c.createBiquadFilter();ns.buffer=this.foamNoise;
   flt.type=k==='sleigh'?'highpass':'bandpass';
   flt.frequency.value=k==='sleigh'?5800:k==='castanet'?1850:2350;
   flt.Q.value=k==='castanet'?2.2:1.3;
   const dur=k==='sleigh'?.16:k==='castanet'?.035:.11;
   g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime((k==='sleigh'?.26:.56)*ev.vel,when+.002);
   g.gain.exponentialRampToValueAtTime(.0001,when+dur);
   ns.connect(flt);flt.connect(g);ns.start(when);ns.stop(when+dur+.02);ns.onended=cleanup;
  }else if(k==='cannon'){
   const o=c.createOscillator();
   o.frequency.setValueAtTime(108,when);o.frequency.exponentialRampToValueAtTime(36,when+.16);
   g.gain.setValueAtTime(.74*ev.vel,when);g.gain.exponentialRampToValueAtTime(.0001,when+.85);
   o.connect(g);o.start(when);o.stop(when+.90);o.onended=cleanup;
   const ns=c.createBufferSource(),lp=c.createBiquadFilter(),ng=c.createGain();
   ns.buffer=this.foamNoise;lp.type='lowpass';lp.frequency.value=520;
   ng.gain.setValueAtTime(.70*ev.vel,when);ng.gain.exponentialRampToValueAtTime(.0001,when+.72);
   ns.connect(lp);lp.connect(ng);ng.connect(pan);ns.start(when);ns.stop(when+.78);
  }else if(k==='shipBell'){
   const parts=[[1,.26,1.2],[2,.14,.75],[2.42,.08,.5],[3.01,.06,.35]];
   for(let i=0;i<parts.length;i++){
    const [ratio,amp,dur]=parts[i],o=c.createOscillator(),bg=c.createGain();
    o.frequency.value=740*ratio;
    bg.gain.setValueAtTime(amp*ev.vel,when);bg.gain.exponentialRampToValueAtTime(.0001,when+dur);
    o.connect(bg);bg.connect(pan);o.start(when);o.stop(when+dur+.04);
    if(i===0)o.onended=cleanup;
   }
  }
 }
 _trackDuration(track){return track.bars*track.beatsPerBar*(60/track.bpm);}
 _startTrackPlayback(track,offsetSec){
  if(!this.ctx||!this.musicGain)return;
  this._teardownSession(.03);
  this._buildSession(track);
  const dur=this._trackDuration(track),secPerBeat=60/track.bpm;
  this.playOffsetSec=mod(offsetSec,dur);this.playAnchorCtx=this.ctx.currentTime+.045;this.scheduledCycle=0;
  const targetBeat=this.playOffsetSec/secPerBeat;
  this.schedCursor=track.events.findIndex(e=>e.timeBeats>=targetBeat);
  if(this.schedCursor<0)this.schedCursor=track.events.length;
  this.musicPlaying=true;this.musicPaused=false;this._applyMusicLevel(.18);
  const lookahead=.14;
  this.schedTimer=setInterval(()=>{
   if(!this.musicPlaying||!this.ctx||this.ctx.state!=='running')return;
   const horizon=this.ctx.currentTime+lookahead,events=track.events;
   if(!events.length)return;
   while(true){
    if(this.schedCursor>=events.length){this.scheduledCycle++;this.schedCursor=0;}
    const ev=events[this.schedCursor];
    const when=this.playAnchorCtx+(this.scheduledCycle*dur+ev.timeBeats*secPerBeat-this.playOffsetSec);
    if(when>horizon)break;
    if(when>=this.ctx.currentTime-.02){
     const at=Math.max(this.ctx.currentTime,when);
     if(ev.lane==='drums')this._scheduleDrum(ev,at);
     else this._scheduleMelodic(ev,at,track.bpm);
    }
    this.schedCursor++;
   }
  },25);
 }
 _flushDesiredMusic(){
  if(!this.ctx||this.ctx.state!=='running')return;
  if(!this.on||!this.musicOn||!this.desiredPlay||!TIDE_MUSIC_TRACKS.hasTrack(this.desiredCourse)){
   if(this.musicPlaying)this.pauseMusic();
   return;
  }
  const track=TIDE_MUSIC_TRACKS.getTrack(this.desiredCourse);
  const changed=this.musicCourse!==this.desiredCourse||this.desiredRestart;
  this.desiredRestart=false;
  if(!this.musicPlaying||changed){
   const offset=changed?0:this.playOffsetSec;
   this.musicCourse=this.desiredCourse;this.musicTrack=track;
   this._startTrackPlayback(track,offset);
  }
 }
 playMusic(courseId,restart=false){
  if(!TIDE_MUSIC_TRACKS.hasTrack(courseId)){this.stopMusic();return false;}
  this.desiredCourse=courseId;this.desiredPlay=true;if(restart)this.desiredRestart=true;
  if(!this.on||!this.musicOn){
   if(restart)this.playOffsetSec=0;
   this.musicCourse=courseId;this.musicTrack=TIDE_MUSIC_TRACKS.getTrack(courseId);
   if(this.musicPlaying)this.pauseMusic();
   return true;
  }
  if(!this.ctx||this.ctx.state!=='running'){
   if(restart)this.playOffsetSec=0;
   this.musicCourse=courseId;this.musicTrack=TIDE_MUSIC_TRACKS.getTrack(courseId);
   return true;
  }
  this._flushDesiredMusic();return true;
 }
 musicPosition(){
  if(!this.musicPlaying||!this.ctx||!this.musicTrack)return this.playOffsetSec;
  return mod(this.playOffsetSec+Math.max(0,this.ctx.currentTime-this.playAnchorCtx),this._trackDuration(this.musicTrack));
 }
 pauseMusic(){
  this.desiredPlay=false;
  this.playOffsetSec=this.musicPosition();
  this.musicPlaying=false;this.musicPaused=this.musicTrack!==null;
  this._teardownSession(.04);this._applyMusicLevel(.05);
 }
 stopMusic(){
  this.desiredPlay=false;this.desiredCourse=-1;this.desiredRestart=false;
  this.musicPlaying=false;this.musicPaused=false;this.musicCourse=-1;this.musicTrack=null;this.playOffsetSec=0;
  this._teardownSession(.06);this._applyMusicLevel(.06);
 }
 // Central internal music director invoked by the game state machine & loop.
 syncMusic(state){
  if(!state)return;
  const {courseId,active,restart=false,preset='race',stemMods=null,ramp=null}=state;
  if(!active||!this.on||!this.musicOn||!TIDE_MUSIC_TRACKS.hasTrack(courseId)){
   if(state.reset||!TIDE_MUSIC_TRACKS.hasTrack(courseId))this.stopMusic();
   else this.pauseMusic();
   return;
  }
  const place=state.place,space=place?.space??1;
  if(space!==this.space){
   this.space=space;
   // Crossfade the returns only. Leave the feedback loops and transport running.
   if(this.wetGains&&this.musicCourse===courseId){
    const fx=this.musicTrack.fx,now=this.ctx.currentTime;
    this._rampParam(this.wetGains.delay,fx.delayWet*space,now,.72);
    this._rampParam(this.wetGains.reverb,fx.reverbWet*space,now,.72);
   }
  }
  if(MUSIC_MIX_PRESETS[preset]){
   const p=MUSIC_MIX_PRESETS[preset],prevPreset=this.musicPreset;
   if(preset==='pause'){this.resumeFadeUntil=0;this.resumeLanes=null;}
   else if(prevPreset==='pause'&&this.ctx){this.resumeFadeUntil=this.ctx.currentTime+.52;this.resumeLanes=new Set(['lead','counter','harmony','arp']);}
   const levelChanged=prevPreset!==preset||Math.abs(this.musicTargetLevel-p.level)>1e-4;
   let lanesChanged=false;
   this.musicPreset=preset;this.musicTargetLevel=p.level;
   for(const lane of this.musicLanes){
    const base=p.lanes[lane]??1,scale=stemMods?.[lane];
    const next=clamp(base*(scale??1)*(place?.[lane]??1),0,1.60);
    if(Math.abs((this.directorMix[lane]??1)-next)>1e-4){this.directorMix[lane]=next;lanesChanged=true;}
   }
   const laneRamp=ramp!==null?ramp:p.ramp;
   const lvlRamp=p.levelRamp??(ramp!==null?Math.max(.12,ramp):p.ramp);
   if(lanesChanged)this._applyLaneGains(laneRamp);
   if(levelChanged)this._applyMusicLevel(lvlRamp);
  }
  this.playMusic(courseId,restart);
 }
 update(b,live,driver=null){const c=this.ctx;if(!c||!this.gain||!this.water||!this.hull)return;const now=c.currentTime,sp=sat(b.speed/43),on=this.on&&live;
  const land=b.land,lateral=sat(Math.abs(b.slip)/.55),wheelLoad=land*b.throttle*(1-sp);
  this.motor.frequency.setTargetAtTime(31+sp*73+b.throttle*(11+12*(1-b.contact))+b.jet*19+wheelLoad*12,now,.065);this.gain.gain.setTargetAtTime(on?.010+.028*sp+.019*b.throttle:0,now,.045);
  const kind=driver?tireMaterial(driver):b.surface,ice=kind==='ice',loose=kind==='sand'||kind==='snow'||kind==='gravel';
  const roadBand=ice?1640+2000*lateral:loose?510+720*sp:340+390*sp+1850*lateral;
  this.filter.frequency.setTargetAtTime(lerp(610+sp*815+b.jet*650+lateral*390,roadBand,land),now,.08);
  const wash=.075*sp+.13*lateral*sp+.115*b.jet,tire=sp*((loose?.095:ice?.047:.026)+.19*lateral+.05*b.brake);
  this.water.gain.setTargetAtTime(on?lerp(wash,tire,land)*b.contact:0,now,.055);
  this.hull.gain.setTargetAtTime(on?.32*b.slam:0,now,.020);
  this.master.gain.setTargetAtTime(this.on?MASTER_LEVEL:0,now,.025);
 }
 cue(name,strength=.5,hit=null){if(!this.on||!this.ctx||!this.master)return;
  if(name==='boost'&&this.foamNoise){
   const c=this.ctx,t=c.currentTime,air=c.createBufferSource(),band=c.createBiquadFilter(),gain=c.createGain(),bass=c.createOscillator(),low=c.createGain();
   air.buffer=this.foamNoise;band.type='bandpass';band.Q.value=.79;band.frequency.setValueAtTime(580,t);band.frequency.exponentialRampToValueAtTime(2700,t+.12);band.frequency.exponentialRampToValueAtTime(620,t+.43);
   gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.33,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.46);
   bass.frequency.setValueAtTime(114,t);bass.frequency.exponentialRampToValueAtTime(48,t+.16);low.gain.setValueAtTime(.17,t);low.gain.exponentialRampToValueAtTime(.001,t+.23);
   air.connect(band);band.connect(gain);gain.connect(this.master);bass.connect(low);low.connect(this.master);air.start(t);bass.start(t);air.stop(t+.47);bass.stop(t+.24);
   air.onended=()=>{air.disconnect();band.disconnect();gain.disconnect();};bass.onended=()=>{bass.disconnect();low.disconnect();};return;
  }
  if(name==='apex'){
   const c=this.ctx;
   for(const [delay,hz] of [[0,740],[.072,1109]]){
    const t=c.currentTime+delay,osc=c.createOscillator(),gain=c.createGain();
    osc.frequency.value=hz;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.045,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+.20);
    osc.connect(gain);gain.connect(this.master);osc.start(t);osc.stop(t+.22);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
   }
   return;
  }
  if(name==='switch'){
   const c=this.ctx,freq=({fan:330,jet:440,kicker:554,crane:185,yard:220})[hit?.kind]||330;
   this.cue('stamp',strength);
   for(const [delay,pitch] of [[0,freq],[.073,freq*1.5]]){
    const t=c.currentTime+delay,s=c.createOscillator(),gain=c.createGain();
    s.type='triangle';s.frequency.setValueAtTime(pitch*.75,t);s.frequency.exponentialRampToValueAtTime(pitch,t+.038);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.114,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+.27);
    s.connect(gain);gain.connect(this.master);s.start(t);s.stop(t+.28);
    s.onended=()=>{s.disconnect();gain.disconnect();};
   }
   return;
  }
  if(name==='impact'||name==='landing'||name==='scrape'){
   const c=this.ctx,t=c.currentTime,src=c.createBufferSource(),band=c.createBiquadFilter(),vol=c.createGain();
   const wet=hit?.wet,metal=['rail','lock','boom'].includes(hit?.kind),wood=['pier','mooring','buoy'].includes(hit?.kind);
   const landing=name==='landing',scrape=name==='scrape',tail=scrape?.135:metal?.24:wood?.125:wet?.36:landing?.21:.16;
   const bandHz=metal?3820:wood?610:wet?1450:landing?430:2190;
   src.buffer=this.foamNoise;band.type=wet&&!wood?'lowpass':'bandpass';band.Q.value=metal?3.2:wood?2.2:wet?.65:1.08;
   band.frequency.setValueAtTime(bandHz*(1+.65*strength),t);band.frequency.exponentialRampToValueAtTime(metal?1040:wood||landing?150:wet?240:680,t+tail);
   const level=scrape?.035+.105*strength:(landing?.05:.13)+.25*strength;
   vol.gain.setValueAtTime(.001,t);vol.gain.exponentialRampToValueAtTime(level,t+.01);vol.gain.exponentialRampToValueAtTime(.001,t+tail);
   src.connect(band);band.connect(vol);vol.connect(this.master);src.start(t);src.stop(t+tail+.02);src.onended=()=>{src.disconnect();band.disconnect();vol.disconnect();};return;
  }
  if(name==='stamp'){
   const c=this.ctx,t=c.currentTime,osc=c.createOscillator(),gain=c.createGain();osc.type='triangle';
   osc.frequency.setValueAtTime(136+strength*28,t);osc.frequency.exponentialRampToValueAtTime(43+strength*8,t+.17);
   gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.13+.12*strength,t+.013);gain.gain.exponentialRampToValueAtTime(.001,t+.23);
   osc.connect(gain);gain.connect(this.master);osc.start(t);osc.stop(t+.24);osc.onended=()=>{osc.disconnect();gain.disconnect();};return;
  }
  if(name==='count'||name==='count1'||name==='count2'||name==='count3'||name==='go'){
   this._playStartLight(name==='count'?'count1':name);return;
  }
  const notes={award1:[523,659,784,1047,1319],award2:[494,622,740,988],award3:[392,494,587],ignition:[185,277],select:[660,880],lap:[660,880,1109],finish:[587,740,880,1175],drift:[465,698],rescue:[260,167],boost:[314,628],pickup:[698,1046],item:[784,523]};
  const list=notes[name];if(!list)return;
  try{for(let i=0;i<list.length;i++){const c=this.ctx,s=c.createOscillator(),g=c.createGain(),t=c.currentTime+i*.068;
   s.type=name==='rescue'?'triangle':'sine';s.frequency.value=list[i];g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.115,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+(name==='finish'?.31:.18));
   s.connect(g);g.connect(this.master);s.start(t);s.stop(t+.36);s.onended=()=>{s.disconnect();g.disconnect();};}}catch(_){}
 }
 _playStartLight(kind){
  const c=this.ctx,t=c.currentTime;
  const specs={
   count1:{dur:.34,flt:[2100,900],parts:[['triangle',440,.23,.34],['sine',880,.06,.20],['sine',659.25,.04,.14]]},
   count2:{dur:.34,flt:[3200,1350],parts:[['sawtooth',440,.13,.30],['triangle',440,.15,.34],['sine',659.25,.07,.22],['sine',1318.51,.045,.10]]},
   count3:{dur:.38,flt:[4400,1900],parts:[['sawtooth',440,.14,.34],['triangle',440,.13,.38],['triangle',880,.13,.30],['sine',1318.51,.07,.20],['sine',1760,.04,.09]]},
   go:{dur:.60,flt:[8200,3400],parts:[['triangle',880,.21,.58],['sine',1318.51,.15,.54],['sine',1760,.13,.48],['sine',2637.02,.07,.30],['sawtooth',880,.065,.22]]}
  };
  const sp=specs[kind];if(!sp)return;
  try{
   const flt=c.createBiquadFilter(),bus=c.createGain();
   flt.type='lowpass';flt.Q.value=kind==='go'?1.2:1.6;
   flt.frequency.setValueAtTime(sp.flt[0],t);flt.frequency.exponentialRampToValueAtTime(sp.flt[1],t+sp.dur);
   bus.gain.value=1;flt.connect(bus);bus.connect(this.master);
   let lastOsc=null;
   for(const [type,freq,amp,decay] of sp.parts){
    const o=c.createOscillator(),g=c.createGain();
    o.type=type;o.frequency.setValueAtTime(freq*(kind==='go'?1.004:1.012),t);
    o.frequency.exponentialRampToValueAtTime(freq,t+.016);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+.005);
    g.gain.exponentialRampToValueAtTime(.0001,t+decay);
    o.connect(g);g.connect(flt);o.start(t);o.stop(t+decay+.03);
    if(!lastOsc||decay>=sp.dur-.05)lastOsc=o;
   }
   if(lastOsc)lastOsc.onended=()=>{try{flt.disconnect();bus.disconnect();}catch(_){}};
  }catch(_){}
 }
}
