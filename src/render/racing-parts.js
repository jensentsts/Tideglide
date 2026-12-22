// Throw the fenders over the real tyre centres. The deep wheel opening
// and the sill are continuous through the six-wheel platform's tandem axle.
function shoulderPods(m,d,lite){
 const {body,v,c,style}=d,[offset,radius,hFront,hBack]=body.arch;
 const wide=style==='rally'||style==='raid'||style==='gt',dart=style==='dart',cat=style==='cat';
 const nose=wide?-2.95:cat?-3.16:dart?-3.05:-2.64;
 const tail=wide?2.37:dart?2.24:cat?2.16:2.12;
 const rear=style==='raid'?1.66:1.54;
 const deck=wide?hBack*.97:cat?.43:dart?.34:.48;
 const start=wide?hFront*.76:.32,end=wide?hBack*.92:.57;
 const contour=[[nose,.48,start],[nose+.22,.76,start+.093],[-2.30,.93,hFront-.12],
  [-1.72,1,hFront],[-1.29,1,hFront-.012],[-.83,.905,lerp(hFront,deck,.67)],[-.45,wide?.92:.62,deck],[.43,wide?.93:.71,deck+.04],
  [.91,.975,hBack-.066],[rear,1,hBack],[1.89,.988,hBack-.015],[tail,.77,end]];
 const form=bodyCurve(contour,lite);
 for(const side of [-1,1]){
  const at=(x,y,z)=>[side*x*v.width,y,z*v.length];
  const pt=([z,f,h],x,y,ext=0)=>at(offset+radius*f*x,h+y,z+ext);
  const rows=form.map(row=>{
   const [z,f,h]=row;
   const lower=wide?.06:.125;
   const base=(x,y)=>at(offset+radius*f*x,y,z);
   return [base(-1.27,lower),pt(row,-1.2,-.135),pt(row,-.66,-.029),pt(row,-.25,0),
    pt(row,.48,-.009),pt(row,.78,-.046),pt(row,.977,-.113),base(1.01,lerp(h,lower,.44)),base(.99,lower),base(.85,lower-.044)];
  });
  carPanel(m,rows,(j,k)=>{
   const z=form[j][0];
   if(k===0||k===8)return c.carbon;
   if(k===1&&!wide)return c.black;
   if(k===3&&!wide||k===4&&wide&&z<-.8)return c.accent;
   if(k===7)return c.shade;
   if(!wide&&k===6&&z>-.87&&z<.44)return c.carbon;
   return k===4?c.pearl:c.paint;
  });
  for(const row of [rows[0],rows.at(-1)])for(let k=1;k<9;k++)m.tri(row[0],row[k],row[k+1],k>4?c.shade:c.carbon);
  const head=(f,x,e=0)=>{
   const u=wide?.035+.97*f:.29+1.21*f;
   const z=nose+u;
   const n=form.findIndex(p=>p[0]>=z),a=form[n-1],b=form[n];
   const q=a.map((v,j)=>lerp(v,b[j],(z-a[0])/(b[0]-a[0])));
   return pt(q,x,.021-.031*Math.abs(x)+e);
  };
  const band=(l,r,a,b,h,ink)=>{
   const strips=Array.from({length:6},(_,i)=>{
    const u=i/5,f=lerp(a,b,u),k=.28+.7*Math.sin(.34+2.64*u);
    return [head(f,l*k+.11*f,h),head(f,r*k+.11*f,h)];
   });
   carPanel(m,strips,ink);
  };
  if(!wide){
   band(-.92,.78,.015,1,.008,c.black);
   band(-.63,-.18,.092,.78,.025,c.led);band(.04,.41,.25,.906,.031,c.led);
   band(.47,.57,.30,.66,.032,c.amber);
  }
  if(!lite){
   for(let i=0;i<4;i++){
    const z=-1.36+.112*i;
    const j=form.findIndex(p=>p[0]>z),lo=form[j-1],hi=form[j],h=lerp(lo[2],hi[2],(z-lo[0])/(hi[0]-lo[0]));
    m.quad(at(offset-.125,h+.02,z),at(offset+.132,h+.02,z-.03),at(offset+.132,h+.028,z+.032),at(offset-.125,h+.028,z+.059),c.carbon);
   }
  }
  if(!wide){
   // Double wishbone links sit below the outer nacelles.
   for(const z of [-1.38,1.18]){
    const link=(x,h,z0)=>at(x,h,z+z0);
    carPanel(m,[[.30,.39,-.27],[offset,.26,.046]].map(([x,y,t])=>[link(x,y,t),link(x,y+.085,t+.1),link(x,y+.08,t+.42),link(x,y-.031,t+.38)]),c.carbon,true);
    if(!lite)tube(m,link(.46,.38,.69),link(offset,.23,.136),.054,.026,c.metal,6);
   }
  }
  // Illuminated flank, integrated air duct and a painted number panel.
  const ox=offset+radius*(wide?.941:.78),sz=style==='raid'?.36:.65,y=wide?.54:.31;
  if(wide){
   const edge=(z,h,dz=0)=>at(ox+.028+dz,h,z);
   m.quad(edge(-.87,.145),edge(.87,.145),edge(.722,y+.155),edge(-.84,y+.173),c.shade);
   m.quad(edge(-.94,.14,.009),edge(.052,.14,.009),edge(.743,y+.169,.008),edge(-.267,y+.18,.008),c.accent);
   if(style!=='raid'){
    m.quad(edge(.12,.201,.018),edge(.635,.18,.018),edge(.774,.686,.018),edge(.548,.557,.018),c.carbon);
    m.quad(edge(.615,.24,.03),edge(.662,.199,.03),edge(.82,.702,.03),edge(.742,.61,.03),c.metal);
   }
  }
  const dx=wide?ox+.057:style==='hydro'?1.552:offset+radius*.86;
  if(!wide){
   const plate=(x,u,y0)=>at(x,y+y0,-.10+u*sz);
   const panel=[-.565,.565].map(u=>[plate(dx-.32,u,-.135),plate(dx-.016,u,-.135),plate(dx-.016,u,.135),plate(dx-.32,u,.118)]);
   carPanel(m,panel,(i,j)=>j===2?c.accent:c.carbon);
   for(const row of panel)m.quad(...row,c.carbon);
  }
  if(!lite&&style!=='raid')raceNumber(m,v,c,(u,t)=>at(dx,y+(t-.5)*(wide?.44:.25),-.10-side*(u-.5)*sz));
  if(style==='raid'){
   // High side race board and diagonal roll bars above the two rear axles.
   for(const x of [.81,1.06])tube(m,at(x,1.56,.49),at(x,1.02,2.06),.068,.065,c.carbon,7);
   tube(m,at(.12,1.16,1.07),at(.96,1.137,1.92),.042,.042,c.accent,6);
   if(!lite)raceNumber(m,v,c,(u,t)=>at(ox+.06,.278+t*.49,-.747-side*(u-.5)*.54));
  }
 }
}
// Two stencilled numerals and a clipped backing plate. Opposite sides are
// mapped in reading order rather than mirroring the race number.
function raceNumber(m,v,c,point){
 const face=(x,y,w,h,k)=>m.quad(point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h),k);
 const nums=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'];
 const blocks={a:[0,2,.8,.21],b:[.61,1,.19,1],c:[.61,0,.19,1],d:[0,0,.8,.21],e:[0,0,.19,1],f:[0,1,.19,1],g:[0,.93,.8,.22]};
 const q=point(.5,.5),side=Math.sign(q[0]);
 const back=(x,y)=>add(point(x,y),[-side*.008,0,0]);
 m.quad(back(0,0),back(1,0),back(1,1),back(0,1),c.white);
 for(const [i,n] of [...(/^\d\d$/.test(v.number)?String(v.number):'00')].entries()){
  for(const key of nums[+n]){
   const [x,y,w,h]=blocks[key];
   face(.137+i*.413+x*.407,.124+y*.342,w*.407,h*.342,c.black);
  }
 }
}
function rearDisplay(v){
 const style=v.platform;
 return [style==='raid'?.82:style==='rally'?.72:style==='gt'?.61:.514,
  (style==='cat'||style==='dart'?2.385:2.51)*v.length];
}
function tailPanel(m,d,lite){
 const {v,c,body,style}=d,[end,w,h,shoulder]=body.shell.at(-1);
 const tall=style==='raid'||style==='rally',open=style==='cat'||style==='dart';
 const y=style==='raid'?.88:style==='rally'?.786:style==='gt'?.636:.54;
 const [led,back]=rearDisplay(v);
 box(m,0,led-.066,back-.132,.356,.132,.132,c.black);
 for(let i=-2;i<=2;i++)box(m,i*.128,led-.035,back+.002,.054,.07,.004,c.metal);
 for(const side of [-1,1]){
  const at=(x,y,z)=>[side*x*v.width,y,z*v.length];
  const inner=open?body.arch[0]-.31:.042,outer=open?body.arch[0]+.221:style==='hydro'?1.369:1.234;
  const z=open?style==='cat'?2.17:2.26:style==='hydro'?2.445:2.47;
  const tip=style==='gt'?.096:open?.073:.033;
  const lens=(u,f,depth=0)=>at(lerp(inner,outer,u),y+u*u*tip+f*(tall?.24:.161),z+depth-.29*Math.max(0,u-.69)**1.35);
  const prow=[0,.35,.695,.91,1].map(u=>[lens(u,.25,-.41),lens(u,.62,-.094),lens(u,.59),lens(u,-.68),lens(u,-.98,-.068),lens(u,-1.02,-.30)]);
  carPanel(m,prow,(i,j)=>j<2?c.paint:j===2?c.black:j===3?c.carbon:c.shade);
  for(const r of [prow[0],prow.at(-1)])m.quad(r[0],r[1],r[3],r[5],c.carbon);
  const strip=(a,b,c0,c1,thick,color)=>{
   const n=lite?2:4;
   carPanel(m,Array.from({length:n+1},(_,i)=>{
    const f=i/n,u=lerp(a,b,f),h=lerp(c0,c1,f);
    return [lens(u,h,.024),lens(u,h+thick,.024)];
   }),color);
  };
  if(body.signature==='claw'){
   strip(.09,.953,.16,.16,.174,c.red);
   for(const u of [.683,.781,.879])strip(u,u+.064,-.51,.24,.23,c.red);
  }else if(body.signature==='trident'){
   for(const u of [.106,.405,.704])strip(u,u+.205,-.50,.082,.378,c.red);
  }else if(body.signature==='hook'){
   strip(.22,.941,.03,.16,.253,c.red);strip(.788,.91,-.462,.062,.26,c.red);
   strip(.49,.812,-.41,-.41,.138,c.red);
  }else{
   strip(.005,.962,-.12,.024,.275,c.red);strip(.142,.713,-.421,-.37,.125,c.red);
  }
  // Ground-effect undertray stays clear of the moving propeller.
  for(const x of [.24,.45,.91,1.125]){
   if(x>w)continue;
   const edge=(u,k,t)=>at(x+u,k,t);
   m.quad(edge(0,-.052,1.67),edge(0,.133,2.31),edge(0,-.163,2.47),edge(0,-.18,2.11),c.black);
   m.quad(edge(0,-.163,2.47),edge(.04,-.163,2.47),edge(.04,.13,2.31),edge(0,.13,2.31),c.metal);
  }
  if(!tall){
   for(let i=0;i<5;i++){
    const z=1.24+i*.191,base=body.shell.at(-2)[2]+.031;
    const a=at(.17,base,z),b=at(.65,base-.02,z+.061);
    m.quad(a,b,add(b,[0,.041,.092]),add(a,[0,.041,.142]),i===0?c.shade:c.carbon);
   }
  }
 }
}


