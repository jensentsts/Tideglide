// Both mountain courses view the same cableway. Its stations, cabins and
// forest clearings share a single survey in world coordinates.
const summitSurveys=new WeakMap();
const summitPaint={
 wood:col(0x834331),dark:col(0x482e2a),cedar:col(0xd68242),granite:col(0x786966),
 roof:col(0xb63523),copper:col(0x187876),pane:col(0x30536a),sky:col(0x83cfdb),
 white:col(0xfff1cd),steel:col(0x364353),orange:col(0xf35527),light:col(0xffc25c)
};
function summitSurvey(r){
 if(summitSurveys.has(r))return summitSurveys.get(r);
 const sites=[],lifts=[],visitors=[];
 // Each foundation reaches below its lowest corner. The timber floor is
 // horizontal even where the track and the terrain have a substantial grade.
 function plot(kind,x,z,fx,fz,w,d,scale=1,paint=0){
  const floor=(u,v)=>ridgeMountainHeight(x+fz*u+fx*v,z-fx*u+fz*v,r);
  let lo=Infinity,hi=-Infinity;
  for(const u of [-w,0,w])for(const v of [-d,0,d]){
   const y=floor(u,v);lo=Math.min(lo,y);hi=Math.max(hi,y);
  }
  // Narrow supports need deeper footings on the triangulated ridgeline.
  const footing=kind==='support'?6:3;
  const y=hi+.38,base=(lo-y-footing)/scale;
  const p=(u,h,v=0)=>[x+scale*(fz*u+fx*v),y+h*scale,z+scale*(-fx*u+fz*v)];
  const site={kind,x,y,z,fx,fz,p,scale,paint,base,radius:Math.hypot(w,d)+2.5};
  if(kind==='lodge'||kind==='shed'){
   const [front,top,w]=kind==='lodge'?[6.82,.18,1.37]:[4.04,.39,1.15];
   const foot=p(0,0,front+1.64);
   const drop=clamp((y-ridgeMountainHeight(foot[0],foot[2],r))/scale+top,.64,2.48);
   site.steps={front,top,w,drop,run:Math.ceil(drop/.26)*.36};
  }
  const visitor=(u,h,v,role,color)=>{
   const [a,b,c]=p(u,h,v);
   visitors.push({x:a,y:b,z:c,fx:-fz,fz:fx,sign:1,role,color,phase:a+v});
  };
  if(kind==='lodge'){
   visitor(2.24,.18,6.17,'flag',paint===1?2:0);
   visitor(-2.18,.18,6.19,paint===1?'photo':'wave',paint+4);
   if(paint===0)visitor(-.72,3.34,4.74,'photo',1);
  }else if(kind==='lookout'){
   visitor(0,20.12,5.31,'flag',3);
   visitor(-1.5,20.12,5.07,'photo',0);
  }
  sites.push(site);return site;
 }
 function lift(ax,az,bx,bz,startRise,endRise,towers,phase){
  const len=Math.hypot(bx-ax,bz-az),fx=(bx-ax)/len,fz=(bz-az)/len;
  const a=plot('station',ax,az,fx,fz,8.5,8),b=plot('station',bx,bz,-fx,-fz,8.5,8);
  const span=[],track={ax,az,fx,fz,len,phase,span};
  // A pair of parallel haul ropes run over the same set of trestles.
  const support=(o,d,h)=>{
   o.rise=h;span.push({d,y:o.y+h});
  };
  support(a,0,startRise);
  span.push({d:9,y:a.y+startRise});
  for(const [d,h] of towers)support(plot('support',ax+fx*d,az+fz*d,fx,fz,2.8,2.8),d,h);
  span.push({d:len-9,y:b.y+endRise});
  support(b,len,endRise);
  lifts.push(track);
 }
 function chalet(s,side,out,scale,paint,shed=false){
  const q=r.at(s),d=side*(drivingWidth(q)+out);
  plot(shed?'shed':'lodge',q.x-d*q.fz,q.z+d*q.fx,side*q.fz,-side*q.fx,
   (shed?4.6:6)*scale,(shed?3.9:5.5)*scale,scale,paint);
 }
 // The valley station sits west of the connecting road to Pine Ridge.
 lift(821,-1101,1167,-1597,12,14.8,[[89,23],[302,25],[503,22]],53);
 // The western line skirts the rock bore on its eastern ridge, ending
 // above the exit of the suspension bridge.
 lift(-83,-1511,329,-2495,11,10,[[80,23],[247,29],[442,24],[602,25],[876,29],[956,13]],87);
 plot('lookout',682,-2618,0,1,5,5);
 // Groups of inns, with smaller outbuildings tucked uphill.
 chalet(300,-1,19,1,0);chalet(325,-1,28,.81,2,true);
 chalet(890,1,19,.88,1);
 chalet(2125,1,24,.93,2);
 chalet(2780,1,22,1.16,0);chalet(2810,1,18,.8,1,true);
 chalet(3040,-1,25,.86,0,true);chalet(3110,-1,19,1.12,1);chalet(3140,-1,23,.93,0,true);
 chalet(3630,1,25,1.08,2);
 chalet(4105,1,19,1.06,1);chalet(4195,1,22,.98,0,true);
 chalet(4160,1,24,.9,1,true);
 chalet(5090,1,20,.87,0);
 chalet(6195,1,19,1.06,1);chalet(6250,1,22,1,0,true);
 chalet(6300,1,20,.95,2);
 chalet(6840,-1,21,.94,1,true);
 chalet(7241,1,17,.95,0);
 chalet(7840,-1,19,.89,1,true);chalet(7900,-1,23,1.09,2);
 for(const [s,side] of [[126,-1],[822,1],[1811,1],[2136,-1],[2370,-1],[3044,1],[3660,-1],
   [4174,-1],[4495,1],[5090,-1],[5680,-1],[6382,1],[7120,-1],[7587,1],[8044,-1]]){
  const q=r.at(s),d=side*(drivingWidth(q)+8.6);
  plot('wind',q.x-q.fz*d,q.z+q.fx*d,0,1,.6,.6);
 }
 const plan={sites,lifts,visitors};
 summitSurveys.set(r,plan);return plan;
}
function summitReserves(r,x,z){
 const {sites,lifts}=summitSurvey(r);
 for(const p of sites)if((x-p.x)**2+(z-p.z)**2<p.radius**2)return true;
 for(const {ax,az,fx,fz,len} of lifts){
  const u=(x-ax)*fx+(z-az)*fz;
  if(u>0&&u<len&&Math.abs((x-ax)*fz-(z-az)*fx)<9)return true;
 }
 return false;
}

