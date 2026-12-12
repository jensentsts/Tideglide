// Bank a short slide before the next acceleration opportunity. The ordinary drive model
// decides the charge actually earned from slip, contact and speed, including misses.
function manageDrift(a,m,q,guide,plan,err,follow,precision,lineUp,tuning){
 const ai=a.ai,b=a.b,cmd=ai.input,now=m.time,score=m.rule.id==='drift';
 const angle=Math.abs(err),side=a.local?.side??0,grip=b.surface==='ice',sideSpeed=b.vz*q.fx-b.vx*q.fz;
 const contested=ai.senses.contest,passing=now<(ai.passUntil??0)||contested.intent==='pass'&&contested.eta<.62;
 const nearEdge=Math.abs(side+sideSpeed*.34)>q.w-2.4*a.model.width;
 const hazard=ai.obstacleAhead||contested.shield||a.flash>.30||a.fog>.37||ai.queued||m.time<(ai.escapeUntil??0);
 const clear=b.driveBlend===b.driveTarget&&!precision&&!lineUp&&!nearEdge&&!passing&&!hazard&&!b.flight&&!b.reverse&&b.contact>.78&&
  q.w>=7.2&&q.kind!=='alley'&&a.line===q.line&&!cmd.brake&&follow>b.speed+1.1;
 const run=ai.chargeRun;
 if(ai.swing&&!run){
  const abort=ai.level!=='legend'||ai.obstacleAhead||nearEdge||passing||b.flight||lineUp||a.offTime>.04||precision;
  if(!clear&&abort){ai.swing=0;cmd.drift=false;}return;
 }
 if(run){
  const room=q.w-run.side*(side+sideSpeed*.36);
  if(!clear||room<2.55*a.model.width||Math.abs(b.slip)>(grip?.69:.83)||
     a.bank>=run.goal||now>=run.end||angle>.70||m.deadline-now<.42){
   cmd.drift=false;cmd.boost=false;ai.chargeRun=null;
   ai.release=now+.10;ai.nextCharge=now+tuning.pause;
   if(a.bank>=.065)ai.chargeExit=now+1.7;
   return;
  }
  cmd.drift=true;cmd.boost=ai.ace&&cmd.boost&&a.energy>.22;
  cmd.steer=clamp(cmd.steer+run.side*tuning.carve*(grip?.78:1),-1,1);
  return;
 }
 const cap=lerp(a.model.water,a.model.land,b.land);
 if(now<(ai.chargeExit??0)&&clear&&angle<.40&&plan.exit>b.speed-1&&a.miniTimer<.055&&a.turbo<.05&&a.energy>.14&&b.speed<cap*1.48){
  cmd.boost=true;cmd.drift=false;return;
 }
 // A change of curvature is a release point for linked left-right bends.
 if(ai.level!=='legend'&&cmd.drift&&a.bank>=.068&&guide.curve*plan.apex<0&&Math.abs(guide.curve)<.007&&b.slide>.6){
  cmd.drift=false;cmd.boost=false;ai.release=now+.11;ai.chargeExit=now+1.6;return;
 }
 if(ai.ace&&(cmd.drift||b.land>.46&&(a.energy>.31||cmd.boost||b.speed<cap*.96))||ai.level==='legend'&&b.land<.46)return;
 if(!clear||b.speed<18||angle>.41||Math.abs(guide.curve)>.008||a.miniTimer>.10||now<(ai.nextCharge??0)||
    (!score&&(ai.urgent||a.energy>=tuning.charge))||m.deadline-now<1.25)return;
 // Read the exit, including an approaching pinch or a junction where the car needs its grip.
 const distance=clamp(b.speed*.94,22,48),exit=lookAhead(a.r,a.progress,distance,q.line);
 if(exit.line!==a.line||exit.w<6.9||exit.kind==='alley'||plan.exit<b.speed*.82||Math.abs(wrap(exit.yaw-q.yaw))>.48)return;
 const edgeMargin=q.w-2.6*a.model.width,predicted=side+sideSpeed*.23;
 let direction=Math.abs(predicted)>q.w*.23?-Math.sign(predicted):Math.abs(guide.curve)>.0026?Math.sign(guide.curve):-(ai.lastCarve||1);
 if(direction*predicted>edgeMargin-3.8)direction=-direction;
 const room=edgeMargin-direction*predicted;
 if(room<3.4||b.speed>cap*1.55)return;
 const goal=Math.min(tuning.bank+(score?.035:0),1-a.energy);
 ai.chargeRun={side:direction,goal:Math.max(.068,goal),end:now+(grip?.76:1.02)};
 ai.lastCarve=direction;cmd.drift=true;cmd.boost=ai.ace&&cmd.boost&&a.energy>.22;
 cmd.steer=clamp(cmd.steer+direction*tuning.carve*(grip?.78:1),-1,1);
}
