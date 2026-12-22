const fs=require('fs');
// Keep the published track IDs, map names and palettes when rebuilding the score.
const meta=require('../music-preview/render-wav.cjs').ALL_TRACKS;
// 1..9 scale degrees, a=10. Each symbol is an eighth, dash ties, dot rests.
const scores=[
 {"title":"向风借一秒","bpm":144,"base":60,"key":"C Major","voice":"fluteLead","bass":"slapBass","chords":"15644551","bridge":"6245","theme":"5-568--5 2---.235 6-658--6 4---.345 6-658--9 7-5-2-35 5-432--7 8-----..","middle":"3-6-6-53 4--32-34 6-8-9-86 7---5-..","steps":"0368be","turn":"4655","solo":"4--68-64 3-6--853 2-5-7-9- 7--5....","ending":"6-858--9 7-5-9-87 5-432-57 8----.35"},
 {"title":"红线之外","bpm":153,"base":62,"key":"D Minor","voice":"distLead","bass":"subSynthBass","chords":"16751671","bridge":"4365","theme":"1.1.5--4 3--1.131 2.2.6--4 5---.432 1.1.5--8 6--53-13 4-2-4-32 1----...","middle":"4---6-54 3-57---5 6---8-65 5-5-2-..","steps":"0268be","turn":"6745","solo":"6.6.8--6 7.7.9--7 8-6-4-68 5.52....","ending":"8.8.5--4 6-3-6-58 7.7.4-32 1---.351"},
 {"title":"夜航信号","bpm":138,"base":58,"key":"Bb Major","voice":"fluteLead","bass":"subSynthBass","chords":"46153451","bridge":"2635","theme":"6----5.3 8---6-5- 3----2.1 2---.356 7----5.3 6---4-3- 2-5--7-9 8-----..","middle":"4-6--4-2 3-6--8-6 5-7--9-7 5---2-..","steps":"06ad","turn":"4265","solo":"8-----64 9---6-42 3--68--9 7---....","ending":"7---9-75 8--64-36 9--75-79 8------."},
 {"title":"绿灯连击","bpm":141,"base":60,"key":"C Minor","voice":"synthBrassLead","bass":"slapBass","chords":"14731651","bridge":"4735","theme":".35-3.15 .46-4-14 .24-2.47 5--3--.. .35-3.18 .68-6-53 2--5.432 1---..11","middle":"4-4-6--8 7-7-9--7 5-3-5--7 2--52-..","steps":"0369ae","turn":"2465","solo":".24-6.42 .46-8.64 .68-a.86 7-52....","ending":".35-8.58 .68-a-86 5--7.542 1---..35"},
 {"title":"热浪倒影","bpm":147,"base":64,"key":"E Minor","voice":"fiddle","bass":"uprightBass","chords":"15174651","bridge":"6315","theme":"5--4321- 2-5--2.. 5--4321- 4-2--7.. 6--5456- 8-6--3.. 2-325-42 1-----..","middle":"3-6-8--6 7-5-3--2 1-3-5--8 5---2-..","steps":"0368ce","turn":"4615","solo":"4--64-14 6--86-36 8--5358- 5-2-....","ending":"6--8456- 8--65313 2-545-42 1----.34"},
 {"title":"雾中来船","bpm":139,"base":57,"key":"A Minor","voice":"concertina","bass":"uprightBass","chords":"11471351","bridge":"4675","theme":"1-35-5.. 8--75--- 4-68-8.. 7--42--- 1-35-5.. 7--53-35 2-52-432 1----...","middle":"6---4-14 3---1-13 2---4-67 5-2-5-..","steps":"028ade","turn":"4175","solo":"4-68---- 5-31---- 2-47-942 5-52....","ending":"1-35-8.. 7-57-935 2-52-432 1----.35"},
 {"title":"山顶有光","bpm":140,"base":60,"key":"C Major","voice":"alpineHorn","bass":"subSynthBass","chords":"14561541","bridge":"2365","theme":"3---5-8- 6----4.. 2---5-9- 8----6.. 3---5-8- 9--75-32 4-6-5-42 1-----..","middle":"2--46--4 3--57--5 6--89--8 7---5-..","steps":"068ce","turn":"4625","solo":"4---8--6 3---6--8 9--64-24 5---....","ending":"5---8-9- a--98-75 6-8-6-42 1------."},
 {"title":"熔夜","bpm":156,"base":59,"key":"B Minor","voice":"analogLead","bass":"reeseBass","chords":"16173451","bridge":"4675","theme":"1.51.51- 6--5--3. 1.51.58- 7--4--2. 3.73.75- 4--6--8. 5.52.432 1---....","middle":"4--46-8- 6--68-6- 7--79-7- 5.5.5-..","steps":"0378be","turn":"6415","solo":"6.36.36- 4.14.14- 1.35.58- 5.52....","ending":"3.73.79- 8--6--4. 5.52.432 1---..51"},
 {"title":"山路来信","bpm":150,"base":62,"key":"D Major","voice":"fiddle","bass":"slapBass","chords":"64156351","bridge":"4255","theme":"6-3.6-58 6-4.6-54 3-1.3-58 7---5-.. 6-3.6-58 7-5.7-59 7-5.2-35 1-----..","middle":"8--64-68 9--64-32 5--72-57 9---7-..","steps":"0268aef","turn":"4255","solo":"6-4.1-46 9-6.4-24 5-2.5-79 7-5-....","ending":"6-3.6-8a 9-5.7-59 7-5.2-35 8-----.."},
 {"title":"折射","bpm":148,"base":61,"key":"C# Minor","voice":"pennyWhistle","bass":"subSynthBass","chords":"17641351","bridge":"6415","theme":"8--.53.1 7--.42.4 6--.31.3 4---6-.. 8--.53.1 7--.53.5 2--.54.2 1-----..","middle":"3-6---58 4-8---64 3-5---38 5-2---..","steps":"07ad","turn":"6475","solo":"8--.63.1 6--.41.4 7--.42.7 5---....","ending":"8--.53.8 7--.53.7 9--.75.2 1-----.."},
 {"title":"末班渡轮","bpm":137,"base":60,"key":"C Major","voice":"accordion","bass":"uprightBass","chords":"12516451","bridge":"2345","theme":"3-53.123 4-64.234 5-72-3-2 3---1-.. 3-63.356 4-84.456 5-72-432 1----...","middle":"2-4-6--4 3-5-7--5 4-6-8--6 5-72--..","steps":"048be","turn":"2145","solo":"2-46-4-2 3-58-5-3 4-68-6-4 5-72....","ending":"3-68.356 4-86.456 5-79-752 1----.12"},
 // The mandolin quotes the first bar of 山路来信 in G before the flute answers above the tree line.
 {"title":"云上回信","bpm":146,"base":55,"key":"G Major","voice":"fluteLead","bass":"subSynthBass","chords":"13456451","bridge":"2145","theme":"5-8-758- 7--53-25 6-8-9-86 7---5-.. 6-358--9 a--986-4 5-9-7-59 8-----..","middle":"2--46--8 3--58--9 4--68--6 7---5-..","steps":"0368ad","turn":"6455","solo":"6-3.6-58 6-4-8-64 5-2-7-59 7-5-....","ending":"8-9-a--8 6--48-96 7-5-9-75 8----.35"}
];
// Each character in a rhythm is a sixteenth-note position (0..f).
// The six letters in form are eight-bar phrases. A is the unchanged theme.
// Drum accents are written separately from the backbeat to leave each place its own cadence.
const scenery=[
 {feel:'港湾卡利普索',form:'AVBRCF',sway:.035,fx:[.5,.16,.13,.21,5600,.11],
  instruments:['surfGuitar','nylonPluck','steelPan','warmPad'],voicing:'sixth',
  rhythm:['036a','068e','26ae','036b','02368abe','02131201'],
  back:['rim','4c'], kit:[['shaker','02468ace',.24],['wood','36b',.33],['tamb','26ae',.19]],
  call:['steelPan','5.38.53.','..35.853',.64],open:'clockChime'},
 {feel:'赤岩峡谷 · 弗拉门戈摇滚',form:'ABVCRF',sway:0,fx:[.375,.26,.18,.21,3550,.14],
  instruments:['warmBrass','nylonPluck','mandolin','stringEnsemble'],voicing:'minor',
  rhythm:['038b','0278e','038be','0369ce','013678abde','0212031201'],
  back:['marchSnare','4c'],kit:[['castanet','2367abef',.37],['tomL','068b',.44],['ch','26ae',.20]],
  call:['warmBrass','..1.5-4.','..2.6-4.',.45],open:'taiko'},
 {feel:'夜港 · 极光氛围电子',form:'ACBRVF',sway:0,fx:[.75,.38,.26,.40,6500,.10],
  instruments:['rhodesEP','glassPluck','crystalBell','auroraPad'],voicing:'ninth',
  rhythm:['07a','06d','069c','038b','0245689bce','0321320312'],
  back:['brush','8'],kit:[['shaker','023568abde',.19],['sleigh','26ae',.14],['rim','7d',.18]],
  call:['glassPluck','8..5..3.','..6..3..',.62],open:'crystalBell'},
 {feel:'跨海立交 · 都市放克',form:'AVRCBF',sway:.024,fx:[.375,.14,.11,.14,4200,.17],
  instruments:['synthBrassLead','rhodesEP','clavDrive','warmPad'],voicing:'seventh',
  rhythm:['036af','029bc','26bf','036ae','0235679abe','1021301203'],
  back:['snare','4c'],kit:[['ch','01235689abde',.27],['rim','37af',.22],['oh','6e',.25]],
  call:['synthBrassLead','.35..1.5','..4.64..',.44],open:'rhodesEP'},
 {feel:'沙坡 · 乌德琴与手鼓',form:'ABCRVF',sway:.018,fx:[.5,.15,.13,.115,3200,.105],
  instruments:['fluteLead','oudPluck','oudPluck','stringEnsemble'],voicing:'fifth',
  rhythm:['068e','036a','0368ce','036b','0135689bde','0201302012'],
  back:['tomM','3b'],kit:[['shaker','01245689acde',.26],['wood','36be',.34],['tomL','068e',.37]],
  call:['oudPluck','5.315.32','1.235.32',.75],open:'oudPluck'},
 {feel:'雾中栈桥 · 船歌与铆钉节拍',form:'AVBCRF',sway:.109,fx:[.667,.24,.16,.29,2950,.12],
  instruments:['fiddle','mandolin','metalStab','stringEnsemble'],voicing:'fifth',
  rhythm:['028a','06ac','26ae','036ac','024678acef','0120102120'],
  back:['marchSnare','4c'],kit:[['wood','0268ae',.42],['ride','048c',.23],['tomL','038b',.50]],
  call:['concertina','1--.5.3.','4--.2.1.',.38],open:'shipBell'},
 {feel:'雪脊 · 圆号与山谷合唱',form:'ABVRCF',sway:0,fx:[1,.27,.20,.39,4900,.08],
  instruments:['fluteLead','pizzicato','crystalBell','nordicChoir'],voicing:'open',
  rhythm:['06c','028c','026ae','048c','024568ace','012320210'],
  back:['timpani','08'],kit:[['sleigh','02468ace',.23],['brush','4c',.42],['ride','26ae',.18]],
  call:['alpineHorn','5---3-1-','6---4-2-',.42],open:'alpineHorn'},
 {feel:'熔岩脊 · 重型电子摇滚',form:'ARBCVF',sway:0,fx:[.375,.19,.115,.19,2600,.23],
  instruments:['distLead','powerChords','analogArp','stringEnsemble'],voicing:'power',
  rhythm:['0378be','02378ad','0378be','03689e','0123456789abcdef','0020102300203120'],
  back:['snare','4c'],kit:[['ch','02468ace',.27],['taiko','0378b',.39],['tomL','6ae',.47]],
  call:['distLead','1.51.5.3','1.51.3.2',.38],open:'timpani'},
 {feel:'林场急弯 · 山地民谣摇滚',form:'AVCBRF',sway:.015,fx:[.5,.17,.14,.18,5000,.14],
  instruments:['surfGuitar','cleanGuitar','mandolin','warmPad'],voicing:'sixth',
  rhythm:['048c','068ac','026ae','26abe','01246789acef','012103120213'],
  back:['snare','4c'],kit:[['ch','02468ace',.27],['wood','36be',.31],['tamb','4c',.26]],
  call:['mandolin','6.35.856','3.15.853',.63],open:'surfGuitar'},
 {feel:'蓝冰长廊 · 空间碎拍',form:'ACVBRF',sway:0,fx:[.375,.42,.32,.38,7250,.17],
  instruments:['glassPluck','crystalBell','glassPluck','auroraPad'],voicing:'ninth',
  rhythm:['07ad','036ad','037ad','069e','0235679acd','3021023120'],
  back:['rim','4c'],kit:[['ch','02689ade',.24],['shaker','357bf',.19],['sleigh','39e',.23]],
  call:['crystalBell','8..53..1','7..42..4',.64],open:'glassPluck'},
 {feel:'钟楼街市 · 手风琴摇摆舞曲',form:'AVBRCF',sway:.128,fx:[.667,.12,.09,.18,4000,.075],
  instruments:['fiddle','nylonPluck','mandolin','warmPad'],voicing:'sixth',
  rhythm:['08','08a','246ace','246ace','02468ace','12031021'],
  back:['brush','4c'],kit:[['ride','0468ce',.38],['wood','28a',.36],['brush','26ae',.23]],
  call:['pizzicato','..3.5.3.','..4.6.4.',.65],open:'clockChime'},
 {feel:'云顶吊桥 · 长笛与山谷回声',form:'ABCVRF',sway:.012,fx:[.75,.23,.15,.27,5450,.13],
  instruments:['fiddle','cleanGuitar','mandolin','stringEnsemble'],voicing:'sixth',
  rhythm:['038c','068bd','26ae','036ae','023568abde','0212031201'],
  back:['snare','4c'],kit:[['shaker','02468ace',.25],['wood','36be',.26],['ride','06ac',.29]],
  call:['alpineHorn','..5-7-9-','..8-5-3-',.52],open:'clockChime'}
];
// Compensate for the longer sustain of the flute family and the softer acoustic rhythm sections.
const trim=[.94,1.10,.95,1.11,1.06,1.24,1.07,1.05,1.08,.95,1.30,.97];
scores.forEach((s,i)=>s.scene={...scenery[i],trim:trim[i]});
function composeSong(info,score){
 const {title,bpm,base,key,voice,bass,chords,bridge,theme,middle,steps,turn,solo,ending,scene}=score;
 const {form,sway,voicing,instruments,rhythm,kit,back,call,open}=scene;
 const [alt,guitar,pluck,pad]=instruments;
 const [delayTimeBeats,delayFeedback,delayWet,reverbWet,reverbDamp,duckDepth]=scene.fx;
 const c=createComposer(bpm,4),id=info.courseIndex;
 const scale=key.endsWith('Minor')?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
 const pitch=n=>base+12*Math.floor((n-1)/7)+scale[(n+6)%7];
 const positions=s=>Array.from(s,x=>parseInt(x,16));
 // Keep the melody on its original grid. Give just the rhythm section a lilt.
 const beat=s=>s/4+sway*[0,.5,1,.5][s%4];
 const [kickA,kickB,strumA,strumB,arpGrid,arpShape]=rhythm.map(positions);
 const parts={A:'主题',V:'变奏',B:'对比段',R:'主题再现',C:'独奏与接力',F:'尾奏与回环'};
 const sections=Array.from(form,(p,i)=>({name:parts[p],startBar:i*8,endBar:i*8+8}));
 const airy=id===2||id===6||id===9;
 const groove=positions(steps);
 const A=theme.split(' '),B=middle.split(' '),C=solo.split(' '),F=ending.split(' ');
 for(let b=0;b<48;b++){
  const part=form[b>>3],j=b%8,odd=b%2;
  const thin=part==='C'&&j<4,peak=part==='R'||part==='F';
  const intro=b<(airy?3:1),breakBar=(part==='C'||part==='B')&&j===7;
  const last=breakBar?10:b===47?14:16;
  const v=part==='V'?(j+4)%8:j;
  const degree=Number(part==='C'?turn[j%4]:part==='B'?bridge[j%4]:chords[v]);
  const rootNote=pitch(degree),third=pitch(degree+2),fifth=pitch(degree+4);
  const octave=rootNote+12;
  const ext=voicing==='sixth'?pitch(degree+5):voicing==='seventh'?pitch(degree+6):pitch(degree+8);
  const fold=(n,ceiling)=>{while(n>ceiling)n-=12;return n;};
  const notes=[rootNote,third,fifth].map(n=>fold(n,64)).sort((a,b)=>a-b);
  const root=fold(rootNote,45),fifthOffset=fifth-rootNote;
  const colors=['sixth','seventh','ninth'].includes(voicing);
  const bed=colors?[...notes,fold(ext,72)]:voicing==='open'?[root+12,root+12+fifthOffset,fold(third,72)]:notes;
  const fret=voicing==='power'?[root+12,root+12+fifthOffset,root+24]:
   voicing==='fifth'?[root+12,root+12+fifthOffset,fold(third,71)]:
   colors?[...notes,fold(ext,72)]:notes;
  const arps=[rootNote,third,fifth,colors?ext:octave].map(n=>n-(rootNote>66?12:0));
  // The first eight bars retain the approved tune, including its rests and held notes.
  let line=part==='C'?C[j%4]:part==='B'?B[j%4]:part==='F'&&j>=4?F[j-4]:A[v];
  const lead=thin?pluck:part==='V'||part==='B'&&j<4?alt:voice;
  for(let k=0;k<8;k++){
   if(!/[1-9a]/.test(line[k])||k*2>=last&&breakBar)continue;
   let end=k+1;
   while(line[end]==='-')end++;
   let n=parseInt(line[k],16);
   if(part==='B'&&j>=4&&j<7&&k===0)n+=2;
   if(part==='V'&&j===7&&k>=6)continue;
   const phrased=b>=8&&sway>.08;
   const onset=phrased?beat(2*k):k/2;
   const duration=(phrased?beat(2*end):end/2)-onset-.055;
   const velocity=(k===0?1.08:k%2?.89:.98)*(thin?1.12:1);
   const slide=(id===4||id===8)&&!intro&&k===0&&duration>.65&&n>1;
   c.note(b,onset,duration,pitch(n),lead,velocity,{lane:'lead',slideFrom:slide?pitch(n-1):undefined,slideSec:.055});
   if(peak&&duration>.8)c.note(b,onset,duration*.9,pitch(n)-12,alt,.32,{lane:'counter',pan:.18});
   // Fragmented reflections trail the ice whistle, while the horn calls across the valley.
   if((id===9||id===6)&&duration>.8&&k<=4){
    c.note(b,k/2+(id===9?.75:1.25),.48,pitch(n)-(id===9?0:12),id===9?'glassPluck':'alpineHorn',.37,{lane:'counter',pan:odd?-.64:.64});
   }
  }
  // A second player answers at phrase ends. Keep the answer below the lead.
  if(j===3||j===7||part==='C'&&odd||part==='R'&&j===1){
   const answer=call[j===3||j===1?1:2];
   for(let k=0;k<8&&k*2<last;k++){
    if(!/[1-9]/.test(answer[k]))continue;
    let end=k+1;while(answer[end]==='-')end++;
    const note=pitch(Number(answer[k]));
    c.note(b,beat(k*2),.43*(end-k),note-(line[k]==='.'?0:12),call[0],call[3]*(line[k]==='.'?1:.69),{lane:'counter',pan:odd?.38:-.38});
   }
  }
  // Location cues are part of the score and share the tonal centre of each phrase.
  if(!j){
   if(open==='shipBell'||open==='taiko'||open==='timpani')c.drum(b,0,open,open==='shipBell'?.40:.62,-.24);
   else c.note(b,0,1.6,id===6?root+12:id===10?rootNote:fifth,open,id===10?.74:.48,{lane:'counter',pan:-.31});
   if(id===0||id===10)c.note(b,id===10?1.5:.75,1.3,id===10?fifth:octave,'clockChime',.47,{lane:'counter',pan:.34});
   if(id===5)c.note(b,.25,2.45,root+12,'alpineHorn',.70,{lane:'counter',pan:-.24,cutoffScale:.63});
  }
  if((id===1&&!odd)||(id===4&&odd)){
   for(const [i,s] of [11,12,14,15].entries())if(s<last)
    c.note(b,beat(s),.18,[fifth,third,rootNote,third][i],guitar,.51,{lane:'counter',pan:odd?-.46:.46});
  }
  if((id===7&&peak)||(id===4&&!peak)){
   c.note(b,0,last/4-.16,base-12,id===7?'reeseBass':'stringEnsemble',id===7?.19:.32,{lane:'pad',pan:-.12,cutoffScale:.65});
  }
  const bedLevel=(airy?.34:voicing==='power'?.18:.215)*(thin?.78:peak?1.12:1);
  c.chord(b,0,last/4-.16,bed,pad,bedLevel,{lane:'pad',spread:.63,cutoffScale:part==='B'?.80:1});
  if(id===2||id===6){
   c.chord(b,1.5,last/4-1.62,[fold(fifth,69),fold(octave,72)],id===2?'nordicChoir':'stringEnsemble',.23,{lane:'pad',spread:.48});
  }
  // Separate bass articulations: sustained sub, root/fifth, octave pops or a walking approach.
  const grid=thin?[0,8]:intro?[0,6,12]:groove;
  for(const [i,s] of grid.entries()){
   if(s>=last)continue;
   let note=root;
   if(id===10){
    const next=Number((part==='C'?turn:part==='B'?bridge:chords)[(v+1)%(part==='B'||part==='C'?4:8)]);
    note=[root,root+fifthOffset,root+third-rootNote,fold(pitch(next),47)-1,root+fifthOffset][i];
   }else if(id===5||id===4)note+=i%2?fifthOffset:0;
   else if(id===7)note+=i===4?12:i===2?fifthOffset:0;
   else if(airy)note+=i===2?fifthOffset:0;
   else note+=i===3?fifthOffset:i%2?12:0;
   const span=beat(Math.min(grid[i+1]??16,last))-beat(s);
   const len=span*(airy||thin?.94:id===3?.55:id===5?.80:.72);
   c.note(b,beat(s),len,note,bass,(i%2?.61:.79)*(id===10?1.17:1),{lane:'bass',cutoffScale:thin?.72:1});
  }
  const strums=thin?[2,10]:odd?strumB:strumA;
  for(const [i,s] of strums.entries())if(s<last){
   const dur=airy?.58:id===7?.32:id===3?.28:.21;
   const spread=id===1||id===8?.017:.009;
   c.chord(b,beat(s),dur,i%2?fret.slice().reverse():fret,guitar,(i%2?.27:.39)*(airy?.71:1),{lane:'harmony',pan:-.23,strum:spread});
  }
  for(const [i,s] of arpGrid.entries()){
   if(s>=last||thin&&(i%2||id===5))continue;
   if(!peak&&(airy||id===5)&&(i+j)%2)continue;
   if(!peak&&id===7&&s%2)continue;
   const idx=arpShape[odd?arpGrid.length-i-1:i];
   const note=arps[idx]+(airy&&i%3===0?12:0);
   const vel=(i%3===0?.36:.245)*(thin?.59:peak?1.13:1)*(id===7?.85:1);
   c.note(b,beat(s),airy?.42:.20,note,pluck,vel,{lane:'arp',pan:(i%2?.48:-.48)*(id===9?1.46:.81)});
  }
  const hit=(s,sound,level,pan=0)=>{if(s<last)c.drum(b,beat(s),sound,level,pan);};
  const kicks=thin?[0]:intro?[0,10]:odd?kickB:kickA;
  for(const s of kicks)hit(s,'kick',(s%4?.64:.84)*(thin||intro?.60:id===10?.68:1));
  for(const s of positions(back[1])){
   if(!intro)hit(s,back[0],thin?.30:airy?.52:.71,.07);
   if(peak)hit(s,id===5?'rim':id===10?'tamb':id===7?'marchSnare':'clap',.38,.22);
  }
  for(const [layer,[sound,pattern,vol]] of kit.entries()){
   if((thin||intro)&&layer>0)continue;
   if(airy&&!peak&&layer===2&&odd)continue;
   for(const [i,s] of positions(pattern).entries()){
    const strength=(s%4===0?1:i%2?.6:.85)*(peak?1.14:thin||intro?.58:1);
    hit(s,sound,vol*strength,layer===0?-.28:layer===1?.31:odd?.42:-.42);
   }
  }
  if(j===7&&!breakBar&&b!==47){
   const fill=id===10?['brush','wood','brush']:id===9?['rim','ch','rim']:['tomH','tomM','tomL'];
   for(const [i,s] of [12,14,15].entries())hit(s,fill[i],.31+i*.085,(i-1)*.36);
  }
  if(peak&&!j)hit(0,'cymbal',.49,.22);
  if(peak&&j<7)for(const s of [2,10])hit(s,airy?'ride':'oh',.21,.36);
 }
 return {...info,bpm,key,style:title,desc:scene.feel+' · '+key+' / '+bpm+' BPM',beatsPerBar:4,bars:48,loopBar:0,swing:0,sections,
  fx:{trim:scene.trim,delayTimeBeats,delayFeedback,delayWet,reverbWet,reverbDamp,duckDepth},
  events:resolvePatternEvents({beatsPerBar:4,bars:48,events:c.events})};
}
for(const s of scores){
 for(const line of [s.theme,s.middle,s.solo,s.ending])for(const bar of line.split(' '))if(bar.length!==8)throw Error(bar);
 if(s.scene.rhythm[4].length!==s.scene.rhythm[5].length)throw Error('arp grid: '+s.title);
}
for(const file of ['client/music-engine.js','music-preview/engine.js']){
 const src=fs.readFileSync(file,'utf8');
 const begin=src.indexOf('  function composeSong('),end=src.indexOf('  function createComposer(',begin);
 if(begin<0||end<=begin)throw Error('Missing composer in '+file);
 fs.writeFileSync(file,src.slice(0,begin)+'  '+composeSong.toString().replaceAll('\n','\n  ')+'\n\n'+src.slice(end));
}
for(const [suffix,ids,group] of [['',[0,2,10],'PREVIEW'],['-coastal',[1,3,4,5],'COASTAL'],['-peaks',[6,7,8,9,11],'PEAKS']]){
 const funcs=ids.map(i=>{
 const {id,courseIndex,name,en,palette}=meta[i];
 return '  function song'+i+'(){return E.composeSong('+JSON.stringify({id,courseIndex,name,en,palette})+',\n    '+JSON.stringify(scores[i])+');}\n';
 }).join('');
 const original=fs.readFileSync('client/music-tracks.js','utf8');
 if(!original.includes('  // Lazy compilation'))throw Error('Missing track loader');
 const tail=suffix?'  return { '+ids.map(i=>i+':song'+i).join(', ')+' };\n})();':original.slice(original.indexOf('  // Lazy compilation'));
 fs.writeFileSync('client/music-tracks'+suffix+'.js','const TIDE_MUSIC_'+(suffix?group:'TRACKS')+' = (function(){\n  const E=TideMusicEngine;\n'+funcs+tail);
 const src=fs.readFileSync('music-preview/tracks'+suffix+'.js','utf8');
 const begin=src.indexOf('  function song'),end=src.lastIndexOf('  if (typeof module');
 if(begin<0||end<=begin)throw Error('Missing preview wrapper: '+group);
 fs.writeFileSync('music-preview/tracks'+suffix+'.js',src.slice(0,begin)+funcs+'  const '+group+'_TRACKS=['+ids.map(i=>'song'+i+'()').join(',')+'];\n'+src.slice(end));
}

