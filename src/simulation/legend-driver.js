function legendControls(a,m,q,guide,plan,err,following,precision,lineUp,blind){
 const ai=a.ai,b=a.b,time=m.time;
 const score=m.rule.id==='drift',k=guide.curve,turn=Math.abs(k),heading=Math.abs(err);
 const limit=Math.min(plan.limit,following),excess=b.speed-limit;
 const brake=b.speed<7?0:precision&&heading>.92?.45:heading>(a.r.district?.99:1.2)?.47:excess>3.2?clamp((excess-1)/13,0,.88):0;
 const grip=b.surface==='ice',safe=!precision&&!brake&&!b.flight&&blind<.53;
 const pos=a.local?.side??0,cap=lerp(a.model.water,a.model.land,b.land);
 const finish=ai.urgent;
 let drift=!!ai.input.drift;
 const planDrift=ai.racePlan.drift;
 if(drift){
  if(!safe||heading>1.01||(!planDrift||!ai.racePlan.nextDrift&&turn<.006)&&a.bank>=.065||a.bank>(score?.17:.085)||Math.abs(b.slip)>.93||
     ai.swing&&((time>ai.endSwing)||(pos*ai.swing>q.w-4.3)||ai.swing*b.slip<-.15&&time>ai.endSwing-.25)){
   drift=false;ai.swing=0;ai.release=time+.07;
  }
 }else if((planDrift||turn>(ai.level==='legend'?.009:.012))&&safe&&b.speed>14&&time>=(ai.release??0)&&a.miniTimer<.07&&heading<.74){
  if(turn>.0048||Math.abs(err)>.38||q.w<6){
   drift=true;ai.swing=0;
  }else if(q.w>6&&(turn>.002||b.land<.5||q.w>9.8||score)&&!lineUp&&!ai.obstacleAhead&&time>=(ai.passUntil??0)&&!ai.senses.contest.shield&&(score||a.energy<.83)){
   drift=true;
   ai.swing=Math.abs(pos)>q.w*.32?-Math.sign(pos):Math.abs(k)>.002?Math.sign(k):-(ai.prevSwing||1);
   ai.prevSwing=ai.swing;ai.endSwing=time+.80;
  }
 }
 if(drift&&!ai.swing&&turn<.0028&&(a.bank>=.065||a.bank<.018))drift=false;
 const clearAlley=q.kind==='alley'&&a.local?.kind==='alley'&&Math.abs(pos)<q.w-1.55*a.model.width&&
  turn<.009&&heading<.17&&ai.racePlan.exit&&following>b.speed+2.5&&!brake&&!b.flight&&blind<.40;
 const can=(safe||clearAlley)&&heading<.78&&limit>b.speed-1.2&&a.turbo<.05&&a.miniTimer<.08;
 const request=ai.racePlan.boost||finish&&a.energy>.12||ai.racePlan.exit&&heading<.33&&b.speed<cap*(b.land>.55?1.30:1.40)&&a.energy>.17;
 if(request&&can&&!ai.input.boost)ai.pulseEnd=time+.40;
 const boost=!brake&&blind<.53&&a.energy>=(a.nitroOn?.01:nitroIgnition)&&(lineUp&&a.progress<flyway.landing||can&&
  (request||time<(ai.pulseEnd??0))&&!(a.bank>=.065&&!drift)&&b.speed<cap*1.52);
 const steer=err*2.72+b.slip*(grip?.85:.55)+clamp(k*b.speed*.36,-.48,.48)-b.omega*.15+
   (drift?(ai.swing||0)*.61:0);
 return {gas:brake>.19?.35:1-blind*.14,steer:clamp(steer+Math.sin(time*3+a.slot)*blind*.35,-1,1),brake,drift,boost,sensitivity:1.16};
}

function tacticalItem(a,t,straight,boost,exit){
 if(forwardItems[a.item])return t.frontShot;
 if(a.item==='shield')return a.shield<.2&&(t.shield||a.flash>.04||a.fog>.04);
 if(a.item==='turbo')return a.turbo<.12&&a.miniTimer<.16&&a.b.speed>6&&
  (straight&&exit||t.intent==='pass'&&t.eta<1.5&&boost);
 if(a.item==='pulse')return t.pulse;
 if(a.item==='flash')return t.flash;
 if(a.item==='smoke')return t.smoke;
 return a.item==='snare'&&t.trap;
}
