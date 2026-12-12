function boatMesh(){
 const m=new Mesh(),cream=col(0xffeed0),orange=col(0xf86440),teal=col(0x277782),deep=col(0x274552),glass=col(0x4babb4);
 function loft(sections,offset,colors){
  let last=null;for(const [z,w,base,deck] of sections){
   const p=[[offset,base,z],[offset-w*.83,lerp(base,deck,.24),z],[offset-w,lerp(base,deck,.69),z],[offset-w*.66,deck,z],[offset+w*.66,deck,z],[offset+w,lerp(base,deck,.69),z],[offset+w*.83,lerp(base,deck,.24),z]];
   if(last)for(let i=0;i<7;i++)m.quad(last[i],last[(i+1)%7],p[(i+1)%7],p[i],colors[i]);
   if(!last)for(let i=1;i<6;i++)m.tri(p[0],p[i],p[i+1],colors[0]);
   last=p;
  }
  for(let i=1;i<6;i++)m.tri(last[0],last[i],last[i+1],colors[0]);
 }
 loft(hullProfiles[0].centre,0,[deep,teal,orange,cream,orange,teal,deep]);
 // Twin sponsons and their exposed hydrofoil struts.
 for(const sign of [-1,1]){
  loft(hullProfiles[0].float,sign*hullProfiles[0].offset,[deep,teal,cream,orange,cream,teal,deep]);
  tube(m,[sign*.67,.42,-.69],[sign*1.22,.32,-.91],.12,.11,deep,5);
  tube(m,[sign*1.22,.12,-.56],[sign*.98,-.44,-.20],.07,.055,deep,5);
  tube(m,[sign*.63,.09,1.05],[sign*.45,-.47,1.35],.073,.048,deep,5);
  m.quad([sign*.42,-.46,1.12],[sign*1.28,-.425,1.28],[sign*1.31,-.425,1.47],[sign*.42,-.46,1.53],teal);
  tube(m,[sign*.77,.38,1.25],[sign*1.25,.24,1.06],.12,.12,teal,5);
  tube(m,[sign*.49,.36,1.71],[sign*.54,.38,2.42],.29,.27,deep,10);
  tube(m,[sign*.54,.38,2.42],[sign*.55,.38,2.48],.21,.19,col(0x79cbbb),9);
  for(let i=0;i<3;i++){let z=.9+i*.19;m.quad([sign*.64,.751,z],[sign*.83,.70,z+.05],[sign*.8,.70,z+.12],[sign*.61,.754,z+.07],deep);}
 }
 loft([[-1.64,.04,.61,.65],[-.83,.44,.685,1.03],[-.19,.55,.725,1.23],[.45,.53,.74,1.27],[1.13,.40,.69,.98],[1.40,.25,.655,.76]],0,[deep,deep,glass,col(0x295763),col(0x367e88),deep,deep]);
 m.quad([-.055,.376,-3.25],[.055,.376,-3.25],[.16,.596,-2.02],[-.16,.596,-2.02],orange);
 m.quad([-.16,.596,-2.02],[.16,.596,-2.02],[.23,.647,-1.60],[-.23,.647,-1.60],orange);
 for(const s of [-1,1]){
  const p=[s*.85,.62,1.68],q=[s*1.02,1.34,2.10];
  tube(m,p,q,.084,.074,deep,5);
 }
 m.quad([-1.56,1.35,1.87],[1.56,1.35,1.87],[1.43,1.39,2.24],[-1.43,1.39,2.24],orange);
 m.quad([-1.43,1.39,2.24],[1.43,1.39,2.24],[1.43,1.31,2.24],[-1.43,1.31,2.24],deep);
 return m.seal();
}

