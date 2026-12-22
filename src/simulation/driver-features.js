function aimForFeatures(a,m,q,lane,lead){
 const r=a.r,b=a.b,s=a.progress;
 let chosen=null,best=0,target=lane,closestBox=Infinity,boxLane=lane;
 a.ai.obstacleAhead=false;a.ai.obstacleLimit=Infinity;
 for(const f of featuresNear(r,s)){
  const d=trackDelta(f.s,s,r);
  const moving=f.kind==='lock'||f.kind==='boom'||f.kind==='floe';
  if(f.line!==q.line||d<(f.orbit?-9:moving?-6:-1.7)||d>(f.orbit?lead+42:moving?Math.max(46,lead+b.speed*.85):Math.max(42,lead+15)))continue;
  const eta=m.time+Math.max(0,d)/Math.max(9,b.speed);
  let value=0,aim=f.lane;
  if(moving){
   const width=Math.min(q.w,f.w)*(a.ai.level==='legend'?.86:.75),entry=a.local?.side??0;
   const crossing=eta+Math.min(.24,2.8/Math.max(9,b.speed));
   if(f.kind==='lock')aim=f.lane+lockCenter(f,crossing,m);
   else{
    const centre=f.lane+(f.kind==='floe'?floeLane(f,crossing):0);
    const clearance=(f.kind==='boom'?8.7:5.25)+.78*a.model.width;
    const left=centre-clearance,right=centre+clearance;
    const cost=(side,cut)=>Math.max(0,Math.abs(cut)-width)*12+Math.abs(cut-entry)+.65*Math.abs(cut-lane)+(a.ai.obstacleId===f.id&&a.ai.obstacleSide!==side?3.5:0);
    const side=cost(-1,left)<=cost(1,right)?-1:1;
    a.ai.obstacleSide=side;aim=side<0?Math.min(lane,left):Math.max(lane,right);
   }
   aim=clamp(aim,-width,width);a.ai.obstacleId=f.id;a.ai.obstacleAhead=true;value=17;
   const miss=Math.abs(entry-aim)-(f.kind==='lock'?2.4:1.9);
   if(d>4&&miss>1.5)a.ai.obstacleLimit=Math.min(a.ai.obstacleLimit,Math.max(15,d/(.16+miss/12)));
  }else if(f.kind==='vortex'&&f.orbit){
   const width=Math.min(q.w,f.w)*.74,pass=whirlPass(f,a.seaTime,d,b.speed);
   const weight=smooth01((lead+42-d)/30);
   a.ai.obstacleAhead=true;
   aim=lerp(lane,clamp(pass,-width,width),weight);value=12;
  }else if(f.kind==='vortex'||f.kind==='powder'||f.kind==='sandbed'||f.kind==='vent'&&ventPower(f,eta)>.30){
   const centre=f.lane,radius=f.kind==='vortex'?whirlRadius+1:5.4;
   const avoid=lane-centre,sign=Math.abs(avoid)>1?Math.sign(avoid):centre>0?-1:1;
   if(Math.abs(avoid)<radius){value=6;aim=centre+sign*radius;}
  }else if(f.kind==='pad'&&(!f.upper||b.highLane)||f.tailwater||f.kind==='current'&&b.speed<a.model.water+4.5){
   if(f.kind==='pad'&&(a.cool.get(f.id)??0)>m.time)continue;
   const half=f.express?.74*f.w:f.tailwater?.73*f.w:f.kind==='current'?2.6:3.1;
   aim=clamp(lane,f.lane-half,f.lane+half);
   value=f.kind==='pad'||f.tailwater?5:1;
  }else if(f.kind==='box'&&m.rule.grid>1&&!a.reserveItem&&!m.crates.has(f.id)){
   const side=lerp(a.local?.side??0,lane,.65),distance=Math.abs(f.lane-side);
   if(distance<(a.item?3:7)&&distance<closestBox){closestBox=distance;boxLane=f.lane;}
  }
  const priority=value/(1+Math.max(0,d-lead)*.055);
  if(priority>best){best=priority;chosen=f;target=aim;}
 }
 if(chosen)return target;
 return Number.isFinite(closestBox)?boxLane:lane;
}
