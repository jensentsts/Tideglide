// The salt works on the return leg of the tidal causeway. Each plot is
// surveyed independently so the mills, sheds and pans follow the new bends.
const saltVillageMotion=new WeakMap();
function saltVillage(r,lite=false){
 const moving=[];
 function animate(kind,p,range,params){
  const [x,,z]=p(0,0,0);
  moving.push({kind,p,x,z,range,...params});
 }
 const chunks=[],wood=col(0x8e5036),post=col(0x543c32),plank=col(0xcf945c);
 const salt=col(0xfff8e6),stone=col(0xaa8266),rust=col(0xc2452d),jade=col(0x238b87);
 const deep=col(0x285569),linen=col(0xffe1a1),hat=col(0xe0a14a);
 // Local x runs down the road, z points away from it. Keep a margin
 // beyond both the shoulder and the irregular outer edge of the shore.
 function plot(old,side,out,half,depth,build){
  const s=r.station(old),q=r.at(s),origin=shorePoint(r,s,side,out);
  if(!origin)return;
  const samples=[];
  for(const u of [-half,0,half])for(const v of [-depth,0,depth]){
   // A rigid building stays square while the shoreline curves underneath it.
   // Project each corner back onto the road before asking for its height.
   const x=origin[0]+u*q.fx-v*q.fz*side,z=origin[2]+u*q.fz+v*q.fx*side;
   const near=r.nearestCorridor(x,z),offset=near.dist-drivingWidth(near);
   if(offset<2.09)return;
   const foot=shorePoint(r,near.s,side,offset);
   if(!foot)return;
   samples.push(foot[1]);
  }
  const high=Math.max(...samples),low=Math.min(...samples);
  const y=Math.max(high+.18,.64),base=low-y-.7;
  const p=(u,h,v)=>[origin[0]+u*q.fx-v*q.fz*side,y+h,origin[2]+u*q.fz+v*q.fx*side];
  const m=new Mesh();
  function slab(u,h,v,a,b,dy,c){
   const floor=[p(u-a,h,v-b),p(u+a,h,v-b),p(u+a,h,v+b),p(u-a,h,v+b)];
   const top=floor.map(a=>add(a,[0,dy,0]));
   for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(floor[i],floor[j],top[j],top[i],tone(c,[1,.83,.88,.74][i]));}
   m.quad(...top,tone(c,1.11));
  }
  function beam(a,b,radius,c=post,n=4){
   const start=p(...a),end=p(...b);
   if(radius>(lite?.18:.105)){tube(m,start,end,radius,radius,c,n);return;}
   // Fine rigging needs a silhouette, not a capped cylinder.
   const dir=unit(sub(end,start));
   const across=unit(cross(dir,Math.abs(dir[1])>.88?[0,0,1]:[0,1,0]));
   for(const axis of [across,cross(dir,across)]){
    const offset=mul(axis,radius);
    m.quad(sub(start,offset),add(start,offset),add(end,offset),sub(end,offset),c);
   }
  }
  function deck(){
   slab(0,-.36,0,half,depth,.36,wood);
   for(const u of [-half+.37,0,half-.37])for(const v of [-depth+.29,depth-.29]){
    beam([u,base,v],[u,.19,v],.235,post,5);
   }
   const count=lite?1:Math.ceil(half*2.1);
   for(let j=0;j<count;j++){
    const a=lerp(-half,half,j/count),b=lerp(-half,half,(j+1)/count);
    m.quad(p(a,.012,-depth),p(b,.012,-depth),p(b,.012,depth),p(a,.012,depth),tone(plank,.82+.06*(j%4)));
   }
  }
  function cabin(u,v,size,roof,walls){
   house(m,...p(u,0,v),size,roof,{fx:q.fz*side,fz:-q.fx*side,wall:walls,lite,base:-base/size});
  }
  build({m,p,slab,beam,deck,cabin,half,depth,base});
  if(m.data.length)chunks.push(m.seal());
 }
 function worker(site,u,v,dir,coat,job){
  const {m,p}=site,skin=col(0xd99468);
  if(job==='rake'){
   animate('rake',p,104,{u,v,dir,coat});
   return;
  }
  const local=(x,h,z=0)=>p(u+x*dir,h,v+z),lean=.095;
  for(const z of [-.17,.17]){
   tube(m,local(z,.04,z),local(0,.83,z*.65),.109,.143,NAVY,4);
   const hand=local(.52,1.10,z);
   tube(m,local(lean,1.32,z),hand,.12,.09,coat,4);
   if(!lite)tube(m,hand,add(hand,[.09,0,0]),.093,.094,skin,4);
  }
  tube(m,local(0,.71),local(lean,1.41),.24,.30,coat,5);
  tube(m,local(lean,1.41),local(lean+.05,1.81),.18,.19,skin,5);
  tube(m,local(lean,1.74),local(lean,2.06),.46,.06,hat,7);
  site.slab(u+.57*dir,.9,v,.31,.31,.48,plank);
  site.slab(u+.57*dir,1.31,v,.33,.33,.075,wood);
 }
 function pile(site,u,v,size){
  const {m,p}=site,n=lite?6:9,tip=p(u+.19*size,1.04*size,v);
  for(let i=0;i<n;i++){
   const point=(k,ring)=>{
    const a=k*TAU/n,r=size*(ring?.46:1);
    return p(u+Math.cos(a)*r,ring?size*(.63+.083*Math.sin(k*TAU*3/n)):.025,v+.85*Math.sin(a)*r);
   };
   const a=point(i,true),b=point(i+1,true);
   m.quad(point(i),point(i+1),b,a,i%2?salt:col(0xdbe3de));
   m.tri(a,b,tip,i%2?CHALK:salt);
  }
 }
 // Four reefed sails, a timber gallery and a shingled cap. Face the
 // diagonal approach so the rotor stays readable over the crest.
 function windmill(site,scale,angle){
  const {m,p,base}=site;
  const point=(u,h,v)=>p((.56*u-.828*v)*scale,h*scale,(-.828*u-.56*v)*scale);
  const body=(bottom,top,r1,r2,c)=>tube(m,point(0,bottom,0),point(0,top,0),r1*scale,r2*scale,c,lite?8:12);
  body(base/scale,.86,3.35,3.35,stone);
  body(.85,6,3.27,2.61,salt);
  body(5.98,11.97,2.62,1.89,wood);
  body(11.74,12.17,2.58,2.53,deep);
  body(12.12,14.28,2.57,.31,rust);
  body(14.26,15.12,.13,.11,post);
  m.tri(point(0,15.1,0),point(0,14.36,0),point(1.93,14.81,0),RED);
  body(5.65,5.93,3.76,3.76,post);
  for(let j=0;j<10;j++){
   const rim=(i,r,h)=>point(Math.cos(i*TAU/10)*r,h,Math.sin(i*TAU/10)*r);
   tube(m,rim(j,3.62,5.75),rim(j,3.62,6.84),.069,.068,wood,4);
   tube(m,rim(j,3.62,6.84),rim(j+1,3.62,6.84),.067,.067,plank,4);
   if(!lite)tube(m,rim(j,2.65,4.13),rim(j,3.64,5.73),.101,.099,post,4);
   if(j%2===0){
    m.quad(rim(j,3.02,3.16),rim(j+.41,3.02,3.16),rim(j+.41,2.88,4.47),rim(j,2.88,4.47),deep);
    m.quad(rim(j,2.47,7.83),rim(j+.53,2.47,7.83),rim(j+.53,2.37,9.0),rim(j,2.37,9.0),linen);
   }
  }
  tube(m,point(0,10.52,1.22),point(0,10.52,4.91),.54*scale,.49*scale,deep,8);
  animate('mill',point,310,{scale,angle});
  tube(m,point(0,10.52,4.61),point(0,10.52,5.07),.65*scale,.41*scale,rust,8);
 }
 function saltPan(site,color){
  const {p,m,slab,half:a,depth:b,base}=site;
  slab(0,base,0,a,b,-base-.17,stone);
  for(const i of [-1,1]){
   slab(0,-.20,i*(b-.16),a,.16,.25,plank);
   slab(i*(a-.16),-.2,0,.16,b,.25,plank);
  }
  slab(0,-.17,0,.12,b,.21,wood);
  m.quad(p(-a,-.093,-b),p(a,-.093,-b),p(a,-.093,b),p(-a,-.093,b),color);
  for(let i=0;i<8;i++){
   const u=(i%2?1:-1)*a*(.24+.13*(i%4)),v=b*.77*Math.cos(i*3.76);
   m.tri(p(u-1.16,-.079,v),p(u+1.16,-.079,v+.33),p(u+.23,-.079,v+.12),salt);
  }
 }
 function brineWheel(site){
  const {p,m,beam,slab,base}=site;
  slab(0,base,0,5.47,2.45,-base,stone);
  slab(0,.004,0,5.27,2.19,.08,jade);
  for(const v of [-1.22,1.22])for(const u of [-1,1])beam([u*2.36,0,v],[0,3.38,v],.17);
  beam([0,3.39,-1.76],[0,3.39,1.76],.41,post,8);
  // The receiving trough starts just beyond the swept circle.
  slab(4.57,3.88,0,1.07,.72,.25,wood);
  slab(4.57,4.1,.61,1.07,.12,.38,plank);
  for(const u of [3.84,5.3])slab(u,4.1,-.61,.34,.12,.38,plank);
  for(const v of [-.51,.51])beam([5.18,0,v],[5.18,4.12,v],.135);
  m.quad(p(3.52,4.15,-.49),p(5.64,4.15,-.49),p(5.64,4.15,.49),p(3.52,4.15,.49),jade);
  animate('wheel',p,218);
 }
 function skiff(site){
  // A caulked fishing skiff on its repair cradle, with a folded lateen sail.
  const {p,m,slab,beam}=site;
  site.deck();
  for(const u of [-2.8,2.8]){
   slab(u,.01,.58,.22,2.14,.34,post);
   for(const k of [-1,1])beam([u,0,.58+k*2.12],[u,.9,.58+k*1.46],.127,wood);
  }
  const sections=[[-5.43,.91,1.97],[-3.35,1.59,1.77],[1.07,1.85,1.65],[3.84,1.32,1.92],[6.11,.04,2.72]];
  const pt=(i,side,h)=>{const [x,w,y]=sections[i];return p(x,lerp(.35,y,h),.58+w*side*(.53+.47*h));};
  for(let j=1;j<sections.length;j++){
   for(const k of [-1,1]){
    for(const [a,b,c] of [[0,.62,deep],[.62,.83,salt],[.83,1,rust]])m.quad(pt(j-1,k,a),pt(j,k,a),pt(j,k,b),pt(j-1,k,b),c);
    if(!lite)tube(m,pt(j-1,k,1),pt(j,k,1),.085,.081,post,4);
   }
   m.quad(pt(j-1,-1,.93),pt(j,-1,.93),pt(j,1,.93),pt(j-1,1,.93),plank);
  }
  m.quad(pt(0,-1,0),pt(0,1,0),pt(0,1,1),pt(0,-1,1),deep);
  beam([.55,.81,.58],[.55,8.43,.58],.154,post,6);
  beam([-4.47,3.31,.58],[3.76,5.05,.58],.104,wood);
  beam([-4.97,1.72,.58],[.55,8.21,.58],.038,post,3);
  beam([5.64,2.36,.58],[.55,8.21,.58],.032,post,3);
  m.tri(p(.55,8.39,.58),p(.55,7.34,.58),p(2.78,7.94,.58),RED);
  for(let i=0;i<5;i++){
   const x=-4.41+i*1.58,h=3.4+i*.34;
   tube(m,p(x,h,.56),p(x+1.57,h+.34,.56),.29,.23,i%2?linen:salt,6);
  }
  slab(-2.52,1.69,.58,1.14,.93,.82,jade);
  slab(-2.52,2.45,.58,1.24,1.01,.15,linen);
  worker(site,1.42,-2.21,-1,rust,'carry');
  slab(-1.09,.01,-2.14,.65,.58,.79,wood);
  slab(-1.09,.72,-2.14,.68,.62,.13,plank);
 }
 function dryingRack(site){
  const {p,m,slab,beam}=site;
  site.deck();
  for(const u of [-5.74,0,5.74])beam([u,.01,.38],[u,4.46,.38],.16,post,5);
  beam([-6.13,4.28,.38],[6.13,4.28,.38],.137,wood);
  beam([-5.74,.87,.38],[5.74,.87,.38],.091);
  // A seine hung between the posts with cork floats on the upper rope.
  const node=(i,j)=>[-5.74+.718*i,3.75-.47*j-.56*Math.sin(i*PI/8),.32+.19*Math.sin(j)];
  for(let i=0;i<=8;i++){
   const a=node(i,0);
   beam(a,node(i,5),.026,deep,3);
   if(i<8){beam(a,node(i+1,0),.051);beam(a,[a[0],a[1]+.24,a[2]],.165,i%2?GOLD:salt,5);}
  }
  for(let i=0;i<8;i++)for(let j=1;j<=5;j+=lite?2:1)beam(node(i,j),node(i+1,j),.022,deep,3);
  for(let j=0;j<7;j++){
   const u=.53+j*.78,h=3.7-.27*Math.sin(j*.76);
   beam([u,4.34,.37],[u,h,.21],.028,wood,3);
   const tail=p(u,h-.41,.21),head=p(u,h-1.63,.21);
   m.tri(p(u-.28,h,.21),p(u+.22,h,.21),tail,deep);
   for(const k of [-1,1]){
    const a=p(u+.27*k,h-1.05,.21),b=p(u,h-.96,.04);
    m.tri(tail,b,a,k>0?salt:jade);
    m.tri(head,b,a,k>0?linen:deep);
   }
  }
  worker(site,.8,-1.33,1,jade,'carry');
  for(const u of [-4.41,-2.86,4.04]){
   slab(u,.01,-1.14,.61,.5,.73,wood);
   slab(u,.69,-1.14,.65,.54,.14,plank);
   slab(u,.83,-1.14,.55,.44,.08,u<0?deep:salt);
  }
 }
 function shed(site,roof,work){
  const {p,m,slab,beam}=site;
  site.deck();
  for(const u of [-5.27,0,5.27])for(const v of [-2.62,2.62]){
   beam([u,0,v],[u,4.64,v],.16,wood,5);
   beam([u,4.55,v],[u,6.14,0],.143,post);
  }
  slab(0,0,2.67,5.23,.11,4.62,plank);
  for(const k of [-1,1]){
   m.quad(p(-5.96,4.17,3.54*k),p(5.96,4.17,3.54*k),p(5.96,6.34,0),p(-5.96,6.34,0),tone(roof,k===1?.86:1.11));
   m.tri(p(5.27*k,4.55,-2.62),p(5.27*k,4.55,2.62),p(5.27*k,6.22,0),wood);
   slab(0,3.94,3.52*k,5.99,.091,.24,post);
  }
  beam([-6,6.34,0],[6,6.34,0],.124,wood);
  if(work==='market'){
   // A blue-and-cream fish sign faces the approach. Striped canvas,
   // a row of baskets and the display counter face the water.
   slab(-5.34,2.18,0,.08,1.67,1.93,deep);
   const sign=(u,v)=>p(-5.44,v,u);
   m.quad(sign(-.68,3.14),sign(.06,3.62),sign(.98,3.09),sign(.06,2.59),salt);
   m.tri(sign(.84,3.09),sign(1.42,3.52),sign(1.42,2.67),salt);
   m.tri(sign(-.43,3.14),sign(-.21,3.24),sign(-.21,3.04),NAVY);
   slab(0,.01,-1.16,4.8,.66,1.02,wood);
   slab(0,1.03,-1.16,4.94,.74,.12,plank);
   for(let i=0;i<9;i++){
    const u=-5.28+i*1.16;
    m.quad(p(u,4.67,-2.63),p(u+1.16,4.67,-2.63),p(u+1.16,3.47,-3.93),p(u,3.47,-3.93),i%2?salt:roof);
    if(!lite&&i<8)tube(m,p(u+1.16,1.15,-1.16),p(u+1.16,1.49,-1.16),.33,.52,i%2?jade:hat,6);
   }
   worker(site,-1.38,.05,1,RED,'carry');
  }else if(work==='mill'){
   // The hoist lifts sacks over a stone grinder.
   tube(m,p(-2.9,0,0),p(-2.9,1.06,0),1.57,1.49,stone,10);
   tube(m,p(-2.9,1.08,-.28),p(-2.9,1.08,.28),1.03,1.03,deep,10);
   beam([-2.9,1.17,-.51],[-2.9,1.17,.4],.14,post);
   beam([-2.9,1.17,-.47],[-1.08,1.81,-.47],.101,post);
   beam([2.7,5.49,-1.15],[2.7,5.49,.25],.12,post);
   tube(m,p(2.7,5.27,-1.01),p(2.7,5.27,-.69),.27,.27,deep,7);
   animate('hoist',p,112);
   slab(2.88,.02,.08,2.04,1.19,.34,wood);
   for(const u of [1.52,2.88,4.24])tube(m,p(u,.35,.12),p(u,1.37,.12),.67,.51,salt,6);
   worker(site,.41,-1.72,-1,jade,'carry');
  }else{
   for(let i=0;i<3;i++)for(let j=0;j<(i===0?3:2);j++){
    const u=1.41*i-4.33;
    slab(u,.01+j*.91,.5,.64,1.31,.84,j%2?wood:plank);
    if(!lite)slab(u,.67+j*.91,.5,.69,1.34,.18,post);
   }
   worker(site,1.45,-1.46,1,RED,'carry');
   pile(site,3.32,.58,1.47);
  }
 }
 function saltCart(site){
  const {p,m,slab,beam,base}=site;
  slab(0,base,0,site.half,site.depth,-base,stone);
  for(const v of [-1,1]){
   const tire=(j,r)=>p(.64+r*Math.cos(j*TAU/10),.88+r*Math.sin(j*TAU/10),v);
   for(let j=0;j<10;j++){
    m.quad(tire(j,.87),tire(j+1,.87),tire(j+1,.68),tire(j,.68),post);
    if(j%2===0)tube(m,tire(0,0),tire(j,.69),.073,.071,plank,3);
   }
   beam([-.5,.91,v*.63],[-3.52,.29,v*.63],.091,post);
  }
  beam([.64,.88,-1.28],[.64,.88,1.28],.18,post,5);
  slab(.64,.88,0,1.35,.85,.68,wood);
  slab(.64,1.47,0,1.44,.93,.14,plank);
  for(const i of [-.3,.64,1.58])tube(m,p(i,1.6,0),p(i,2.27,0),.54,.38,salt,6);
  worker(site,-3.3,-1.42,1,deep,'rake');
  pile(site,3.84,.12,1.73);
 }
 function signalTower(site){
  const {m,p,beam,base,slab}=site;
  for(const i of [-1,1]){
   for(const j of [-1,1]){
    beam([2.72*i,base,2.41*j],[1.96*i,5.82,1.93*j],.22,post,5);
    beam([2.72*i,.34,2.41*j],[-1.96*i,5.78,1.93*j],.111,wood);
   }
   beam([2.72*i,.34,-2.41],[1.96*i,5.78,1.93],.125,wood);
   beam([.53*i,0,-3.14],[.53*i,5.74,-2.43],.099);
  }
  for(let j=0;j<12;j++)beam([-.53,.2+j*.46,-3.13+j*.059],[.53,.2+j*.46,-3.13+j*.059],.075,plank);
  slab(0,5.68,0,2.72,2.54,.38,wood);
  slab(0,6.04,0,1.92,1.82,.84,salt);
  slab(0,6.85,0,1.92,1.82,1.31,deep);
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   if(!i&&!j)continue;
   beam([1.91*i,6.71,1.81*j],[1.91*i,8.17,1.81*j],.117,salt);
  }
  const peak=p(0,9.68,0);
  for(const i of [-1,1]){
   m.tri(p(2.58*i,8.11,-2.43),p(2.58*i,8.11,2.43),peak,tone(rust,.9));
   m.tri(p(-2.58,8.11,2.43*i),p(2.58,8.11,2.43*i),peak,rust);
  }
  beam([0,9.33,0],[0,13.22,0],.103,post);
  beam([-3.71,11.94,0],[3.71,11.94,0],.085,wood);
  animate('flags',p,166);
 }
 function saltYard(site){
  const {slab,half,depth,base}=site;
  slab(0,base,0,half,depth,-base,stone);
  pile(site,-3.34,.7,2.24);pile(site,1.89,0,2.86);pile(site,-.38,-1.24,1.19);
  worker(site,5.17,-1.17,-1,jade,'rake');
 }
 // Tide line: boats come ashore for caulking and fresh provisions.
 plot(4778,1,6.43,6.48,3.34,skiff);
 plot(4796,1,6.61,6.4,3.94,s=>shed(s,rust,'market'));
 plot(4814,1,8.45,4.72,3.26,s=>s.cabin(0,0,2.89,jade,linen));
 // Windy ridge: salt is ground at the mill and bagged under a lean-to.
 plot(5183,-1,11.67,8.09,3.41,s=>windmill(s,1.04,.68));
 plot(5199,-1,6.48,6.4,3.21,s=>shed(s,jade,'mill'));
 plot(5215,-1,8.74,5.38,4.34,s=>s.cabin(0,0,3.42,rust,salt));
 plot(5214,1,10.78,6.55,3.22,s=>windmill(s,.79,.33));
 // A feed wheel supplies rectangular evaporation pans. The colour
 // changes from blue brine through rose and cream to the white heaps.
 plot(5620,-1,6.67,6.3,2.73,brineWheel);
 const pans=[0x439ba6,0x82c5b6,0xdf9690,0xeebc98];
 for(let i=0;i<pans.length;i++){
  const old=5646+19*i;
  plot(old,-1,7.57,8.43,4.43,s=>saltPan(s,col(pans[i])));
  if(!lite&&i<3)plot(old,-1,16.74,8.43,4.37,s=>saltPan(s,col(pans[(i+1)%4])));
 }
 plot(5670,1,6.86,6.27,3.16,saltYard);
 plot(5724,1,6.61,6.27,3.16,saltYard);
 plot(5744,1,5.88,6.04,2.65,saltCart);
 plot(5761,1,6.19,6.4,3.21,s=>shed(s,rust));
 plot(5778,-1,7.83,4.72,3.21,s=>s.cabin(0,0,2.84,jade,linen));
 // On the last headland, nets and the day's catch hang beside the shops.
 plot(5885,1,6.13,6.29,2.72,dryingRack);
 plot(5904,1,6.93,6.4,3.94,s=>shed(s,jade,'market'));
 plot(5924,1,7.96,4.75,3.64,s=>s.cabin(0,0,3.04,rust,salt));
 plot(5944,1,6.48,6.48,3.34,skiff);
 plot(6001,1,7.74,5.02,3.61,s=>s.cabin(0,0,3.13,deep,linen));
 plot(6020,-1,6.96,4.56,3.44,signalTower);
 plot(6039,-1,6.92,6.4,3.21,s=>shed(s,jade));
 plot(6057,-1,7.99,5.16,3.64,s=>s.cabin(0,0,3.28,rust,salt));
 saltVillageMotion.set(r,moving);
 return chunks;
}