// The same plot frames serve a free-roaming driver, the chase camera and
// the mesh builder. Keep low porches separate from the higher walls.
function summitSolids(r,solid,world){
 for(const o of summitSurvey(r).sites){
  const {kind,p,scale,base,steps}=o;
  function rectangle(w,back,front,top,material='house'){
   const [x,,z]=p(0,0,(back+front)/2),half=(front-back)*.5;
   const poly=[[-w,back],[w,back],[w,front],[-w,front]].map(([a,b])=>{
    const [u,,v]=p(a,0,b);return [u,v];
   });
   const hit=solid(material,x,z,Math.hypot(w,half)*scale,poly);
   hit.base=o.y+base*scale;hit.top=(top-base)*scale;
   world.cameraSolids.push({x,z,radius:Math.min(w,half)*scale,top:hit.base+hit.top});
  }
  if(kind==='station')rectangle(7.59,-6.84,6.84,o.rise+3.85);
  if(kind==='lookout')rectangle(4.2,-4.2,4.2,28.1);
  if(kind==='support'||kind==='wind'){
   const support=kind==='support',d=support?1.88:.41;
   rectangle(support?2.06:.41,-d,d,.45,'tree');
   const radius=support?.94:.14,hit=solid('tree',o.x,o.z,radius);
   hit.base=o.y+.43;hit.top=(support?o.rise:7.66)-.43;
   world.cameraSolids.push({x:o.x,z:o.z,radius,top:hit.base+hit.top});
  }
  if(kind==='lodge'){
   rectangle(5.26,-4.2,4.2,9.48);
   rectangle(3.79,4.2,steps.front,1.2);
  }
  if(kind==='shed'){
   rectangle(4.12,-2.94,2.94,6.58);
   rectangle(1.35,2.94,steps.front,.39);
  }
  if(steps)rectangle(steps.w,steps.front,steps.front+steps.run,steps.top);
 }
}

