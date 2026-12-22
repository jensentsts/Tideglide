// Colours repeat by block, with a different shutter colour on the adjoining shops.
const shopWalls=[0xffdb9c,0xf19872,0x9fceb7,0xffc681,0x87bdc2,0xf3b29a,0xf7e0ba,0xced496].map(col);
const shopRoofs=[0xc95a3a,0x365d6d,0x985347,0xb16443,0x3d7068].map(col);
const marketWalls=[0xe67a4c,0xf7ae63,0xeeb878,0xffdfaf,0xc66952].map(col);
const harborWalls=[0x7899aa,0xc0d5cd,0x74baba,0xdde2ca,0x8fb9d5].map(col);
const windowTrim=[0x2c746a,0xb95139,0x29546a,0x396c89,0x784044].map(col);
const shopAccents=[0xe7653f,0x258a84,0xf5ab38,0x447bb5].map(col);
const windowGlass=[0x405e61,0x345264,0xffc364,0x253f50,0x578489,0xffdf95].map(col);

function townHouse(m,b,lite){
 const {x,z,fx,fz,side,depth:d,front:w,h,base,style}=b;
 const palette=b.ward===1?marketWalls:b.ward===2?harborWalls:shopWalls;
 const wall=palette[style%palette.length],roof=b.ward===2?shopRoofs[1]:shopRoofs[style%shopRoofs.length],trim=windowTrim[(style+2)%5];
 const p=(u,y,v)=>{
  const kerb=(b.threshold-.79-base+b.grade*u)*sat((3.43-y)/1.85);
  return [x+fx*u-fz*v,base+y+kerb,z+fz*u+fx*v];
 };
 const front=(u,y,v)=>p(u,y,-side*(d+v)),details=!lite&&!b.backstreet;
 if(b.civic){townCivic(m,b,front,lite);return;}
 const ledge=(point,a,c,y,top,depth,color)=>m.quad(point(a,y,depth),point(c,y,depth),point(c,top,depth),point(a,top,depth),color);
 function windowAt(point,u,y,k,detail,wide=.84){
  const glass=windowGlass[(style+k+12)%windowGlass.length],bottom=y-.82,top=y+.82;
  ledge(point,u-wide,u+wide,bottom,top,.044,glass);
  if(!detail)return;
  ledge(point,u-wide-.16,u+wide+.16,bottom-.13,bottom+.045,.10,CHALK);
  ledge(point,u-.052,u+.052,bottom,top,.077,CHALK);
  if((style+k)%2===0)ledge(point,u-wide,u+wide,top-.51,top-.416,.06,CHALK);
  else m.tri(point(u-wide,bottom+.65,.06),point(u-wide,top,.06),point(u+.28,top,.06),blend(glass,CHALK,.24));
  for(const s of [-1,1]){
   const a=u+s*(wide+.04),c=a+s*.38;
   m.quad(point(a,bottom,.065),point(c,bottom,.21),point(c,top,.21),point(a,top,.065),trim);
  }
 }
 const eave=tone(roof,.57),jamb=b.ward===1?col(0x714638):blend(wall,CHALK,.58),floor=col(0x857863);
 // The foundation sinks below the irregular terrain. The street-side plinth meets the sidewalk.
 for(const s of [-1,1]){
  const face=(u,y,v)=>p(u,y,s*(d+v)),gable=(v,y,u)=>p(s*(w+u),y,v);
  ledge(face,-w,w,-2.94,h,0,wall);
  ledge(gable,-d,d,-2.94,h,0,tone(wall,.93));
  m.tri(gable(-d,h,0),gable(0,h+2.35,0),gable(d,h,0),tone(wall,1.07));
  const roofEnd=(u,v)=>p(u,h+2.35*(1-Math.abs(v)/d),v);
  m.quad(roofEnd(-w-.36,s*(d+.35)),roofEnd(w+.36,s*(d+.35)),roofEnd(w+.36,0),roofEnd(-w-.36,0),tone(roof,s>0?.90:1.06));
  ledge(face,-w-.36,w+.36,h-.35,h-.10,.35,eave);
  if(details){
   for(const sign of [-1,1]){
    const beam=(v,y)=>gable(v,y,.35);
    m.quad(beam(0,h+2.35),beam(sign*(d+.35),h-.1),beam(sign*(d+.35),h-.35),beam(0,h+2.10),eave);
   }
   ledge(gable,-.39,.39,h+.30,h+1.10,.045,trim);
   ledge(gable,-d,d,-.15,1.04,.022,floor);
  }
  if(s===side){
   // Windows on the courtyard side remain visible across the next bend.
   for(const u of [-.55,0,.55])ledge(face,u*w-.85,u*w+.85,h-2.64,h-1.08,.046,windowGlass[(style+3)%6]);
  }
  const approach=s<0&&details&&!b.loadingBay;
  for(const sign of [-1,1]){
   const u=sign*d*.48;
   for(const y of b.windows)windowAt(gable,u,y,s+sign,approach,.77);
   if(b.backstreet&&lite)continue;
   if(approach&&sign===side){
    ledge(gable,u-1,u+1,.28,3.06,.045,townWood);
    ledge(gable,u-.78,u+.78,.38,2.86,.063,trim);
    ledge(gable,u-.64,u+.64,1.76,2.69,.082,NAVY);
   }else windowAt(gable,u,2.16,sign+2,approach,.93);
  }
  if(details){
   for(const edge of [-1,1])ledge(gable,edge*(d-.26),edge*d,1.04,h,.062,jamb);
   ledge(gable,-d,d,3.39,3.59,.057,jamb);
   ledge(gable,-d,d,h-.52,h-.34,.071,tone(wall,.67));
   // A pair of sloping sunshades on the approach side can be read in the chase view.
   if(b.ward===1){
    ledge(gable,-.12,.12,1.04,h+1.88,.08,jamb);
    for(const s of [-1,1])m.quad(gable(.13*s,h,.081),gable(2.21*s,h+1.29,.081),gable(2.46*s,h+1.29,.081),gable(.42*s,h,.081),jamb);
   }
   if(approach&&style%4!==1)for(const sign of [-1,1]){
    const u=sign*d*.48;
    m.quad(gable(u-1.34,3.32,.07),gable(u+1.34,3.32,.07),gable(u+1.34,2.98,.54),gable(u-1.34,2.98,.54),trim);
   }
  }
 }
 if(details&&style%3!==2&&!b.loadingBay){
  const cap=p(w*.53,h+1.09,d*.21);
  box(m,...cap,.39,2.28,.39,tone(roof,.79));
  box(m,cap[0],cap[1]+2.22,cap[2],.47,.21,.47,eave);
 }
 ledge(front,-w,w,-.30,1.02,.029,floor);
 ledge(front,-w,w,h-.60,h-.29,.042,tone(wall,.73));
 if(!b.loadingBay)for(const [i,y] of b.windows.entries()){
  for(const u of [-1,0,1])windowAt(front,u*.61*w,y,u+3*i,details);
  if(details&&i)ledge(front,-w,w,y-1.53,y-1.34,.073,jamb);
 }
 if(b.ward===1&&details){
  for(const u of [-.94,-.31,.31,.94])ledge(front,u*w-.125,u*w+.125,3.62,h-.21,.09,jamb);
  ledge(front,-w,w,3.65,3.84,.09,jamb);
 }
 if(b.apron){
  const tile=col(0xc2ab8d);
  m.quad(front(-w,.79,0),front(w,.79,0),front(w,.79,1.56),front(-w,.79,1.56),tile);
  ledge(front,-w,w,-.2,.79,1.56,tone(tile,.73));
  for(const u of [-w,w])m.quad(front(u,.79,0),front(u,.79,1.56),front(u,0,1.56),front(u,0,0),tone(tile,.68));
 }
 if(b.loadingBay)dockWorkshop(m,b,front,lite);
 else if(b.shop)shopfront(m,b,front,lite);
 else {
  ledge(front,-w*.63,-w*.32,.14,3.11,.055,trim);
  ledge(front,-w*.58,-w*.37,1.88,2.90,.07,NAVY);
  windowAt(front,.35*w,2.22,1,details,1.30);
  if(details){
   ledge(front,-w*.67,-w*.28,3.09,3.29,.11,CHALK);
   ledge(front,.35*w-1.47,.35*w+1.47,1.21,1.54,.13,townWood);
  }
 }
 if(b.balcony)townBalcony(m,b,front,lite);
}
// Share the exact edge vertices used for the carriageway, including the
// radius clamp inside a turn. Do not run a full-height wall across a bridge.
function townRoadEdge(mesh,r,road,a,b,side,mark){
 const slip=road.kind==='creek',stone=col(0xa39684),wall=col(0x928671);
 function row(edge){
  const d=side*edge.w,base=edge.p(d);
  const {width,rise,bevel,bridge,run,outer,ground}=townKerb(r,edge.q,side,edge.w,base);
  const lip=edge.p(d+side*bevel,rise),top=edge.p(d+side*width,rise);
  const toe=run?edge.p(d+side*(width+run)):top;
  if(run)toe[1]=outer;
  const bottom=bridge?base[1]-.83:slip?base[1]-3.2:Math.min(ground-.45,toe[1]-.48);
  const foot=[toe[0],bottom,toe[2]];
  return {base,lip,top,foot,width,toe};
 }
 const u=row(a),v=row(b);
 if(!u.width&&!v.width){
  if(slip||!roadOpening(a,b,side))mesh.quad(u.base,v.base,v.foot,u.foot,wall);
  return;
 }
 mesh.quad(u.base,v.base,v.lip,u.lip,stone);
 mesh.quad(u.lip,v.lip,v.top,u.top,col(mark%4?0xd0c2a9:0xc4b8a2));
 if(u.toe!==u.top||v.toe!==v.top)mesh.quad(u.top,v.top,v.toe,u.toe,stone);
 mesh.quad(u.toe,v.toe,v.foot,u.foot,wall);
 // Close each cut end where a branch interrupts the pavement.
 const cap=p=>{
  mesh.quad(p.base,p.lip,p.top,p.foot,stone);
  if(p.top!==p.toe)mesh.tri(p.top,p.toe,p.foot,stone);
  mesh.tri(p.base,p.foot,[p.base[0],p.foot[1],p.base[2]],stone);
 };
 if(r.openSide(a.q,side*a.q.w))cap(u);
 if(r.topology.branches.some(f=>Math.min(Math.abs(b.s-f.start),Math.abs(b.s-f.end))<92)){
  const next=r.at(b.s+(b.s-a.s),road.line);
  if(r.openSide(next,side*next.w))cap(v);
 }
}
// A town block is wider than either slipway. Subdivide only the blocks
// touched by the channel and give adjoining blocks the very same edge nodes.
function townGround(r,batch,lite){
 const [xmin,zmin,xmax,zmax]=r.bounds,size=14,heights=new Map(),parcels=townParcels(r,r.world);
 const creek=r.topology.lines.get('millstream'),cuts=lite?4:7,fine=new Set();
 for(let s=0;s<creek.length+5;s+=5){
  const q=creek.at(creek.stationAtMetres(Math.min(s,creek.length)));
  const ax=Math.floor(q.x/size)*size,az=Math.floor(q.z/size)*size;
  for(let x=ax-2*size;x<=ax+2*size;x+=size)for(let z=az-2*size;z<=az+2*size;z+=size){
   if(Math.hypot(x+size/2-q.x,z+size/2-q.z)<q.w+23)fine.add(x+','+z);
  }
 }
 const vertex=(x,z)=>{const key=x+','+z;if(!heights.has(key))heights.set(key,[x,terrainHeight(r,x,z),z]);return heights.get(key);};
 const rock=col(0xafa486),wet=col(0x647771);
 // The software renderer rejects fully submerged faces. Split at the
 // waterline so a visible bank triangle cannot drag the river bed with it.
 function bankFace(m,a,b,c,ink){
  const level=-.39;
  if(!lite||Math.min(a[1],b[1],c[1])>=level||Math.max(a[1],b[1],c[1])<=level){
   m.tri(a,b,c,ink);return;
  }
  if((a[1]<level)===(b[1]<level))[a,b,c]=[c,a,b];
  else if((a[1]<level)===(c[1]<level))[a,b,c]=[b,c,a];
  const cut=p=>{
   const t=(level-a[1])/(p[1]-a[1]);
   return [lerp(a[0],p[0],t),level,lerp(a[2],p[2],t)];
  };
  const u=cut(b),v=cut(c);
  m.tri(a,u,v,ink);m.quad(u,b,c,v,ink);
 }
 for(let x=Math.floor((xmin-180)/size)*size;x<xmax+180;x+=size)for(let z=Math.floor((zmin-180)/size)*size;z<zmax+180;z+=size){
  const patch=Math.cos(x*.019+z*.022)*.035,kind=parcels.kind(x+7,z+7);
  const ground=kind?blend(col(0x93b15c),col(0x799e50),.5+.43*Math.sin(x*.035+z*.027)):
   blend(col(0xc4bda3),col(0xb7ae95),.5+.42*Math.cos(x*.032-z*.039));
  const m=batch(x,z),ink=tone(ground,.98+patch);
  const pt=(i,j)=>vertex(x+i*size/cuts,z+j*size/cuts);
  if(fine.has(x+','+z)){
   for(let i=0;i<cuts;i++)for(let j=0;j<cuts;j++){
    const a=pt(i,j),b=pt(i,j+1),c=pt(i+1,j+1),d=pt(i+1,j);
    const y=(a[1]+b[1]+c[1]+d[1])/4;
    const cut=townSurface((a[0]+c[0])/2,(a[2]+c[2])/2).h-y-.31;
    const stone=tone(blend(wet,rock,.32+.68*smooth01((y+1)/6)),.98+.035*Math.sin(3.7*i+j));
    const tint=blend(ink,stone,smooth01(cut/1.6));
    // Run the common diagonal along the bank contour where possible.
    if(Math.abs(a[1]-c[1])<Math.abs(b[1]-d[1])){
     bankFace(m,a,b,c,tint);bankFace(m,a,c,d,tint);
    }else{
     bankFace(m,b,c,d,tint);bankFace(m,b,d,a,tint);
    }
   }
   continue;
  }
  const edges=[[-1,0],[0,1],[1,0],[0,-1]].map(([a,b])=>fine.has((x+a*size)+','+(z+b*size)));
  if(!edges.some(Boolean)){
   if(kind!==2)m.quad(pt(0,0),pt(0,cuts),pt(cuts,cuts),pt(cuts,0),ink);
   else farmTile(m,x,z,pt,cuts,lite);
   continue;
  }
  const centre=vertex(x+size/2,z+size/2);
  for(const [i,edge] of [t=>pt(0,t),t=>pt(t,cuts),t=>pt(cuts,cuts-t),t=>pt(cuts-t,0)].entries()){
   const n=edges[i]?cuts:1;
   for(let j=0;j<n;j++)m.tri(centre,edge(j*cuts/n),edge((j+1)*cuts/n),ink);
  }
 }
}
function townMeshes(r,world,lite){
 const tiles=new Map(),batch=(x,z)=>{const key=Math.floor(x/85)+','+Math.floor(z/85);if(!tiles.has(key))tiles.set(key,new Mesh());return tiles.get(key);};
 // The street slabs are driven on. Keep their faces in camera sweeps, but
 // don't feed the exposed sides to the chassis as full-height walls.
 townStreetPaving(r,world,batch);
 for(const m of tiles.values())m.groundEnd=m.data.length;
 townGround(r,batch,lite);
 streetDetails(r,world,batch,lite);
 for(const b of world.houses)townHouse(batch(b.x,b.z),b,lite);
 for(const site of world.lamps){
  const [x,y,z]=site,m=batch(x,z),first=m.data.length;
  cyl(m,x,y-.25,z,4.7,.12,.082,col(0x375457),6);
  box(m,x,y+4.2,z,.34,.62,.34,col(0xffdf9a));
  cyl(m,x,y+4.81,z,.37,.51,.08,col(0x426269),5);
  breakableSpan(m,first,site);
 }
 for(let key=1;key<r.streetCorners.length;key+=2){
  const sec=r.streetCorners[key],q=r.at(sec-24),m=batch(q.x,q.z),p=(s,d)=>[q.x+q.fx*s-q.fz*d,q.h+q.grade*s+q.bank*d+.052,q.z+q.fz*s+q.fx*d];
  for(let d=-q.w+.65;d<q.w-.70;d+=2.05)m.quad(p(-1.5,d),p(1.5,d),p(1.5,d+.86),p(-1.5,d+.86),col(0xe6dfc9));
 }
 for(const p of world.bridges)townBridge(batch(p.x,p.z),p);
 // Leave the through street beside the clock square clear for local traffic.
 for(const s of [120,108,82,132,68]){
  const tower=r.at(s),d=tower.w+32,x=tower.x-tower.fz*d,z=tower.z+tower.fx*d;
  if(townSpace(world,x,z,7)){townClock(batch,x,z);break;}
 }
 const mill=world.mill;
 house(batch(mill.x,mill.z),mill.x,3.1,mill.z,4.9,col(0xa2644c),{base:1.46,fx:-mill.fz,fz:mill.fx});
 townDressing(r,world,batch,lite);
 return Array.from(tiles.values(),mesh=>mesh.seal());
}
function townBridge(m,p){
 const at=(s,d,up)=>[p.x+p.fx*s-p.fz*d,p.h+p.grade*s+p.bank*d+up,p.z+p.fz*s+p.fx*d];
 const [near,far]=p.spans,stone=col(0xa49880),shade=col(0x776c5f);
 const arch=(face,t)=>at(face.mid+Math.cos(t)*face.half,face.lateral,2.5-p.h+Math.sin(t)*(p.h-3.45));
 for(const {lateral:w,mid,half} of p.spans){
  const left=mid-half-2.5,right=mid+half+2.5;
  m.quad(at(left,w,-.73),at(right,w,-.73),at(right,w,.28),at(left,w,.28),col(0xc7b497));
  for(let j=left;j<=right;j+=3)tube(m,at(j,w,.22),at(j,w,1.24),.075,.075,NAVY,4);
  tube(m,at(left,w,1.24),at(right,w,1.24),.10,.10,NAVY,5);
  for(const sign of [-1,1]){
   const end=mid+sign*half,bottom=-p.h-1;
   m.quad(at(end,w,bottom),at(end+sign*2.5,w,bottom),at(end+sign*2.5,w,-.73),at(end,w,-.73),stone);
   const pt=at(end+1.3*sign,w,bottom);
   box(m,...pt,1.28,p.h+.24,1.28,col(0x998d77));
  }
 }
 // Each bank presents a different arch to the skew crossing. Join matching
 // points of those two curves so the entire vault is closed from below.
 for(let j=0;j<20;j++){
  const a=Math.PI*j/20,b=Math.PI*(j+1)/20;
  for(const f of p.spans){
   const crown=t=>at(f.mid+Math.cos(t)*f.half,f.lateral,-.73);
   m.quad(arch(f,a),arch(f,b),crown(b),crown(a),tone(stone,j%2?.94:1.04));
  }
  m.quad(arch(near,a),arch(far,a),arch(far,b),arch(near,b),tone(shade,j%2?.97:1.03));
 }
 for(const t of [0,Math.PI]){
  const a=arch(near,t),b=arch(far,t);
  m.quad(a,b,[b[0],-1,b[2]],[a[0],-1,a[2]],shade);
 }
}
function townClock(batch,tx,tz){
 const ground=townSurface(tx,tz).h-.4,clock=batch(tx,tz);
 box(clock,tx,ground,tz,4.25,18.5,4.25,col(0xcba77c));box(clock,tx,ground+17.8,tz,4.65,5.5,4.65,col(0xe4cea3));
 for(const [fx,fz] of [[0,1],[0,-1],[1,0],[-1,0]]){const pt=[tx+fx*4.69,ground+20.7,tz+fz*4.69],face=(x,y,bias)=>[pt[0]-fz*x+fx*bias,pt[1]+y,pt[2]+fx*x+fz*bias];tube(clock,pt,face(0,0,.06),1.67,1.67,NAVY,16);tube(clock,face(0,0,.075),face(0,0,.11),1.42,1.42,CHALK,16);tube(clock,face(0,0,.13),face(.17,1.02,.13),.085,.085,NAVY,4);tube(clock,face(0,0,.14),face(-.79,.26,.14),.09,.08,NAVY,4);}
 cyl(clock,tx,ground+23.25,tz,6.9,6.95,1.13,col(0x577974),4);cyl(clock,tx,ground+29.8,tz,4.1,.87,.06,col(0x486763),6);
 for(const sign of [-1,1]){
  box(clock,tx+sign*4.12,ground,tz,.26,18.5,4.25,tone(townWood,.88));
  for(const y of [5.3,10.9,16.7])box(clock,tx,ground+y,tz+sign*4.26,1.3,1.92,.06,NAVY);
 }
 box(clock,tx,ground+12.9,tz,4.65,.44,4.65,townWood);
}
