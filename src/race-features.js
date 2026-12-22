// Elevated lane on Pine Ridge. The road below the gap stays driveable.
const flyway=ROUTES.find(r=>r.flyway).flyway;
function flywayProfile(s){
 const f=flyway;
 if(s<f.start||s>f.end||s>f.lip&&s<f.landing)return null;
 if(s<=f.lip)return {h:f.rise*(s-f.start)/(f.lip-f.start),grade:f.rise/(f.lip-f.start)};
 const u=sat((s-f.descent)/(f.end-f.descent));
 return {h:f.deck*(1-smooth01(u)),grade:-f.deck*6*u*(1-u)/(f.end-f.descent)};
}
function rideFlyway(a,n){
 const b=a.b,f=flyway;
 if(n.line!==MAIN_LINE||Math.abs(n.side-n.w*f.lane)>f.half+.12||n.s<f.start-1||n.s>f.end+.5){b.highLane=0;return;}
 const speed=b.vx*n.fx+b.vz*n.fz;
 if(b.highLane===1&&n.s>f.lip&&n.s<f.landing&&speed>2){
  const up=a.r.revision>=8?clamp((speed-44)*.24,0,1.7):0;
  const lift=a.boosting?Math.min(9.85,speed*.18+2.6)+up:speed*.122+.3;
  b.flight=true;b.vy=speed*n.grade+lift;b.pitchRate+=.16;b.highLane=0;
 }
 const profile=flywayProfile(n.s);if(!profile)return;
 const level=b.floor+profile.h,entry=n.s<=f.lip;
 const contact=entry?(b.highLane===1||profile.h<.45&&b.y>=level-.12):
  (b.highLane===2||b.flight&&b.y>=level+.30&&b.vy<=speed*(n.grade+profile.grade)+1.1||profile.h<.34&&Math.abs(b.y-level-.4)<.48);
 if(!contact)return;
 b.floor=level;b.floorX+=profile.grade*n.fx;b.floorZ+=profile.grade*n.fz;b.surface='asphalt';
 if(!b.flight||b.y<=level+.44)b.highLane=entry?1:2;
}
const caveRuns=ROUTES.map(r=>r.caves);
function caveContact(a,n,r=a.r){
 const b=a.b;
 if(n.line!==MAIN_LINE||Math.abs(n.side)<.64*n.w&&(!b.flight||b.y<n.h+4))return;
 const cave=(r.caves||r.tunnels).find(([start,end])=>n.s>start&&n.s<end);if(!cave)return;
 const [start,end]=cave,rows=tunnelRows(r,start,end),u=(n.s-start)/(end-start)*(rows.length-1);
 const i=Math.min(rows.length-2,Math.floor(u)),mix=u-i,at=(j,key)=>lerp(rows[i][j][key],rows[i+1][j][key],mix);
 const [low,high]=chassisBounds(a);if(low>at(4,'y')+.35||high<n.h-1)return;
 const sign=Math.sign(n.side),angle=b.yaw-n.yaw;
 if(sign){
  const width=Math.abs(Math.cos(angle))*a.model.halfWidth+Math.abs(Math.sin(angle))*a.model.nose;
  const probe=b.y+.35;
  for(let k=sign>0?8:0;k!==4;k-=sign){
   const height=at(k,'y'),next=at(k-sign,'y');if(probe<height||probe>next)continue;
   const wall=lerp(at(k,'d'),at(k-sign,'d'),(probe-height)/(next-height||1));
   const depth=sign*(n.side-wall)+width;
   if(depth<=0||depth>width+.6)break;
   const nx=n.fz*sign,nz=-n.fx*sign,x=b.x-nx*width,z=b.z-nz*width;
   const hit=roadImpact(a,{x,z,nx,nz,y:probe},'house');
   b.x+=nx*depth;b.z+=nz*depth;n.side-=sign*depth;n.dist=Math.abs(n.side);
   b.speed=Math.hypot(b.vx,b.vz);
   if(hit.normal&&!hit.scrape){const dv=hit.normal/a.model.mass;rollImpact(a,x,probe,z,nx*dv,0,nz*dv);contactFeedback(a,x,z,nx,nz,dv,probe);}
   break;
  }
 }
 if(!b.flight||b.vy<=0)return;
 for(let j=0;j<8;j++){
  const left=at(j,'d'),right=at(j+1,'d');if(n.side<left||n.side>right)continue;
  const ceiling=lerp(at(j,'y'),at(j+1,'y'),(n.side-left)/(right-left||1));
  if(high>ceiling&&low<ceiling&&b.y<ceiling){b.y-=high-ceiling;b.vy=-b.vy*.28;}
  break;
 }
}
function deployField(m,a,kind){
 const b=a.b,trap=kind==='snare',fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw),x=b.x-(trap?4.6:0)*fx,z=b.z-(trap?4.6:0)*fz;
 if(trap)m.fields=m.fields.filter(f=>f.kind!==kind||f.owner!==a.slot);
 const wet=trap?b.floor<-.18:b.land<.5,gx=wet?0:b.floorX,gz=wet?0:b.floorZ;
 m.fields.push({kind,x,z,y:trap&&!wet?b.floor+.32+(x-b.x)*gx+(z-b.z)*gz:b.y,wet,gx,gz,owner:a.slot,born:m.time,struck:0});
}
function struckDriver(field,slot){
 const word=slot<32?field.struck:field.hitsAbove32?.[(slot>>5)-1];
 return !!(word&(1<<(slot&31)));
}
function updateFields(m,dt=STEP){
 for(let i=m.fields.length-1;i>=0;i--){
  const f=m.fields[i];
  if(forwardItems[f.kind]){if(advanceAttack(m,f,dt))m.fields.splice(i,1);continue;}
  const age=m.time-f.born,trap=f.kind==='snare',radius=trap?4.3:.7+age*37;
  if(age>(trap?7.5:.53)){m.fields.splice(i,1);continue;}
  if(trap&&age<.42)continue;
  if(f.wet)f.y=waterHeight(f.x,f.z,m.racers[0].seaTime,m.r.id)+.16;
  for(const a of m.racers){
   if(a.slot===f.owner||a.done||struckDriver(f,a.slot)||a.seaTime<a.respawnUntil)continue;
   const b=a.b,dx=b.x-f.x,dz=b.z-f.z,dist=Math.hypot(dx,dz);
   if(dist>radius||!trap&&dist<radius-3.2||Math.abs(b.y-f.y-dx*f.gx-dz*f.gz)>2.8)continue;
   if(a.slot<32)f.struck|=1<<a.slot;
   else{const words=f.hitsAbove32??=[];words[(a.slot>>5)-1]|=1<<(a.slot&31);}
   if(a.shield>0)shieldImpact(a,f.x,f.z,true);
   else if(trap){
    const drag=1.24;b.vx*=.76;b.vz*=.76;b.speed=Math.hypot(b.vx,b.vz);
    a.dragUntil=Math.max(a.dragUntil,a.seaTime+drag);itemEffect(m,a,f.kind,drag);
    contactFeedback(a,b.x,b.z,Math.cos(b.yaw),Math.sin(b.yaw),4.8);
   }
   else{const strength=(10.4-.20*dist)/Math.sqrt(a.model.mass),nx=dist>.01?dx/dist:Math.cos(b.yaw),nz=dist>.01?dz/dist:Math.sin(b.yaw);
    itemEffect(m,a,f.kind,.39);
    b.vx=b.vx*.86+nx*strength;b.vz=b.vz*.86+nz*strength;b.speed=Math.hypot(b.vx,b.vz);b.omega+=clamp(nx*Math.cos(b.yaw)+nz*Math.sin(b.yaw),-1,1)*.44;contactFeedback(a,b.x,b.z,nx,nz,strength);}
   if(trap){m.fields.splice(i,1);break;}
  }
 }
}
function bumperRebound(m,attacker,target,nx,nz,x,z,closing){
 const a=attacker.b,forward=-(Math.sin(a.yaw)*nx-Math.cos(a.yaw)*nz);
 if(!attacker.boosting||forward<.28||closing<2.8||a.speed<15||m.time<target.bumpUntil)return 0;
 target.bumpUntil=m.time+.82;
 if(target.shield>0){shieldImpact(target,x,z,true);return 0;}
 return .43;
}
function forkStrategy(b){
 if(b.option)return b.option==='outside'?'express':b.option==='ridge'?'supply':'cut';
 if(b.lift||b.id==='terrace'&&b.via)return 'express';
 if(b.length<b.end-b.start)return 'cut';
 return b.id==='terrace'?'supply':'express';
}
function forkBenefit(b){
 if(b.option)return {outside:'外线加速',ridge:'高线补能',flow:'水流助推',street:'街巷窄道',inside:'内线连弯'}[b.option];
 const role=forkStrategy(b);
 return role==='cut'?'抄近 '+Math.round(b.end-b.start-b.length)+' m':role==='express'?'连续加速':'氮气补给';
}
function quarryPoint(r,s,d,h=0){
 const q=r.at(s),x=q.x-q.fz*d,z=q.z+q.fx*d;return [x,ridgeSurface(x,z).h+h,z];
}
