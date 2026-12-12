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
 if(g.r.district)townLife(mesh,g.r,menu&&eye?{x:eye[0],z:eye[2]}:focus,t,lite);
 if(!menu)battleFields(mesh,m,focus,t);
 if(g.mechanisms)for(const f of g.r.world.features){
  if((f.x-focus.x)**2+(f.z-focus.z)**2>155**2)continue;
  const p=(l,s,y)=>featurePoint(f,l,s,y);
  if(f.kind==='box'){
   if((!menu&&(!m||m.rule.grid===1))||m?.crates.has(f.id)||menu&&g.solo)continue;
   drawCrate(mesh,f,t);
  }else if(f.kind==='boom'){
   const angle=clock*1.37+f.phase,c=Math.cos(angle),s=Math.sin(angle);
   for(let i=-4;i<4;i++){const u=i*1.75,v=u+1.75;tube(mesh,p(c*u,s*u,1.18),p(c*v,s*v,1.18),.32,.32,i%2?GOLD:NAVY,5);}
  }else if(f.kind==='lock'){
   const gap=lockCenter(f,clock);
   for(const sign of [-1,1]){
    const edge=gap+sign*lockGap,start=sign*f.w;
    for(let i=0;i<5;i++){const a=lerp(start,edge,i/5),d=lerp(start,edge,(i+1)/5);mesh.quad(p(0,a,.45),p(0,d,.45),p(0,d,1.6),p(0,a,1.6),i%2?NAVY:GOLD);}
    tube(mesh,p(0,edge,.25),p(0,edge,2.05),.18,.15,MINT,5);
   }
  }else if(f.kind==='floe'||f.kind==='current'||f.kind==='vent'||f.kind==='blueIce'||f.kind==='powder'||f.kind==='sandbed'){
   drawTerrainFeature(mesh,f,t,clock,g.r.id);
  }
 }
 if(!m||menu)return;
 drawCrateBursts(mesh,m,focus,t,eye);trackSpeedLines(mesh,g,b,t);
 for(const a of m.racers){
  if(!visibleRacer(a)||(a.b.x-focus.x)**2+(a.b.z-focus.z)**2>110**2)continue;
  const car=a===g?b:competitorPose(a,sat(1-(g.seaTime-t)/STEP)),fx=Math.sin(car.yaw),fz=-Math.cos(car.yaw),rear=(u,side,y)=>[car.x+fx*u-fz*side,car.y+y,car.z+fz*u+fx*side];
  if(a.bank>.023&&car.slide>.2&&!car.flight){
   const ready=a.bank>=.065,tone=ready?GOLD:MINT,load=sat(a.bank/.065);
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
  const hit=a.hitSpot,age=hit?t-hit.t:2;
  if(hit&&hit.wet&&age>=0&&age<.40){
   // The crest opens away from the point of impact, then collapses back to the free surface.
   const angle=Math.atan2(hit.nz??0,hit.nx??1),u=age/.40,w=hit.strength;
   let prev=null;
   for(let j=0;j<=9;j++){
    const az=angle+(j/9-.5)*2.85,dx=Math.cos(az),dz=Math.sin(az),crest=Math.sin(j/9*PI);
    const reach=(.27+u*(1.15+1.65*w))*(.82+.18*crest),x=hit.x+dx*reach,z=hit.z+dz*reach;
    const y=waterHeight(x,z,t,a.r.id)+.028,up=(.30+1.08*w)*Math.sin((.08+.92*u)*PI)*crest*(j%2?.84:1);
    const foot=[x,y,z],lip=[x+dx*u*.32,y+up,z+dz*u*.32],edge=[lip[0],lip[1]-.082*crest,lip[2]];
    if(prev){mesh.quad(prev.foot,foot,edge,prev.edge,col(0x77c8ca));mesh.quad(prev.edge,edge,lip,prev.lip,CHALK);}
    prev={foot,lip,edge};
   }
  }
  if(hit&&!hit.wet&&age>=0&&age<.34){
   for(let j=0;j<8;j++){const angle=j*2.40+(a.slot||0),dx=(Math.cos(angle)+.8*(hit.nx||0))*(3+j%4),dz=(Math.sin(angle)+.8*(hit.nz||0))*(3+j%4),up=2.7+j%3;
    const tip=u=>[hit.x+dx*u,hit.y+up*u-4.9*u*u,hit.z+dz*u];
    const q=tip(age*.50),p=tip(age+.034),wide=.035*(1-age/.34)*(.4+hit.strength);
    mesh.tri([q[0]-dz*wide,q[1],q[2]+dx*wide],[q[0]+dz*wide,q[1],q[2]-dx*wide],p,j%3?GOLD:CHALK);}
  }
  tireTracks(mesh,a,t,lite,(car.x-focus.x)**2+(car.z-focus.z)**2<35**2);
 }
}
