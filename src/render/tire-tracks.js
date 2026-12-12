function tireTracks(mesh,a,t,lite,near){
 const samples=a.wake,wheels=wheelLayouts[a.vehicle],stride=near&&!lite?2:4;
 for(let i=stride;i<samples.length;i+=stride){
  const h=samples[i-stride],k=samples[i],age=t-k.t;
  if(age>2.12||k.speed<5||k.land<.70||h.land<.70||(k.tireGrip??k.grip)<.62||(h.tireGrip??h.grip)<.62||
     k.surface!==h.surface||k.t-h.t>.36||Math.hypot(k.x-h.x,k.z-h.z)>18)continue;
  const ice=k.surface==='ice',snow=k.surface==='snow',loose=snow||['sand','grass','gravel','basalt'].includes(k.surface);
  const wet=k.tire>.13,fast=sat((k.speed-18)/26),scrub=sat(Math.abs(k.slip)*1.10+Math.abs(k.sideAccel)/55+k.brake*.80);
  const ink=sat(scrub*.83+k.tire*.67+(loose?.48:ice?.34:.10)*fast);
  if(ink<.09)continue;
  const fade=smooth01(1-age/2.15),road=col(roadPaint[k.surface]??0x596772);
  const pigment=wet?col(0x344e57):ice?col(0xe2faf7):snow?col(0x92b9c2):loose?col(0x6a5646):col(0x202c31);
  const color=blend(road,pigment,Math.min(.94,(.18+ink*.88)*fade));
  for(const wheel of wheels){
   if((!near||lite)&&wheel[1]<0&&wheel[0]!==0)continue;
   const load=wheel[0]*k.sideAccel<0?1.2:.91,front=wheel[1]<0;
   const width=(.105+.115*ink+.04*k.brake)*a.model.width*load*(front?.85:1);
   mesh.quad(tirePoint(h,a.model,wheel,-width),tirePoint(k,a.model,wheel,-width),tirePoint(k,a.model,wheel,width),tirePoint(h,a.model,wheel,width),color);
   if(near&&!lite&&(ice||wet||snow)&&ink>.2){
    const edge=width*(Math.sign(wheel[0])||1),lip=ice?.033:.047;
    mesh.quad(tirePoint(h,a.model,wheel,edge,.054),tirePoint(k,a.model,wheel,edge,.054),tirePoint(k,a.model,wheel,edge+lip,.055),tirePoint(h,a.model,wheel,edge+lip,.055),blend(road,CHALK,.51*fade*ink));
   }
  }
 }
}
