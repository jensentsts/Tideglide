// Use the same bedding and tree line on the cut face as on the distant
// hills. Only upward-facing shelves retain snow and moss.
function passSlope(m,a,b,c){
 const n=unit(cross(sub(b,a),sub(c,a))),flat=Math.abs(n[1]);
 const x=(a[0]+b[0]+c[0])/3,h=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
 const paint=alpineDye(x,h,z,flat),from=m.data.length;
 if(n[1]<0)m.tri(a,c,b,paint);else m.tri(a,b,c,paint);
 markAlpine(m,from);
}
function joinPassSlope(m,a,b){
 for(let j=1;j<b.length;j++){
  passSlope(m,a[j-1],b[j-1],b[j]);
  passSlope(m,a[j-1],b[j],a[j]);
 }
}
function passPortal(m,arch,outer,p,w,dir,frame,ink,light){
 // The arch and outer rock have different cross sections. Stitch a
 // stepped stone collar around the opening before widening into the rock.
 const rim=arch.map((v,j)=>{
  const i=Math.abs(j-4),x=Math.sign(j-4)*[0,.60,.97,1.14,1.14][i]*w;
  const y=[1.65,1.54,1.25,.65,0][i];
  const pt=p(x,0);pt[1]=v[1]+y;return pt;
 });
 const face=rim.map(v=>add(v,sub(p(0,0,dir*.91),p(0,0))));
 const out=sub(p(0,0,dir*.05),p(0,0)),seal=tone(frame,.49);
 const band=(a,b,t)=>add(a,mul(sub(b,a),t));
 // Break the planar blast cut into shelves. Each radial edge has one
 // shared fold so neighbouring fans stay closed over the collar.
 const fold=(j,k)=>{
  const age=Math.sin(1.9*j+.88*k+w);
  const ledge=band(rim[j],outer[k],.52+.14*age);
  return add(ledge,mul(out,43+18*age+9*Math.cos(k*1.57)));
 };
 for(let j=0;j<8;j++){
  const a=rim[j],b=rim[j+1],u=face[j],v=face[j+1];
  m.quad(a,u,v,b,tone(frame,.73));
  m.quad(arch[j],arch[j+1],v,u,j%2?frame:tone(frame,.94));
  // Recessed mortar lines follow the fan of the voussoirs around the bore.
  for(let k=0;k<3;k++){
   const seam=add(band(arch[j],arch[j+1],k/3),out);
   const edge=add(band(u,v,k/3),out);
   tube(m,seam,edge,.037,.064,seal,4);
  }
  tube(m,u,v,.18,.18,tone(frame,1.16),5);
  const l=Math.round(j*1.5),h=Math.round((j+1)*1.5);
  const c=fold(j,h),d=fold(j+1,h);
  passSlope(m,a,b,d);passSlope(m,a,d,c);passSlope(m,c,d,outer[h]);
  for(let k=l;k<h;k++){
   const e=fold(j,k),f=fold(j,k+1);
   passSlope(m,a,f,e);passSlope(m,e,f,outer[k+1]);passSlope(m,e,outer[k+1],outer[k]);
  }
 }
 // Blockwork returns taper into the cut, leaving the whole carriageway clear.
 for(const side of [-1,1]){
  const point=(u,h,d=0)=>p(side*(w+1.08+u*.48+d),h,dir*u);
  for(let i=0;i<4;i++){
   const u=i*3,v=u+3,top=6.9-i*1.18,shade=tone(frame,.78+.06*(i%2));
   m.quad(point(u,-7),point(v,-7),point(v,top),point(u,top),shade);
   m.quad(point(v,-7),point(v,top),point(v,top,2.4),point(v,-7,2.4),tone(shade,.75));
   m.quad(point(u,top),point(v,top),point(v,top,2.4),point(u,top,2.4),frame);
   for(let j=0;j<top;j++){
    m.quad(point(u,j,-.025),point(v,j,-.025),point(v,j+.06,-.025),point(u,j+.06,-.025),seal);
    const t=u+(j%2?.45:1.95),h=Math.min(top,j+1);
    m.quad(point(t,j,-.027),point(t+.056,j,-.027),point(t+.056,h,-.027),point(t,h,-.027),seal);
   }
   tube(m,point(u,top),point(v,top),.16,.16,tone(frame,1.05),5);
   if(i%2===0){
    const post=(h,d)=>point(v-.27,h,-d);
    tube(m,post(-1,.14),post(1.9,.14),.23,.19,ink,5);
    tube(m,post(1.4,.14),post(1.76,.14),.25,.25,light,5);
   }
  }
  const crown=face[4],rib=face[4+side];
  const lamp=t=>add(band(crown,rib,t),[out[0]*4,-.76,out[2]*4]);
  tube(m,lamp(.21),lamp(.90),.27,.27,ink,6);
  tube(m,add(lamp(.25),mul(out,5)),add(lamp(.86),mul(out,5)),.13,.13,light,5);
 }
}
// Extend each wing wall into an irregular rock cutting before the portal.
// Rows follow the local bend instead of projecting straight across the road.
function passApproach(m,r,s,dir,lite){
 const random=rng(22367+s),scatter=rng(s+35113);
 for(const side of [-1,1]){
  let prev;
  for(let j=0;j<=12;j++){
   const d=j*5,q=r.at(s+dir*d),w=drivingWidth(q),rise=smooth01(1-d/60);
   const bend=wrap(r.at(q.s+8).yaw-r.at(q.s-8).yaw)/16;
   const run=Math.min(38,.74/Math.max(.001,side*bend));
   const point=(out,h)=>{
    const offset=side*(w+Math.min(run,out)),x=q.x-q.fz*offset,z=q.z+q.fx*offset;
    const ground=hillsideFace(r,x,z);
    return [x,lerp(ground-4,q.h+offset*q.bank+h,rise),z];
   };
   const toe=3.7+4*Math.max(0,1-Math.abs(d-13)/13)+random();
   const foot=point(toe,-5),root=point(Math.max(toe+3,11),8+5*random());
   const rear=point(38,0);rear[1]=hillsideFace(r,rear[0],rear[2])-9;
   const row=[foot,point(toe+.7,3+random()*3),root,point(15,14+7*random()),point(22,16+random()*8),rear];
   if(prev)joinPassSlope(m,prev,row);
   if(j>1&&j<9){
    // Broken rock gathers below the cut, outside the shoulder.
    for(let i=0;i<(lite?2:6);i++){
     const t=scatter(),u=.06+.65*scatter();
     const a=add(row[1],mul(sub(row[2],row[1]),u));
     const [x,y,z]=add(a,mul(sub(prev[1],a),t));
     const k=.45+scatter()*1.15;
     shaleBlock(m,x,y,z,k,k*.93,scatter()*TAU);
    }
   }
   if(j>1&&j<10&&(j%3===0||!lite&&j%4===0)){
    for(const k of lite?[3]:[2,4]){
     const [x,y,z]=row[k];
     const height=6.7+random()*5.5,phase=random(),gold=k===4&&j%2===0;
     if(lite)alpineFir(m,x,y-.73,z,height,phase,gold,true);
     else{
      waysideFir(m,x,y-.17,z,height,phase,gold);
      for(let n=0;n<3;n++){
       const a=row[k-1],t=.57+.4*scatter(),u=(1-t)*scatter();
       const b=add(mul(a,1-u-t),add(mul(row[k],t),mul(prev[k-1],u)));
       alpineFir(m,b[0],b[1]-.25,b[2],2.6+scatter()*2.7,scatter());
      }
     }
    }
   }
   prev=row;
  }
 }
}
// Cuttings share their bearings with the survey. The gallery has an open
// valley face. The other two bores use the same section for contact and art.
function mountainPasses(r,lite){
 const parts=[],rand=rng(461923);
 const rock=[0x615b58,0x76685e,0x9a816c,0x8a7867,0x706460,0x565357].map(col);
 const ink=col(0x2e4042),moss=col(0x658048),brass=col(0xe6a94b);
 for(const rows of summitCover(r).cuts.values()){
  const count=rows.length-1;
  let m=new Mesh(),prev;
  for(let i=0;i<=count;i++){
   const {point,buried,h}=rows[i];
   const from=m.data.length;
   if(!buried&&prev)for(let j=0;j<6;j++){
    const dye=j===5?moss:rock[(Math.floor(i/4)+j+(j%2))%rock.length];
    m.tri(prev[j],point[j],point[j+1],tone(dye,.89+rand()*.16));
    m.tri(prev[j],prev[j+1],point[j+1],tone(dye,.94+rand()*.22));
   }
   if(m.data.length>from)markAlpine(m,from);
   if(!buried&&h>7&&i%3===0){
    const [x,y,z]=point[5];
    tree(m,x,y-.98,z,5.5+rand()*7,PALETTES[r.id],8,lite);
    if(!lite)tree(m,x+2.5,y-.8,z,4+rand()*3.5,PALETTES[r.id],8,lite);
   }
   if((prev&&buried)||(!prev&&!buried)){
    const cap=buried?prev:point;
    // The cut can lean back out halfway up. Closing it with a triangle
    // fan from the toe overlaps the lower faces. Slice horizontally to
    // a vertical spine under the crest, then close the rear in the hill.
    const spine=cap.slice(0,6).map(v=>[cap[5][0],v[1],cap[5][2]]);
    for(let j=0;j<5;j++){
     if(cap[j+1][1]<=cap[j][1])continue;
     passSlope(m,cap[j],cap[j+1],spine[j]);
     if(j<4)passSlope(m,spine[j],cap[j+1],spine[j+1]);
    }
    passSlope(m,spine[0],cap[5],cap[6]);
    if(cap[6][1]<cap[0][1])passSlope(m,cap[0],spine[0],cap[6]);
   }
   prev=buried?null:point;
   if((i+1)%18===0||i===count){if(m.data.length)parts.push(m.seal());m=new Mesh();}
  }
 }
 for(const [start,end,type,sign] of r.tunnels){
  const cover=summitCover(r).sections.get(start);
  if(type!=='gallery'){
   const rock=new Mesh();passOutcrops(rock,cover,start,lite);
   if(rock.data.length)parts.push(rock.seal());
  }
  const gallery=type==='gallery',quarry=type==='granite',count=Math.ceil((end-start)/5);
  const tubeDye=gallery?col(0xb49a78):quarry?col(0x625b57):col(0x556470);
  const frame=gallery?col(0x704732):quarry?col(0xc4ab83):col(0x91a5a3);
  const light=quarry?col(0xffd078):gallery?CHALK:col(0xc7fff6);
  let m=new Mesh(),prev=null,cap=null;
  const circuit=r.tunnels.findIndex(v=>v[0]===start);
  const beam=(a,b,w,ink)=>{
   const first=m.data.length;
   tube(m,a,b,w,w,ink,5);
   if(ink===light)lightBand(m,first,8+circuit);
  };
  for(let i=0;i<=count;i++){
   const s=lerp(start,end,i/count),q=r.at(s),arch=passArch(r,s,type),w=drivingWidth(q)+.85;
   const p=(x,y,u=0)=>[q.x-q.fz*x+q.fx*u,q.h+q.bank*x+y+q.grade*u,q.z+q.fx*x+q.fz*u];
   const mouth=!i||i===count;
   const rib=mouth||i%(gallery?2:quarry?6:4)===0;
   const inside=smooth01(Math.min(s-start,end-s)/26);
   const glow=(.96-.52*inside)*(quarry?.89:1),first=m.data.length;
   for(let j=0;j<8;j++){
    const open=gallery&&j===(sign>0?1:6);
    if(prev&&!open){
     const wall=tone(tubeDye,(gallery?.97:glow)*(.86+rand()*.16)*(j<1||j>6?.61:1));
     m.quad(prev[j],arch[j],arch[j+1],prev[j+1],wall);
    }
    if(rib)beam(arch[j],arch[j+1],mouth?.53:gallery?.40:.23,mouth?frame:gallery?frame:ink);
   }
   if(!gallery)lightBand(m,first,4+circuit);
   if(mouth){
    const direction=i===0?-1:1;
    for(const side of [-1,1]){
     for(let j=0;j<4;j++)beam(p(w*side,j*.75,direction*.57),p(w*side,(j+1)*.75,direction*.57),.51,j%2?ink:brass);
     beam(p(side*1.2,8.5,direction*.9),p(0,7.73,direction*.9),.19,MINT);
    }
   }
   if(prev){
    for(const side of [-1,1]){
     const at=(row,h)=>add(row[side===1?8:0],[0,h+1,0]);
     beam(at(prev,.33),at(arch,.33),.19,i%4<2?brass:ink);
     beam(at(prev,1.14),at(arch,1.14),.105,light);
     if(!gallery){
      const x=side*w*.955;
      // Twin cable trays, supported by the lining, follow the grade.
      const rail=(a,y)=>add(a[side>0?8:0],[q.fz*side*.17,1+y,-q.fx*side*.17]);
      beam(rail(prev,2.81),rail(arch,2.81),.095,tone(frame,.72));
      if(!lite)beam(rail(prev,2.56),rail(arch,2.56),.063,tone(frame,.48));
      if(i%2===0)beam(rail(arch,2.4),rail(arch,2.98),.135,ink);
      if(i%10===(side===1?3:8)&&!mouth){
       const box=(u,h,d)=>p(side*(w-d),h,u);
       const panel=(span,lo,hi,d,c)=>m.quad(box(-span,lo,d),box(span,lo,d),box(span,hi,d),box(-span,hi,d),c);
       panel(.91,1.19,3.08,.24,ink);
       panel(.73,1.29,2.86,.27,col(0xcf4c2e));
       panel(.58,1.54,2.34,.29,col(0x652e26));
       panel(.45,2.50,2.69,.29,CHALK);
       beam(box(-.9,3.11,.33),box(.9,3.11,.33),.115,MINT);
      }
      // Small amber studs have battery backup, separate from the light strip.
      if(i%2===1){
       const start=m.data.length;
       beam(p(x,1.44,-.29),p(x,1.95,-.29),.12,GOLD);
       lightBand(m,start,12);
      }
      if(i%3===1){
       const lamp=(y,u)=>p(side*w*.68,y,u);
       beam(lamp(7.12,0),lamp(9.11,0),.095,ink);
       beam(lamp(7.21,-1.22),lamp(7.21,1.22),.31,ink);
       beam(lamp(6.98,-1.1),lamp(6.98,1.1),.27,light);
      }
     }
    }
   }
   if(!gallery){
    const {outer}=cover[i];
    if(mouth){
     const dir=i===0?-1:1;
     passPortal(m,arch,outer,p,w,dir,frame,ink,light);
     passApproach(m,r,s,dir,lite);
    }
    if(cap)joinPassSlope(m,cap,outer);
    cap=outer;
   }else{
    const {rim,scree}=cover[i];
    if(cap){
     for(let j=0;j<3;j++)m.quad(cap.rim[j],cap.rim[j+1],rim[j+1],rim[j],j===1?moss:frame);
     joinPassSlope(m,cap.scree,scree);
    }
    if(mouth)m.quad(...rim,frame);
    if(inside>.9&&i%3===1){
     const [x,y,z]=scree[3];
     tree(m,x,y-1.3,z,6+Math.sin(s*.13)*2,PALETTES[r.id],8,lite);
    }
    if(rib){
     // The open bay faces the valley. A paired steel knee carries
     // the cantilever and frames the views between avalanche bents.
     const bay=(x,y)=>p(-sign*(w+x),y);
     beam(bay(.04,1),bay(.04,9.4),.37,frame);
     beam(bay(.05,5.8),bay(-2.75,9.05),.28,ink);
     beam(bay(1.13,9.61),bay(-2.15,9.36),.31,frame);
    }
    cap={rim,scree};
   }
   prev=arch;
   if((i+1)%21===0||i===count){parts.push(m.seal());m=new Mesh();}
  }
 }
 polishHills(parts);
 return parts.concat(summitSkyline(lite));
}
// Unequally spaced spurs and saddles have rounded profiles. Their ridges
// fork out toward the foothills instead of repeating on parallel stripes.
function passDivide(n,rand){
 const knots=[[0,.32]];
 let i=0;
 while(i<n){
  i+=7+Math.floor(19*rand());
  const peak=knots.length%2;
  knots.push([i,peak?.52+rand()*.48:rand()*.38]);
 }
 return Array.from({length:n+1},(_,i)=>{
  const j=knots.findIndex(([s])=>s>=i);
  if(!j)return knots[0][1];
  const [a,x]=knots[j-1],[b,y]=knots[j];
  const t=(i-a)/(b-a);
  return lerp(x,y,lerp(t,smooth01(t),.59));
 });
}
// The inner skirt follows the very same vertices as the 14 m grid. Fan
// out both ends of the north range along the adjoining diagonal seams.
function summitSkyline(lite=false){
 const parts=[],rand=rng(325922);
 for(const [x,z,dx,dz,n] of [[-588,-2954,14,0,192],[2100,-2954,0,14,133],[-588,-1092,0,-14,133]]){
  let m=new Mesh(),last;
  const peak=passDivide(n,rand),foot=passDivide(n,rand),back=passDivide(n,rand);
  for(let i=0;i<=n;i++){
   const a=x+i*dx,b=z+i*dz,base=ridgeMountainHeight(a,b);
   const t=i/n,fan=dx?2*t-1:dz>0?t-1:t;
   const fade=smooth01(Math.min(i,n-i)/9);
   const p=(out,h,w=0)=>{
    const d=out+w*fade,l=d*fan;
    const x=a+(d*dz+l*dx)/14,z=b+(l*dz-d*dx)/14;
    let y=base+lerp(out*.37,h,fade);
    // Roll the open ends of both flanks down under the farm tiles.
    // The northern corners still need their shared ridge-to-ridge join.
    if(dz&&out&&b> -1490){
     const foot=lerp(ridgeSurface(x,z).h-3,-12,smooth01(out/410));
     y=lerp(foot,y,smooth01((-b-1092)/398));
    }
    return [x,y,z];
   };
   const ridge=peak[i],secondary=back[i],spur=foot[i];
   const stone=9.1*Math.sin(.73*i)+4.6*Math.sin(.37*i)+2.3*Math.cos(1.31*i)+(rand()-.5)*3;
   const rim=[p(0,0),p(62,16+spur*48+stone*.26,stone*.44),
    p(159,33+spur*101+stone*.63,43*(spur-.5)),
    p(238,52+ridge*117+stone,66*(spur-.5)),
    p(359,83+ridge*223+stone,99*(secondary-.5)),
    p(510,36+secondary*139+stone*.64,62*(ridge-.5)),
    p(665,91+secondary*229-stone,57*(spur-.5)),
    p(804,64+spur*170+stone*.49)];
   const section=lite?rim:divideShelves(rim,a,b,fade);
   if(last)joinPassSlope(m,last,section);
   last=section;
   if(i%20===19||i===n){if(m.data.length)parts.push(m.seal());m=new Mesh();}
  }
 }
 return smoothBackdrop(parts,true);
}