// Air tunnels, splitter and lighting belong to one continuous bumper.
// The outboard corners wrap back to the shoulders instead of a front cap.
function raceFace(m,d,lite){
 const {style,c,v}=d,rally=style==='rally',raid=style==='raid';
 if(!raid&&!rally&&style!=='gt')return;
 const top=raid?.943:rally?.655:.51;
 const front=(x,t,k=0)=>[v.width*x,.004+t*top,v.length*(-3.168+.073*(x*x)+.28*Math.max(0,Math.abs(x)-1)+k)];
 const xs=[0,.11,.49,.589,.68,1.083,1.21,1.298,1.353];
 for(const sign of [-1,1]){
  const f=(x,t,k)=>front(sign*x,t,k);
  const rows=xs.map((x,i)=>{
   const waist=i===4||i===5,edge=i>=6,rise=edge?.05:.01;
   const aft=i===0?.97:i<4?.78:.89;
   return [f(x,-.046,.38),f(x,-.044,-.041),f(x,.025,-.05),f(x,.11,-.037),f(x,.18,.003),
    f(x,waist?.58:edge?.53:.69,.01),f(x,.79,-.037),f(x,.955,.004),f(x,1.046,.134),
    f(x,1.12+rise,aft)];
  });
  carPanel(m,rows,(j,k)=>{
   if(k<2)return c.black;
   if(k===2)return c.accent;
   if(k===4&&j!==3&&j<6)return c.black;
   if(k===5&&j<3)return c.black;
   if(k===5||k===6&&j>=4)return c.carbon;
   return j===0?c.accent:c.paint;
  });
  const stripe=(x,u,y,h,z,k)=>m.quad(f(x,y,z),f(u,y,z),f(u,h,z),f(x,h,z),k);
  stripe(.704,1.234,.676,.809,-.064,c.black);
  stripe(.753,1.196,.725,.782,-.078,c.led);
  stripe(1.09,1.205,.638,.693,-.08,c.amber);
  if(!lite){
   for(let i=0;i<3;i++)stripe(.716,1.043,.234+i*.127,.259+i*.127,-.013,c.metal);
   for(let i=0;i<5;i++)stripe(.013,.538,.215+i*.094,.231+i*.094,-.016,c.metal);
   m.quad(f(.25,.825,-.041),f(.455,.825,-.038),f(.44,.87,-.03),f(.232,.87,-.041),c.carbon);
  }
  if(rally||raid){
   const z=-3.204*v.length;
   for(const x of [.222,.45]){
    const a=x*sign*v.width,h=top*.79,r=raid?.114:.095;
    tube(m,[a,h,z+.108],[a,h,z],r*1.13,r*1.18,c.black,lite?7:12);
    tube(m,[a,h,z],[a,h,z-.015],r*.92,r*.89,x<.4?c.led:c.amber,lite?7:12);
   }
  }
  // Braced side canards and wide front mudflap.
  const point=(x,y,z)=>[sign*x*v.width,y,z*v.length];
  for(const dy of [0,.102]){
   m.quad(point(1.025,.076+dy,-2.981),point(1.36,.089+dy,-2.88),point(1.466,.122+dy,-2.405),point(1.16,.17+dy,-2.338),c.black);
  }
 }
}