function summitCable(line,d,side){
 const {ax,az,fx,fz,span}=line;
 let i=1;
 while(i<span.length-1&&d>span[i].d)i++;
 const a=span[i-1],b=span[i],width=b.d-a.d,t=(d-a.d)/width;
 const sag=Math.min(12,width*width*.00013);
 const y=lerp(a.y,b.y,t)-4*sag*t*(1-t);
 return [ax+fx*d+fz*side,y,az+fz*d-fx*side];
}

// Two crossed strips keep even the thin rigging legible from both sides.
function summitStrut(m,a,b,r,c){
 const dir=unit(sub(b,a)),n=unit(cross(dir,Math.abs(dir[1])>.86?[0,0,1]:[0,1,0]));
 for(const v of [mul(n,r),mul(cross(dir,n),r)])m.quad(sub(a,v),add(a,v),add(b,v),sub(b,v),c);
}
function summitKit(m,{p,scale},lite){
 function block(u,h,v,w,d,dy,c){
  const ring=[p(u-w,h,v-d),p(u+w,h,v-d),p(u+w,h,v+d),p(u-w,h,v+d)];
  const top=ring.map(a=>add(a,[0,scale*dy,0]));
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   m.quad(ring[i],ring[j],top[j],top[i],tone(c,[.86,.82,1,.93][i]));
  }
  m.quad(...top,tone(c,1.09));
 }
 function beam(u,v,r,c){
  if(r<.14||lite)summitStrut(m,p(...u),p(...v),scale*r,c);
  else tube(m,p(...u),p(...v),scale*r,scale*r,c,4);
 }
 const panel=(u,w,h,y,d,c)=>m.quad(p(u,h,d),p(w,h,d),p(w,y,d),p(u,y,d),c);
 return {beam,block,panel};
}

