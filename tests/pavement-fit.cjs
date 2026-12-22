const assert=require('node:assert/strict');
const {manifest,read,catalog}=require('../server/assets.cjs');
const e=new Function('TideData',manifest.engine.map(read).join('\n')+`
 return {courses,makeMeet,FORMATS,pavementChunks,surfaceAt,drivingWidth,townKerb,townPavingHeight,
  roadVerge,vergeFoot,terrainHeight,hillsideFace,shoreMinimum,shoreSection,shoreHeight,embankmentWidth,iceDrop,iceVerge};
`)(catalog());
let probes=0;
for(const r of e.courses){
 e.makeMeet(r,0,{...e.FORMATS[2],grid:1});
 for(const road of e.pavementChunks(r)){
  if(road.junction||road.gap||['bridge','dock','creek'].includes(road.kind))continue;
  const shelf=r.topology.lines.get(road.line)?.lift;
  for(let s=road.start;s<road.end;s+=1.25){
   const q=r.at(s,road.line),w=e.drivingWidth(q);
   for(const side of [-1,1]){
    const x=q.x-q.fz*w*side,z=q.z+q.fx*w*side,h=e.surfaceAt(r,q,x,z);
    if(shelf){
     assert.ok(e.iceDrop/e.iceVerge<=.34);
     continue;
    }
    if(!r.district&&!r.landOnly){
     if(r.coastal&&!road.line){
      const bank=e.shoreSection(r,q,side);
      if(bank.breadth>=e.shoreMinimum)assert.ok(Math.abs(e.shoreHeight(bank,0)-h)<1e-5);
     }else assert.ok(e.embankmentWidth(q)>2.6);
     probes++;continue;
    }
    const kerb=r.district?e.townKerb(r,q,side,w,[x,h,z]):null;
    if(kerb&&!kerb.width)continue;
    const toe=kerb?null:e.vergeFoot(r,q,side,w);
    const reach=kerb?kerb.run+kerb.width:e.roadVerge(r).reach;
    for(const u of [.2,.4,.6,.8,1]){
     const t=reach*u,a=x-q.fz*t*side,b=z+q.fx*t*side;
     const ground=kerb?e.townPavingHeight(r,a,b,e.terrainHeight(r,a,b)):e.hillsideFace(r,a,b);
     let deck;
     if(kerb){
      const top=h+q.bank*side*kerb.width+kerb.rise;
      deck=t<=kerb.width?h+q.bank*side*t+kerb.rise*Math.min(1,t/kerb.bevel):
       top+(kerb.outer-top)*(t-kerb.width)/kerb.run;
     }else deck=h+(toe[1]-h)*u;
     assert.ok(ground<=deck+.015,r.name+' '+q.line+' '+s+' side '+side+' exposed by '+(ground-deck));
     probes++;
    }
   }
  }
 }
}
console.log(probes+' verge and shoreline samples aligned with supporting ground.');
