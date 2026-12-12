function tideMark(){return '<img class="wordmark" src="assets/tideglide-title.svg" alt="掠潮 TIDEGLIDE">';}
const UI_ICONS={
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
const dialLimit=240,dialSweep=232;
function raceDial(){
 const xy=(angle,r)=>{const a=angle*Math.PI/180;return [(110+Math.sin(a)*r).toFixed(1),(103-Math.cos(a)*r).toFixed(1)];};
 const arc='M'+xy(-116,87).join(' ')+' A87 87 0 1 1 '+xy(116,87).join(' '),reservoir='M30 130 Q110 184 190 130';
 let ticks='';for(let k=0;k<=dialLimit;k+=10){
  const a=-116+dialSweep*k/dialLimit,major=k%40===0,p=xy(a,80),q=xy(a,major?71:76);
  ticks+='<path d="M'+p.join(' ')+'L'+q.join(' ')+'" stroke="'+(k>=200?'#ff9a70':'#d4e9d3')+'" stroke-width="'+(major?2.5:1.2)+'"/>';
  if(k%80===0){const l=xy(a,61);ticks+='<text x="'+l[0]+'" y="'+l[1]+'" class="dialTick">'+k+'</text>';}
 }
 return '<svg class="raceDial" viewBox="0 0 220 164" role="group" aria-label="速度和氮气仪表"><path d="M13 123a98 98 0 1 1 194 0q-4 14-16 20-80 39-160 0-14-6-18-20z" fill="#12323b" fill-opacity=".79" stroke="#dde9c8" stroke-opacity=".42"/>'+
  '<g fill="none"><path d="'+arc+'" stroke="#769489" stroke-width="5"/><path class="speedArc" d="'+arc+'" pathLength="100" stroke="#f0e6cb" stroke-width="5" stroke-dasharray="0 100"/>'+ticks+'</g>'+
  '<g class="speedNeedle" transform="rotate(-116 110 103)"><path d="m110 12 5 14-5-2-5 2z" fill="#ff945e" stroke="#18363b" stroke-width="1"/></g>'+
  '<text class="speed" x="110" y="100" text-anchor="middle">0</text><text class="dialUnit" x="110" y="114" text-anchor="middle"><tspan class="reverseGear">R · </tspan>km/h</text>'+
  '<g fill="none" stroke-width="6"><path d="'+reservoir+'" stroke="#496a70"/><path class="bank" d="'+reservoir+'" pathLength="100" stroke="#f5a369" stroke-dasharray="0 100"/><path class="fill" d="'+reservoir+'" pathLength="100" stroke="#8fe9c6" stroke-dasharray="0 100"/></g>'+
  '<text class="boostname" x="107" y="137" text-anchor="end">氮气</text><text class="energy" x="112" y="137">0%</text></svg>';
}
