const root=document.getElementById('tideglide');
root.dataset.playable='true';root.tabIndex=0;root.setAttribute('aria-label','掠潮 水陆两栖竞速');
if(window.location.protocol==='file:'){root.dataset.local='';document.documentElement.setAttribute('data-tide','');document.body.style.margin='0';document.body.style.background='#122f39';document.body.style.overflow='hidden';document.title='掠潮 · TIDEGLIDE';}

const shell=document.createElement('div');shell.innerHTML=GAME_MARKUP;root.appendChild(shell);
const $=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s));
let canvas=$('.world'),renderer;
function software(){const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;return new Soft(canvas);}
const cached=new Map(),fleets=new Map(),sounds=new Sound(),options=readSettings(),records=new Map();
sounds.on=options.sound;sounds.musicOn=options.music;sounds.setMusicVolume(options.musicVolume);
let index=options.track,vehicle=options.car,format=options.rule,r=courses[index],meet=null,g=freshTrial(r,0,vehicle);
function selectedRule(){return roomRule(FORMATS[format],options.players);}
let mode='menu',resumeTo='race',helpFrom='menu',countdown=gridDuration,gridWaves=null,win=null,itemQueued=false;
let gridSignal={held:false,armed:false};
let elapsed=0,last=0,accum=0,cs={},padOld=0,padAxis=0,padGas=0,padBrake=0,padSlide=false,padBoost=false;
let slow=0,fastFrames=0,quality=1,lastMap=-1,lastCount='',feedback='',feedbackUntil=0,menuSea=0,lastFilm=0,finishAge=0,finishCarry=0;
let steerPriority=1,held=new Set(),touchMap=new Map(),touch=!!window.matchMedia?.('(pointer: coarse)').matches;
const touchEnabled=()=>{root.dataset.touch=touch?'yes':'no';};touchEnabled();
const live=()=>mode==='race'||mode==='countdown';
const h=Object.fromEntries(['paddock','roomScenery','mast','roomBody','showroom','stage','modelStage','carname','cartype','specs','garageDrawer','garageGrid','changeCar','cardDeck','courseArt','cover','routeThumb','cardRoute','mapFold','trackname','trackmeta','ruleicon','rulename','rulehint','trackGrid','formatGrid','entrantList','gridcount','best','mapZoom','mapTitle','mapArt','mapPlot','mapProfile','zoomValue','mapInfo','sectionList','legend','lapBanner','lapTitle','lapDetail','lapDigit','lapContent','lapSpoken','rankValue','rankField','rankChange','hud','touch','overlay','sheet','hudname','lapcount','ticks','timer','target','notice','count','speed','energy','fill','bank','boostname','livemap','soundbtn','place','timelabel','itemkey','primarySlot','reserveSlot','boundary','boundaryarc','boundaryarrow','boundarytime','boundarylabel','clockbar','gridlights','gosign','ink'].map(k=>[k,$('.'+k)]));
let activeSheet=0,garageOpen=false,pickerOpen=false,mapLevel=0,mapSection=-1,atlasFullscreen=false,mapZoomFactor=1,mapPanX=0,mapPanY=0,mapDrag=null;
const trackTrigger=$('.trackTrigger'),trackPicker=$('.trackPicker'),roomTrackBrief=$('.roomTrackBrief');
const atlasPrint=$('.atlasPrint'),profileTitle=$('.profileTitle'),previousSection=$('[data-do=previousSection]'),nextSection=$('[data-do=nextSection]');
let garageAngle=-.85,garageDrag=null,garageFrame=0,filmTrack=-1,filmWidth=0,filmHeight=0,lastFilmStamp=-Infinity,lastHudStamp=-Infinity,lastMusicStamp=-Infinity,stillFrame='',lapAt=-10,lastRank=0,rankAt=-10;
const reduceMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const sceneCut=$('.sceneCut'),cutPanel=$('.cutPanel'),launchButton=$('.launch');
const speedArc=$('.speedArc'),speedNeedle=$('.speedNeedle'),instrument=$('.gauges'),rankChip=$('.positionChip'),timeChip=$('.timechip');
const cutBands=[cutPanel,...sceneCut.querySelectorAll('.cutBand')],cutRates=[.82,1.08,1.31,1.16,1.82,1.54];
let raceFilmWriter=null,filmScreen;
let sceneChange='',suspendEntry=false,filmReadyAt=0;
