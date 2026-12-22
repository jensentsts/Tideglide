function tideMark(){return '<img class="wordmark" src="assets/tideglide-title.svg" alt="掠潮 TIDEGLIDE">';}
const UI_ICONS={
 clouds:'<path d="M6 18a4 4 0 0 1-.5-8A6.3 6.3 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5H6Z"/>',
 shadows:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M13 7l2-2m-2 7 5-5m-5 10 7-7m-4 9 4-4"/>',
 foliage:'<path d="M3 16C2 6 13 8 20 3c1 10-3 19-13 16m-4 2 12-10"/>',
 surface:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
 resolution:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4m-5-9V8h4m6 1v4h-4"/>',
 reflection:'<path d="M3 12h18m-15 4h12m-8 4h4M5 9l4-6 3 4 2-2 4 4"/>',
 gate:'<path d="M3 4v16m18-16v16M3 9h6v6H3m18-6h-6v6h6M6 5l3 3m9-3-3 3M6 19l3-3m9 3-3-3"/>',
 playSong:'<path fill="currentColor" d="m7 4 13 8-13 8z"/>',
 pauseSong:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
 prevSong:'<path d="M5 5v14m14-14v14L8 12z"/>',
 nextSong:'<path d="M19 5v14M5 5v14l11-7z"/>',
 film:'<path d="M3 6h18v13H3zM3 10h18M7 6l2 4m4-4 2 4m-4 2 4 2-4 2z"/>',
 helmet:'<path d="M3 16a9 9 0 1 1 18-3l-2 6H5zM11 8l10 2-1 3-9 1-2-3z"/>',
 expand:'<path d="M13 3h8v8m0-8-8 8M11 21H3v-8m0 8 8-8"/>',
 track:'<path d="M3 16c0-3 4-2 4-5s2-7 6-7 2 5 5 6 4 4 2 7-6 0-9 1-8 3-8-2Z"/>',
 car:'<path d="m3 14 2-5 3-1 2-3h5l3 4 3 2v6h-2m-3 0H8m-3 0H2v-3Zm5-6h7"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/>',
 flag:'<path d="M5 21V4m1 1c5-4 8 3 14-1v11c-6 4-10-3-14 0Z"/><path d="M11 5v9m5-8v9M7 9c4-2 7 3 12 0"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',music:'<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
 tune:'<path d="M3 6h6m5 0h7M3 12h12m4 0h2M3 18h3m5 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',save:'<path d="M12 3v11m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 prev:'<path d="m14.5 5-7 7 7 7"/>',next:'<path d="m9.5 5 7 7-7 7"/>',go:'<path d="M2 12h18m-7-7 7 7-7 7"/>',check:'<path d="m4 12 5 5L20 6"/>',
 photo:'<path d="M3 5h18v14H3zM3 17l6-6 4 3 3-4 5 6"/><circle cx="8" cy="9" r="1"/>',
 orbit:'<path d="M3 13c0-4 18-4 18 0s-13 6-17 2m1-4-2 3 4 2M12 3l5 3-5 3-5-3Z"/>',water:'<path d="M2 9q3 3 6 0 3 3 6 0 3 3 8 0M2 15q3 3 6 0 3 3 6 0 3 3 8 0"/>',
 land:'<path d="m2 18 7-12 4 7 3-5 6 10Z"/>',time:'<circle cx="12" cy="13" r="8"/><path d="M12 7v6l4 2M9 2h6"/>',
 close:'<path d="m5 5 14 14m0-14L5 19"/>',sprint:'<path d="m4 19 9-13h7l-9 13Zm-1-7h4m-2-5h5"/>',grand:'<path d="m3 9 9-5 9 5-9 5Zm0 4 9 5 9-5M3 17l9 5 9-5"/>',
 ghost:'<path d="M4 20V11a8 8 0 0 1 16 0v9l-4-3-4 3-4-3z"/><path d="M8 11h2m4 0h2"/>',endurance:'<path d="M5 3h14M6 4c0 5 3 6 6 8-3 2-6 4-6 8m12-16c0 5-3 6-6 8 3 2 6 4 6 8M5 21h14"/>',
 knockout:'<path d="M2 6h7l5 6h8M2 18h6m-1-4 4 4-4 4"/>',relay:'<path d="M3 20V5h13v5M8 5v4m3-4v4"/><circle cx="16" cy="16" r="6"/><path d="M16 12v8m-4-4h8"/>',
 exhibition:'<path d="M12 12C9 8 8 6 5.5 7S1 12 4 15s6-1 8-4 5-6 8-3 1 8-3 8c-2 0-3-2-5-4Z"/>',returnTrack:'<path d="M20 8h-9a6 6 0 0 0 0 12h2M15 3l5 5-5 5"/><path d="M3 11H1m3 4H2"/>',
 drift:'<path d="M2 20c8-1 9-4 7-7S5 7 13 3M8 21c9-3 10-6 7-10s-1-5 5-8"/>',
 wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="m3.5 9.5 6.4 2m10.6-2-6.4 2M12 14.5v6"/>',
 keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.5 9h1m3 0h1m3 0h1m3 0h1m-13 4h1m3 0h1m3 0h1m3 0h1M8 16h8"/>',
 pinSetup:'<path d="m12 2 3 6.6 7 .9-5.2 5 .9 7L12 18l-5.9 3.5.9-7-5-5 7-.9Z"/>',
 gamepad:'<path d="M7 7h10c2 0 3 2 4 5l1 4c.7 3-2 4-4 2l-3-3H9l-3 3c-2 2-5 1-4-2l1-4c1-3 2-5 4-5Z"/><path d="M5 11h5m-2.5-2.5v5m8-3h.1m2.4 2h.1"/>',
 touchpad:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 5h4m-3 14h2"/>'
};
function icon(key){return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+UI_ICONS[key]+'</svg>';}
function medalArt(rank){
 const art=rank===1?'<path d="m8 24 7-17 12 9L41 2l5 22-30 7z" fill="#f9c766"/><path d="m14 32 31-7-1 5-31 7z" fill="#fff1ad"/>':
  rank===2?'<path d="m4 20 43-15-7 9L9 25zm7 9 28-10-5 8-17 6z" fill="#d4e8ef"/><path d="m19 33 11-3-6 7z" fill="#83aebb"/>':
  '<path d="m7 28 8-16L46 4 28 25zm11 2 8-4-1 9-6-3-7 3z" fill="#ecaa7b"/><path d="m15 21 20-11-10 13z" fill="#ffe0aa"/>';
 return '<svg class="medalArt" viewBox="0 0 50 39" aria-hidden="true">'+art+'</svg>';
}
// Live and televised races share the same scales. No SVG ids cross between the two views.
const dialParts=new WeakMap();
function raceDial(){
 // The sweep is one degree per km/h. Keep all graphics local to this SVG
 // because the spectator view can contain a second live instrument.
 const pt=(r,a)=>[122+r*Math.cos(a*PI/180),122+r*Math.sin(a*PI/180)].map(x=>x.toFixed(2)).join(' ');
 const arc=(r,a,b)=>'M'+pt(r,a)+'A'+r+' '+r+' 0 '+(Math.abs(b-a)>180?1:0)+' '+(b>a?1:0)+' '+pt(r,b);
 let ticks='',labels='',bars='';
 for(let v=0;v<=320;v+=5){
  const a=150+v*.75,major=v%40===0,mid=v%10===0;
  ticks+='<path d="M'+pt(108,a)+' L'+pt(major?95:mid?100:104,a)+'" stroke="'+(v>=270?'#ff9b72':major?'#f8ffec':mid?'#b5d6d6':'#82a5ad')+'" stroke-width="'+(major?3:mid?2:1.3)+'"/>';
  if(major){
   const [x,y]=pt(81,a).split(' ');
   labels+='<text x="'+x+'" y="'+y+'" dy="5.2">'+v+'</text>';
  }
 }
 for(let i=1;i<16;i++)bars+='M'+pt(105,140-i*100/16)+'L'+pt(119,140-i*100/16);
 const speed=arc(114,150,390),boost=arc(112,140,40);
 return '<svg class="raceDial" viewBox="0 0 244 244" role="group" aria-label="速度、路面和氮气">'+
  '<circle cx="122" cy="122" r="121" fill="none" stroke="#d6fff0" stroke-opacity=".36"/>'+
  '<g fill="none"><path d="'+speed+'" stroke="#7d9ba7" stroke-opacity=".38" stroke-width="6"/>'+
  '<path d="'+arc(114,355,390)+'" stroke="#ed855c" stroke-width="5"/>'+
  '<path class="speedArc" d="'+speed+'" stroke-width="7" stroke="#78f9dc" pathLength="240" stroke-dasharray="0 240"/>'+ticks+'</g>'+
  '<g class="graduations" text-anchor="middle">'+labels+'</g>'+
  '<g class="needle" transform="rotate(-120 122 122)"><path d="M116 2H128L124 24 122 33 120 24Z" fill="#ff8453" stroke="#302c2d" stroke-width="1.3"/><path d="M121 3H124L122 27Z" fill="#fff9cc"/></g>'+
  '<g class="panels" transform="translate(169,171) scale(.76)" stroke="#172e37" stroke-width="1.7" opacity="0"><path d="M0 7 2 1 11-1H20L29 1 31 7 26 11H5Z"/><path d="M1 37 5 33H26L30 37 29 44H2Z"/><path d="M0 8 7 12V32L0 36Z"/><path d="M31 8 24 12V32L31 36Z"/><path d="M9 14H22V31H9Z"/></g>'+
  '<rect class="terrainTab" x="92" y="55" width="60" height="25" rx="6"/>'+
  '<text class="terrainName" x="122" y="74" text-anchor="middle">水面</text>'+
  '<text class="speed" x="122" y="144" text-anchor="middle" transform="translate(122 118) skewX(-8) translate(-122 -118)" lengthAdjust="spacingAndGlyphs">0</text>'+
  '<text class="dialUnit" x="122" y="166" text-anchor="middle">km/h</text>'+
  '<path d="M78 177H166" stroke="#caece5" stroke-opacity=".35"/>'+
  '<g class="links" opacity="0">'+[0,1,2].map(i=>'<path d="M'+(92+21*i)+' 173h16l-4 7H'+(88+21*i)+'Z"/>').join('')+'</g>'+
  '<path class="bolt" d="M90 186H102L96 194H102L87 211L91 199H84Z" fill="#80ffdc"/>'+
  '<text class="energy" x="132" y="205" text-anchor="middle">0%</text>'+
  '<g fill="none" stroke-width="11"><path d="'+boost+'" stroke="#68919f" stroke-opacity=".47"/>'+
  '<path class="bank" d="'+boost+'" stroke="#ffb760" pathLength="100" stroke-dasharray="0 100"/>'+
  '<path class="fill" d="'+boost+'" stroke="#80ffdc" pathLength="100" stroke-dasharray="0 100"/>'+
  '<path d="'+bars+'" stroke="#16303b" stroke-width="1.9"/><path d="M'+pt(102,70)+'L'+pt(120,70)+'" stroke="#fff6d6" stroke-width="2.7"/></g></svg>';
}
const roadReadout={water:'水面',bridge:'桥面',asphalt:'公路',ice:'冰面',snow:'积雪',ramp:'跳台',sand:'沙地',wood:'木桥',gravel:'碎石',alley:'街巷',street:'街道',basalt:'岩面',grass:'草地',creek:'溪流',cobbles:'石路',dock:'码头',slipway:'坡道'};
function paintRaceDial(el,a,b){
 let ui=dialParts.get(el);
 if(!ui){
  ui=Object.fromEntries(['speed','speedArc','energy','fill','bank','needle','terrainName','links','panels'].map(k=>[k,el.querySelector('.'+k)]));
  dialParts.set(el,ui);
 }
 const kmh=String(Math.max(0,Math.round(b.speed*3.6))),supply=Math.floor(100*sat(a.energy)+1e-6),reserve=Math.round(100*sat(a.energy+(a.bank||0)));
 if(ui.kmh!==kmh){
  ui.kmh=kmh;ui.speed.textContent=kmh;ui.speed.setAttribute('textLength',String(37*kmh.length));
  const angle=Math.min(240,Number(kmh)*.75);
  ui.speedArc.setAttribute('stroke-dasharray',angle+' 240');
  ui.needle.setAttribute('transform','rotate('+(angle-120)+' 122 122)');
 }
 if(ui.supply!==supply){ui.supply=supply;ui.energy.textContent=supply+'%';ui.fill.setAttribute('stroke-dasharray',supply+' 100');}
 const charged=a.nitroOn||supply>=70;
 if(ui.ready!==charged){ui.ready=charged;ui.fill.setAttribute('stroke',charged?'#80ffdc':'#8bbdc8');}
 if(ui.reserve!==reserve){ui.reserve=reserve;ui.bank.setAttribute('stroke-dasharray',reserve+' 100');}
 const repairing=a.repairing||a.seaTime-(a.repairComplete??-10)<.85;
 const damaged=b.dent||null;
 if(ui.damage!==damaged||ui.repairing!==repairing){
  ui.damage=damaged;ui.repairing=repairing;
  ui.panels.setAttribute('opacity',damaged||repairing?1:0);
  for(let i=0;i<5;i++){
   const n=damaged?.[i]||0;
   ui.panels.children[i].setAttribute('fill',repairing?'#7df8bf':n>.62?'#ff644b':n>.25?'#ffb145':n>0?'#ffe9a8':'#819fa4');
  }
 }
 const stage=a.chain||0,ready=a.bank>=driftReady,lights=stage*2+Number(ready);
 if(lights!==ui.lights){
  ui.lights=lights;ui.links.setAttribute('opacity',lights||a.bank>.008?1:0);
  for(let i=0;i<3;i++)ui.links.children[i].setAttribute('fill',i<stage||i===stage&&ready?['#80ffdc','#ffb760','#f496ef'][i]:'#50737c');
 }
 const boost=a.miniTimer>0?(a.seaTime<a.launchUntil?'起步小喷':'出弯小喷'):ready?'小喷就绪':a.bank>.025?'漂移蓄能':b.jet>.25?'氮气加速':'氮气';
 const surface=b.reverse?'倒车':b.flight?'腾空':a.seaTime<a.surfaceUntil&&a.surfaceLabel?.length<=2?a.surfaceLabel:b.land<.5?'水面':roadReadout[b.surface]||(b.land>.5?'陆地':'水面');
 const firing=b.jet>.25?'yes':'no';
 if(ui.boost!==boost){ui.boost=boost;el.setAttribute('aria-label',boost);el.dataset.charged=ready?'yes':'no';}
 const track=b.reverse?'reverse':b.flight?'air':b.land>.5?'ground':'water';
 if(ui.track!==track){ui.track=track;el.dataset.track=track;}
 if(ui.surface!==surface){
  ui.surface=surface;ui.terrainName.textContent=surface;
 }
 if(ui.firing!==firing){ui.firing=firing;el.dataset.firing=firing;}
}
