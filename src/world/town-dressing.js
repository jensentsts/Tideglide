// Street dressing: trees, parked cars, planters, cafe parasols and festival bunting over the racing line.
function orientedBox(m,x,y,z,fx,fz,hl,hw,h,c){
 const p=(a,b,u)=>[x+fx*a-fz*b,y+u,z+fz*a+fx*b];
 const A=p(-hl,-hw,0),B=p(hl,-hw,0),C=p(hl,hw,0),D=p(-hl,hw,0),up=q=>[q[0],q[1]+h,q[2]];
 m.quad(A,B,up(B),up(A),tone(c,.86));m.quad(B,C,up(C),up(B),tone(c,.97));m.quad(C,D,up(D),up(C),tone(c,.78));m.quad(D,A,up(A),up(D),tone(c,.92));
 m.quad(up(A),up(B),up(C),up(D),tone(c,1.1));
}
const townCarPaints=[0xd9503f,0x2f6f9e,0xf0c75a,0xeeeeea,0x4b8a63,0x333f48,0xe48a3c,0x8b5fa0].map(col);
function townCar(m,x,y,z,fx,fz,paint,scale=1){
 const s=scale;
 orientedBox(m,x,y+.32*s,z,fx,fz,2.05*s,.9*s,.62*s,paint);
 orientedBox(m,x-fx*.25*s,y+.94*s,z-fz*.25*s,fx,fz,1.1*s,.8*s,.52*s,col(0x5a7a86));
 orientedBox(m,x-fx*.25*s,y+1.44*s,z-fz*.25*s,fx,fz,1.05*s,.78*s,.06*s,paint);
 for(const a of [-1.3,1.3])for(const b of [-.86,.86]){const cx=x+fx*a*s-fz*b*s,cz=z+fz*a*s+fx*b*s;orientedBox(m,cx,y,cz,fx,fz,.34*s,.12*s,.5*s,col(0x22282c));}
 orientedBox(m,x+fx*2.04*s,y+.55*s,z+fz*2.04*s,fx,fz,.03,.7*s,.16*s,col(0xfff0b8));
}
function townDressing(r,world,batch,lite){
 const rand=rng(9127),greens=[0x5f8f4e,0x76a35a,0x4e7d4c,0x8aa860].map(col);
 const clearTrack=(x,z,margin)=>{const n=r.nearestCorridor(x,z);return !venueReserved(r,n)&&n.dist>Math.max(n.w+margin,drivingWidth(n)+1.75);};
 const clearHouses=(x,z,rad)=>world.houses.every(h=>Math.hypot(h.x-x,h.z-z)>Math.hypot(h.front,h.depth)+rad);
 for(const b of world.streets){
  for(let d=5;d<b.len-3;d+=lite?22:14){
   for(const side of [-1,1]){
    const off=side*(b.w+1.9),x=b.x+b.fx*d-b.fz*off,z=b.z+b.fz*d+b.fx*off;
    if(!clearTrack(x,z,2)||!clearHouses(x,z,1.2)||!spareKerb(world,b,x,z))continue;
    const y=townSurface(x,z).h-.30,m=batch(x,z),roll=rand();
    if(roll<.61){const green=greens[Math.floor(rand()*4)];orchardTree(m,x,y,z,4.5+rand()*3,green,lite);
     orientedBox(m,x,y,z,b.fx,b.fz,.7,.7,.18,col(0x8d7d68));}
    else if(roll<.68){orientedBox(m,x,y,z,b.fx,b.fz,1.1,.38,.5,col(0x8a6e55));
     for(let i=-2;i<=2;i++){const fx=x+b.fx*i*.4,fz=z+b.fz*i*.4;
      if(lite)box(m,fx,y+.5,fz,.17,.22,.17,i%2?RED:CHALK);
      else plantClump(m,[fx,y+.43,fz],.39,.65+.12*Math.cos(i),i%3?foliageTiles.rose:foliageTiles.peach,[1,.98,.92],i+x);
     }}
    else if(roll<.8&&!lite){cyl(m,x,y,z,2.3,.05,.05,col(0xdddddd),4);cyl(m,x,y+2.1,z,.55,1.5,.05,[col(0xe5534b),col(0x3d8fb5),col(0xf2c14e)][Math.floor(rand()*3)],8);
     box(m,x,y,z,.45,.75,.45,col(0xf3efe6));}
   }
   const park=((Math.floor(d/14))%2?1:-1)*(b.w-.94),px=b.x+b.fx*d-b.fz*park,pz=b.z+b.fz*d+b.fx*park;
   if(rand()<.38&&clearTrack(px,pz,4.0)&&spareKerb(world,b,px,pz))townCar(batch(px,pz),px,townSurface(px,pz).h-.16,pz,b.fx,b.fz,townCarPaints[Math.floor(rand()*townCarPaints.length)]);
  }
 }
 townLandscape(r,world,batch,lite,clearTrack);
 if(lite)return;
 // Span the street from opposing upper windows. Where one frontage stops,
 // use a post in a clear pavement bay. Leave intersection sight lines open.
 const flags=[0xe8473e,0xf4c34f,0x3a8fc4,0x4bb07a,0xf7f0e2,0xe37ac0].map(col);
 for(let s=67;s<r.length-20;s+=123){
  const q=r.at(s);
  if((world.bridges||[]).some(b=>Math.hypot(b.x-q.x,b.z-q.z)<55))continue;
  if(Math.abs(wrap(r.at(s+11).yaw-r.at(s-11).yaw))>.35)continue;
  const anchors=[];
  for(const sign of [-1,1]){
   let best=10,anchor=null;
   for(const b of world.houses){
    if(b.side!==sign||b.alley||b.backstreet||b.h<7.35||q.fx*b.fx+q.fz*b.fz<.95)continue;
    const u=clamp((q.x-b.x)*b.fx+(q.z-b.z)*b.fz,-b.front+.83,b.front-.83);
    const d=-sign*(b.depth+.062),x=b.x+b.fx*u-b.fz*d,z=b.z+b.fz*u+b.fx*d;
    const v=sign*(drivingWidth(q)+2.6);
    const dist=Math.hypot(x-q.x+q.fz*v,z-q.z-q.fx*v);
    const y=Math.min(b.base+b.h-.31,q.h+8.1);
    if(dist<best&&y>q.h+6.56){anchor=[x,y,z];best=dist;}
   }
   if(anchor){anchors.push(anchor);continue;}
   const d=sign*(drivingWidth(q)+1.95),x=q.x-q.fz*d,z=q.z+q.fx*d;
   if(!clearTrack(x,z,2.55)||!townSpace(world,x,z,.19))break;
   anchors.push([x,q.h+7.6,z,true]);
  }
  if(anchors.length!==2)continue;
  const m=batch(q.x,q.z),[L,R]=anchors;
  for(const [x,y,z,post] of anchors)if(post){
   const base=townSurface(x,z).h-.28;cyl(m,x,base,z,y-base+.16,.11,.09,townMetal,5);
  }
  const market=r.stages?.[0],lanterns=market&&s>market.start&&s<market.end;
  const n=Math.ceil(Math.hypot(L[0]-R[0],L[2]-R[2])/1.25);
  const at=u=>[lerp(L[0],R[0],u),lerp(L[1],R[1],u)-.92*Math.sin(Math.PI*u),lerp(L[2],R[2],u)];
  for(let i=0;i<n;i++){
   const a=at(i/n),b=at((i+1)/n),mid=at((i+.5)/n);
   m.quad(a,b,add(b,[0,-.054,0]),add(a,[0,-.054,0]),townMetal);
   if(lanterns&&i%4===2){
    const [x,y,z]=mid;cyl(m,x,y-.80,z,.80,.28,.35,col(0xffad49),5);
    cyl(m,x,y-.92,z,.13,.18,.30,RED,5);
   }else m.tri(a,b,add(mid,[0,-.80,0]),lanterns?(i%2?RED:CHALK):flags[(i+s)%flags.length]);
  }
 }
}
function spareKerb(world,street,x,z){
 return world.streets.every(b=>{
  if(b===street)return true;
  const dx=x-b.x,dz=z-b.z,d=dx*b.fx+dz*b.fz;
  return d< -3||d>b.len+3||Math.abs(-dx*b.fz+dz*b.fx)>b.w+2.1;
 });
}
function townSpace(world,x,z,margin){
 for(const h of world.houses){
  const dx=x-h.x,dz=z-h.z;
  if(Math.abs(dx)>margin+16||Math.abs(dz)>margin+16)continue;
  if(Math.abs(dx*h.fx+dz*h.fz)<h.front+margin&&Math.abs(-dx*h.fz+dz*h.fx)<h.depth+margin+(h.civic?5.7:h.apron?1.5:0))return false;
 }
 return !world.facilities.some(b=>(x-b.x)**2+(z-b.z)**2<(margin+6.5)**2)&&spareKerb(world,null,x,z);
}
// Orchard trees have broad canopies and short trunks, unlike the pines in the mountains.
function orchardTree(m,x,y,z,h,c,lite){
 if(!lite)return orchardCrown(m,x,y,z,h,c,false,Math.cos(x+z)>.66);
 const r=h*.27,branch=h*.59,foot=[x,y,z];
 tube(m,foot,[x,y+branch,z],h*.034,h*.018,townWood,4);
 const mid=[x+.16*r,y+h,z-.19*r],ring=[],crown=[];
 for(let i=0;i<7;i++){
  const a=i*TAU/7;
  const d=r*(1+.12*Math.cos(i*4.7));
  ring.push([x+d*Math.cos(a),y+branch+.3*Math.sin(i*2),z+d*Math.sin(a)]);
  crown.push([x+.72*d*Math.cos(a+.2),y+h*.84+.26*Math.cos(i),z+.72*d*Math.sin(a+.2)]);
 }
 const lower=[x,y+h*.37,z];
 for(let i=0;i<7;i++){
  const a=ring[i],b=ring[(i+1)%7];
  const tint=tone(c,.87+.25*Math.sin(i*2.41));
  if(lite){m.tri(a,b,mid,tint);continue;}
  m.quad(a,b,crown[(i+1)%7],crown[i],tint);
  m.tri(crown[i],crown[(i+1)%7],mid,tone(c,1.09));
  m.tri(b,a,lower,tone(c,.75));
 }
}
// Wide gaps beyond the last occupied block belong to the farms, including
// plots inside the course bounds. Plan once per 42 m parcel, not per frame.
function townParcels(r,world){
 if(world.parcels)return world.parcels;
 const zones=new Map(),yards=[],[x0,z0,x1,z1]=r.bounds;
 const index=(x,z)=>Math.floor(x/42)*4096+Math.floor(z/42);
 for(let i=Math.floor(x0/42);i<=Math.floor(x1/42);i++){
  for(let j=Math.floor(z0/42);j<=Math.floor(z1/42);j++){
   const x=i*42+21,z=j*42+21,n=r.nearestCorridor(x,z),clear=n.dist-n.w;
   const remote=clear>33&&townSpace(world,x,z,32);
   const yard=!remote&&clear>18&&townSpace(world,x,z,13);
   const kind=remote?2:yard||clear>23?1:0;
   zones.set(index(x,z),kind);
   if((remote||yard)&&terrainHeight(r,x,z)>townSurface(x,z).h-.65&&!venueReserved(r,n))yards.push({x,z,remote});
  }
 }
 return world.parcels={yards,kind:(x,z)=>zones.get(index(x,z))??2};
}
function townGardens(r,world,batch,lite){
 const green=[0x497f46,0x76a143,0x608653,0x7d9b48].map(col);
 for(const {x,z,remote} of townParcels(r,world).yards){
  const rand=rng(52793+x*371+z*37),m=batch(x,z),paint=green[Math.floor(rand()*4)];
  // Farms have windbreaks on one boundary. In town there are fruit trees
  // around small common greens; the centre is left open for passing cars.
  const vertical=rand()<.55,flip=rand()<.5?1:-1;
  const point=(u,v)=>[x+(vertical?v:u),z+(vertical?u:v)];
  const at=(u,v)=>{const [a,b]=point(u,v);return [a,terrainHeight(r,a,b),b];};
  const count=remote?4:3;
  for(let k=0;k<count;k++){
   const u=(k-(count-1)/2)*(remote?8:7.5),v=flip*(remote?15:7)+rand()*2;
   const [a,y,b]=at(u,v),height=4.9+rand()*3.7;
   if(lite&&k%2)continue;
   if(lite)orchardTree(m,a,y-.16,b,height,paint,true);
   else orchardCrown(m,a,y,b,height,paint,false,false,false);
  }
  if(remote||lite)continue;
  const [a,y,b]=at(0,flip*4);
  const fx=vertical?0:1,fz=vertical?1:0;
  if(rand()<.52){
   // Timber bench looking into the courtyard.
   orientedBox(m,a,y+.4,b,fx,fz,1.54,.32,.15,townWood);
   const [bx,by,bz]=at(0,flip*4.32);
   orientedBox(m,bx,by+.41,bz,fx,fz,1.54,.075,.55,townWood);
   for(const u of [-1.22,1.22])orientedBox(m,...at(u,flip*4),fx,fz,.075,.28,.42,townMetal);
  }else{
   for(const u of [-6,0,6]){
    orientedBox(m,...at(u,flip*4),fx,fz,2.92,.54,.28,col(0x986645));
    for(const d of [-2,-1,0,1,2])plantClump(m,at(u+d,flip*4),.9,1.03,foliageTiles.rose,[.94,.95,.74],d+x+z);
   }
  }
 }
}
// Each 84 × 56 m plot follows the existing terrain triangles.
const plotPaint=[0xb5b852,0x879f49,0xd2b35b,0x72974e,0x99b55c,0xbc955f].map(col);
function farmTile(m,x,z,pt,cuts,lite){
 const i=Math.floor(x/84),j=Math.floor(z/56);
 const tint=plotPaint[mod(i*13+j*7+i*j,plotPaint.length)],rows=lite?2:4;
 let left=pt(0,0),back=pt(0,cuts);
 for(let k=1;k<=rows;k++){
  const right=pt(k*cuts/rows,0),far=pt(k*cuts/rows,cuts);
  const color=mod(x,84)===0&&k===1?col(0xc8ac79):tone(tint,k%2?.92:1.04);
  m.quad(left,back,far,right,color);left=right;back=far;
 }
}
function townFarmBelt(r,batch,lite,clear){
 const [xmin,zmin,xmax,zmax]=r.bounds;
 for(let x=Math.ceil((xmin-168)/84)*84;x<xmax+145;x+=84){
  for(let z=Math.ceil((zmin-168)/56)*56;z<zmax+125;z+=56){
   if(x>xmin-58&&x<xmax+33&&z>zmin-70&&z<zmax+27)continue;
   const rand=rng(61104+x*631+z),field=rand(),dx=x+12,dz=z+14;
   if(!clear(dx,dz,12))continue;
   const y=terrainHeight(r,dx,dz),m=batch(dx,dz);
   if(field<.105){
    house(m,dx,y-.24,dz,2.58,col(0x995341),{wall:col(0xe9d4a6),fx:-1,fz:0,base:1.56,lite:true});
    townCar(m,x+6.5,terrainHeight(r,x+6.5,dz+6),dz+6,0,-1,col(0x577f80));
   }else if(field<.28){
    if(!lite)for(let i=0;i<4;i++){
     const u=dx+i*6,v=dz+rand()*3,h=terrainHeight(r,u,v)+.67;
     tube(m,[u-.74,h,v],[u+.74,h,v],.78,.78,col(0xe1bb66),8);
    }
   }else if(field<.69){
    const green=blend(col(0x4f7e43),col(0x89a646),rand());
    for(let k=0;k<5;k+=lite?2:1){
     const u=x+7+.9*Math.sin(z+k),v=z+5+k*9;
     const ground=terrainHeight(r,u,v),height=6.5+1.7*Math.sin(x+k);
     if(lite)orchardTree(m,u,ground-.13,v,height,green,true);
     else orchardCrown(m,u,ground,v,height,green,false,false,false);
    }
   }
  }
 }
}
function townLandscape(r,world,batch,lite,clearTrack){
 const rand=rng(48917);
 const nearRoad=(x,z,margin)=>clearTrack(x,z,margin)&&townSpace(world,x,z,margin)&&terrainHeight(r,x,z)>townSurface(x,z).h-.78;
 townFarmBelt(r,batch,lite,nearRoad);
 townGardens(r,world,batch,lite);
 // Vary tree spacing to frame gaps in the shops. Keep trees clear of track
 // edges, adjoining streets, homes and the canal.
 const greens=[0x77a445,0x84a754,0x45946b,0x588d4d,0x88a648].map(col);
 for(let s=8;s<r.length;s+=lite?21:10){
  const q=r.at(s);
  for(const side of [-1,1]){
   const d=side*(q.w+6.85+rand()*1.26),x=q.x-q.fz*d,z=q.z+q.fx*d;
   if(!nearRoad(x,z,2.1))continue;
   const y=townSurface(x,z).h-.34,m=batch(x,z),green=greens[Math.floor(rand()*greens.length)];
   orchardTree(m,x,y,z,5+rand()*3.7,green,lite);
   if(!lite){
    orientedBox(m,x,y,z,q.fx,q.fz,1.22,.76,.56,col(0xbf9c7c));
    for(let i=-2;i<=2;i++)plantClump(m,[x+q.fx*i*.44,y+.47,z+q.fz*i*.44],.56,.86,
     i%2?foliageTiles.leaves:foliageTiles.rose,[.9,1,.87],x+i);
   }
  }
 }
 for(const [j,stage] of (r.stages||[]).entries()){
  const placed=[];
  for(const corner of stage.turns){
   const q=r.at(corner.start);
   const site=(u,d)=>[q.x+q.fx*u-q.fz*d,q.z+q.fz*u+q.fx*d];
   for(const distance of [43,64,89]){
    const [x,z]=site(distance,0);
    if(!nearRoad(x,z,14)||placed.some(a=>(x-a[0])**2+(z-a[1])**2<(j?130:430)**2))continue;
    if(j===0)townClock(batch,x,z);
    else dockCrane(batch(x,z),x,townSurface(x,z).h-.34,z,q.fx,q.fz,placed.length,lite);
    placed.push([x,z]);break;
   }
  }
 }
}
function dockCrane(mesh,x,y,z,fx,fz,index,lite){
 const p=(a,h,d=0)=>[x+fx*d-fz*a,y+h,z+fz*d+fx*a];
 const beam=(A,B,w,color)=>tube(mesh,A,B,w,w,color,4);
 const paint=index%2?col(0xf9953c):col(0xe56337),h=24+5*(index%3);
 for(const s of [-1,1]){
  beam(p(7*s,0),p(1.8*s,h*.78),1.35,paint);
  beam(p(5*s,7),p(-2*s,h*.68),.40,paint);
 }
 const block=(u,v,w,height,c)=>orientedBox(mesh,...p(u,v),fx,fz,2.5,w,height,c);
 block(0,h*.75,5.7,2.1,townMetal);block(-2,h*.75+2.1,2.1,3.5,CHALK);
 block(-2,h*.75+3.4,2.18,1.4,NAVY);
 beam(p(-7,h*.75),p(15,h+3),.93,paint);
 beam(p(1,h*.77),p(2,h+5),.73,paint);
 beam(p(2,h+5),p(15,h+3),.095,townMetal);
 beam(p(2,h+5),p(-6,h*.77),.11,townMetal);
 beam(p(14,h+2),p(14,9),.10,townMetal);
 if(!lite)block(0,6,3.1,.87,townMetal);
 for(let i=0;i<5;i++){
  const pt=p((i%3-1)*6.4,Math.floor(i/3)*3,-6);
  orientedBox(mesh,...pt,fx,fz,1.84,3.15,2.95,[RED,townMetal,GOLD,col(0x3872a5),col(0x338883)][i]);
 }
}