function summitStation(m,o,kit,lite){
 const {p,rise,base}=o,{block,beam,panel}=kit;
 const {cedar,wood,dark,white,steel,granite,orange,light,sky,pane}=summitPaint;
 // The carriage turns on a semicircular rail inside the open end.
 const deck=rise-5.93;
 block(0,base,0,7.54,6.8,deck-base-.55,granite);
 // Ticket hall on the lower level of the retaining wall.
 block(0,.26,0,7.59,6.84,deck-.84,white);
 panel(-1.51,1.51,.06,deck-.72,6.92,dark);
 for(const s of [-1,1]){
  const u=s*4.36;
  panel(u-1.92,u+1.92,.77,deck-.83,6.89,pane);
  panel(u-1.92,u+1.92,deck-1.32,deck-.81,6.94,sky);
  panel(u-.095,u+.095,.72,deck-.78,6.99,wood);
  panel(s*.1,s*1.26,.36,Math.min(deck-.94,3.47),6.97,light);
  const x=s*7.64;
  for(const v of [-4.03,0,4.03]){
   const pt=(u,h)=>p(x,h,v+u);
   m.quad(pt(-1.62,.84),pt(1.62,.84),pt(1.62,deck-.85),pt(-1.62,deck-.85),pane);
  }
 }
 block(0,deck-.55,0,7.91,7.03,.55,wood);
 block(0,deck,-6.36,7.22,.38,6.84,cedar);
 for(const s of [-1,1]){
  const wall=s*7.12;
  block(wall,deck,0,.22,6.45,.89,cedar);
  block(wall,deck+.89,0,.22,6.45,2.32,pane);
  block(wall,deck+3.21,0,.22,6.45,3.52,wood);
  for(const v of [-6.35,-3.14,0,3.14,6.35]){
   beam([wall,deck,v],[wall,rise+1.14,v],.30,dark);
   if(!lite&&v!==6.35){
    const q=(d,h)=>p(wall+.24*s,deck+h,v+d);
    m.quad(q(.23,2.46),q(2.93,2.06),q(2.93,3.17),q(.23,3.17),sky);
   }
  }
  for(const v of [-1,1]){
   const z=7.17*v;
   m.tri(p(0,rise+3.86,z),p(s*7.59,rise+1.29,z),p(0,rise+1.29,z),white);
   panel(0,s*7.59,rise+1.04,rise+1.29,z,white);
   if(s===1)panel(-7.62,7.62,rise+.32,rise+1.04,z,orange);
  }
  m.quad(p(0,rise+3.85,-8),p(0,rise+3.85,8),p(8.57*s,rise+.95,8),p(8.57*s,rise+.95,-8),tone(steel,1+.14*s));
  beam([8.57*s,rise+.95,-8],[8.57*s,rise+.95,8],.19,orange);
  beam([0,rise+3.85,8],[8.57*s,rise+.95,8],.18,orange);
 }
 // The two peaks mark both entrances to each cable station.
 for(const k of [-1,1]){
  const v=k*7.20,h=rise+1.03;
  m.tri(p(-2.6,h,v),p(-.68,h+1.97,v),p(1.36,h,v),orange);
  m.tri(p(-.33,h,v+.04*k),p(.97,h+1.42,v+.04*k),p(2.42,h,v+.04*k),steel);
 }
 if(!lite){
  tube(m,p(0,rise-.01),p(0,rise+.24),3.78,3.78,steel,16);
  for(const u of [-4.8,0,4.8]){
   panel(u-.88,u+.88,deck+1.36,deck+3.1,-5.93,light);
   panel(u-1.71,u+1.71,deck+1.11,deck+3.83,-6.82,dark);
   panel(u-1.47,u+1.47,deck+1.36,deck+3.61,-6.89,sky);
   panel(u-.10,u+.10,deck+1.21,deck+3.65,-6.94,dark);
  }
  for(let i=0;i<6;i++){
   const a=i*PI/6,b=(i+1)*PI/6;
   const rim=t=>p(3.8*Math.cos(t),rise,-3.8*Math.sin(t));
   summitStrut(m,rim(a),rim(b),.13,steel);
  }
 }
}
function summitSupport(m,o,kit,lite){
 const {p,rise,base}=o,{block,beam}=kit,{granite,orange,white,steel}=summitPaint;
 block(0,base,0,2.06,1.88,.4-base,granite);
 tube(m,p(0,.38),p(0,rise+.22),1.03,.57,steel,8);
 for(const sign of [-1,1]){
  beam([0,rise-3.7,0],[sign*3.32,rise+.22,0],.25,steel);
  block(sign*3.8,rise,0,.34,1.35,.49,orange);
  if(!lite)for(const z of [-.82,.78])tube(m,p(sign*3.32,rise+.14,z),p(sign*4.27,rise+.14,z),.33,.33,steel,6);
 }
 block(0,rise+.32,0,4.68,.56,.57,steel);
 for(let j=0;j<3;j++){
  const y=rise-5.3+.72*j,r=.57+.46*(1-y/rise)+.04;
  tube(m,p(0,y),p(0,y+.72),r,r-.011,j===1?white:orange,7);
 }
}

