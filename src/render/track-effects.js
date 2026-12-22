// Keep the high-grip line legible without adding labels to the HUD.
function channelMargins(mesh,r,eye,t,lite){
 for(const f of r.topology.branches){
  if(f.surface==='asphalt'||f.surface==='bridge')continue; // baked into the banked pavement mesh
  if(!f.margins){
   f.margins=[];
   for(let u=34;u<f.length-34;u+=3.4){
    const q=f.at(f.stationAtMetres(u));
    const wet=q.kind==='water',main=wet?r.at(q.s):r.nearest(q.x,q.z,q.s,true);
    const margin=wet?main.w:drivingWidth(main)+1.8;
    if(Math.hypot(q.x-main.x,q.z-main.z)<q.w+margin&&Math.abs(q.h-main.h)<2)continue;
    f.margins.push(q);
   }
  }
  for(const [i,q] of f.margins.entries()){
   if((q.x-eye.x)**2+(q.z-eye.z)**2>136**2)continue;
   const wet=q.kind==='water',ice=q.kind==='ice',alley=q.kind==='alley'||q.kind==='cobbles';
   for(const side of [-1,1]){
    const p=(u,out,up=0)=>{
     const v=side*(cleanLineWidth(q)+out),x=q.x+q.fx*u-q.fz*v,z=q.z+q.fz*u+q.fx*v;
     const h=wet?waterHeight(x,z,t,r.id):surfaceAt(r,q,x,z)+(r.landOnly&&!ice?0:q.grade*u);
     return [x,h+.068+up,z];
    };
    const key=i*132.74+side,roll=Math.sin(key),reach=q.w-cleanLineWidth(q);
    if(wet){
     const out=(.5+.27*roll)*reach+.11*Math.sin(t*3+i);
     mesh.tri(p(-1.33,out),p(1.2,out+.16),p(.3,out+.32,.11),col(0x8fd7c2));
     if(!lite||i%2===0)mesh.tri(p(-.4,.05),p(.94,.11),p(.31,.25,.09),CHALK);
     if(i%4===0){
      const a=p(.32,out+.42,-.25);
      cyl(mesh,...a,.48,.53,.26,col(0xb29467),5);
     }
    }else if(alley){
     mesh.quad(p(-1.55,0),p(1.55,0),p(1.55,.27),p(-1.55,.27),i%3?col(0xdfc49c):CHALK);
    }else{
     const tint=ice?col(i%2?0xf3f9f6:0xd7ebeb):col(i%2?0xa89475:0xbc9e7a);
     mesh.tri(p(-1.8,.02),p(1.94,reach),p(-1.8,reach,.12),tint);
     mesh.tri(p(-1.8,.04),p(1.8,.22+.18*roll),p(1.92,reach,.08),tint);
    }
   }
  }
 }
}
function drawTerrainFeature(mesh,f,t,clock,track){
 const water=f.kind==='floe'||f.kind==='current';
 const local=(along,side,high)=>{
  const p=featurePoint(f,along,side,high);if(water)p[1]=waterHeight(p[0],p[2],t,track)+high;return p;
 };
 if(f.kind==='current'){
  const fade=mod(clock*.56+f.phase,1);
  for(let i=0;i<(f.tailwater?8:4);i++)for(const sign of [-1,1]){
   const l=(f.tailwater?-20:-8.5)+i*(f.tailwater?5.1:4.3)+fade*2.7,ink=i%4===2?CHALK:MINT;
   mesh.quad(local(l,sign*.12,.11),local(l-2.05,sign*2.2,.11),local(l-1.55,sign*2.4,.11),local(l+.72,sign*.12,.11),ink);
  }
 }else if(f.kind==='floe'){
  const shift=floeLane(f,clock),bob=.52+.10*Math.sin(clock*.9+f.phase),ring=[];
  for(let i=0;i<8;i++){const a=i*TAU/8+.09*Math.sin(i+f.phase),x=3.4*Math.cos(a),z=shift+3.9*Math.sin(a);
   ring.push([local(x*1.06,z,.02),local(x,z,bob+.10*Math.cos(2*a)),local(x*.87,shift+(z-shift)*.87,bob+.22)]);}
  for(let i=0;i<8;i++){const a=ring[i],b=ring[(i+1)%8];mesh.quad(a[0],b[0],b[1],a[1],i%2?col(0x6eaabc):col(0x80b8c7));mesh.quad(a[1],b[1],b[2],a[2],col(0xafdae3));mesh.tri(a[2],b[2],local(.2,shift,bob+.26),i%3?col(0xdbebea):col(0xc9e4e8));}
 }else if(f.kind==='vent'){
  const power=ventPower(f,clock),warm=.5+.5*Math.sin(clock*2.0+f.phase);
  for(let i=0;i<9;i++){const a=i*TAU/9,b=(i+1)*TAU/9,at=(v,r,h)=>local(r*Math.cos(v),r*Math.sin(v),h);
   mesh.quad(at(a,3.45,.09),at(b,3.45,.09),at(b,2.25,.37),at(a,2.25,.37),i%2?col(0x664e51):col(0x755b59));
   mesh.tri(at(a,2.26,.37),at(b,2.26,.37),local(0,0,.23),blend(col(0x8a4f46),GOLD,.15+.48*power+.12*warm));
  }
  for(let i=0;i<5&&power>.06;i++){
   const age=mod(clock*.7+i*.2+f.phase,1),size=power*(.55+1.5*age),x=1.0*age,z=Math.sin(i)*.60+age*.6,height=.5+age*5.1*power;
   const centre=local(x,z,height);cyl(mesh,centre[0],centre[1],centre[2],size*1.1,size*.62,size*.88,i%2?col(0xcfcbc1):col(0xe2d9c7),5);
  }
 }else{
  const blue=f.kind==='blueIce',snow=f.kind==='powder',a=blue?col(0x84bbc9):snow?col(0xe7efeb):col(0xb99b78),b=blue?col(0xb1d6db):snow?col(0xc5d9db):col(0xd5b792);
  const outline=[[-10,-1],[-7,-3.5],[-1,-4.25],[6,-3.7],[10,-.4],[8,3.2],[2,4.1],[-6,3.25]];
  outline.forEach(([x,z],i)=>{const [u,v]=outline[(i+1)%outline.length];mesh.tri(local(x,z,.09),local(u,v,.09),local(-.3,.2,blue?.12:.26),i%3?a:b);});
  for(let i=0;i<3;i++){const x=-5+i*3.7,z=i%2?1.5:-1;
   if(blue){mesh.tri(local(x-1,z-.9,.14),local(x+2.0,z+.50,.15),local(x+.8,z+.3,.15),CHALK);mesh.tri(local(x+.8,z+.3,.15),local(x+.4,z+1.4,.15),local(x+.52,z+.34,.15),CHALK);}
   else{mesh.tri(local(x-1.7,z-.8,.18),local(x+1.6,z+.4,.18),local(x+.2,z+.9,.43),b);}
  }
 }
}
function raceFurniture(mesh,g,b,t,menu,eye,lite=false){
 const m=g.meet,clock=m?m.time:t,focus=m?.spectatorEye||b;
 if(g.r.revision>=8)drawShoreLife(mesh,g,focus,t,lite);
 if(g.r.id===3&&g.r.coastal)drawSaltLife(mesh,g.r,focus,t,lite);
 venueMotion(mesh,g.r,g,t,lite);
 if(pinePartner(g.r)){
  drawPineRoads(mesh,g,focus,t,lite);
  summitLife(mesh,courses[11],focus,t,lite);
  summitRapids(mesh,courses[11],focus,t,lite);
 }
 if((g.r.id===8||g.r.summit)&&g.r.tour)gorgeFlow(mesh,focus,t,lite);
 if(g.r.district)townLife(mesh,g.r,menu&&eye?{x:eye[0],z:eye[2]}:focus,t,lite);
 if(g.r.world.piers?.length)harborLife(mesh,g.r,menu&&eye?{x:eye[0],z:eye[2]}:focus,t,lite);
 if(!menu){
  drawCrashScene(mesh,m,focus,lite);
  battleFields(mesh,m,focus,t);
  drawItemEffects(mesh,g,b,t,focus,lite);
 }
 if(g.mechanisms&&g.r.tour?.devices)drawCourseDevices(mesh,g,focus,t,lite);
 if(g.mechanisms&&g.r.revision>=8)channelMargins(mesh,g.r,focus,t,lite);
 if(g.mechanisms)for(const f of g.r.world.features){
  if((f.x-focus.x)**2+(f.z-focus.z)**2>155**2)continue;
  const p=(l,s,y)=>featurePoint(f,l,s,y);
  if(f.kind==='apex'){
   if(!menu)chargeBeacon(mesh,f,t,g);
  }else if(f.kind==='box'){
   if((!menu&&(!m||m.rule.grid===1))||m?.crates.has(f.id)||menu&&g.solo)continue;
   drawCrate(mesh,f,t);
  }else if(f.kind==='boom'){
   const angle=clock*1.37+f.phase,c=Math.cos(angle),s=Math.sin(angle);
   // The rotor tips and the edge of the swept area have the same radius.
   for(let j=0;j<16;j++){
    const arc=(v,d)=>{const a=angle+v*TAU/16;
     const q=p(d*Math.cos(a),d*Math.sin(a),.11);
     if(f.h<.55)q[1]=waterHeight(q[0],q[2],t,g.r.id)+.12;
     return q;};
    mesh.quad(arc(j,7.15),arc(j+.56,7.15),arc(j+.56,7.45),arc(j,7.45),j%2?GOLD:RED);
   }
   for(const sign of [-7,7])tube(mesh,p(c*sign,s*sign,.78),p(c*sign,s*sign,1.8),.42,.31,RED,6);
   for(let i=-4;i<4;i++){const u=i*1.75,v=u+1.75;tube(mesh,p(c*u,s*u,1.18),p(c*v,s*v,1.18),.32,.32,i%2?GOLD:NAVY,5);}
  }else if(f.kind==='lock'){
   const gap=lockCenter(f,clock,m),held=lockBlend(f,clock,m)===0;
   for(const sign of [-1,1]){
    const edge=gap+sign*lockGap(f),start=sign*f.w;
    for(let i=0;i<5;i++){const a=lerp(start,edge,i/5),d=lerp(start,edge,(i+1)/5);mesh.quad(p(0,a,.45),p(0,d,.45),p(0,d,1.6),p(0,a,1.6),i%2?NAVY:held?MINT:GOLD);}
    tube(mesh,p(0,edge,.25),p(0,edge,2.45),.19,.17,MINT,5);
    for(const h of [.86,1.9]){
     const point=(d,y)=>p(-.28,edge+sign*d,h+y);
     mesh.quad(point(.16,0),point(.46,0),point(1.24,.52),point(.92,.52),CHALK);
     mesh.quad(point(.16,0),point(.46,0),point(1.24,-.52),point(.92,-.52),CHALK);
    }
    for(let i=0;i<5;i++){
     const at=(u,d)=>{const q=p(u,gap+sign*(lockGap(f)-d),.12);
      if(f.h<.55)q[1]=waterHeight(q[0],q[2],t,g.r.id)+.13;return q;};
     const u=-16+i*3.1+mod(clock*4,3.1);
     mesh.quad(at(u,.45),at(u,.86),at(u+1.8,.86),at(u+1.8,.45),guideTint);
    }
   }
  }else if(f.kind==='floe'||f.kind==='current'||f.kind==='vent'||f.kind==='blueIce'||f.kind==='powder'||f.kind==='sandbed'){
   drawTerrainFeature(mesh,f,t,clock,g.r.id);
  }
 }
 if(!m||menu)return;
 if(g.showGuide&&!b.reverse&&!g.offTime&&!g.done)drawRouteGuide(mesh,g,t);
 drawCrateBursts(mesh,m,focus,t,eye);trackSpeedLines(mesh,g,b,t);
 for(const a of m.racers){
  if(!visibleRacer(a)||(a.b.x-focus.x)**2+(a.b.z-focus.z)**2>110**2)continue;
  const car=a===g?b:competitorPose(a,sat(1-(g.seaTime-t)/STEP)),fx=Math.sin(car.yaw),fz=-Math.cos(car.yaw),rear=(u,side,y)=>[car.x+fx*u-fz*side,car.y+y,car.z+fz*u+fx*side];
  if(a.bank>.023&&car.slide>.2&&!car.flight){
   const ready=a.bank>=driftReady,tone=!ready?MINT:a.chain>=2?col(0xff9be3):a.chain?col(0x7adeff):GOLD,load=sat(a.bank/driftReady);
   for(const sign of [-1,1])for(let j=0;j<(ready?3:2);j++){
    const phase=mod(t*(ready?5:3)+j*.34+sign*.18,1),back=(-1.28-phase*1.72)*a.model.length,side=sign*(a.model.width+.13+phase*.49),level=.16+.22*Math.sin(phase*PI);
    mesh.tri(rear(back,side-.043,level),rear(back,side+.054,level+.05),rear(back-.31-load*.35,side+sign*.17,level+.14),tone);
   }
  }
  boostJets(mesh,car,a,t);
  const drag=a.dragUntil-t;
  if(drag>0){
   const fade=smooth01(drag/.23),violet=col(0xbd9afc);
   for(const side of [-1,1]){
    const coil=(u,width)=>{const phase=u*TAU*1.35-t*9;
     return rear((-2.1+u*3.8)*a.model.length,side*(a.model.width*(1.35+.16*Math.cos(phase))+width),.41+.27*Math.sin(phase));};
    for(let i=0;i<17;i++){if(i%7===0)continue;const u=i/17,v=(i+1)/17,w=.047*fade;
     mesh.quad(coil(u,-w),coil(v,-w),coil(v,w),coil(u,w),i%5===0?CHALK:violet);}
   }
  }
  landingGrit(mesh,a,t,lite);
  roadContactMesh(mesh,a,t,lite||a!==g,eye);
 }
}
