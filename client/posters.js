const printColors=ROUTES.map(r=>r.poster);
function landscape(id){
 const [sky,pale,far,mid,water,deep,accent,sun,ink]=printColors[id],night=id===2;
 const p=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>',line=(color,w,d)=>'<path fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linejoin="round" d="'+d+'"/>',disc=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 let art='<rect width="640" height="400" fill="url(#tg-sky-'+id+')"/>';
 const sx=[168,323,472,455,173,436,175,411,486,476,446][id],sy=[103,105,78,111,103,111,90,112,91,88,89][id];
 art+=disc(sx,sy,night?29:53,sun);
 if(night){art+=p('#61bca9','M-20 32Q121 122 267 45T675 2Q511 4 368 66T99 80Z')+p('#91d9bb','M-16 45Q128 112 273 54T629 3Q458 39 305 73T-16 52Z');for(let j=0;j<26;j++)art+=disc((j*71+27)%640,18+(j*19)%97,j%4===0?1.6:.9,sun);}
 else {for(const [x,y,span] of [[28,60,83],[302,43,67],[494,82,103]])art+=p(pale,'M'+(x+id*2)+' '+y+'l'+span+' -3 -12 5 -'+(span+19)+' 0z');}
 art+=p(far,'M0 160 55 142 94 152 160 109 207 126 264 104 318 139 376 115 413 134 464 98 504 116 558 100 640 143V238H0Z');
 art+=p(mid,'M0 185 68 161 115 174 172 149 224 172 297 144 352 171 408 148 472 174 545 142 640 163V240H0Z');
 if(id===10){
  art+=p('#b8bd93','M0 183 147 152 281 173 432 154 640 134v266H0Z');
  art+=p(water,'M0 369q107-92 271-118t142-71q35 41-86 80t-127 140H0Z')+p(deep,'M0 381q117-85 252-116-98 40-143 135H0Z');
  const block=(x,y,w,h,wall,roof)=>'<g transform="translate('+x+' '+y+')">'+p(wall,'M0 0V-'+h+'l'+w+' -6V-5Z')+p(mid,'M'+w+' -5v-'+h+'l16 8v'+h+'Z')+p(roof,'M-5 -'+h+'l12-13 '+(w-2)+' -5 17 14-23-2Z')+Array.from({length:3},(_,k)=>p(ink,'M'+(5+k*w*.29)+' -'+(h*.65+k*2)+'l5-1v9l-5 1Z')).join('')+'</g>';
  for(let j=0;j<9;j++)art+=block(j*78-20,197+(j%3)*7,47,18+j%3*6,pale,'#ad6857');
  art+=p(ink,'M364 177v-66l7-5V90l5-22 6 21v16l8 4v69Z')+p(accent,'m361 112 16-19 17 16-18-3Z')+disc(377,120,4,sun);
  art+=p('#a86650','M193 244q82-40 175-41l19 10v13l-17-1q-10-26-28 1l-17 2q-19-28-53 10l-18 5q-18-27-45 10l-17 3Z')+line(sun,3,'M191 244q82-40 177-41');
  art+=p('#bc9f79','M205 400q155-114 246-141l189 18v123Z')+p('#6a7470','M271 400q128-108 215-130l154 25v105Z');
  for(const [x,y,w,h] of [[-18,311,76,57],[43,278,64,58],[107,248,52,45],[477,242,63,52],[538,258,74,71],[606,279,82,80]])art+=block(x,y,w,h,pale,accent);
  art+=line(sun,3,'m312 388 30-22m28-18 19-12m21-13 16-9')+p(deep,'m10 341 58-34 49-13-64 32Z');
  return art+'<rect width="640" height="400" fill="url(#tg-dot)" opacity=".22"/>';
 }
 if(id===9){
  art+=p(far,'M0 137 78 91 133 130 238 51 303 108 365 69 446 140 518 63 640 142V305H0Z')+p(sun,'m191 86 47-35 43 39-37-15-16 12 5-11Z');
  art+=p(water,'M0 221 112 183 233 219 328 188 448 145 640 225v175H0Z')+p(deep,'M0 400q85-58 242-93t140-83q-17-8-45-5 55-35 84-12 23 52-98 95T173 400Z');
  art+=p('#bce9e8','M18 400q141-79 260-101 144-42 112-82 38 29-53 69-112 45-170 59l-97 55Z');
  art+=p(ink,'M0 0h640v59l-64-26-82 19-60-20-101 20L212 26 116 63 70 151 36 279 0 329Z')+p(mid,'m0 0 168 0-61 68-31 118-31 14 26-108L0 153Z')+p('#83c6d4','m106 50 39-28-15 103-14-50-16 39Zm233-5 20-9-13 46Zm155 6 24-11-15 76-8-45Z')+p(deep,'M640 0v400l-76-11 21-68-27-34 43-108-14-67-39-68Z');
  art+=line(sun,2,'m211 345 18-12-3-9 39-8m-116 53 21-12m228-97 24-16-4-10 24-7');
  return art+'<rect width="640" height="400" fill="url(#tg-dot)" opacity=".25"/>';
 }
 if(id===8){
  art+=p('#9baf79','M0 202 100 155 201 164 278 147 369 187 464 165 565 144 640 166v234H0Z')+p('#668360','M0 218 82 177 175 184 248 164 346 194 249 204 141 209 0 278Z');
  art+=p('#c7a777','M0 334Q61 276 195 245T322 213Q345 201 305 194L280 189Q337 183 360 197T319 229Q270 249 213 265T110 311L0 400Z');
  const road='M101 403C145 331 289 322 376 284S431 242 381 231L318 219Q269 207 316 201L459 188Q487 185 504 178';
  art+=line('#ceb68b',35,road)+line('#676e63',29,road)+line('#e9ce90',2,road);
  for(let j=0;j<52;j++){const x=(37*j+9)%664-12,y=158+(j*23%47),h=6+(j*7%17);if(x>273&&x<449&&y>185)continue;art+=p(j%3?'#466852':'#59775a','M'+x+' '+y+'l'+h*.38+' -'+h+' '+h*.4+' '+h+'Z');}
  for(const [x,y,h] of [[-12,390,143],[29,352,95],[52,317,71],[568,356,115],[601,369,141],[628,389,154]])art+=p('#324e43','M'+x+' '+y+'l'+h*.28+' -'+h+' '+h*.28+' '+h+'Z');
  art+=p('#e98c53','m492 248 19-3 2 11-19 3z')+p('#3f5045','m500 247 7 4-6 6 2-5Z');
  return art+'<rect width="640" height="400" fill="url(#tg-dot)" opacity=".20"/>';
 }
 art+=p(water,'M0 196Q150 201 309 189T640 184V400H0Z')+p(deep,'M0 271Q127 271 204 237T420 206Q289 219 239 251T0 304ZM299 400Q367 330 514 301T640 259v141Z');
 for(let j=0;j<35;j++){const x=(j*97+id*43)%651-8,y=205+(j*31%161),w=6+((j*23)%40);art+=p(j%5?mid:pale,'M'+x+' '+y+'l'+w+' -1 -6 2 -'+(w+3)+' 0Z');}
 const crest=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+p(pale,'M-107 45Q-39 29 2 0-17 23-38 35L7 5Q-25 40-77 63l30-21Z')+p(sun,'M0 1 20-6 13 2 2 7-9 9Z')+p(ink,'m3-2 13-5-4 5-12 4Z')+'</g>';
 const motifs=[
 ()=>p(ink,'M402 220 425 196 451 187 480 159 548 140 596 143 640 122v131l-104 7-42-16Z')+p(mid,'M445 199 487 172 535 160 602 155l-61 17-53 30Z')+
 p(sun,'m506 164 7-79 17-2 12 78Z')+p(accent,'m511 114 21-2 3 15-25 3Z m-3 30 29-3 2 13-32 4Z')+p(ink,'m506 83 31-4-2-5-23 1ZM513 74V61l6-3v15Zm13-2V58l5 2v12Z m-18-11 12-13 15 9Z')+
 line(ink,2,'m505 78 32-4m-28-2 25-4')+p(sun,'m475 170 0-15 20-3 7 14Z')+p(accent,'m469 155 15-14 18 7v5Z')+crest(303,252,.84),
 ()=>p(ink,'M0 34 57 48 94 104 106 142 154 160 167 201 228 228 0 312Z')+p(accent,'M0 35 53 56 77 109 52 124 81 154 129 178 149 203 73 186 0 163Z')+
 p('#9d5244','M640 20 552 47 517 102 476 122 455 169 405 182 363 226 640 287Z')+p(accent,'M640 36 568 60 536 115 494 133 468 173 423 191 393 217 505 190 587 129 640 118Z')+
 p(ink,'M105 179 152 139 228 131 265 144 310 138 351 152 384 202 346 212 325 180 295 164 240 157 201 162 182 187 167 205Z')+p(accent,'m121 169 33-27 80-10 35 12 39-5 36 12-39-4-38 6-39-9-63 9Z')+crest(356,258,.85),
 ()=>{let s=p(ink,'M0 219 81 203 148 211 195 192 260 204 309 192 342 198 416 184 493 193 576 174 640 183V215Q493 196 425 212T244 221 0 239Z');for(let j=0;j<7;j++){const x=350+j*34,y=198-j*2;s+=line(ink,3,'M'+x+' '+y+'v-'+(18+j%3*10))+p('#a6dacc','M'+x+' '+(y-28)+'l-11 22 11-3Z')+disc(x+1,y+3,2.2,sun)+p(mid,'M'+x+' '+(y+8)+'l5 18 2-18Z');}return s+crest(274,273,.82);},
 ()=>{let s=p(mid,'M-30 268 640 122v15L0 288Z');for(const [x,y,h] of [[46,250,63],[175,223,49],[305,193,45],[434,165,41],[559,138,43]])s+=p(ink,'M'+x+' '+y+'l9-2v'+h+'l-9 4Z');s+=p(ink,'M-30 235 640 105v17L-30 268Z')+p(accent,'M-30 229 640 102v7L-30 246Z');
 for(let j=0;j<15;j++){const x=j*48-12,y=229-(x+30)*.189;s+=line(ink,2.6,'M'+x+' '+(y-3)+'v-6l45-9v7');}
 s+=line(ink,5,'M114 201 130 113 151 108 169 192 M379 151 389 102 401 98 412 145')+line(sun,2,'M32 218 131 115 225 179M66 211 134 118 194 187M306 165 390 102 453 139M328 161 392 104 436 141')+p(accent,'m126 112 26-6 3 6-27 6Z');return s+crest(352,263,1.04);},
 ()=>p(mid,'M0 155 61 147 77 122 132 119 148 104 204 103 217 137 243 145 253 168 297 179 0 200Z')+p(accent,'M63 149 85 125 136 124 151 109 198 108 179 126 151 132 149 148Z')+
 p('#f0d5a7','M0 212 176 190 340 198 250 212 143 238 191 261 410 259 493 241 640 229v171H0Z')+p('#bb8764','M0 288 135 261 298 269 411 261 313 282 140 274 0 320Z M211 400Q373 307 640 284v12q-236 25-366 104Z')+
 line('#d1b58d',2,'m-20 347 101-17 59 18 79-27 91-3 87-38m-258 68 23 30m57-57-31-21m208-10 79 14 62-23 100 1')+crest(385,228,.58),
 ()=>{let s=p(ink,'M0 213 168 193 317 193 404 178 640 167v41L0 245Z');for(const [x,y,h] of [[246,189,62],[341,184,100],[468,175,81],[556,170,56]]){s+=line(ink,6,'M'+(x-18)+' '+y+'l18-'+h+' 17 '+h)+line(accent,7,'M'+(x-18)+' '+(y-h+13)+'l71-30 15 3-68 36Z')+line(ink,2,'M'+(x+42)+' '+(y-h-12)+'v39l5 2')+p(mid,'M'+x+' '+(y+13)+'l-12 46 20-45Z');}for(let j=0;j<8;j++)s+=p(j%2?accent:far,'m'+(60+43*j)+' '+(202-Math.floor(j/2)*4)+'v-13l34-3v13Z');return s+crest(292,275,.76);},
 ()=>p('#e6ece1','M0 208 67 153 108 162 229 34 281 97 328 73 394 144 449 85 506 120 567 54 640 142v59Z')+
 p('#93b5bd','M96 182 229 34l-22 67 17-7-62 75ZM229 34l52 63 46-24-30 41-23 13-30-48 5 27Z M445 90l62 30 60-66-29 67-38 35Z')+
 p('#668da1','m0 198 74-44 37 9 47-39-33 52-28 11 68-8 62-45-25 37 71-23 63-64-22 57 68 20 56-48-18 43 73-10 74-61-24 46 36-9 62-35v91Z')+
 p(ink,'M0 277 174 224 354 208l-7 19-179 19L0 309Z')+line(sun,5,'M0 276 172 224 354 207')+crest(467,249,.75),
 ()=>{let s=p(mid,'M0 191 82 163 144 147 226 98 259 111 286 96 312 110 390 161 454 181 519 180 640 158v41Z')+p(ink,'m55 186 94-35 78-52 30 12 29-14-27 25-25-7-44 51-57 13Z');
 for(const [x,y,h,w] of [[-12,288,74,67],[41,268,57,43],[81,254,61,36],[444,238,42,32],[465,249,68,47],[508,258,79,55],[550,281,57,51],[590,321,94,76]]){s+=p(ink,'M'+x+' '+y+'v-'+h+'l'+w+' -8v'+(h+4)+'Z')+p('#70556c','M'+x+' '+(y-h)+'l12-9 '+(w-12)+' 1-'+(w-10)+' 9Z');}return s+crest(349,274,.85);}
 ];
 art+=motifs[id]();
 if(!night)art+=line(ink,1.7,'m246 82q7-3 11 2 4-7 11-7m25-12q5-2 8 1 3-4 8-5');
 art+=p(ink,'M-18 406 77 365 135 357 97 368 187 346 127 373 225 352 145 389l-23 17Z')+p(deep,'M372 405q126-49 278-60v10q-166 19-245 50Z');
 return art+'<rect width="640" height="400" fill="url(#tg-dot)" opacity=".32"/>';
}
function posterDefs(){
 const defs=printColors.map((pal,i)=>'<linearGradient id="tg-sky-'+i+'" x1="0%" y1="0%" x2="0%" y2="100%" gradientUnits="objectBoundingBox"><stop stop-color="'+pal[0]+'"/><stop offset="1" stop-color="'+pal[1]+'"/></linearGradient><symbol id="tg-art-'+i+'" viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice">'+landscape(i)+'</symbol>').join('');
 return '<svg aria-hidden="true" class="artdefs" width="0" height="0"><defs><pattern id="tg-dot" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".52" fill="#254041"/></pattern>'+defs+'</defs></svg>';
}
function poster(id){return '<svg class="poster" viewBox="0 0 640 400" preserveAspectRatio="'+(id===0?'xMaxYMid':'xMidYMid')+' slice" aria-hidden="true"><use href="#tg-art-'+id+'"/></svg>';}
function pitBackdrop(){
 return '<svg class="bayArt" viewBox="0 0 1000 660" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>'+
 '<linearGradient id="tg-hangar" x2=".2" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#afcfc2"/><stop offset="1" stop-color="#f5dfad"/></linearGradient>'+
 '<linearGradient id="tg-floor" x1="0" x2=".2" y1="0" y2="1"><stop stop-color="#9bb4a5"/><stop offset="1" stop-color="#557d78"/></linearGradient>'+
 '<linearGradient id="tg-roof"><stop stop-color="#193c42"/><stop offset=".69" stop-color="#42635f"/><stop offset="1" stop-color="#779184"/></linearGradient>'+
 '<pattern id="tg-grit" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="#253e3c"/></pattern>'+
 '<pattern id="tg-hazard" width="17" height="13" patternUnits="userSpaceOnUse" patternTransform="skewX(-29)"><rect width="17" height="13" fill="#315456"/><rect width="8" height="13" fill="#dfae71"/></pattern></defs>'+
 '<path d="M0 0h1000v330H0z" fill="#243f43" opacity=".14"/><g fill="#deebd9" opacity=".12"><path d="m482 68 85-11-139 244-66 6zM599 51l21-3-137 245-15 2z"/></g>'+
 '<path fill="url(#tg-roof)" d="M0 0h1000v31L293 162 0 269Z"/><path fill="#628379" d="m371 116 326-61 52-26 34 1-41 23 175-33 29-20h22l-24 23-557 109z"/>'+
 '<path fill="#abc8b0" d="m437 114 117-23-6 4-116 24zm147-29 136-26-6 5-137 27zm178-34 111-21-7 5-110 22z"/>'+
 '<path fill="#324f50" d="M0 126 150 88l30 32L0 199zm0 100 288-77 28 9-37 21-173 55-31 64H0z"/><path fill="#59766c" d="m220 156 57-16 13 8-58 18z"/>'+
 '<path fill="#2b4b4e" d="m107 192 35-12-18 140-25 8zm192-48 12-2-6 131-13 2zm570-102 15-4 11 252-12 2z"/><path fill="#7c9180" d="m886 44 7-1 14 250-7-1z"/>'+
 '<path fill="#486d65" d="m21 301 126-11 1 7-126 11zm11-24 5-1v41h-6zm70-4 5-1v35l-5 1z"/><path fill="#b2bd9d" d="M0 317q401-21 1000-23v366H0z"/>'+
 '<path fill="url(#tg-floor)" d="m0 337 1000-33v356H0z"/><path fill="#c4c7a3" d="m875 311 125-4v66l-394 222-48 2ZM479 321l42-2-460 220H0v-9z" opacity=".55"/>'+
 '<path d="m0 377 1000-54M0 496l1000-119M192 660l808-246M0 628l432-305m249 337 211-351" fill="none" stroke="#567f78" stroke-width="1.6" opacity=".65"/>'+
 '<path d="m-50 572 255-104 552-20 150 37" fill="none" stroke="#e2d6a1" stroke-width="5"/><path d="m-35 586 244-105 543-22 142 35" fill="none" stroke="#e0d39f" stroke-width="2"/>'+
 '<path fill="#416a67" d="m-16 477 143-71 565-45 194 39-52 54-581 57Z"/><path fill="#90aaa0" d="m-16 467 143-71 565-45 194 39-52 54-581 57Z"/>'+
 '<path d="m20 462 121-58 548-44 156 31-40 37-551 57z" fill="#a5b7a6" stroke="#ced2b3" stroke-width="2"/><path fill="#6d9186" d="m-16 471 268 31 582-57 5-5-591 55z"/>'+
 '<g fill="#ff945b"><path d="m38 182 120-48-15 13-117 49zm28 4 69-28-11 11-66 26z"/><path d="m717 54 96-17-11 6-94 18z"/></g><g fill="#f7e9bd" opacity=".86"><path d="m223 497 59-5-11 7-61 6zm-30 13 58-5-10 7-62 6zm540-85 51-5-8 5-50 5z"/></g><g fill="#df9868" opacity=".87"><path d="m761 500 68-5-10 8-69 6zm79-6 72-5-11 8-72 6zm-117 21 68-5-12 9-71 6zm80-7 70-5-12 9-71 6z"/></g>'+
 '<path fill="url(#tg-hazard)" d="m-5 573 118-43 25 1-120 46z"/><path fill="#f0c78e" d="m922 622 78-58v9l-65 50z"/><path fill="url(#tg-grit)" opacity=".14" d="M0 0h1000v660H0z"/></svg>';
}