// The top step starts at the porch. Vary the step count with local grade
// and sink the final riser into the slope.
function summitSteps(m,o,kit,lite){
 const {p,base}=o,{front,top,w,drop,run}=o.steps,{panel}=kit,{cedar,wood,dark,granite}=summitPaint;
 const steps=lite?3:Math.ceil(drop/.26);
 for(let i=1;i<=steps;i++){
  const a=front+(i-1)*run/steps,b=a+run/steps,h=top-i*drop/steps;
  const low=i===steps?Math.min(base,h-1.7):h-drop/steps;
  m.quad(p(-w,h,a),p(w,h,a),p(w,h,b),p(-w,h,b),i%2?wood:cedar);
  panel(-w,w,low,h,b,dark);
  for(const x of [-w,w])m.quad(p(x,h,a),p(x,h,b),p(x,base-1,b),p(x,base-1,a),granite);
 }
 panel(-w,w,top-drop/steps,top,front+.01,wood);
}
function summitLodge(m,o,kit,lite){
 const {p,paint,base}=o,{block,panel,beam}=kit;
 const {wood,dark,cedar,granite,white,copper,orange,light,pane,sky}=summitPaint;
 const tin=[orange,copper,col(0x97443a)][paint%3],window=paint%2?sky:light;
 const wall=paint===1?white:col(0xe9b974);
 block(0,base,0,5.26,4.2,.1-base,granite);
 block(0,.1,0,4.95,3.92,3.1,wall);
 block(0,3.19,0,5.10,3.99,2.69,wood);
 block(0,3.13,0,5.23,4.07,.27,dark);
 for(const s of [-1,1]){
  const z=s*4;
  m.tri(p(-5.1,5.84,z),p(5.1,5.84,z),p(0,9.47,z),tone(cedar,s>0?1:.85));
  m.quad(p(0,9.48,-4.84),p(s*6.02,5.19,-4.84),p(s*6.02,5.19,4.94),p(0,9.48,4.94),tone(tin,s===1?.89:1.09));
  beam([s*6.02,5.19,-4.84],[s*6.02,5.19,4.94],.18,dark);
  beam([s*6.02,5.19,4.94],[0,9.48,4.94],.22,white);
  beam([s*4.83,.1,3.98],[s*4.83,5.68,3.98],.21,dark);
  if(!lite)beam([s*4.51,5.57,4.05],[s*1.62,6.64,4.05],.13,wood);
  for(const v of [-2.11,1.71]){
   const side=(a,b,h,t,d,c)=>m.quad(p(s*d,h,a),p(s*d,h,b),p(s*d,t,b),p(s*d,t,a),c);
   side(v-1.14,v+1.14,.64,2.61,4.99,dark);
   side(v-.8,v+.8,.84,2.46,5.02,window);
   side(v-.81,v+.81,3.87,5.19,5.15,pane);
   if(!lite){
    side(v-1.18,v+1.18,.64,.81,5.09,white);
    side(v-.062,v+.062,.82,2.52,5.09,wood);
    side(v-.77,v+.77,4.74,5.12,5.20,sky);
   }
  }
  const u=s*3.11;
  panel(u-1.47,u+1.47,.76,2.71,3.99,wood);
  panel(u-1.03,u+1.03,.86,2.61,4.03,window);
  panel(u-1.29,u+1.29,.67,.86,4.11,white);
  panel(u-.069,u+.069,.82,2.68,4.08,wood);
  panel(u-1.1,u+1.1,3.64,5.19,4.05,pane);
  panel(u-1.07,u+1.07,4.74,5.12,4.09,sky);
  if(!lite){
   panel(u-1.05,u+1.05,1.97,2.09,4.09,wood);
   panel(u-1.15,u+1.15,3.51,3.67,4.13,white);
   for(const d of [-1.29,1.29])panel(u+d-.18,u+d+.18,.88,2.63,4.06,tin);
   for(const v of [-2.73,-1.22,.24,1.76,3.29]){
    m.quad(p(0,9.51,v),p(s*5.97,5.25,v),p(s*5.97,5.25,v+.078),p(0,9.51,v+.078),tone(tin,.68));
   }
  }
 }
 block(0,base,5.42,3.68,1.34,-base-.04,granite);
 block(0,-.04,5.42,3.79,1.40,.22,cedar);
 summitSteps(m,o,kit,lite);
 for(const s of [-1,1]){
  const c=s*3.43;
  beam([c,.18,4.08],[c,1.15,4.08],.084,dark);
  beam([c,.18,6.58],[c,1.15,6.58],.084,dark);
  beam([c,1.12,4.08],[c,1.12,6.58],.095,white);
 }
 panel(-.98,.98,.2,2.76,3.98,dark);
 panel(-.72,.72,.25,2.58,4.03,tin);
 panel(-.48,.48,1.31,2.35,4.07,window);
 // A gallery under the eaves, with flower boxes at the handrail.
 panel(-1.05,1.05,3.51,5.48,4.08,window);
 panel(-.76,.76,6.42,7.68,4.09,dark);
 panel(-.55,.55,6.59,7.49,4.12,window);
 block(0,3.06,4.62,4.69,.74,.28,dark);
 block(0,4.23,5.24,4.72,.119,.157,white);
 for(let j=-6;j<=6;j+=lite?2:1)panel(j*.75-.16,j*.75+.16,3.32,4.29,5.28,cedar);
 if(!lite)for(const s of [-1,1]){
  block(s*2.84,3.8,5.48,1.35,.27,.36,tin);
  for(let i=-2;i<=2;i++){
   const u=s*2.84+i*.51;
   plantClump(m,p(u,4.04,5.58),.53,.82+.16*Math.cos(i*2),i%2?foliageTiles.peach:foliageTiles.rose,[1.12,.84,.8],i+u);
  }
  beam([s*4.32,.1,5.07],[s*4.32,3.05,5.07],.17,dark);
 }
 block(-2.76,6.92,-1.67,.53,.58,2.47,granite);
 block(-2.76,9.27,-1.67,.68,.71,.29,dark);
}

