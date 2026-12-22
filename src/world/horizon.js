// Bearings of the high divides and saddles, clockwise from north. The long
// low gaps follow the valley south of Pine Ridge and the reservoir outlet.
const alpineDivides={
 6:[[0,338],[10,445],[16,351],[22,370],[30,202],[44,82],[58,153],[65,385],[72,304],[77,324],[86,113],[109,62],[127,-48],[155,-70],[171,85],[192,230],[207,146],[224,90],[252,326],[268,153],[287,228],[300,386],[305,343],[310,481],[323,276],[338,306],[343,415],[350,638],[353,510],[355,556],[360,338]],
 9:[[0,486],[7,365],[17,396],[24,643],[29,537],[35,581],[43,334],[55,208],[73,125],[95,377],[107,204],[128,97],[146,183],[162,427],[177,285],[186,308],[193,547],[210,334],[221,411],[238,190],[255,322],[269,512],[275,430],[282,493],[295,288],[309,498],[316,406],[324,676],[328,631],[331,789],[342,503],[351,379],[360,486]],
 11:[[0,983],[7,1225],[11,1050],[14,1093],[23,729],[30,575],[41,684],[49,976],[54,862],[57,1004],[69,586],[77,644],[85,480],[90,147],[94,0],[266,0],[270,130],[273,465],[283,936],[291,798],[298,1160],[302,1071],[309,731],[320,632],[330,857],[336,812],[343,1098],[352,830],[360,983]]
};
// Average the shared seams before upload. A little facet colour remains on
// individual crags, but long triangular strips no longer flash as the sun
// crosses them. The close road cut and ice portal keep their hard edges.
function smoothBackdrop(parts,pine=false){
 const points=new Map();
 // 18 bits each for X/Z, 16 for height, all within the exact integer
 // range. Only the remote ranges (never traffic or road marking) use this.
 const key=(d,i)=>Math.round(d[i]*16)*17179869184+Math.round(d[i+2]*16)*65536+Math.round(d[i+1]*16);
 for(const m of parts){
  const d=m.data;
  for(let i=0;i<d.length;i+=STRIDE){
   const id=key(d,i),sign=d[i+7]<0?-1:1;
   let acc=points.get(id);
   if(!acc){acc=[0,0,0,0,0,0,0];points.set(id,acc);}
   for(let j=0;j<3;j++){acc[j]+=d[i+3+j];acc[j+3]+=d[i+6+j]*sign;}
   acc[6]++;
  }
 }
 for(const a of points.values()){
  const length=Math.hypot(a[3],a[4],a[5])||1;
  for(let j=0;j<3;j++){a[j]/=a[6];a[j+3]/=length;}
 }
 for(const m of parts){
  const d=m.data;m.silhouette=true;
  for(let i=0;i<d.length;i+=STRIDE){
   const a=points.get(key(d,i)),sign=d[i+7]<0?-1:1;
   for(let j=0;j<3;j++){
    d[i+3+j]=pine?a[j]:lerp(d[i+3+j],a[j],.77);
    d[i+6+j]=pine?a[j+3]*sign:lerp(d[i+6+j],a[j+3]*sign,.86);
   }
  }
 }
 return parts;
}
function alpineHorizon(venue,lite,town=null){
 const pine=venue===11,lake=venue===6,divide=alpineDivides[venue];
 // Both pine courses occupy this one box, including the forestry link.
 // No vertex is measured relative to the selected lap or the camera.
 // The town sits in the same floodplain. Only the near boundary moves.
 const [cx,cz,rx,rz]=town?[(town[0]+town[2])/2,(town[1]+town[3])/2,(town[2]-town[0])/2+140,(town[3]-town[1])/2+140]:pine?[748,-1240,1240,1580]:lake?[505,-270,1015,1210]:[-681,-135,850,780];
 const count=lite?220:460,scale=pine?1.27:1,parts=[];
 const levels=lite?[.36,.66,.86,1]:[.22,.43,.60,.74,.85,.935,1];
 const rock=col(pine?0x505767:lake?0x34506a:0x344566),fir=col(pine?0x254b4a:0x4c7793);
 const shadow=col(pine?0x6683a7:0x5685b8),ice=col(pine?0xfff5df:0xf0faff);
 const crest=angle=>{
  const i=divide.findIndex(p=>p[0]>angle),[a,h]=divide[i-1],[b,k]=divide[i];
  const t=(angle-a)/(b-a);
  return lerp(h,k,pine?lerp(t,smooth01(t),.45):t);
 };
 // Continuous contour strips. Opposite sides of the divide fall into the
 // same saddle, with a second, more distant range visible in the gaps.
 function section(deg){
  const a=deg*PI/180,x=Math.sin(a),z=-Math.cos(a);
  const start=Math.min(rx/Math.abs(x),rz/Math.abs(z));
  const s=f=>Math.sin(a*f+venue*f*.31);
  const high=crest(deg),dry=smooth01((high+40)/180);
  const notch=.044*s(43)+.028*s(86)+.015*s(131),spur=.55*s(27)+.31*s(54)+.14*s(79);
  const height=high*(1+notch),fold=1+.13*s(8)+.065*s(17)-.043*spur;
  const shoulder=Math.max(-12,dry*(pine?117:lake?56:70)*(1+.27*s(9)+.30*s(15)+.22*s(31))-.8);
  const rear=Math.max(-34,crest((deg+331)%360)*(.97+.10*s(12)+.06*s(67)))*dry;
  // Windswept snowfields turn into the valleys, across the radial spokes
  // of the grid. The offset goes to zero at the foot of the range.
  const wind=116*s(3)+46*s(7)+19*s(17);
  const p=(out,y,drift=0)=>[cx+x*(start+scale*out)-z*drift,y,cz+z*(start+scale*out)+x*drift];
  const front=[p(0,-12),p(118,shoulder*.57-5),p(282+57*s(12),shoulder+dry*high*.072-4),p(406,shoulder*.66-3)];
  // Join the exposed edge of the plateau beneath the last terrain tiles.
  // The north face of Pine Ridge already overlaps the summit's foothills.
  if(!lake){
   const edge=p(20,0),rim=([x,,z])=>pine?ridgeSurface(x,z).h-.47:rawSnow(x,z)-.58;
   const join=pine?smooth01((edge[2]+1170)/90):1;
   front[0][1]=lerp(-12,rim(front[0])-5,join);
   edge[1]=lerp(-7,rim(edge)+5,join);
   front[1][1]=Math.max(front[1][1],(rim(front[1])+21)*join);
   front.splice(1,0,edge);
  }
  // Resistant ribs project downslope. Fine erosion fades towards the
  // summit, leaving sharp crests and longer gullies at their feet.
  const flank=t=>{
   const rib=spur*Math.sin(t*PI),worn=.041*s(53)+.018*s(111);
   return p(412+fold*832*t-95*rib,lerp(shoulder*.66-3,height,t**1.38)+height*(.144*rib+worn*Math.sin(t*PI)),wind*t+35*Math.sin(t*PI)*s(11));
  };
  for(const t of levels)front.push(flank(t));
  front.push(p(1530,Math.max(1,height*.33)*dry-4,wind*.72),
   p(1630+36*s(23),rear*(.48+.08*s(17))-4,wind*.43),
   p(1750,rear*(.73+.16*s(33)+.085*s(51))-4,-wind*.22),
   p(1920+68*s(21),rear-3,-wind),p(2050,-20,-wind));
  if(pine){
   // Both the first and second divide end at the same north-facing
   // escarpment. Keep the farm belt continuous beyond the playable tiles,
   // including the oblique views east and west from the high saddle.
   for(let j=0;j<front.length;j++){
    const v=front[j],low=smooth01((v[2]+1790)/695);
    if(!low)continue;
    const settle=smooth01((j-1)/3);
    const field=16+4*s(13)+2.1*Math.sin(j*.54+3*a)+.7*s(59);
    const base=j>3?field:ridgeSurface(v[0],v[2]).h+(j?1.7:-4.3);
    v[1]=lerp(v[1],lerp(base,field,settle),low);
   }
   if(town){
    // Keep the summit profile but leave the floodplain between town
    // and the foot of the massif. Pull the rear divide farther back.
    for(let j=4;j<front.length;j++){
     const v=front[j],range=Math.hypot(v[0]-cx,v[2]-cz);
     const stretch=1+.69*smooth01((range-start-350)/1300);
     v[0]=cx+(v[0]-cx)*stretch;v[2]=cz+(v[2]-cz)*stretch;
    }
    // Bury the first two rows under the field mesh, then continue the
    // height of its banks into the plain, below the shared snow line.
    for(let j=0;j<=3;j++){
     const v=front[j],rim=townSurface(v[0],v[2]).h;
     v[1]=j<2?rim-5+j*4.4:j===2?rim+7:Math.max(rim,v[1]);
    }
   }
   const end=front.at(-1);
   const plain=p(3350,15+3*s(13));
   plain[1]=lerp(-25,plain[1],smooth01((end[2]+1740)/620));
   front.push(plain);
  }
  return front;
 }
 const lastRow=levels.length+(lake?3:4),line=pine?666:lake?299:325;
 function face(m,a,b,c,row){
  let n=unit(cross(sub(b,a),sub(c,a)));
  if(n[1]<0)n=mul(n,-1);
  const y=(a[1]+b[1]+c[1])/3,aspect=n[0]*.82+n[1]*.36+n[2]*.38;
  const distant=row>lastRow,bright=smooth01(.39+aspect*.66);
  const stone=tone(blend(fir,rock,smooth01(y/(line*.7))),.51+.87*bright);
  // Snow settles on benches and in shaded couloirs. Exposed rock still
  // reaches the skyline on the steep faces, breaking up the snowline.
  const snowAt=line*(.53+1.18*(1-n[1])+.15*n[2]+.06*n[0]);
  const snow=smooth01(.5+(y-snowAt)/(line*.37));
  const tint=blend(stone,tone(blend(shadow,ice,bright),.96+.15*bright),snow);
  let dye=distant?blend(tint,shadow,.53):tint;
  if(pine&&y<125){
   const z=(a[2]+b[2]+c[2])/3,farmland=smooth01((z+1740)/620);
   const field=blend([.28,.46,.31],[.64,.68,.36],.5+.28*Math.sin(a[0]*.017)+.16*Math.cos(z*.023));
   dye=blend(dye,field,farmland);
  }
  m.tri(a,b,c,dye);
 }
 const first=section(0);let prev=first,m=new Mesh();
 for(let i=1;i<=count;i++){
  // Keep the same triangle budget. Spend more samples on the mountain
  // arc than on the low southern floodplain and river delta.
  const angle=360*i/count-(pine?39*Math.sin(TAU*i/count):0);
  const next=i===count?first:section(angle);
  for(let j=1;j<next.length;j++){
   const a=prev[j-1],b=next[j-1],c=next[j],d=prev[j];
   if(Math.abs(a[1]-c[1])<Math.abs(b[1]-d[1])){
    face(m,a,b,c,j);face(m,a,c,d,j);
   }else{
    face(m,b,c,d,j);face(m,b,d,a,j);
   }
  }
  prev=next;
  if(i%(count/20)===0){parts.push(m.seal());m=new Mesh();}
 }
 return smoothBackdrop(parts,pine);
}
// Bearings are authored per venue. Empty bearings intentionally expose the sea or plains.
function distantLandmarks(r,lite=false){
 if(r.district)return alpineHorizon(11,lite,r.bounds);
 if(pinePartner(r))return alpineHorizon(11,lite);
 if(r.id===6||r.id===9)return alpineHorizon(r.id,lite);
 const parts=[],k=PALETTES[r.id],[x0,z0,x1,z1]=r.bounds,cx=(x0+x1)/2,cz=(z0+z1)/2;
 for(const [kind,degrees,height] of r.horizon){
  const a=degrees*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a),distance=Math.min((x1-x0+180)/Math.max(.001,2*Math.abs(dx)),(z1-z0+180)/Math.max(.001,2*Math.abs(dz)))+160;
  const x=cx+dx*distance,z=cz+dz*distance,m=new Mesh(),p=(side,h,depth=0)=>[x-dz*side+dx*depth,h,z+dx*side+dz*depth],stone=blend(k[3],k[4],.36),white=blend(k[2],CHALK,.53);
  const spar=(a,b,w,c)=>tube(m,a,b,w,w*.83,c,6);
  if(['headland','glacier','mesa','volcano','ridge'].includes(kind)){
   const snowy=kind==='glacier',volcano=kind==='volcano',layers=[],n=lite?26:48,radius=height*(volcano?1.65:2.0);
   for(const [j,[wide,h]] of [[1.0,-.05],[.80,.27],[.55,.62],[volcano?.22:.20,.94],[volcano?.13:.031,volcano?.82:1]].entries()){
    const ring=[];for(let i=0;i<n;i++){const angle=TAU*i/n,irregular=1+.12*Math.sin(3*angle+.6)+.09*Math.cos(5*angle+degrees);
     ring.push(p(radius*wide*Math.cos(angle)*irregular*(kind==='ridge'?1.68:1),height*(h+.06*Math.sin(4*angle+j*.4)),radius*wide*Math.sin(angle)*irregular*.58));}layers.push(ring);}
   for(let j=1;j<layers.length;j++)for(let i=0;i<n;i++){
    const u=(i+1)%n,c=snowy&&j>2?col(0xd9edf1):kind==='mesa'?blend(k[4],GOLD,.22*j/4):stone,shade=.76+.22*Math.sin(i*1.41+j*.7);
    m.tri(layers[j-1][i],layers[j-1][u],layers[j][u],tone(c,shade));m.tri(layers[j-1][i],layers[j][u],layers[j][i],tone(c,shade+ .1));}
   for(let i=1;i<n-1;i++)m.tri(layers[4][0],layers[4][i],layers[4][i+1],volcano?col(0xc6765a):white);
  }else if(kind==='wind'){
   for(let i=-1;i<=1;i++){const side=i*height*1.13,h=height*(1-.11*Math.abs(i)),hub=p(side,h*.76,i*i*11);spar(p(side,0,i*i*11),hub,h*.028,white);
    for(let j=0;j<3;j++){const angle=j*TAU/3+.33+i*.81,arm=h*.38,c=Math.cos(angle),s=Math.sin(angle),v=(l,w)=>p(side+(c*l-s*w)*arm,h*.76+(s*l+c*w)*arm,i*i*11-1.5);
     m.quad(v(.02,-.015),v(.21,-.058),v(1.0,.015),v(.22,.066),white);}
   }
  }else if(kind==='span'){
   const span=height*3.9;for(const side of [-span*.25,span*.25]){
    for(const d of [-5,5])spar(p(side,-1,d),p(side,height,d),height*.045,white);
    for(const sign of [-1,1])for(let j=1;j<=5;j++)spar(p(side,height*(.69+j*.048)),p(side+sign*span*j*.048,height*.29),.51,white);}
   spar(p(-span*.57,height*.29),p(span*.57,height*.29),3.3,stone);
  }else if(kind==='cranes'){
   for(let i=0;i<3;i++){const d=(i-1)*height*.72,h=height*(.78+i*.11);for(const f of [-.15,.15])spar(p(d+h*f,1),p(d,h*.77),h*.03,stone);
    spar(p(d-h*.19,h*.74),p(d+h*.48,h),h*.044,RED);spar(p(d+h*.43,h*.97),p(d+h*.43,h*.57),.46,stone);box(m,...p(d,0),h*.26,h*.19,h*.12,stone);}
  }else if(kind==='beacon'){
   const foot=p(0,-1);cyl(m,...foot,height*.22,height*.48,height*.30,stone,10);
   for(let j=0;j<5;j++)cyl(m,...p(0,height*(.2+j*.14)),height*.14,height*(.111-.009*j),height*(.102-.009*j),j%2?RED:white,10);
   cyl(m,...p(0,height*.9),height*.070,height*.13,height*.12,NAVY,10);cyl(m,...p(0,height*.97),height*.09,height*.15,0,RED,10);
  }else if(kind==='clock'){
   box(m,...p(0,0),height*.13,height*.69,height*.13,col(0xcb9c79));box(m,...p(0,height*.67),height*.16,height*.18,height*.16,white);
   cyl(m,...p(0,height*.84),height*.26,height*.24,0,col(0x476d6c),4);
   for(const sign of [-1,1]){const pt=p(0,height*.76,sign*height*.162);tube(m,pt,[pt[0]+dx*.18,pt[1],pt[2]+dz*.18],height*.066,height*.066,NAVY,12);}
  }
  const shape=m.seal();
  if(kind==='headland'||kind==='glacier'||kind==='ridge'||kind==='volcano'||kind==='mesa')smoothBackdrop([shape]);
  parts.push(shape);
 }return parts;
}
