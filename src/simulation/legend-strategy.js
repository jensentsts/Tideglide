// Replan three to four seconds of actual track. The short horizon is advanced again after each decision.
const raceCommands=[{drift:false,boost:false},{drift:true,boost:false},{drift:false,boost:true},{drift:true,boost:true}];
function readContest(a,m){
 const b=a.b,q=a.local??a.r.at(a.progress,a.line),side=q.side??0;
 let front=null,rear=null,frontTime=4,rearTime=4,frontSide=0,rearSide=0;
 let shield=false,flash=false,pulse=false,smoke=false,trap=false;
 for(const o of m.racers){
  if(o===a||o.done||Math.abs(o.b.y-b.y)>3.1)continue;
  const dx=o.b.x-b.x,dz=o.b.z-b.z,along=dx*q.fx+dz*q.fz,across=-dx*q.fz+dz*q.fx;
  if(Math.abs(across)>q.w*1.7||Math.abs(along)>68)continue;
  const v=o.b.vx*q.fx+o.b.vz*q.fz,rel=b.vx*q.fx+b.vz*q.fz-v,d=Math.hypot(dx,dz);
  if(along>=0){
   const eta=Math.max(0,along-4)/Math.max(2.5,rel+3.5);
   if(eta<frontTime){frontTime=eta;front=o;frontSide=side+across;}
  }else{
   const eta=Math.max(0,-along-4)/Math.max(2.5,3.5-rel);
   if(eta<rearTime){rearTime=eta;rear=o;rearSide=side+across;}
  }
  shield||=d<8||along<0&&d<21&&rel< -2;
  if(o.shield>0||o.seaTime<o.respawnUntil)continue;
  const lateral=-o.b.vx*q.fz+o.b.vz*q.fx;
  flash||=o.flash<.35&&d<38&&(along>=0||rel<1.5||d<10);
  const cloud=(-along-3.5)/Math.max(4,v);
  smoke||=cloud>0&&cloud<1.35&&o.fog<.25&&Math.abs(across+cloud*lateral)<4.5;
  const arm=(-along-4.6)/Math.max(4,v);
  trap||=arm>.43&&arm<2&&Math.abs(across+arm*lateral)<4.6;
  if(a.item==='pulse')for(const t of [.12,.25,.39,.50]){
   const x=dx+o.b.vx*t,z=dz+o.b.vz*t,radius=Math.hypot(x,z);
   if(Math.abs(radius-(.7+37*t))<3.5&&x*q.fx+z*q.fz<.25*radius){pulse=true;break;}
  }
 }
 for(const f of m.fields){
  if(forwardItems[f.kind]){if(f.target===a.slot&&attackInFlight(f,m.time))shield=true;continue;}
  if(f.owner===a.slot||struckDriver(f,a.slot)||Math.abs(f.y-b.y)>3.1)continue;
  const dx=f.x-b.x,dz=f.z-b.z,age=m.time-f.born;
  if(f.kind==='pulse'){
   for(const dt of [0,.10,.22,.36]){
    const dist=Math.hypot(dx-b.vx*dt,dz-b.vz*dt);
    if(age+dt<=.53&&Math.abs(dist-(.7+37*(age+dt)))<4.2){shield=true;break;}
   }
  }else{
   const eta=(dx*q.fx+dz*q.fz)/Math.max(5,b.speed);
   if(eta>=-.06&&eta<.9&&age+eta>.37&&Math.abs(-dz*q.fx+dx*q.fz)<5)shield=true;
  }
 }
 if(!shield)shield=m.clouds.some(c=>c.owner!==a.slot&&Math.abs(c.y-b.y)<4&&Math.hypot(c.x-b.x,c.z-b.z)<13);
 const defend=rear&&rearTime<1.7&&(!front||rearTime+.4<frontTime);
 const intent=defend?'defend':front&&frontTime<2.3?'pass':'pace';
 const rival=intent==='pass'?front:intent==='defend'?rear:null;
 return {intent,rival:rival?.slot,side:intent==='defend'?rearSide:frontSide,eta:intent==='defend'?rearTime:frontTime,
  shield:shield||a.flash>.05||a.fog>.05,flash,pulse,smoke,trap,frontShot:!!forwardItems[a.item]&&!!forwardTarget(m,a,a.item,true)};
}
function raceHorizon(a,m,line,contest){
 const r=a.r,b=a.b,model=a.model,rows=[],step=clamp(b.speed*.34+2,8,21),seen=new Set();
 let lastDrive=b.driveTarget,neutralTime=Math.abs(lastDrive-b.driveBlend)*(lastDrive?.62:.70)*Math.sqrt(.72+.28*model.mass);
 for(let i=0;i<10;i++){
  const d=step*(i+.5),q=lookAhead(r,a.progress,d,line),guide=readLine(r,q);
  const left=lookAhead(r,a.progress,Math.max(0,d-step*.5),line),right=lookAhead(r,a.progress,d+step*.5,line);
  const turn=wrap(right.yaw-left.yaw)/step,k=Math.max(Math.abs(guide.curve)*.82,Math.abs(turn)*.80,.0006);
  const road=q.h>.43,ice=q.kind==='ice',alley=q.kind==='alley',top=road?model.land:model.water;
  const yawRate=(road?1.76:1.57)*(1+.76*(model.steer-1));
  const effectiveWidth=Math.max(1,q.w-2.15*model.width);
  const corner=Math.min(83,yawRate/k,Math.sqrt((ice?78:road?110:101)*model.grip/k));
  let pad=0,supply=0,express=false;
  for(const f of featuresNear(r,q.s)){
   if(f.line!==q.line||f.kind!=='pad'||f.upper&&!b.highLane||seen.has(f.id)||Math.abs(trackDelta(f.s,q.s,r))>step*.58)continue;
   const eta=d/Math.max(10,b.speed),reach=1+eta*(3.8+model.steer*1.8);
   const halfWidth=f.express?.84*f.w:f.supply?.70*f.w:4.5;
   if(Math.abs(f.lane-(a.local?.side??0))>halfWidth+reach||m.time+eta<(a.cool.get(f.id)??0))continue;
   seen.add(f.id);pad=padDuration(f);supply=f.supply?.54:f.upper?.38:0;express=!!f.express;
  }
  const drive=Number(road),seconds=step/Math.max(12,b.speed);
  if(drive!==lastDrive){neutralTime=(drive?.62:.70)*Math.sqrt(.72+.28*model.mass);lastDrive=drive;}
  const disconnected=Math.min(1,neutralTime/seconds);neutralTime=Math.max(0,neutralTime-seconds);
  rows.push({disconnected,step,top,corner,k,dir:Math.sign(turn||guide.curve),wide:effectiveWidth>5.3&&!alley,alley,ice,pad,supply,express,
   fight:contest.intent!=='pace'&&Math.abs(d/Math.max(12,b.speed)-contest.eta)<.85});
 }
 for(let i=rows.length-2;i>=0;i--){const n=rows[i+1];rows[i].corner=Math.min(rows[i].corner,Math.sqrt(n.corner*n.corner+2*(n.ice?14:22)*step));}
 return rows;
}
function planLegend(a,m,line){
 const ai=a.ai,b=a.b,contest=readContest(a,m),road=raceHorizon(a,m,line,contest);
 const remaining=a.r.length-a.lapDistance;
 const finish=a.goalLaps===a.laps+1&&a.line===MAIN_LINE&&remaining>0&&remaining<road[0].step*road.length;
 if(finish){
  const step=road[0].step;
  road.length=Math.max(1,Math.ceil(remaining/step));
  road.at(-1).step=remaining-step*(road.length-1);
 }
 const legend=ai.level==='legend',score=m.rule.id==='drift',mass=.66+.34*a.model.mass,power=a.model.power/mass;
 // Keep distinct grip, slide and boost alternatives alive through an apex.
 let beam=[{v:b.speed,e:a.energy,bank:a.bank,slide:b.slide>.5,boost:!!a.nitroOn,mini:a.miniTimer,jet:a.turbo,
  express:Math.max(0,a.expressUntil-a.seaTime),cost:0,first:0,second:0,dir:Math.sign(b.slip)}];
 for(const [i,q] of road.entries()){
  const best=[];
  for(const p of beam)for(let code=0;code<4;code++){
   const cmd=raceCommands[code],drift=cmd.drift,nitro=cmd.boost,free=p.jet>.04,dt=clamp(q.step/Math.max(8,p.v),.19,.78);
   const linked=q.wide&&q.k<.006&&(p.e<.56||score);
   const cruise=!score&&!linked&&q.k<.0055&&(p.bank<.018||p.bank>=.065);
   if(drift&&(q.alley||p.v<13||cruise))continue;
   if(nitro&&(p.e<(p.boost?.055:nitroIgnition)||free||p.mini>.16))continue;
   const slipAngle=drift?Math.min(.86,q.k*p.v/(q.ice?1.04:2.18)+(linked?(legend?.32:.22):0)):0;
   const slip=sat(slipAngle/.48);
   // Estimate the next linked release using the active chain. A nitro
   // ignition still banks the slide but precludes the free mini boost.
   const released=p.slide&&!drift,reward=released&&p.bank>=driftReady?p.bank:0;
   const link=Math.min(2,a.chain);
   const mini=Math.max(p.mini,reward&&!nitro?.44+.22*link+.26*sat((reward-driftReady)/.24):0);
   const thrust=free||nitro?1:mini>0?.69+.12*link:0,cap=q.top*(1+.69*thrust)*(p.express>0?1.19:1);
   const limit=Math.min(cap,q.corner*(drift?1.11:1)),fast=p.v>limit;
   const rate=fast?(p.v>q.corner+2?22:5.1+Math.max(0,p.v-cap)*.52):power*(thrust?(19+(nitro&&!p.boost?7:0))*(1-.28*q.disconnected):10*(1-q.disconnected));
   const lateralDrag=p.v*Math.sin(slipAngle)*.14;
   const v=Math.max(0,p.v+clamp(limit-p.v,-rate*dt,rate*dt)-lateralDrag*dt);
   const duration=2*q.step/Math.max(8,v+p.v);
   const bank=drift?Math.min(.58,p.bank+dt*.59*slip*(p.slide?1:.70)):0;
   const reserve=clamp(p.e+(reward?reward+.035+.045*link:0)+q.supply+(nitro?-dt*.32-(p.boost?0:.035):free?0:dt*nitroRefill),0,1);
   const reversing=p.slide&&drift&&q.k>.005&&q.dir*p.dir<0;
   let cost=p.cost+duration+dt*(drift?(linked?.042:.014)+.045*slip*slip:0)+(reversing?.065:0)+dt*(drift&&q.fight?.055:0);
   if(score)cost-=dt*slip*.37;
   if(q.fight&&nitro&&!fast)cost-=dt*(contest.intent==='pass'?.17:.12);
   if(nitro&&p.e<.12)cost+=.065;
   const chargeWorth=finish?.12*(1-i/road.length):ai.urgent?.38:q.supply?.42:legend?1.16:1.12;
   const charge=reserve+Math.min(1-reserve,Math.min(.23,bank)*.78);
   const reserveValue=Math.min(charge,.36)+.60*clamp(charge-.36,0,.37)+.22*Math.max(0,charge-.73);
   const value=cost-reserveValue*chargeWorth-v*.026-Math.min(.7,mini)*.15;
   const next={v,e:reserve,bank,slide:drift,boost:nitro,mini:Math.max(0,mini-dt),jet:Math.max(q.pad,p.jet-dt),
    express:q.express?q.pad:Math.max(0,p.express-dt),cost,first:i===0?code:p.first,second:i===1?code:p.second,dir:q.k>.004?q.dir:p.dir,value};
   const duplicate=best.findIndex(x=>x.slide===drift&&x.boost===nitro&&Math.abs(x.e-reserve)<.09&&Math.abs(x.v-v)<2.4);
   if(duplicate<0)best.push(next);else if(value<best[duplicate].value)best[duplicate]=next;
  }
  best.sort((x,y)=>x.value-y.value);beam=best.slice(0,5);
 }
 const best=beam[0];
 const plan={...raceCommands[best.first],nextDrift:raceCommands[best.second].drift,contest,line,item:a.item,
  hazards:m.fields.length+m.clouds.length,at:m.time,until:m.time+.30,exit:road.slice(1,4).every(q=>q.corner>b.speed-2)};
 ai.racePlan=plan;return plan;
}