function summitLookout(m,o,kit,lite){
 const {p,base}=o,{block,beam}=kit;
 const {cedar,wood,dark,granite,white,orange,steel,pane,sky,copper}=summitPaint;
 const tier=(h,k,r,u,c)=>tube(m,p(0,h),p(0,k),r,u,c,8);
 block(0,base,0,4.2,4.2,.54-base,granite);
 // Timber legs taper into the octagonal watch room. Cross braces are
 // separate from the legs so the distant ridge shows through the lookout.
 for(let i=0;i<4;i++){
  const foot=(k,h)=>{
   const a=(k+.5)*PI/2,r=4.95-.123*h;
   return [r*Math.cos(a),h,r*Math.sin(a)];
  };
  beam(foot(i,.54),foot(i,19.5),.41,dark);
  for(let j=0;j<3;j++){
   const h=.54+j*6.3;
   beam(foot(i,h+6.28),foot(i+1,h+6.28),.24,wood);
   for(const s of [0,1])beam(foot(i+s,h),foot(i+1-s,h+6.3),.18,cedar);
  }
 }
 tier(18.49,19.53,3,6.19,wood);
 tier(19.5,20.12,6.2,6.24,dark);
 tier(20.11,21.3,4.43,4.43,orange);
 tier(21.3,24.11,4.43,4.43,pane);
 tier(24.1,24.77,5.37,5.46,white);
 tier(24.76,28.12,5.72,.51,copper);
 tier(28.11,32.8,.164,.116,steel);
 const ring=(i,h,r)=>p(r*Math.cos(i*PI/4),h,r*Math.sin(i*PI/4));
 for(let i=0;i<8;i++){
  summitStrut(m,ring(i,21.3,4.44),ring(i,24.14,4.44),.17,white);
  summitStrut(m,ring(i,20.1,6.03),ring(i,21.43,6.03),.1,steel);
  summitStrut(m,ring(i,21.43,6.03),ring(i+1,21.43,6.03),.11,steel);
  m.quad(ring(i,23.35,4.465),ring(i+1,22.41,4.465),ring(i+1,24.02,4.465),ring(i,24.02,4.465),sky);
  if(!lite){
   summitStrut(m,ring(i,24.8,5.77),ring(i,28.16,.57),.088,white);
   summitStrut(m,ring(i,21.53,4.48),ring(i+1,21.53,4.48),.11,wood);
  }
 }
}

