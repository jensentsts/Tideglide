// Use the route frame at each end of a stripe. A switch can sit on a
// cambered corner and a jet's guide lights float on the moving surface.
function signalPoint(r,s,v,t,wet,h){
 const q=r.at(s),x=q.x-q.fz*v,z=q.z+q.fx*v;
 return [x,(wet?waterHeight(x,z,t,r.id):surfaceAt(r,q,x,z))+h,z];
}
function devicePlate(mesh,r,d,t,power){
 const wet=d.kind==='jet'||d.kind==='tide',lit=power>.04;
 const pt=(u,v,h)=>signalPoint(r,d.s+u,d.lane+v,t,wet,h);
 const band=(u,v,k,j,h,c)=>mesh.quad(pt(u,k,h),pt(v,k,h),pt(v,j,h),pt(u,j,h),c);
 const ink=lit?col(0x48ffbd):col(0xffbb16),back=lit?col(0x096866):col(0x48343b);
 const gap=d.at-d.s-(d.kind==='kicker'?shoeRun:1);
 // Before a hoist lifts, the matching lane is still obstructed.
 const span=d.kind==='crane'?Math.min(gap-14,lerp(15,gap,power)):gap;
 const n=Math.ceil((span-4)/3);
 for(const side of [-1,1]){
  const w=side*switchWidth(d);
  for(let j=0;j<8;j++){
   const u=.9*j-3.6;
   band(u,u+.9,w,w-side*.58,.16,j%2?CHALK:ink);
   band(u,u+.9,w-side*.58,0,.13,back);
  }
  for(let i=0;i<3;i++){
   const v=i*1.95-1.44;
   mesh.quad(pt(v,0,.22),pt(v-1.32,w*.72,.22),pt(v-.52,w*.72,.22),pt(v+.84,0,.22),i===1?CHALK:ink);
  }
  tube(mesh,pt(0,w,.06),pt(0,w,1.03),.41,.25,NAVY,6);
  tube(mesh,pt(0,w,.7),pt(0,w,1.55+power*.62),.33,.28,ink,6);
  tube(mesh,pt(0,w,1.55+power*.62),pt(0,w,1.76+power*.62),.29,.21,CHALK,6);
  // The inlet tapers into the exact footprint that trips the switch.
  for(let i=0;i<5;i++){
   const u=-5-4.4*i,v=w+side*i*.22;
   mesh.quad(pt(u,v,.17),pt(u-2.9,v+side*.34,.17),pt(u-2.9,v-side*.12,.17),pt(u,v-side*.71,.17),
    (i+Math.floor(t*6))%5===0?CHALK:ink);
  }
  for(let i=0;i<n;i++){
   const u=4+(span-4)*i/n,v=4+(span-4)*(i+.86)/n;
   const wave=mod(i-t*(lit?13:4),6);
   band(u,v,w,w-side*(lit?.53:.33),.16,wave<1.25?CHALK:lit?ink:tone(ink,.78));
  }
 }
}
// A suspended pictogram keeps its silhouette above other racers. The outer
// ring drains over the actual shared cycle, including the closing motion.
function deviceBeacon(mesh,r,d,t,age,focus){
 const q=r.at(d.s),live=age>=0&&age<deviceCycle,hit=live?Math.sin(Math.PI*sat(age/.65)):0;
 // Lift the marker out of the chase camera as the vehicle passes beneath.
 const near=smooth01(1-Math.abs((focus.x-q.x)*q.fx+(focus.z-q.z)*q.fz)/14);
 const base=signalPoint(r,d.s,d.lane,t,d.kind==='jet'||d.kind==='tide',5.68+.13*Math.sin(t*3)+hit*1.7+near*1.38);
 const radius=1.79+hit*.4-near*.48,ink=live?col(0x46ffd2):col(0xffb116),bg=col(0x122e42);
 const p=(v,h,u=0)=>[base[0]-q.fz*v*radius+q.fx*u,base[1]+h*radius,base[2]+q.fx*v*radius+q.fz*u];
 const polar=(a,s,u)=>p(s*Math.sin(a),s*Math.cos(a),u);
 const glyph=(x,y)=>p(x,y,-.08);
 function bar(x,y,dx,dy,w=.13,c=CHALK){
  const l=w*.5/Math.hypot(dx,dy),a=dy*l,b=-dx*l;
  mesh.quad(glyph(x+a,y+b),glyph(x-a,y-b),glyph(x+dx-a,y+dy-b),glyph(x+dx+a,y+dy+b),c);
 }
 for(let i=0;i<20;i++){
  const a=i*TAU/20,b=(i+1)*TAU/20;
  mesh.tri(p(0,0),polar(a,1),polar(b,1),bg);
  const rim=live&&i/20>1-age/deviceCycle?col(0x506673):ink;
  mesh.quad(polar(a,.76,-.04),polar(b,.76,-.04),polar(b,.954,-.04),polar(a,.954,-.04),rim);
  if(hit>.01)mesh.quad(polar(a,1.09+hit*.5),polar(b,1.09+hit*.5),polar(b,1.16+hit*.5),polar(a,1.16+hit*.5),ink);
 }
 if(d.kind==='fan'){
  for(let i=0;i<4;i++){
   const a=i*Math.PI*.5+t*(live?4:1.8);
   mesh.quad(polar(a,.11,-.08),polar(a+.58,.56,-.08),polar(a+1.18,.5,-.08),polar(a+.78,.17,-.08),CHALK);
  }
  bar(-.12,0,.24,0,.22,ink);
 }else if(d.kind==='tide'){
  for(const side of [-1,1]){
   const x=side*.24,y=side*.41;
   bar(x,-y,0,2*y,.15);bar(x,y,.18,-.19*side,.12,ink);bar(x,y,-.18,-.19*side,.12,ink);
  }
 }else if(d.kind==='snow'){
  for(let i=0;i<6;i++){
   const a=i*PI/3+t*.54,x=Math.sin(a),y=Math.cos(a);
   bar(0,0,x*.57,y*.57,.11);bar(x*.33,y*.33,.18*(x+y),.18*(y-x),.09,ink);
  }
 }else if(d.kind==='spray'){
  mesh.tri(glyph(0,.64),glyph(-.37,-.12),glyph(.37,-.12),CHALK);
  mesh.quad(glyph(-.37,-.12),glyph(.37,-.12),glyph(.18,-.4),glyph(-.18,-.4),CHALK);
  bar(-.5,-.53,1,0,.10,ink);
 }else if(d.kind==='jet'){
  mesh.tri(glyph(0,.63),glyph(-.32,.07),glyph(.32,.07),CHALK);
  mesh.quad(glyph(-.32,.07),glyph(.32,.07),glyph(.2,-.18),glyph(-.2,-.18),CHALK);
  for(let i=0;i<4;i++)bar(-.5+i*.25,-.31-i%2*.11,.25,i%2?.11:-.11,.14,ink);
 }else if(d.kind==='kicker'){
  for(const j of [-1,1])for(const k of [-1,1])bar(0,.18+j*.23,k*.48,-.39,.2,j>0?CHALK:ink);
 }else if(d.kind==='crane'){
  bar(0,.64,0,-.33);bar(-.21,.24,.31,0);bar(.1,.18,.12,.17);
  bar(-.47,-.18,.94,0,.47,CHALK);
  for(const k of [-1,0,1])bar(k*.26,-.35,0,.34,.085,bg);
 }else{
  for(const j of [-1,0,1]){
   bar(j*.36,-.38,0,j?.63:.9,.23);
   bar(j*.36,-.18,0,.15,.24,ink);
  }
 }
}
function drawShoe(mesh,r,d,power){
 const base=(s,v,h=0)=>{
  const q=r.at(s),x=q.x-q.fz*(d.lane+v),z=q.z+q.fx*(d.lane+v);
  return [x,surfaceAt(r,q,x,z)+h,z];
 };
 const p=(u,v,h=0)=>base(d.at+u,v,.09+h+(1+u/shoeRun)*power*shoeRise);
 for(const side of [-1,1]){
  const v=shoeHalf*side;
  const ink=power>.14?MINT:GOLD;
  for(let i=0;i<6;i++){
   const a=shoeRun*(i/6-1),b=a+shoeRun/6;
   mesh.quad(p(a,0),p(a,v),p(b,v),p(b,0),i%2?col(0x375163):col(0x425d69));
   mesh.quad(base(d.at+a,v),p(a,v),p(b,v),base(d.at+b,v),NAVY);
   mesh.quad(p(a,v,.04),p(a,v*.82,.04),p(b,v*.82,.04),p(b,v,.04),i%2?ink:CHALK);
   if(i%2){
    mesh.quad(p(a+.5,0,.09),p(a-1.36,v*.75,.09),p(a-.14,v*.75,.09),p(a+1.72,0,.09),i===3?CHALK:ink);
    const x=v+side*.11;
    tube(mesh,base(d.at+b,x),p(b,x,.08),.26,.18,ink,6);
    tube(mesh,p(b,x,.05),p(b,x,.47+power*.6),.24,.2,CHALK,6);
   }
  }
 }
 mesh.quad(p(0,-shoeHalf),p(0,shoeHalf),base(d.at,shoeHalf),base(d.at,-shoeHalf),NAVY);
 if(d.bed!=='blueIce'&&d.bed!=='vent'&&d.bed!=='void'){
  const snow=d.bed==='powder',rock=r.landOnly&&!snow,rnd=rng(d.s|0);
  const light=col(snow?0xfcffff:rock?0xe7c597:0xefbd73),dark=col(snow?0xb2d6e1:rock?0x594135:0xab704a);
  const row=i=>Array.from({length:7},(_,k)=>base(d.at+20+i*2+(rnd()-.5)*.87,(k/3-1)*(shoeHalf+.4)+(rnd()-.5)*.48,.087));
  let aRow=row(0);
  for(let j=0;j<9;j++){
   const s=d.at+20+2*j,bRow=row(j+1);
   for(let k=0;k<6;k++){
    const shade=.36+.29*rnd();
    mesh.tri(aRow[k],aRow[k+1],bRow[k],blend(dark,light,shade));
    mesh.tri(bRow[k],aRow[k+1],bRow[k+1],blend(dark,light,shade+.09));
   }
   aRow=bRow;
   for(let k=0;k<5;k++){
    const v=(rnd()-.5)*6.64,x=.55+rnd()*.6,y=(k%2?1:-1)*x;
    const a=base(s,v,.1),b=base(s+1.6*x,v+.65*y,.11),c=base(s+.7*x,v+.24*y,.15+x*.24+rnd()*.14);
    mesh.tri(a,b,c,k%2?dark:light);
    if(rock){
     const e=base(s+1.15*x,v-.29*y,.11);
     mesh.tri(a,c,e,tone(dark,.78));mesh.tri(c,b,e,tone(light,.72));
    }
   }
  }
 }
}
function drawGantry(mesh,m,d,clock){
 const q=m.r.at(d.at),w=drivingWidth(q);
 const p=(l,v,h)=>featurePoint(q,l,v,h);
 function block(l,v,y,length,width,h,ink){
  const a=l-length/2,b=l+length/2,c=v-width/2,e=v+width/2;
  const corners=[[a,c],[a,e],[b,e],[b,c]].map(([x,z])=>[p(x,z,y),p(x,z,y+h)]);
  for(let i=0;i<4;i++){
   const u=corners[i],v=corners[(i+1)%4];
   mesh.quad(u[0],v[0],v[1],u[1],tone(ink,i%2?.76:1));
  }
  mesh.quad(...corners.map(c=>c[0]),tone(ink,.6));mesh.quad(...corners.map(c=>c[1]),tone(ink,1.16));
 }
 const steel=col(0x324958),paint=col(0xee9141);
 block(0,0,12.1,2.2,2*w+6,1.45,paint);
 for(const sign of [-1,1]){
  const lift=cargoClearance(m,d,sign),half=(w-2.42)/2,lane=sign*(2.42+half);
  const color=sign>0?col(0xc95c37):col(0x308f99);
  block(0,sign*(w+1.3),-.6,2.2,1.6,13,steel);
  block(0,lane,11.6,2.3,half*1.7,.69,steel);
  for(const j of [-1,1]){
   tube(mesh,p(j*3.7,sign*(w+1.15),-.4),p(0,sign*(w+1.15),10.6),.52,.39,paint,4);
   tube(mesh,p(0,lane+j*half*.75,lift+3.4),p(0,lane+j*half*.75,11.7),.09,.09,NAVY,5);
  }
  block(0,lane,lift,3.38,half*2,3.42,color);
  for(let j=1;j<16;j++){
   const v=lane+half*(j/8-1),f=(x,y)=>p(-1.74,v+x,lift+y);
   mesh.quad(f(-.1,.2),f(.1,.2),f(.1,3.16),f(-.1,3.16),tone(color,.75));
  }
  for(const u of [.06,3.18])block(0,lane,lift+u,3.67,half*2+.1,.18,steel);
  for(let j=0;j<8;j++){
   block(-1.9,lane+half*(j/4-.875),lift+.19,.16,half*.251,.33,j%2?GOLD:NAVY);
  }
  const open=lift>3,ink=open?MINT:col(0xff4325);
  block(-1.89,lane,lift+.49,.23,4.5,2.62,NAVY);
  block(-1.31,lane,11.43,.52,4.6,2.57,steel);
  for(const s of [-1,1]){
   for(const [x,h] of [[-2.14,lift+1.83],[-1.7,12.68]]){
    tube(mesh,p(x,lane+s*1.23,h-.76),p(x,open?lane:lane-s*1.23,h+.76),.29,.29,ink,6);
   }
   for(let j=0;j<5;j++){
    const f=(u,v)=>signalPoint(m.r,d.at+u,lane+s*v,clock,false,.13),u=-4-j*2.1;
    mesh.quad(f(u,0),f(u-1.07,half*.6),f(u-1.91,half*.6),f(u-.83,0),open?((Math.floor(clock*5)+j)%5?ink:CHALK):j%2?GOLD:ink);
   }
  }
 }
}
function yardScene(mesh,m,d,focus,lite){
 for(const row of yardRows){
  const {q,inner,edge,side,type,height}=yardLayout(m,d,row,m.time);
  if((q.x-focus.x)**2+(q.z-focus.z)**2>180**2)continue;
  const p=(u,v,h)=>featurePoint(q,u,v*side,h);
  const beam=(a,b,w,ink)=>tube(mesh,p(...a),p(...b),w,w,ink,4);
  const color=side===1?col(0xcd5b34):col(0x258990);
  const steel=col(0x364455),closed=type==='stack'||type==='slide'&&height<2.3||type==='posts'&&height>.38;
  if(type==='posts'){
   const n=Math.ceil((edge-inner)/2.18);
   for(let i=0;i<=n;i++){
    const v=lerp(inner,edge,i/n),at=h=>p(0,v,h);
    tube(mesh,at(.02),at(.13),.76,.7,steel,6);
    if(closed){
     tube(mesh,at(.11),at(height),.45,.37,i%2?GOLD:RED,6);
     tube(mesh,at(height*.55),at(height*.76),.46,.42,CHALK,6);
    }
    tube(mesh,at(height),at(height+.23),.49,.43,closed?GOLD:MINT,6);
   }
  }else{
   const slide=type==='slide',top=height+(slide?2.95:3.63),width=slide?edge+3:edge-inner;
   const end=inner+width;
   if(slide){
    for(const k of [-1,1]){
     beam([0,k*(edge+1.3),-.5],[0,k*(edge+1.3),11],.58,steel);
     beam([0,inner+width*(.5+.35*k),top],[0,inner+width*(.5+.35*k),10.75],.08,steel);
    }
    beam([0,-edge-2,11],[0,2*edge+1,11],.69,GOLD);
    beam([0,inner+.5,10.35],[0,end-.5,10.35],.47,steel);
   }
   for(const face of [-1.5,1.5]){
    mesh.quad(p(face,inner,height),p(face,end,height),p(face,end,top),p(face,inner,top),color);
    for(const high of [height+.09,top-.09])beam([face,inner,high],[face,end,high],.18,steel);
   }
   for(const v of [inner,end])mesh.quad(p(-1.5,v,height),p(1.5,v,height),p(1.5,v,top),p(-1.5,v,top),tone(color,.78));
   for(const y of [top,height])mesh.quad(p(-1.5,inner,y),p(1.5,inner,y),p(1.5,end,y),p(-1.5,end,y),y===top?color:steel);
   if(!lite)for(let v=inner+.5;v<end;v+=.88)beam([-1.53,v,height+.25],[-1.53,v,top-.25],.09,tone(color,.79));
   const count=Math.min(5,Math.floor(width/2.45));
   for(let j=0;j<count;j++)for(const k of [-1,1]){
    const v=inner+width*(j+.5)/count,c=(Math.floor(m.time*5)+j)%count===0?CHALK:closed?GOLD:MINT;
    beam([-1.75,v-.67,top-1.42],[-1.75,v+.53,top-1.42+k*.87],.27,c);
   }
  }
  const start=type==='slide'?-1.25:inner;
  const floor=(u,v)=>signalPoint(m.r,d.at+row[0]+u,v*side,m.time,false,.13);
  for(let i=0;i<6;i++){
   const x=start+(edge-start)*i/6,y=start+(edge-start)*(i+.9)/6;
   mesh.quad(floor(-2,x),floor(-2,y),floor(-3.5,y),floor(-3.5,x),closed?(i%2?GOLD:NAVY):MINT);
  }
 }
}
function drawCourseDevices(mesh,g,focus,t,lite){
 const r=g.r,m=g.meet,clock=m?.time??t;
 drawRelay(mesh,g,focus,t);
 for(const d of r.tour?.devices||[]){
  const q=r.at((d.s+d.end)*.5);
  if((q.x-focus.x)**2+(q.z-focus.z)**2>(170+(d.end-d.s)*.5)**2)continue;
  const power=devicePower(m,d,clock);
  const start=r.at(d.s);
  if((start.x-focus.x)**2+(start.z-focus.z)**2<182**2){
   devicePlate(mesh,r,d,t,power);
   deviceBeacon(mesh,r,d,t,clock-(m?.signals?.get(d.s)?.start??-Infinity),focus);
  }
  if(d.side)drawValveBanks(mesh,r,d,t,power,lite);
  if(d.kind==='kicker')drawShoe(mesh,r,d,power);
  if(d.kind==='crane'&&m)drawGantry(mesh,m,d,clock);
  if(d.kind==='yard'&&m)yardScene(mesh,m,d,focus,lite);
  if(d.kind==='fan'||d.kind==='jet')drawFlowMachine(mesh,r,d,t,power,lite);
 }
}
