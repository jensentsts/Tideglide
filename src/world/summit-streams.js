// A gravel tongue grows out of one bank while the opposite side drops
// into the current. Use the same cross section for terrain and water tint.
function summitGravel(q,sign){
 const swing=Math.sin(q.x*.082+q.z*.053)+.47*Math.cos(q.z*.139-q.x*.113);
 return Math.min(14,q.width*.43)*smooth01((swing*sign-.04)/1.09);
}
function summitShore(x,z,coarse,bank,q){
 if(bank>=22)return coarse;
 const ground=lerp(coarse,ridgeMountainHeight(x,z),smooth01((22-bank)/12));
 if(q.fall||q.main||q.cut<.85||q.scour>1)return ground;
 const sign=Math.sign(x-q.x+z-q.z),bar=summitGravel(q,sign);
 const ripple=.54*Math.sin(.48*x-.095*z)+.35*Math.sin(.31*z+.17*x);
 const bench=q.h+.20*(bank+bar)+ripple*.49;
 return lerp(ground,bench,smooth01((bank+bar+5)/4)*smooth01((14-bank)/8)*smooth01((q.cut-.85)/.15));
}
// Refine the 14 m terrain only along the banks. At the outside of the band,
// interpolate the two existing triangles so a coarse neighbour has no seam.
function summitChannelTile(m,a,b,c,d,ink,lite){
 const q=summitCrossing((a[0]+c[0])*.5,(a[2]+c[2])*.5);
 if(!q||q.bank>38&&(!q.main||q.main.bank>38))return false;
 const n=lite?2:3,from=m.data.length;
 const row=j=>Array.from({length:n+1},(_,i)=>{
  const u=i/n,v=j/n,x=lerp(a[0],b[0],u),z=lerp(a[2],d[2],v);
  const y=u+v<=1?a[1]*(1-u-v)+b[1]*u+d[1]*v:c[1]*(u+v-1)+b[1]*(1-v)+d[1]*(1-u);
  const g=summitCrossing(x,z),bank=Math.min(g?.bank??38,g?.main?.bank??38);
  const h=summitShore(x,z,y,bank,g);
  return [x,h,z,bank,h-(g?.h??q.h)];
 });
 const sand=col(0xd0b785),silt=col(0x756447),grass=col(0x78924d),ledge=col(0x655950);
 const face=(a,b,c)=>{
  const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3,bank=(a[3]+b[3]+c[3])/3;
  const height=(a[4]+b[4]+c[4])/3;
  const steep=Math.hypot(b[1]-a[1],c[1]-a[1])*n/14;
  const grain=.49+.23*Math.sin(x*.19-z*.117)+.24*Math.sin(x*.29+z*.36-height*.48);
  const bed=blend(silt,sand,.45+grain*.55),rise=blend(grass,ledge,smooth01((steep-.37)/.78));
  const edge=blend(bed,rise,smooth01((height+.8*grain-.6)/2.6));
  const color=tone(edge,.79+grain*.32);
  m.tri(a,b,c,blend(color,ink,smooth01((bank-11)/25)));
 };
 let prev=row(0);
 for(let j=1;j<=n;j++){
  const next=row(j);
  for(let i=1;i<=n;i++){
   face(prev[i-1],next[i-1],prev[i]);
   face(next[i],prev[i],next[i-1]);
  }
  prev=next;
 }
 markAlpine(m,from);
 return true;
}
function summitWaterPoint(creek,q,side,lift=0){
 return creek.east?[q.x,q.h+lift,q.z+side]:[q.x+side,q.h+lift,q.z];
}
// Sample the actual subdivided triangle underneath a root, including the
// gravel shelf. The coarser road-height query can be metres off on a gorge.
function summitRoot(r,x,z,lite){
 const step=14/(lite?2:3),a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
 const u=(x-a)/step,v=(z-b)/step;
 const node=(x,z)=>{
  const g=summitCrossing(x,z),bank=Math.min(g?.bank??38,g?.main?.bank??38);
  return summitShore(x,z,hillsideFace(r,x,z),bank,g);
 };
 return node(a+step,b)*Math.min(u,1-v)+node(a,b+step)*Math.min(v,1-u)
  +(u+v<=1?node(a,b):node(a+step,b+step))*Math.abs(1-u-v);
}
function summitRiverGrove(m,r,creek,q,side,lite,rand){
 const anchor=summitWaterPoint(creek,q,side),count=lite?3:5;
 if(r.nearest(anchor[0],anchor[2]).dist<34)return;
 const height=13+10*rand(),larch=rand()<.18;
 for(let i=0;i<count;i++){
  const a=i*2.4+side,d=i?4+10*rand():0,x=anchor[0]+d*Math.cos(a),z=anchor[2]+d*Math.sin(a);
  const bank=summitCrossing(x,z);
  if(!bank||bank.fall||Math.min(bank.bank,bank.main?.bank??99)<4)continue;
  const y=summitRoot(r,x,z,lite),h=height*(i?.39+.54*rand():1);
  if(y<bank.h+1||y>bank.h+57||Math.abs(summitRoot(r,x+3,z+2,lite)-y)>5)continue;
  // Tall firs shelter smaller two-tier saplings on the lower terraces.
  if(i===0){tree(m,x,y-1.6,z,h,PALETTES[r.id],8,lite);continue;}
  alpineFir(m,x,y-h*.10,z,h,rand(),larch&&i%2===1,lite);
 }
}
function summitStreamStone(m,p,size,height,color,rand){
 const angle=rand()*TAU,lip=[],base=[],tip=add(p,[size*.22*Math.cos(angle),height,size*.21*Math.sin(angle)]);
 const aspect=.59+.46*rand(),from=m.data.length;
 for(let i=0;i<5;i++){
  const t=angle+TAU*i/5,x=Math.cos(t)*size,z=Math.sin(t)*size*aspect;
  const taper=.75+.19*Math.sin(t*3),cut=Math.min(height,size*1.3);
  base.push(add(p,[x*1.16,-size*1.45,z*1.16]));
  lip.push(add(p,[x*taper,height-cut*(.12+rand()*.64),z*taper]));
 }
 for(let i=0;i<5;i++){
  const j=(i+1)%5;
  m.quad(base[i],lip[i],lip[j],base[j],tone(color,.67+i*.063));
  m.tri(lip[j],lip[i],tip,tone(color,1.05+.12*Math.sin(i+angle)));
 }
 markAlpine(m,from);
 return tip;
}
function summitStreamFern(m,p,size,fern,rand){
 const angle=rand()*TAU;
 for(let j=0;j<5;j++){
  const t=angle+j*2.4,x=Math.cos(t),z=Math.sin(t),s=size*(.50+.45*rand());
  leafFan(m,add(p,[0,-.15,0]),[z*s*.61,0,-x*s*.61],[x*s*.66,s,z*s*.66],
   foliageTiles.fern,blend(fern,[1,1.07,.88],.66+.076*j),j%3);
 }
}
function summitStreams(r,lite){
 const parts=[],rand=rng(70399),pine=PALETTES[r.id],white=col(0xe3fcf6),fern=col(0x6a894b);
 const jade=col(0x0c6370),sky=col(0x48b5b0),aqua=col(0xa6e5d6),slate=col(0x3a4954),stone=col(0xbea37b);
 const shallows=col(0x9cc8a4);
 for(const creek of summitChannels){
  const rows=creek.rows,at=s=>summitReach(creek,s),pos=(q,d,y)=>summitWaterPoint(creek,q,d,y);
  for(let i=1;i<rows.length;i++){
   const m=new Mesh(),a=rows[i-1][0],b=rows[i][0],run=b-a,fall=at((a+b)/2).fall;
   const n=Math.ceil(run/(fall?1.65:lite?8:5)),bands=lite?6:10;
   const lake=rows[i-1][2]===rows[i][2];
   const dx=creek.east?-1:0,dz=creek.east?0:1;
   // Close the headwater basins and the rounded downstream ends of the pools.
   for(const sign of [-1,1]){
    if(sign<0?i!==1:i!==rows.length-1||!creek.bridge)continue;
    const q=at(sign<0?a:b),rim=k=>{
     const angle=PI*k/12,rad=q.width+2;
     return pos(at((sign<0?a:b)+sign*rad*Math.sin(angle)),rad*Math.cos(angle),0);
    };
    const cap=m.data.length;
    for(let k=0;k<12;k++)m.tri(pos(q,0,0),rim(k),rim(k+1),blend(jade,sky,.30+rand()*.26));
    markStream(m,cap,0,dx,dz,true);
    // Seeps emerge between two shoulders of rock. Do not block the
    // gathered water with a row of boulders across its upstream end.
    if(sign<0)for(const k of [1,3,9,11]){
     const p=rim(k),d=2.8+rand()*2.9;
     p[1]=Math.min(p[1],summitRoot(r,p[0],p[2],lite))-.7;
     summitStreamStone(m,p,d,q.h-p[1]+d*(.49+rand()),blend(slate,stone,rand()),rand);
    }
   }
   const surface=m.data.length;
   const bandsInk=fall?Array.from({length:bands},()=>rand()):null;
   const section=j=>{
    const s=a+run*j/n,q=at(s);
    return Array.from({length:bands+1},(_,k)=>{
     const u=2*k/bands-1;
     const wave=(1-u*u)*(.17*Math.sin(.081*s)+.046*Math.cos(k*3.31+s*.39));
     const eddy=fall?.86*Math.sin(PI*j/n)*Math.sin(k*3.94+j*.44):0;
     return pos(q,(q.width+1.7)*(u+wave)+eddy,(1-u*u)*.105*Math.sin(.45*q.x+.23*q.z+k));
    });
   };
   let last=section(0);
   for(let j=1;j<=n;j++){
    const next=section(j),s=a+run*(j-.5)/n,q=at(s);
    const left=summitGravel(q,-1),right=summitGravel(q,1);
    for(let k=0;k<bands;k++){
     const u=(2*k+1)/bands-1,edge=Math.abs(u)+(u<0?left:right)/q.width;
     const riffle=.18*Math.sin(.17*s+u*2)+.13*Math.cos(.08*s-u*5)+.13*rand();
     const water=blend(jade,sky,sat(.17+u*u*.62+riffle-(lake?.16:0)));
     const color=fall?blend(sky,white,bandsInk[k]*.54+.29*j/n+.12*rand()):
      blend(water,shallows,.84*smooth01((edge+.09*riffle-.77)/.45));
     m.tri(last[k],next[k],next[k+1],color);
     m.tri(last[k],next[k+1],last[k+1],tone(color,.96+.08*rand()));
    }
    last=next;
   }
   const direction=(x,z)=>{
    const s=creek.east?creek.start-x:z-creek.start,lo=at(s-.6),hi=at(s+.6);
    return {bearing:Math.atan2(hi.z-lo.z,hi.x-lo.x)};
   };
   markStream(m,surface,fall?2:lake?0:1,fall?dx:direction,dz,true);
   if(lake){
    const ripple=m.data.length;
    // Short wind ripples across each still pool, perpendicular to the current.
    for(let j=0;j<(lite?5:13);j++){
     const s=a+run*mod(.618*j+.46,1),q=at(s),x=q.width*.72*Math.sin(1.3*j+i),span=q.width*(.05+.02*(j%4));
     m.tri(pos(q,x-span,.15),pos(q,x+span,.15),pos(at(s+.3+j%3*.19),x,.19),j%4?sky:aqua);
    }
    markStream(m,ripple,0,dx,dz);
   }
   // Broken faces continue below the waterline, with spray and eddies at the foot.
   if(fall){
    const foot=at(b);
    for(let j=0;j<12;j++){
     const t=j/12,u=t*1.86-.93,toe=at(b+4+rand()*4),x=u*foot.width;
     const crest=at(b+1+rand()*2),lip=x+rand()*3;
     const width=foot.width*.17,foam=blend(aqua,white,rand());
     if(!foot.fall){
      const splash=m.data.length;
      m.quad(pos(foot,x,.45),pos(crest,lip-1,.62),pos(crest,lip+width,1+rand()),pos(foot,x+width,.4),foam);
      m.quad(pos(crest,lip-1,.62),pos(toe,toe.width*u,.19),pos(toe,toe.width*u+width*.52,.24),
       pos(crest,lip+width,1.1),blend(sky,aqua,rand()));
      markStream(m,splash,1,dx,dz);
     }
     for(const sign of [-1,1]){
      const bank=at(a+run*t),side=sign*(bank.width+1+rand()*5);
      const p=pos(bank,side),height=3+rand()*5;
      p[1]=foot.h-4;
      summitStreamStone(m,p,Math.min(bank.width*.64,4+rand()*6),bank.h-p[1]+height,blend(slate,stone,rand()*.73),rand);
     }
    }
   }
   // Break up the higher cliff faces with planted outcrops, recessed well
   // behind the stream and away from both the road and the bridge towers.
   const outcrops=fall?3:Math.floor(run/(lite?50:33));
   for(let j=0;j<outcrops;j++)for(const sign of [-1,1]){
    const q=at(a+run*(j+rand())/outcrops),side=sign*(q.width+18+rand()*28);
    const [x,,z]=pos(q,side),bank=summitCrossing(x,z);
    if(!bank||Math.min(bank.bank,bank.main?.bank??99)<12||r.nearest(x,z).dist<52)continue;
    const y=summitRoot(r,x,z,lite),size=8+rand()*10,top=y+2+rand()*(fall?11:6);
    const foot=Math.min(y-10,q.h-6),color=blend(slate,stone,.27+.51*rand());
    const tip=summitStreamStone(m,[x,foot,z],size,top-foot,color,rand);
    if(rand()<.53)tree(m,tip[0],top-1,tip[2],10+rand()*14,pine,8,lite);
    if(!lite)summitStreamFern(m,tip,size*.36,fern,rand);
   }
   if(!fall)for(const sign of [-1,1]){
    const clusters=Math.ceil(run/(lite?41:29));
    for(let k=0;k<clusters;k++){
     const q=at(a+(k+rand())*run/clusters);
     summitRiverGrove(m,r,creek,q,sign*(q.width+10+rand()**2*28),lite,rand);
    }
   }
   // The rock abutments of a fall already reach down to the plunge pool.
   // Never place a shallow gravel boulder halfway up the curtain.
   if(!fall)for(let j=a+2+rand()*4;j<b;j+=lite?15:10){
    const q=at(j);
    for(const sign of [-1,1]){
     const bar=summitGravel(q,sign),size=Math.min(q.width*.37,1.65+rand()**1.4*6.9);
     if(rand()<(bar>4?.35:.19))continue;
     const shade=blend(slate,stone,.12+.73*rand()),u=Math.max(q.width*.64,q.width-bar*.73-3+rand()*6);
     const p=pos(q,sign*u,-.52);
     summitStreamStone(m,p,size,size*(.61+rand()*.63),shade,rand);
     if(lite||size<3.8)continue;
     for(let k=0;k<2;k++){
      const v=at(Math.min(b,j+size*(.54+rand()*.86)));
      const toe=pos(v,sign*(u-4+rand()*6),-.35),w=size*(.22+.24*rand());
      summitStreamStone(m,toe,w,w*(.59+rand()*.56),tone(shade,.88+.37*rand()),rand);
     }
     if(bar>3){
      const [x,,z]=pos(q,sign*(q.width+2+rand()*3));
      summitStreamFern(m,[x,summitRoot(r,x,z,lite),z],2.6+rand()*2.4,fern,rand);
     }
    }
    if(!lake&&rand()>.49&&q.width>7&&j<b-7){
     const u=rand()*1.24-.62,edge=u*q.width,size=1.45+rand()*2.15;
     summitStreamStone(m,pos(q,edge,-.42),size,size*.81,slate,rand);
     const ripple=m.data.length;
     for(const sign of [-1,1]){
      const mid=at(j+size*1.3),toe=at(Math.min(b,j+size*(2.3+rand()*1.3)));
      const v=u*mid.width+sign*size*.88;
      m.quad(pos(q,edge+sign*size*.76,.25),pos(mid,v-sign*size*.22,.37),
       pos(toe,u*toe.width+sign*size*.31,.19),pos(mid,v+sign*size*.16,.22),sign<0?white:aqua);
     }
     markStream(m,ripple,1,dx,dz);
    }
   }
   parts.push(m.seal());
  }
 }
 polishHills(parts);
 return parts;
}
function summitRapids(mesh,r,focus,t,lite){
 const white=col(0xf2fffb),mist=col(0xacfff4),surf=col(0x75d4c7);
 for(const creek of summitChannels){
  const reach=(lite?180:245)+(creek.bridge?0:126);
  const {east,start,rows}=creek,center=east?start-focus.x:focus.z-start,limit=rows.at(-1)[0];
  if(center< -reach||center>limit+reach)continue;
  const near=q=>(q.x-focus.x)**2+(q.z-focus.z)**2<reach*reach;
  const at=s=>summitReach(creek,s),pos=(q,d,y)=>summitWaterPoint(creek,q,d,y);
  const gap=lite?12:6,offset=t*8.6;
  for(let i=Math.ceil((center-reach-offset)/gap);i*gap+offset<center+reach;i++){
   const s=i*gap+offset;
   if(s<0||s>limit-8)continue;
   const q=at(s);
   if(q.fall||!near(q))continue;
   const side=.79*Math.sin(i*57.15),sway=.063*Math.sin(s*.23+i*3.4);
   const pulse=.5+.5*Math.sin(t*4+i*5.19),width=.075+.31*pulse;
   const a=at(s+1.4),b=at(s+3.8+1.85*Math.sin(i));
   if(b.fall)continue;
   if(q.h===b.h){
    const x=(side+sway)*q.width;
    const left=pos(q,x-6*width,.11),right=pos(q,x+7*width,.12);
    const crest=pos(at(s+width),x,.24+.14*pulse);
    mesh.tri(left,right,crest,i%3?surf:mist);
    mesh.tri(left,crest,pos(at(s+width*2.5),x,.11),surf);
    mesh.tri(right,pos(at(s+width*2.5),x,.11),crest,surf);
   }else{
    const x=(side+sway)*a.width;
    mesh.quad(pos(q,q.width*(side+sway*.67),.19),pos(a,x-width,.29),
     pos(b,b.width*(side+sway*1.21),.20),pos(a,x+width,.31),i%4?surf:mist);
    if(!lite&&i%3===1)mesh.tri(pos(a,x+width*2,.24),pos(a,x+width*3.5,.24),
     pos(b,b.width*(side+sway*1.21)+width*2,.19),white);
   }
  }
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1][0],b=rows[i][0],run=b-a;
   if(Math.abs(center-b)>reach||!at(a+run/2).fall)continue;
   const toe=at(b);
   if(!near(toe))continue;
   for(let j=0;j<(lite?14:32);j++){
    const u=mod(j*.618,1)*1.82-.91,v=mod(t*(.65+.07*(j%4))+j*j*.173+j*.421,1);
    // Streamers fan out and accelerate down the surveyed parabolic drop.
    const span=Math.min(1-v,.063+.029*(j%5));
    const q=at(a+run*v),mid=at(a+run*(v+span*.52)),tail=at(a+run*(v+span));
    const x=q.width*u,w=(.11+.066*(j%5))*(.62+v);
    const crest=mid.width*u+.40*Math.sin(u*8+v*7),end=tail.width*u;
    mesh.quad(pos(q,x,.81),pos(mid,crest-w,.94),pos(tail,end,.78),pos(mid,crest+w*.47,1.1),j%3?mist:white);
    if(toe.fall)continue;
    const age=mod(t*(1.04+j%5*.07)+j*.713,1),jet=at(b+age*(3+j%8)),d=u*jet.width;
    const y=.62+age*(1-age)*(6+j%9),radius=(1-age)*(.17+j%4*.11);
    mesh.quad(pos(jet,d-radius,y),pos(jet,d+.07,y+radius*1.68),pos(jet,d+radius,y+.1),pos(jet,d,y-radius),j%3?white:mist);
    // Ripples spread from the impact zone and break into a scalloped edge.
    if(j%2===0){
     const step=mod(t*.84+j*.067,1),mark=at(b+1.1+step*(6.4+j%5));
     const x=mark.width*u,w=(1.2+j%3)*Math.sin(PI*step);
     const ahead=at(b+1.9+step*(6.4+j%5));
     mesh.quad(pos(mark,x-w,.25),pos(ahead,x,.58-step*.2),pos(mark,x+w,.25),
      pos(mark,x,.33),j%4?mist:white);
    }
   }
  }
 }
}