function summitVillage(r,lite=false){
 const {sites,lifts}=summitSurvey(r),parts=[];
 for(const o of sites){
  const m=new Mesh(),kit=summitKit(m,o,lite);
  if(o.kind==='station')summitStation(m,o,kit,lite);
  else if(o.kind==='support')summitSupport(m,o,kit,lite);
  else if(o.kind==='lookout')summitLookout(m,o,kit,lite);
  else if(o.kind==='lodge')summitLodge(m,o,kit,lite);
  else if(o.kind==='shed'){
   const {fx,fz,x,y,z,scale,base,paint}=o;
   house(m,x,y,z,scale*3.12,paint?summitPaint.copper:summitPaint.roof,
    {fx,fz,base:-base/3.12,lite,light:true,wall:summitPaint.white});
   kit.block(0,base,3.45,1.35,.59,.39-base,summitPaint.wood);
   summitSteps(m,o,kit,lite);
  }else{
   kit.block(0,o.base,0,.41,.41,.45-o.base,summitPaint.granite);
   tube(m,o.p(0,.44),o.p(0,7.66),.142,.086,summitPaint.steel,5);
  }
  parts.push(m.seal());
 }
 for(const line of lifts){
  for(let i=1;i<line.span.length;i++){
   const m=new Mesh(),a=line.span[i-1].d,b=line.span[i].d,count=Math.ceil((b-a)/(lite?24:13));
   for(const sign of [-1,1])for(let j=0;j<count;j++){
    const at=n=>summitCable(line,lerp(a,b,n/count),sign*3.8);
    summitStrut(m,at(j),at(j+1),.105,NAVY);
   }
   parts.push(m.seal());
  }
 }
 return parts;
}

// The two tracks join inside both stations. Cabins slow down for the
// return wheel and leave on the opposite track without teleporting.
function summitPassenger(line,travel){
 const {fx,fz,len}=line,turn=PI*3.8*2.4;
 const back=travel>=len+turn,t=back?travel-len-turn:travel,sign=back?-1:1;
 if(t<=len)return {anchor:summitCable(line,back?len-t:t,sign*3.8),fx:sign*fx,fz:sign*fz};
 const theta=(t-len)*PI/turn,c=Math.cos(theta),s=Math.sin(theta);
 const anchor=summitCable(line,back?0:len,3.8*sign*c);
 anchor[0]+=sign*fx*3.8*s;anchor[2]+=sign*fz*3.8*s;
 return {anchor,fx:sign*(fx*c-fz*s),fz:sign*(fz*c+fx*s)};
}

function summitCabin(m,{anchor,fx,fz},paint,sway,near,distant){
 const {steel,sky,white,pane}=summitPaint,[x,y,z]=anchor;
 const p=(u,h,v=0)=>{
  const a=u+sway*h;
  return [x+fz*a+fx*v,y+h,z-fx*a+fz*v];
 };
 const ring=(h,w,d)=>[p(-w,h,-d),p(w,h,-d),p(w,h,d),p(-w,h,d)];
 if(distant){
  const a=ring(-5.47,1.32,1.52),b=ring(-4.02,1.60,1.8),c=ring(-2.12,1.47,1.63);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   m.quad(a[i],a[j],b[j],b[i],paint);
   m.quad(b[i],b[j],c[j],c[i],pane);
  }
  m.quad(...a,steel);m.quad(...c,paint);
  summitStrut(m,anchor,p(0,-2.16),.18,steel);
  return;
 }
 const rings=[ring(-5.47,1.21,1.47),ring(-4.98,1.56,1.8),ring(-4.1,1.58,1.82),
   ring(-3.92,1.58,1.82),ring(-2.23,1.52,1.72),ring(-1.87,1.28,1.51)];
 const shades=[steel,paint,white,pane,paint];
 m.quad(...rings[0],steel);m.quad(...rings[5],paint);
 for(let j=0;j<4;j++){
  const k=(j+1)%4;
  for(let i=0;i<5;i++){
   const a=rings[i],b=rings[i+1];
   m.quad(a[j],a[k],b[k],b[j],j%2?shades[i]:tone(shades[i],.86));
  }
  const a=rings[4][j],b=rings[4][k],c=rings[3][j],d=rings[3][k];
  const glint=(t,u)=>{
   const pos=blend(blend(a,b,t),blend(c,d,t),u);
   return [x+(pos[0]-x)*1.014,pos[1],z+(pos[2]-z)*1.014];
  };
  m.quad(glint(.07,.03),glint(.93,.03),glint(.93,.39),glint(.07,.2),sky);
  if(near){
   summitStrut(m,a,c,.085,paint);
   summitStrut(m,glint(.5,0),glint(.5,1),.045,white);
   m.quad(glint(.18,.24),glint(.38,.27),glint(.25,.69),glint(.06,.66),col(0x507889));
  }
 }
 summitStrut(m,anchor,p(0,-1.9),.17,steel);
 if(near){
  summitStrut(m,p(0,0,-.53),p(0,0,.53),.19,steel);
  for(const sign of [-1,1])summitStrut(m,p(0,-1.14),p(0,-1.91,sign*1.24),.112,steel);
 }
}

