const helmetShells={
 open:'M10 40Q6 14 27 6q25-8 34 12l3 14-8 7-4 13-14 8-18-5z',
 trail:'M10 41 7 21 20 9 34 5 52 9l7 8 9 2-3 6-8 4 3 10-7 13-18 9-17-7z',
 rally:'M10 37 9 23 18 11 36 5 51 9l9 8 4 14-4 8-1 11-19 12-19-5-9-11z',
 race:'M11 42Q4 15 27 6 51-2 60 18l3 14-3 13-9 11-18 6-15-7z',
 aero:'M10 42 5 31l6-10-6-4 16-4Q31 0 49 7l10 10 5 16-7 14-19 15-17-5z'
};
const helmetMarks={
 star:'m34 7 1.5 4 5 0-4 3 1 4-4-2-4 3 1-5-3-2 5-1z',
 bolt:'m23 19 9-10 6-1-5 6 6-1-13 9 4-6z',
 ring:'M24 17q-3-6 7-9l7 1 1 3-6 5-7 2 1-4 6-3-3-1-4 5z',
 wing:'m18 20 11-11 15-1-10 4-9 7zm8-1 9-6 8-1-10 6z',
 fin:'m23 19 9-12 8 1 6 4-9-1-8 7z',leaf:'M23 20q-1-11 16-12-4 9-16 12z',
 teeth:'m19 19 6-9 2 6 5-9 2 6 5-6-1 6z',wave:'M18 21q9-16 20-14l5 4q-12-2-12 4 6-2 11-2-6 5-13 6l-5-1z'
};
function driverPortrait(entry,vehiclePaint){
 const profile=driversById.get(entry.driver);
 const paint=profile?.paint||vehiclePaint,trim=profile?.trim||'#f6ecd0',style=profile?.helmet||'race';
 const fill=(color,d)=>'<path fill="'+color+'" d="'+d+'"/>';
 const outline=(color,d)=>'<path fill="'+color+'" stroke="#1c353c" stroke-width="2.1" stroke-linejoin="round" d="'+d+'"/>';
 let art=outline(paint,'M2 84l3-13 8-7 14-7h17l15 6 7 8 3 13z')+fill('#243c44','m7 69 9-6 8 6-4 15H7zm39-8 8 3-6 20H30l3-12z')+fill(trim,'m11 71 6-5 2 2-7 7zm38-3 5-3 4 2-6 3-3 6-4-1z')+fill('#e8e1ca','m26 58 8 7 11-7-6 11-7 3-10-10z');
 art+=outline(paint,helmetShells[style])+fill('#ffffff37','M14 24q7-14 20-16l-9 7-7 11-3 15-2-5z')+fill(trim,helmetMarks[profile?.mark||'bolt']);
 if(style==='open'){
  art+=fill('#253e43','M14 29q17-11 45-10l3 13-10 8-4 12-12 6-12-5-4-11z')+fill('#bd865f','m21 37 27-4 9-7-5 15-6 9-10 5-10-6z')+fill('#f3bd8e','m27 38 20-5-4 7 4 3-7 5-9-2z');
  art+=outline(trim,'m14 28 17-6 25-3 4 4-4 9-14 6-5-1-9 5-10-6z')+fill('#283e45','m19 29 14-5 4 2-5 9-8 2zm20-4 17-3-4 8-11 4-4-1z')+fill('#b8ded5','m21 29 11-3-7 5zm23-4 8-2-6 4z');
 }else{
  const visor=style==='trail'?'m14 29 15-8 29-2 3 7-10 11-16 4-15-2z':style==='rally'?'m15 28 23-8 19 1 4 5-7 11-24 6-11-4z':'M15 29q17-10 43-10l3 9-8 10-24 7-11-7z';
  art+=outline('#172f3a',visor)+fill('#82afb9','m21 29 18-6 15-1-9 5-19 6z')+fill('#c0e0d7','m39 23 10-1-13 4z');
  art+=fill(trim,'m19 45 10 4 13-3 14-7-4 9-16 8-12-3z')+fill('#233c46','m32 50 11-4-5 5-5 1z');
 }
 if(style==='trail')art+=outline(trim,'m8 23 12-6 33-3 14 3-5 4-33 1-13 6z');
 if(style==='aero')art+=fill(trim,'M5 16 24 8 19 15 7 21z')+fill('#29434a','m7 30 9-6 2 4-6 9z');
 if(style==='rally')art+=outline(trim,'M9 35q0-5 5-6l4 2 2 8-3 4-6-2z')+fill('#29434a','m15 38 6 9 11 3-1 3-12-5-6-9z');
 return '<svg class="pilotPic" viewBox="0 0 70 84" aria-hidden="true">'+art+'</svg>';
}
