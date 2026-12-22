// Loft sections run from the nose (-Z) to the tail. Lateral and longitudinal
// dimensions follow each platform. Heights use the same axle datum as physics.
// [station, half breadth, deck, shoulder]. Art may change above the waterline
// without changing the sealed volumes, contact lengths or wheelbase.
const raceBodies={
 hydro:{
  shell:[[-3.30,.14,.41,.35],[-2.94,.46,.52,.43],[-2.49,.72,.59,.53],[-1.59,1.02,.76,.65],[-.72,.92,.79,.63],[.38,1.12,.79,.62],[1.48,1.21,.78,.79],[2.15,1.07,.73,.66],[2.37,.95,.61,.53]],
  cabin:[-1.67,1.29,.65,.58,1.28,.51,.33,.58],arch:[1.16,.375,.68,.81],wing:[1.47,1.13,1.83,.17,.065],rim:'blade',jet:'turbine',signature:'hook'
 },
 rally:{
  shell:[[-3.04,.87,.51,.41],[-2.83,1.09,.77,.68],[-2.35,1.18,.84,.76],[-1.35,1.26,.95,.83],[-.68,1.24,.99,.86],[.74,1.22,1.01,.86],[1.61,1.25,.98,.91],[2.19,1.19,1.01,.90],[2.42,1.09,.92,.81]],
  cabin:[-1.52,2.08,.87,1.05,1.67,.78,.345,.79],arch:[1.155,.30,.82,.88],wing:[1.18,1.57,1.84,-.1,.02],rim:'mesh',jet:'box',signature:'claw'
 },
 cat:{
  shell:[[-3.01,.38,.44,.36],[-2.42,.76,.57,.49],[-1.61,.85,.73,.61],[-.62,.93,.77,.54],[.42,1,.81,.60],[1.66,.88,.72,.60],[2.30,.82,.61,.48]],
  cabin:[-1.94,1.66,.65,.72,1.32,.58,.39,.61],arch:[1.40,.29,.66,.76],wing:[1.59,.98,1.58,.39,.23],rim:'disc',jet:'turbine',signature:'trident'
 },
 raid:{
  shell:[[-3.03,.92,.75,.65],[-2.85,1.12,.99,.84],[-2.28,1.21,1.09,1.01],[-1.6,1.24,1.16,1.07],[-.58,1.23,1.16,1.04],[.43,1.20,1.17,1.08],[1.71,1.24,1.11,1.07],[2.36,1.12,1.04,.91]],
  cabin:[-1.87,.93,1.08,1.12,1.82,.85,.36,.72],arch:[1.13,.295,.94,1],wing:[1.27,1.21,1.88,.03,.025],rim:'mesh',jet:'box',signature:'claw'
 },
 dart:{
  shell:[[-3.02,.19,.4,.32],[-2.81,.265,.58,.46],[-2.02,.37,.66,.58],[-1.31,.56,.66,.49],[-.41,.83,.64,.56],[.68,.94,.67,.59],[1.38,.81,.67,.54],[2.33,.64,.58,.44]],
  cabin:[-1.55,1.45,.55,.54,1.17,.42,.44,.614],arch:[1.11,.399,.62,.73],wing:[1.43,.89,1.48,.59,.285],rim:'blade',jet:'pulse',signature:'slash'
 },
 gt:{
  shell:[[-3.04,.72,.43,.35],[-2.79,1.15,.58,.53],[-2.41,1.24,.68,.63],[-1.58,1.26,.76,.72],[-.64,1.19,.8,.76],[.57,1.19,.84,.75],[1.45,1.28,.87,.82],[2.14,1.23,.85,.8],[2.38,1.105,.74,.66]],
  cabin:[-1.68,1.78,.71,1.01,1.37,.72,.40,.62],arch:[1.17,.36,.74,.82],wing:[1.49,1.34,1.73,.16,.035],rim:'blade',jet:'pulse',signature:'blade'
 }
};
const paintChips={
 stock:{name:'厂队'},polar:{name:'霜白',base:0xeff5f2,accent:0x18c4b5},
 cayenne:{name:'朱砂',base:0xe12932,accent:0xffe0a0},storm:{name:'深蓝',base:0x20345e,accent:0xff952b},
 verdant:{name:'青瓷',base:0x199c83,accent:0xffe397},orchid:{name:'紫电',base:0x7941cf,accent:0xe5ff4b}
};
const kitCatalog={
 paint:paintChips,wing:{stock:'原厂',lip:'短尾',swan:'高翼',split:'双翼'},
 rim:{stock:'原厂',blade:'锻造',mesh:'密辐',disc:'风盘'},
 jet:{stock:'原厂',turbine:'涡扇',box:'方喉',pulse:'脉冲'}
};
function raceKit(raw={}){
 const kit={};
 for(const [k,parts] of Object.entries(kitCatalog))kit[k]=typeof raw?.[k]==='string'&&Object.hasOwn(parts,raw[k])?raw[k]:'stock';
 return kit;
}
function carDesign(id,options){
 const v=VEHICLES[id],body=raceBodies[v.platform],kit=raceKit(options);
 const finish=paintChips[kit.paint],paint=col(finish.base??v.paint),accent=col(finish.accent??v.accent);
 const c={paint,accent,shade:tone(paint,.69),pearl:blend(paint,CHALK,.16),
  carbon:col(0x182334),black:col(0x080e17),metal:col(0x475b72),silver:col(0xafc6d0),white:col(0xf6efe1),
  glass:col(0x0e3b54),red:[1.6,.074,.082],led:[1.32,1.52,1.58],amber:[1.37,.45,.05]};
 return {v,body,c,kit,style:v.platform,jet:kit.jet==='stock'?body.jet:kit.jet,rim:kit.rim==='stock'?body.rim:kit.rim};
}
// Midpoint subdivision only between measured stations. Small details are
// omitted by the software renderer, never the silhouettes or wheel contacts.
function bodyCurve(rows,lite){
 if(lite)return rows;
 const out=[];
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],p=rows[i-2]||a,q=rows[i+1]||b;
  out.push(a,a.map((x,k)=>(x+b[k])*.5+.125*(b[0]-a[0])*((b[k]-p[k])/(b[0]-p[0])-(q[k]-x)/(q[0]-a[0]))));
 }
 out.push(rows.at(-1));return out;
}
function raceSkin(m,d,lite){
 const {v,body,c,style}=d,wide=style==='rally'||style==='raid',open=style==='dart'||style==='cat'||style==='hydro';
 const rows=bodyCurve(body.shell,lite);
 for(const sign of [-1,1]){
  const at=(x,y,z)=>[x*v.width*sign,y,z*v.length];
  const shell=rows.map(([z,b,h,y])=>{
   const p=(f,a)=>at(b*f,a,z),flank=y-.14;
   return [p(0,h),p(.13,h-.003),p(.178,h-.006),p(.63,h-.024),p(.90,y+.026),p(.986,y-.026),p(1,flank),
    p(.965,.5*flank+.065),p(.937,.092),p(.955,.036),p(.946,-.022),p(.67,-.028),p(0,.028)];
  });
  carPanel(m,shell,(i,j)=>{
   const z=rows[i][0];
   if(j>8)return c.carbon;
   if(j===8)return c.accent;
   if(j===7)return open?c.shade:c.carbon;
   if(j===6)return wide||z<-.9?c.paint:c.shade;
   if(j===1)return style==='gt'||style==='raid'?c.black:c.paint;
   if(!j)return style==='rally'?c.carbon:c.accent;
   if(j===3&&open)return c.carbon;
   return j===5?c.shade:c.paint;
  });
  for(const row of [shell[0],shell.at(-1)])for(let j=1;j<row.length-1;j++)m.tri(row[0],row[j],row[j+1],j<5?c.shade:c.carbon);
  const [nose,noseWidth]=rows[0];
  // Splitter and contrasting leading lip, with a pair of side fences.
  const noseSpan=open?Math.min(noseWidth+.08,.95):noseWidth+.095;
  const ledge=[[0,nose-.042,.12],[noseSpan*.76,nose-.042,.11],[noseSpan,nose+.03,.109],[rows[2][1]+.12,nose+.41,.092],[open?.95:1.36,-1.73,.065]];
  carPanel(m,ledge.map(([x,z,y])=>[at(x*.87,y+.044,z+.31),at(x,y+.052,z),at(x,y+.023,z),at(x,y-.022,z),at(x*.89,y-.022,z+.41)]),
   (i,j)=>j===1?c.accent:c.black);
  if(!open||style==='hydro'){
   const b=wide?1.235:open?1.094:1.24;
   const edge=[[-1.12,.85,.048],[-.69,.96,.055],[.48,.99,.103],[.99,1,.31]];
   carPanel(m,edge.map(([z,f,h])=>[at(b*f-.29,h+.115,z),at(b*f+.028,h,z),at(b*f+.094,.053,z),at(b*f+.1,-.056,z),at(.81,-.072,z)]),
    (i,j)=>j===1?c.accent:c.black);
  }
 }
}
function racingCab(m,d,lite){
 const {v,c,style,body}=d,[front,back,base,w,h,cap,a,b]=body.cabin;
 const tall=style==='rally'||style==='raid',proto=style==='hydro'||style==='dart'||style==='cat';
 const sweep=tall?.078:.15,high=h-base;
 // A continuous wraparound windshield, A and C pillars, side glass and roof.
 const cuts=[[0,.67,-.095],[.07,.81,.12],[a-.08,.98,.86],[a-.037,1,.978],[a,1,1],[lerp(a,b,.53),1,1.046],[b,1,.989],[b+.052,.99,.90],[.937,.86,.155],[1,.67,-.12]];
 for(const s of [-1,1]){
  const at=(x,y,z)=>[x*s*v.width,y,z*v.length];
  const panels=cuts.map(([u,f,t])=>{
   const z=lerp(front,back,u),tilt=(.48-u)*sweep*2;
   const pt=(x,r,k)=>at(x*f,base-.099+(high*t+.099)*r,z+tilt*k);
   return [pt(0,1,0),pt(.27*cap,.997,.08),pt(.81*cap,.957,.30),pt(.96*cap,.90,.65),
    pt(cap,.845,.84),pt(cap+.035,.772,.91),pt(lerp(cap,w,.66),.51,.966),pt(w,.23,1),pt(w*.985,.128,1),pt(w*.92,0,1)];
  });
  carPanel(m,panels,(i,k)=>{
   if(k>=7||i===0||i===8)return c.black;
   if(k===4||k===3&&proto)return c.paint;
   if(k>4)return i===3||i===6?c.paint:c.glass;
   if(i===3||i===6)return c.carbon;
   if(i===4||i===5)return proto?k===0?c.paint:c.glass:k===0?c.accent:style==='rally'?c.white:c.paint;
   return c.glass;
  });
  if(!proto){
   const z=lerp(front,back,a)-.15,y=base+.16;
   tube(m,at(w*.95,y-.08,z),at(w+.19,y,z-.054),.026,.034,c.black,5);
   const point=(r,angle,dz)=>at(w+.19+.137*r*Math.cos(angle),y+.044+.071*r*Math.sin(angle),z+dz);
   const pod=[[-.14,.1],[-.044,1],[.056,.93],[.066,.78]].map(([dz,r])=>Array.from({length:8},(_,i)=>point(r,i*PI/4,dz)));
   carPanel(m,pod,j=>j===2?c.black:c.accent,true);
   for(let j=1;j<7;j++)m.tri(pod[3][0],pod[3][j],pod[3][j+1],c.metal);
  }
 }
 if(tall||style==='gt'){
  const scoop=(z,x,y)=>[[-x,h-.058,z*v.length],[-x*.88,h+y-.019,z*v.length],[-x*.64,h+y,z*v.length],[x*.64,h+y,z*v.length],[x*.88,h+y-.019,z*v.length],[x,h-.058,z*v.length]];
  const start=lerp(front,back,a+.048),rows=[scoop(start,.295,.112),scoop(start+.14,.30,.124),scoop(start+.59,.235,.051),scoop(start+.68,.183,.011)];
  carPanel(m,rows,c.carbon);
  m.quad(rows[0][0],rows[0][1],rows[0][4],rows[0][5],c.black);
  if(!lite)m.quad(rows[0][1],rows[0][2],rows[0][3],rows[0][4],c.accent);
 }
}

