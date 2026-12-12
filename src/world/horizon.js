// Bearings are authored per venue. Empty bearings intentionally expose the sea or plains.
function distantLandmarks(r){
 const parts=[],k=PALETTES[r.id],[x0,z0,x1,z1]=r.bounds,cx=(x0+x1)/2,cz=(z0+z1)/2;
 for(const [kind,degrees,height] of r.horizon){
  const a=degrees*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a),distance=Math.min((x1-x0+180)/Math.max(.001,2*Math.abs(dx)),(z1-z0+180)/Math.max(.001,2*Math.abs(dz)))+160;
  const x=cx+dx*distance,z=cz+dz*distance,m=new Mesh(),p=(side,h,depth=0)=>[x-dz*side+dx*depth,h,z+dx*side+dz*depth],stone=blend(k[3],k[4],.36),white=blend(k[2],CHALK,.53);
  const spar=(a,b,w,c)=>tube(m,a,b,w,w*.83,c,6);
  if(['headland','glacier','mesa','volcano','ridge'].includes(kind)){
   const snowy=kind==='glacier',volcano=kind==='volcano',layers=[],n=23,radius=height*(volcano?1.65:2.0);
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
  parts.push(m.seal());
 }return parts;
}