// Only the moving pieces are rebuilt. Their pivots are captured from the
// surveyed plots, so switching cameras or pausing never advances the clock.
function drawSaltLife(mesh,r,focus,t,lite=false){
 const parts=saltVillageMotion.get(r);
 if(!parts||!focus)return;
 const post=col(0x543c32),wood=col(0x8e5036),plank=col(0xcf945c),rust=col(0xc2452d);
 const salt=col(0xfff8e6),linen=col(0xffe1a1),jade=col(0x238b87);
 const water=col(0x68d3db),foam=col(0xd1ffff);
 const rod=(a,b,width,c)=>tube(mesh,a,b,width,width,c,4);
 function sails({p,scale,angle},near){
  // Unequal sail spans give the two rotors different angular speeds.
  const spin=angle+1.35*t/scale+.11*Math.sin(t*1.13);
  for(let i=0;i<4;i++){
   const a=spin+i*TAU/4,c=Math.cos(a),s=Math.sin(a);
   const foil=(r,w,z=4.35)=>p(r*c-w*s,10.52+r*s+w*c,z+w*.17);
   tube(mesh,foil(.29,0),foil(8.44,0),.152*scale,.098*scale,post,4);
   for(let j=0;j<6;j++){
    const r=1.85+j*1.043,w=1.09+.086*j;
    const ink=j===4||i===0&&j===2?rust:j%2?linen:salt;
    mesh.quad(foil(r,0),foil(r+1.05,0),foil(r+1.05,w+.08),foil(r,w),tone(ink,.92+.08*s));
    if(near)mesh.quad(foil(r+.99,-.12,4.39),foil(r+1.06,-.12,4.39),
     foil(r+1.06,w+.11,4.39),foil(r+.99,w+.11,4.39),wood);
   }
  }
 }
 function wheel(p,near){
  const spin=t*1.23,step=TAU/12;
  const rim=(i,r,z)=>p(Math.cos(i*step-spin)*r,3.39+Math.sin(i*step-spin)*r,z);
  for(let i=0;i<12;i++){
   for(const z of [-.82,.82]){
    mesh.quad(rim(i,3.11,z),rim(i+1,3.11,z),rim(i+1,2.63,z),rim(i,2.63,z),i%6===0?rust:i%3?wood:plank);
    if(i%2===0){
     if(near)rod(p(0,3.39,z),rim(i,2.95,z),.144,plank);
     else mesh.quad(rim(i-.4,.3,z),rim(i+.4,.3,z),rim(i+.095,2.83,z),rim(i-.095,2.83,z),plank);
    }
   }
   mesh.quad(rim(i,3.36,.91),rim(i,3.36,-.91),rim(i,2.68,-.91),rim(i,2.68,.91),plank);
   mesh.quad(rim(i,3.36,.91),rim(i,3.36,-.91),rim(i+.24,3.36,-.91),rim(i+.24,3.36,.91),post);
   const a=mod(i*step-spin,TAU);
   if(a>.83&&a<4.67)mesh.quad(rim(i+.21,3.28,.68),rim(i+.21,3.28,-.68),
    rim(i+.09,2.83,-.68),rim(i+.09,2.83,.68),water);
  }
  // Each bucket tips on the descending side. Carry the pulse along
  // the falling sheet until it strikes the timber trough.
  const stream=(u,side)=>{
   const pulse=Math.cos(12*(spin+.83-.49*u));
   const w=.24+.14*pulse;
   return p(2.26+1.73*u,5.88-.92*u-.82*u*u,side*w);
  };
  const pieces=near?7:4;
  for(let i=0;i<pieces;i++){
   const u=i/pieces,v=(i+1)/pieces;
   mesh.quad(stream(u,-1),stream(u,1),stream(v,1),stream(v,-1),i%3===1?foam:water);
  }
  // Overflow cascades through a gap in the trough lip into the sump.
  const spill=(u,k)=>p(4.57+k*(.36+.09*Math.cos(9*u-8*t)),4.15-4.07*u*u,-.52-1.14*u);
  for(let i=0;i<pieces;i++){
   const u=i/pieces,v=(i+1)/pieces;
   mesh.quad(spill(u,-.72),spill(u,1),spill(v,1),spill(v,-.72),water);
   mesh.quad(spill(u,-1),spill(u,-.72),spill(v,-.72),spill(v,-1),foam);
  }
  if(near)for(let i=0;i<18;i++){
   const u=mod(t*1.83+i*.63,1),s=i%2?-1:1;
   const drop=x=>i%3===0?p(4.57+s*.62*x,.09+1.47*x*(1-x),-1.65-.44*x):
    p(-.23-1.28*x,.09+x*(1-x)*(1.34+1.44*Math.sin(i)**2),s*(.59+.83*x));
   const a=drop(u);
   mesh.tri(a,drop(Math.max(0,u-.23)),add(a,[.064,.08,.082]),i%3?foam:water);
  }
 }
 function rake({p,u,v,dir,coat,x},near){
  const local=(a,h,z=0)=>p(u+a*dir,h,v+z),cycle=3.72*t+x;
  const reach=.5+.5*Math.sin(cycle),lift=.32*Math.max(0,Math.cos(cycle));
  const lean=.08+.36*reach,neck=1.49-.15*reach;
  const head=local(1.15+.98*reach,.07+lift,-.37),handle=local(.03+.18*reach,1.7,.04);
  const skin=col(0xda9769);
  for(const z of [-.17,.17]){
   tube(mesh,local(z,.04,z),local(0,.83,z*.65),.109,.143,NAVY,4);
   const grip=add(handle,mul(sub(head,handle),z>0?.44:.25));
   tube(mesh,local(lean,neck-.10,z),grip,.116,.076,coat,4);
   if(near)rod(grip,add(grip,[0,.083,0]),.085,skin);
  }
  tube(mesh,local(0,.71),local(lean,neck),.24,.30,coat,5);
  tube(mesh,local(lean,neck),local(lean+.05,neck+.37),.18,.19,skin,5);
  tube(mesh,local(lean,neck+.33),local(lean,neck+.65),.46,.06,col(0xe0a14a),7);
  rod(handle,head,.045,post);
  rod(local(1.15+.98*reach,.07+lift,-.85),local(1.15+.98*reach,.07+lift,.14),.088,wood);
 }
 for(const part of parts){
  const {p,x,z,range,kind}=part,d2=(x-focus.x)**2+(z-focus.z)**2;
  if(d2>range*range)continue;
  const near=!lite&&d2<106*106;
  if(kind==='mill')sails(part,near);
  else if(kind==='wheel')wheel(p,near);
  else if(kind==='rake')rake(part,near);
  else if(kind==='hoist'){
   const h=2.43-.93*Math.cos(t*2.12),a=2.7+.18*Math.sin(t*3.1);
   rod(p(2.7,5.27,-.85),p(a,h+1.06,-.85),.056,post);
   tube(mesh,p(a,h,-.85),p(a,h+1.06,-.85),.66,.31,salt,6);
   tube(mesh,p(a,h+.65,-.85),p(a,h+.79,-.85),.456,.417,rust,6);
  }else if(kind==='flags'){
   mesh.tri(p(0,13.13,0),p(0,12.21,0),p(2.24,12.63+.21*Math.sin(8*t),.53*Math.sin(t*5)),RED);
   for(let j=0;j<5;j++){
    const u=-3.27+j*1.4,wave=Math.sin(t*5-j*.83),z=.63*wave;
    mesh.quad(p(u,11.9,0),p(u+1.02,11.9,0),p(u+1.31,10.54+.12*wave,z-.25),
     p(u+.23,10.54+.14*wave,z),[jade,salt,RED,GOLD,salt][j]);
   }
  }
 }
}
