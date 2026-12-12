// Hull stations are in model metres. The central body and both watertight sponsons
// use the same stations for rendering and displacement.
function hullProfile(id){
 if(id===0)return {vee:true,offset:1.25,
  centre:[[-3.35,.045,.30,.36],[-2.10,.55,.03,.58],[-.9,.90,-.04,.71],[.28,1.13,-.04,.74],[1.54,1.08,.01,.65],[2.36,.79,.09,.55]],
  float:[[-2.61,.04,.26,.31],[-1.65,.18,.035,.39],[-.57,.28,-.05,.45],[1.43,.28,-.025,.42],[1.88,.16,.03,.32]]};
 const truck=id===3,cat=id===2,dart=id===4,height=truck?1.12:id===1?.88:dart?.58:.67,w=cat?.77:dart?.68:1;
 return {vee:false,offset:cat?1.32:dart?.98:1.06,
  centre:[[-3.04,(dart?.17:truck?.87:id===1?.67:.49)*w,.16,height*.71],[-1.65,1.04*w,.04,height],[-.45,1.18*w,0,height+.04],[1.46,1.21*w,.02,height],[2.34,.96*w,.13,height*.85]],
  float:cat||dart?[[-3.2,.035,.18,.29],[-1.65,.26,-.04,.48],[.5,.28,-.07,.48],[2.02,.23,.01,.4]]:
    [[-2.60,.1,.04,.33],[-1.5,.24,-.1,.47],[1.6,.25,-.09,.46],[2.12,.13,.02,.37]]};
}
const hullProfiles=VEHICLES.map((_,i)=>hullProfile(i));
function stationShape(rows,z){
 const i=rows.findIndex(p=>p[0]>=z);
 if(i<1)return null;
 const p=rows[i-1],q=rows[i],u=(z-p[0])/(q[0]-p[0]);
 return [lerp(p[1],q[1],u),lerp(p[2],q[2],u),lerp(p[3],q[3],u)];
}
function sectionWidth(section,y,vee){
 if(!section)return 0;
 const [w,bottom,top]=section;if(y<bottom||y>=top)return 0;
 const h=top-bottom,v=(y-bottom)/h,a=vee?.24:Math.min(.47,.15/h),b=vee?.69:Math.max(a+.01,1-.09/h);
 if(v<a)return w*lerp(vee?0:.68,vee?.83:1,v/a);
 if(v<b)return w*lerp(vee?.83:1,vee?1:.94,(v-a)/(b-a));
 return w*lerp(vee?1:.94,vee?.66:.61,(v-b)/(1-b));
}
const waterDensity=1000,referenceMassKg=1400;
const hydrostatics=hullProfiles.map((h,id)=>{
 const model=VEHICLES[id],sections=[],dz=.06,dy=.009,base=-.11;
 for(let z=-3.36+dz/2;z<2.38;z+=dz)sections.push([stationShape(h.centre,z),stationShape(h.float,z)]);
 let volume=0;const slices=[0];
 for(let j=1;j<=150;j++){
  const y=base+(j-.5)*dy;let area=0;
  for(const [c,p] of sections){
   const main=sectionWidth(c,y,h.vee),float=sectionWidth(p,y,h.vee);
   const union=main+2*float-clamp(main-(h.offset-float),0,2*float);
   area+=2*union*model.width*model.length*dz;
  }
  volume+=area*dy;slices.push(volume);
 }
 const restVolume=referenceMassKg*model.mass/waterDensity,drafts=[];
 for(let i=0;i<=20;i++){
  const required=restVolume*(1-.38*i/20),j=slices.findIndex(v=>v>=required);
  if(j<1)throw Error('Hull displacement exceeds sealed volume');
  drafts.push(base+dy*(j-1+(required-slices[j-1])/(slices[j]-slices[j-1])));
 }
 return {restVolume,drafts};
});
function waterline(id=0,speed=0){
 const samples=hydrostatics[id].drafts,u=smooth01(speed/34)*20,i=Math.min(19,Math.floor(u));
 return lerp(samples[i],samples[i+1],u-i);
}