function summitWind(m,o,t,lite){
 const {p,x,z,kind}=o,phase=z*.068+x*.11;
 const h=kind==='lookout'?32.4:7.27,wind=.46+.33*Math.sin(phase+t*1.1);
 const centre=p(0,h),c=Math.cos(wind),s=Math.sin(wind);
 const stripe=(u,i)=>{
  const a=i*TAU/5,r=.66-.39*u,billow=Math.sin(t*4-u*5+phase);
  const along=u*4.42,across=r*Math.cos(a)+.36*u*billow;
  return [centre[0]+along*c-across*s,centre[1]+Math.sin(a)*r-u*u*(.64+.38*billow),centre[2]+along*s+across*c];
 };
 const n=lite?3:5;
 for(let i=0;i<n;i++)for(let j=0;j<5;j++){
  m.quad(stripe(i/n,j),stripe(i/n,j+1),stripe((i+1)/n,j+1),stripe((i+1)/n,j),i%2?summitPaint.white:summitPaint.orange);
 }
}
function summitLife(mesh,r,focus,t,lite){
 const {sites,lifts,visitors}=summitSurvey(r),{orange,light,copper}=summitPaint;
 const nearSq=([x,,z])=>(focus.x-x)**2+(focus.z-z)**2;
 for(const line of lifts){
  const lap=2*(line.len+PI*3.8*2.4),count=Math.round(lap/119);
  for(let i=0;i<count;i++){
   const pose=summitPassenger(line,mod(t*6.4+line.phase+i*lap/count,lap)),d2=nearSq(pose.anchor);
   if(d2>(lite?224:412)**2)continue;
   summitCabin(mesh,pose,[orange,light,copper][i%3],.028*Math.sin(t*2.13+i*8),!lite&&d2<125**2,d2>(lite?93:179)**2);
  }
 }
 for(const o of sites){
  const d2=(o.x-focus.x)**2+(o.z-focus.z)**2;
  if(d2>(lite?152:242)**2)continue;
  if(o.kind==='lookout'||o.kind==='wind')summitWind(mesh,o,t,lite);
  if(o.kind!=='lodge')continue;
  // A soft crosswind carries successive puffs away from the chimney.
  const n=lite?4:7;
  for(let i=0;i<n;i++){
   const u=mod(t*.25+o.z*.267+i/n,1),r=(.36+u*.67)*smooth01((1-u)*4);
   const p=o.p(-2.76+3.5*u*u,9.69+4.92*u,-1.67+u*.88+.16*Math.sin(u*12+o.x));
   const color=blend(summitPaint.white,col(0x9fa5a2),.43+u*.33);
   const cloud=(a,h,b)=>[p[0]+a*r,p[1]+h*r,p[2]+b*r];
   mesh.quad(cloud(-1,.22,.34),cloud(-.21,-.87,.1),cloud(1.1,.07,.1),cloud(.24,1,-.42),color);
   mesh.quad(cloud(.04,.16,-1.07),cloud(-.07,-.82,-.21),cloud(.24,-.11,.99),cloud(-.09,1,.32),color);
  }
 }
 for(const guest of visitors){
  const d2=(guest.x-focus.x)**2+(guest.z-focus.z)**2;
  if(d2<(lite?62:106)**2)drawResident(mesh,guest,t,d2,focus.speed||0,lite);
 }
}