const IDENTITY=[1,0,0,0,1,0,0,0,1],ZERO=[0,0,0],WHITE=[1,1,1];
function vehicleMesh(id,lite=false){
 const v=VEHICLES[id],m=new Mesh(),paint=col(v.paint),ink=col(0x20323b),tyre=col(0x232b32),rim=col(0x83979a),glass=col(0x284e60);
 const w=v.width,l=v.length;
 function body(rows,colors,offset=0){
  let last=null;
  for(const [z,width,bottom,top] of rows){
   const ring=[[-.68,bottom],[-1,bottom+.15],[-.94,top-.09],[-.61,top],[.61,top],[.94,top-.09],[1,bottom+.15],[.68,bottom]].map(([x,y])=>[(x*width+offset)*w,y,z*l]);
   if(last)for(let i=0;i<8;i++)m.quad(last[i],ring[i],ring[(i+1)%8],last[(i+1)%8],colors[i]);
   else for(let i=1;i<7;i++)m.tri(ring[0],ring[i],ring[i+1],colors[0]);
   last=ring;
  }
  for(let i=1;i<7;i++)m.tri(last[0],last[i+1],last[i],colors[0]);
 }
 if(id===0){
  const original=boatMesh().data;m.data=Array.from(original);
  m.bounds=[-1.6,-.5,-3.35,1.6,1.4,2.50];
 }else{
  const truck=id===3,cat=id===2,dart=id===4,rally=id===1;
  const height=truck?1.12:rally?.88:dart?.58:.67,hullWidth=cat?.77:dart?.68:1 ,noseWidth=hullProfiles[id].centre[0][1];
  const skin=[ink,paint,blend(paint,CHALK,.18),paint,blend(paint,CHALK,.16),paint,ink,ink];
  body(hullProfiles[id].centre,skin);
  for(const sign of [-1,1]){
   if(cat||dart){
    const pontoon=sign*hullProfiles[id].offset;
    body(hullProfiles[id].float,skin,pontoon);
    for(const z of [-.98,1.25])tube(m,[sign*.54*w,.46,z*l],[pontoon*w,.33,(z+.24)*l],.12,.095,ink,6);
   }
   else body(hullProfiles[id].float,skin,sign*hullProfiles[id].offset);
   tube(m,[sign*.64*w,.25,1.56*l],[sign*.64*w,.29,2.57*l],.24,.24,ink,9);
   tube(m,[sign*.64*w,.29,2.57*l],[sign*.64*w,.29,2.61*l],.16,.15,MINT,9);
   if(!cat)m.quad([sign*.86*w*hullWidth,height*.56,2.346*l],[sign*.48*w*hullWidth,height*.59,2.346*l],[sign*.48*w*hullWidth,height*.70,2.346*l],[sign*.86*w*hullWidth,height*.68,2.346*l],RED);
  }
  const cab=truck?1.04:rally?.84:dart?.53:.67,offset=truck?-.42:rally?-.20:0;
  const stations=[[-1.50,.70,.63,.075],[-.64,.83,.54,cab],[.44,.81,.55,cab],[1.30,.64,.53,.085]];
  const cabinPoint=(i,s,top)=>{const [z,base,roof,rise]=stations[i];return [s*(top?roof:base)*w*hullWidth,height+.046+(top?rise:0),(z+offset)*l];};
  function pane(a,b,c,d,bias,tint){
   m.quad(a,b,c,d,ink);
   const onGlass=(u,v)=>a.map((x,i)=>lerp(lerp(x,b[i],u),lerp(d[i],c[i],u),v)+bias[i]);
   for(const [lower,upper,dye] of [[.09,.62,tint],[.62,.74,blend(tint,MINT,.27)],[.74,.92,blend(tint,MINT,.15)]])
    m.quad(onGlass(.055,lower),onGlass(.945,lower),onGlass(.945,upper),onGlass(.055,upper),dye);
  }
  for(let i=0;i<3;i++){
   for(const sign of [-1,1])pane(cabinPoint(i,sign,false),cabinPoint(i+1,sign,false),cabinPoint(i+1,sign,true),cabinPoint(i,sign,true),[sign*.013,.001,0],glass);
   const a=cabinPoint(i,-1,true),b=cabinPoint(i,1,true),c=cabinPoint(i+1,1,true),d=cabinPoint(i+1,-1,true);
   if(i===1)m.quad(a,b,c,d,truck?paint:rally?CHALK:ink);
   else if(i===0)pane(a,b,c,d,[0,.013,-.006],col(0x325e70));
   else pane(d,c,b,a,[0,.013,.006],col(0x244657));
  }
  const hoodY=z=>height*lerp(.71,1,sat((z+3.04)/1.39))+.026;
  for(const sign of [-1,1]){
   const deck=(u,z)=>[sign*u*w*hullWidth,hoodY(z),z*l];
   m.quad(deck(.07,-2.95),deck(.18,-2.95),deck(.27,-1.65),deck(.10,-1.65),CHALK);
   const side=(z,y)=>[sign*w*(hullWidth*lerp(1.18,1.21,sat((z+.45)/1.91))*(1-.06*sat((y-.15)/(height-.24)))+.015),y,z*l];
   m.quad(side(-.44,height*.56),side(1.28,height*.56),side(1.18,height*.72),side(-.37,height*.72),ink);
   for(const z of [.52,.80])m.quad(side(z,height*.56),side(z+.12,height*.56),side(z+.27,height*.72),side(z+.15,height*.72),CHALK);
   m.quad(deck(.31,-2.1),deck(.46,-2.1),deck(.47,-1.83),deck(.32,-1.83),ink);
   const front=(u,y)=>[sign*u*w,y,-3.047*l],nose=noseWidth;
   m.quad(front(nose*.24,height*.53),front(nose*.83,height*.53),front(nose*.79,height*.61),front(nose*.24,height*.61),MINT);
   tube(m,[sign*.79*w*hullWidth,height+.23,(-.62+offset)*l],[sign*.98*w*hullWidth,height+.29,(-.62+offset)*l],.038,.041,ink,5);
   box(m,sign*w*hullWidth,height+.24,(-.62+offset)*l,.12,.10,.13,paint);
  }
  if(truck){
   box(m,0,height,1.55*l,.81*w,.27,.53*l,ink);
   for(const sign of [-1,1])tube(m,[sign*.86*w,height+.38,.83*l],[sign*.86*w,height+.38,2.05*l],.067,.067,rim,6);
   for(let j=0;j<4;j++)box(m,0,height+.27,(1.18+j*.23)*l,.61*w,.045,.027*l,rim);
  }else if(rally){
   const y=height+cab+.12,z=(-.53+offset)*l;
   tube(m,[-.59*w,y,z],[.59*w,y,z],.066,.066,ink,6);
   for(const x of [-.41,-.14,.14,.41]){tube(m,[x*w,y+.026,z+.036],[x*w,y+.026,z-.060],.095,.099,ink,8);tube(m,[x*w,y+.026,z-.060],[x*w,y+.026,z-.072],.08,.08,CHALK,8);}
  }
  else{
   for(const sign of [-1,1])tube(m,[sign*.79*w,height,1.46*l],[sign*.92*w,1.36,1.98*l],.075,.075,ink,5);
   m.quad([-1.56*w,1.36,1.78*l],[1.56*w,1.36,1.78*l],[1.52*w,1.46,2.27*l],[-1.52*w,1.46,2.27*l],paint);
  }
 }
 const wheelR=wheelRadius(id);
 const wheels=wheelLayouts[id];
 for(const [sx,sz] of wheels){
  const x=sx*w,z=sz*l,y=wheelR-.40,sign=sx<0?-1:1;
  if(sx&&id!==0){
   const arch=(a,r,axleOffset)=>[x+axleOffset*sign,y+Math.sin(a)*r,z+Math.cos(a)*r];
   for(let j=0;j<8;j++){
    const a=-.09+j*(PI+.18)/8,b=a+(PI+.18)/8,outer=wheelR+.13,inner=wheelR+.043;
    m.quad(arch(a,inner,.245),arch(b,inner,.245),arch(b,outer,.245),arch(a,outer,.245),ink);
    m.quad(arch(a,outer,.245),arch(b,outer,.245),arch(b,outer,-.19),arch(a,outer,-.19),paint);
   }
  }
 }
 const bodyEnd=m.data.length;m.wheels=[];
 for(const [sx,sz] of wheels){
  const x=sx*w,z=sz*l,y=wheelR-.40,sign=sx<0?-1:1,n=lite?8:12,first=m.data.length/STRIDE;
  const axle=(a,b,r1,r2,c)=>tube(m,[x+a*sign,y,z],[x+b*sign,y,z],r1,r2,c,n);
  axle(-.20,.12,wheelR*.91,wheelR,tyre);axle(.12,.22,wheelR,wheelR*.87,tyre);axle(.218,.237,wheelR*.70,wheelR*.70,rim);axle(.24,.255,wheelR*.51,wheelR*.45,ink);axle(.258,.28,wheelR*.21,wheelR*.18,paint);
  for(let j=0;j<5;j++){const a=j*TAU/5,rr=wheelR*.55;const center=[x+.26*sign,y,z],end=[center[0],y+Math.sin(a)*rr,z+Math.cos(a)*rr];tube(m,center,end,.031,.044,CHALK,3);}
  m.wheels.push({first,end:m.data.length/STRIDE,center:[x,y,z],radius:wheelR,front:sz<0});
 }
 m.prop=propellerMesh(m,id,lite);m.retract=[.17,.07,.41,.035,.43,.26][id];m.seal();
 m.body={data:m.data.subarray(0,bodyEnd)};m.rolling={data:m.data.subarray(0,m.prop.start*STRIDE)};
 m.prop.leg={data:m.data.subarray(m.prop.start*STRIDE,m.prop.split*STRIDE)};
 m.prop.blades={data:m.data.subarray(m.prop.split*STRIDE,m.prop.end*STRIDE)};
 for(const wheel of m.wheels)wheel.mesh={data:m.data.subarray(wheel.first*STRIDE,wheel.end*STRIDE)};
 return m;
}
function drawVehicleParts(model,tr,pose,detail,draw){
 const wet=1-smooth01(pose.driveBlend??pose.land??1),spin=pose.propSpin||0;
 if(!detail&&wet<.01){draw(model,tr,0);return;}
 draw(detail?model.body:model.rolling,tr,0);
 drawPropeller(model.prop,tr,wet,spin,draw);
 if(!detail)return;
 tr=tr.wheelBase||tr;
 const rotate=(m,x,y,z)=>[m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
 const cs=Math.cos(pose.spin),sn=Math.sin(pose.spin),steering=pose.steer*(.14+.31*pose.land);
 for(const wheel of model.wheels){
  const [x,y,z]=wheel.center,c=wheel.front?Math.cos(steering):1,s=wheel.front?Math.sin(steering):0;
  const local=[c,0,s,-s*sn,cs,c*sn,-s*cs,-sn,c*cs],pivot=rotate(local,x,y,z);
  const origin=add(tr.o,rotate(tr.m,x-pivot[0]-Math.sign(x)*model.retract*.91*wet,y-pivot[1]+model.retract*wet,z-pivot[2]));
  const basis=[...rotate(tr.m,local[0],local[1],local[2]),...rotate(tr.m,local[3],local[4],local[5]),...rotate(tr.m,local[6],local[7],local[8])];
  if(pose.land>.55&&!pose.flight&&Number.isFinite(pose.floor)){
   const centre=add(tr.o,rotate(tr.m,x,y,z)),floor=pose.floor+pose.floorX*(centre[0]-pose.x)+pose.floorZ*(centre[2]-pose.z);
   const normal=[-pose.floorX,1,-pose.floorZ],yn=dot3(normal,basis.slice(3,6)),zn=dot3(normal,basis.slice(6,9));
   origin[1]+=clamp(floor+wheel.radius*Math.hypot(yn,zn)-centre[1],-.22,.22)*smooth01((pose.land-.55)/.4);
  }
  draw(wheel.mesh,{m:basis,o:origin},wheel.first);
 }
}
function recoveryOpacity(a,t,reduced=false){
 const heat=a.alertHeat||0;if(!heat)return 1;
 const phase=(a.alertPhase+(t-a.seaTime)*(.72+1.96*heat))*TAU;
 return 1-(reduced?.29*heat:Math.sqrt(heat)*(.34-.31*Math.cos(phase)));
}
function exhaustPort(id,side){
 const v=VEHICLES[id];return id===0?[side*.55,.38,2.48]:[side*.64*v.width,.29,2.61*v.length];
}
function boostJets(mesh,car,a,t){
 if(car.jet<.035)return;
 const tr=transformBoat(car,t,false,a.r.id),p=tr.m;
 const world=(x,y,z)=>[tr.o[0]+p[0]*x+p[3]*y+p[6]*z,tr.o[1]+p[1]*x+p[4]*y+p[7]*z,tr.o[2]+p[2]*x+p[5]*y+p[8]*z];
 const wet=car.flight?0:1-car.land,load=car.jet,age=Math.max(0,t-a.boostAt);
 const ignition=sat(1-age/.28)*load,hot=col(0xfff3c0),edge=wet>.5?col(0x46d4ca):col(0x44a5d3);
 for(const sign of [-1,1]){
  const [x,y,z]=exhaustPort(a.vehicle,sign),length=(.62+sat(car.speed/42)*2.04+ignition*1.35)*load*(1-.42*wet)*(.96+.04*Math.sin(t*26+sign));
  const ring=(u,r,j)=>world(x+Math.cos(j*TAU/7)*r+car.slip*.20*u*u,y+Math.sin(j*TAU/7)*r+.06*u*u,z-.018+length*u);
  for(let i=0;i<7;i++){
   const lip=.153+.060*ignition,radius=.075+.039*load;
   mesh.quad(ring(0,lip,i),ring(0,lip,i+1),ring(.24,radius,i+1),ring(.24,radius,i),i%2?hot:CHALK);
   mesh.quad(ring(.24,radius,i),ring(.24,radius,i+1),ring(.50,radius*.72,i+1),ring(.50,radius*.72,i),i%2?MINT:CHALK);
   mesh.tri(ring(.50,radius*.72,i),ring(.50,radius*.72,i+1),ring(1,0,0),edge);
   if(ignition>.08){const u=.055+.29*(1-ignition),outer=lip+ignition*.12;
    mesh.quad(ring(u,outer,i),ring(u,outer,i+1),ring(u+.045,outer*.82,i+1),ring(u+.045,outer*.82,i),i%2?MINT:hot);}
  }
 }
}
function trackSpeedLines(mesh,g,b,t){
 if(b.jet<.22||b.speed<10||g.reduced||b.flight)return;
 const r=g.r,step=8,origin=Math.floor(g.progress/step)*step;
 for(const sign of [-1,1])for(let j=-1;j<=6;j++){
  const s=origin+j*step,phase=Math.sin(s*.72+sign*1.9),q=r.at(s,g.line),side=sign*(q.w*(.76+.13*phase)),q1=r.at(s+1.2+3*b.jet,g.line);
  const pt=(a,offset)=>{const x=a.x-a.fz*offset,z=a.z+a.fx*offset;return [x,Math.max(a.h+a.bank*offset,waterHeight(x,z,t,r.id))+.065,z];};
  const width=(.025+.086*b.jet)*smooth01(b.speed/32);
  mesh.tri(pt(q,side-width),pt(q,side+width),pt(q1,side),j%3?blend(PALETTES[r.id][9],MINT,.56):GOLD);
 }
}
function competitorPose(a,u){
 const b=a.b,p=a.prev;return {...b,x:lerp(p.x,b.x,u),y:lerp(p.y,b.y,u),z:lerp(p.z,b.z,u),yaw:turn(p.yaw,b.yaw,u),roll:turn(p.roll,b.roll,u),pitch:lerp(p.pitch,b.pitch,u),
  spin:turn(p.spin,b.spin,u),propSpin:turn(p.propSpin,b.propSpin,u),driveBlend:lerp(p.driveBlend,b.driveBlend,u),steer:lerp(p.steer,b.steer,u),nitroLoad:lerp(p.nitroLoad,b.nitroLoad,u),land:lerp(p.land,b.land,u),floor:lerp(p.floor,b.floor,u)};
}
function otherVehicles(g,t,view=null){
 if(!g.meet)return [];
 const u=sat(1-(g.seaTime-t)/STEP);
 const crowded=view&&g.meet.racers.length>12;
 return g.meet.racers.filter(a=>{
  if(a===g||!visibleRacer(a))return false;
  if(!crowded)return true;
  const x=a.b.x-view.eye[0],y=a.b.y-view.eye[1],z=a.b.z-view.eye[2];
  const depth=x*view.f[0]+y*view.f[1]+z*view.f[2],side=x*view.rt[0]+y*view.rt[1]+z*view.rt[2];
  // Padding covers the entire hull and its reflection at the edge of the camera.
  const pad=8+Math.abs(view.f[1])*(2+2*Math.abs(a.b.y));
  return depth>-pad&&Math.abs(side)<(Math.max(0,depth)+pad)*view.tx+pad;
 }).map(a=>{
  const pose=competitorPose(a,u);return {id:a.vehicle,tr:transformBoat(pose,t,false,g.r.id),pose,blink:recoveryOpacity(a,t,g.reduced)};
 });
}
function rivalOpacity(v,b,tr){
 const to=sub([b.x,b.y+.64,b.z],v.eye),offset=sub(add(tr.o,[0,.66,0]),v.eye),along=dot3(to,offset)/(dot3(to,to)||1);
 if(along>1||along<-.16)return 1;
 const gap=sub(offset,mul(to,clamp(along,0,1))),side=Math.hypot(gap[0],gap[2],gap[1]*1.45);
 return .06+.94*smooth01((side-.7)/2.35+smooth01((along-.83)/.17));
}
function transformBoat(b,t,menu=false,id=0,sprung=true){
 const w=b.y===undefined?seaAt(b.x,b.z,t,id):null;
 const yaw=b.yaw,cy=Math.cos(yaw),sy=Math.sin(yaw),roll=b.roll||0;
 const load=sprung&&!menu?(b.nitroLoad||0):0,land=b.land||0;
 const pitch=(b.pitch??(Math.atan(w.dx*sy-w.dz*cy)*.72+.025))+load*(b.flight?.030:lerp(.125,.075,land)),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const right=[cy,0,sy],up=[-sy*sp,cp,cy*sp],back=[-sy*cp,-sp,cy*cp],cr=Math.cos(roll),sr=Math.sin(roll);
 const a=add(mul(right,cr),mul(up,sr)),n=add(mul(right,-sr),mul(up,cr));
 const squat=b.flight?0:load*lerp(.095,.067,land);
 const tr={o:[b.x,(b.y??w.h+(b.ride??.29))-squat,b.z],m:[...a,...n,...back]};
 if(load>.001&&land>.55&&!b.flight)tr.wheelBase=transformBoat(b,t,menu,id,false);
 return tr;
}
