function aimFilmFlight(w,from){
 const a=w.reader.m.racers[w.focus],b=a.b;
 if(!from||from.cockpit)from=driverFilmCamera(a,root.clientWidth,root.clientHeight,'chase',{},0);
 w.flight={eye:[...from.eye],yaw:Math.atan2(from.f[0],-from.f[2]),pitch:Math.asin(clamp(from.f[1],-.985,.985)),
  velocity:[0,0,0],keys:new Set(),pointers:new Map(),stick:[0,0],dolly:0,pad:null};
 w.dirty=true;
}
function resetFilmFlight(){
 const w=filmWatch;if(!w)return;const a=w.reader.m.racers[w.focus],b=a.b,fx=Math.sin(b.yaw),fz=-Math.cos(b.yaw);
 const pivot=[b.x,b.y+1.3,b.z],goal=[b.x-fx*14-fz*6,b.y+7,b.z-fz*14+fx*6];
 const hit=cameraIndex(a.r.world)?.sweep(pivot,goal,.38).t??1,eye=add(pivot,mul(sub(goal,pivot),hit===1?1:Math.max(0,hit-.012)));
 aimFilmFlight(w,cameraView(eye,pivot,61,1,1));return w.flight;
}
function freeFilmCamera(w,width,height,seconds){
 const flight=w.flight||resetFilmFlight(),course=w.reader.m.r,dt=Math.min(seconds,.075),keys=flight.keys;
 const held=(plus,minus)=>Number(keys.has(plus))-Number(keys.has(minus));
 const pad=flight.pad;
 if(pad){flight.yaw=wrap(flight.yaw+pad.lookX*2.1*dt);flight.pitch=clamp(flight.pitch-pad.lookY*1.75*dt,-1.48,1.45);}
 const forward=held('KeyW','KeyS')-flight.stick[1]-(pad?.y||0),right=held('KeyD','KeyA')+flight.stick[0]+(pad?.x||0),up=held('KeyE','KeyQ')+(pad?.lift||0);
 const fx=Math.sin(flight.yaw),fz=-Math.cos(flight.yaw),cos=Math.cos(flight.pitch),dir=[fx*cos,Math.sin(flight.pitch),fz*cos];
 const lift=Math.max(0,flight.eye[1]-topAltitude(course)),speed=(18+Math.min(140,lift*.54))*(keys.has('ShiftLeft')||keys.has('ShiftRight')?3:1);
 const scale=speed/Math.max(1,Math.hypot(forward,right,up)),wish=[(fx*forward-fz*right)*scale,up*scale,(fz*forward+fx*right)*scale];
 const decay=ease(12,dt),zoom=flight.dolly*ease(16,dt);flight.dolly-=zoom;
 for(let i=0;i<3;i++)flight.velocity[i]=lerp(flight.velocity[i],wish[i],decay);
 const [x0,z0,x1,z1]=course.bounds,goal=flight.eye.map((x,i)=>x+flight.velocity[i]*dt+dir[i]*zoom);
 goal[0]=clamp(goal[0],x0-260,x1+260);goal[2]=clamp(goal[2],z0-260,z1+260);
 const water=course.landOnly?-140:waterHeight(goal[0],goal[2],w.reader.tape.epoch+w.reader.start+w.time,course.id)+.50;
 goal[1]=clamp(goal[1],water,Math.max(880,topAltitude(course)+340));
 flight.eye=cameraSlide(cameraIndex(course.world),flight.eye,goal,.37);
 const cam=cameraView(flight.eye,add(flight.eye,dir),61,width,height);
 cam.airDensity=lerp(1,.18,smooth01((flight.eye[1]-topAltitude(course)-16)/180));cam.remote=true;
 return cam;
}
function flightMoving(flight){
 return flight&&(flight.pad||flight.keys.size>0||flight.stick.some(x=>Math.abs(x)>.01)||Math.abs(flight.dolly)>.015||dot3(flight.velocity,flight.velocity)>.014);
}
function stopFilmFlight(){
 const f=filmWatch?.flight;if(!f)return;f.keys.clear();f.velocity=[0,0,0];f.stick=[0,0];f.pointers.clear();f.dolly=0;f.pad=null;
 filmScreen.querySelector('.flightPad')?.style.removeProperty('--pad-x');filmScreen.querySelector('.flightPad')?.style.removeProperty('--pad-y');
}
const flightKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight']);
function sampleFlightPad(p){
 const f=filmWatch?.flight;if(!f||filmWatch.view!=='free')return;
 if(!p){f.pad=null;return;}
 const axis=i=>{const value=p.axes[i]||0;return Math.sign(value)*sat((Math.abs(value)-.15)/.85);};
 const x=axis(0),y=axis(1),lookX=axis(2),lookY=axis(3),lift=(p.buttons[7]?.value||0)-(p.buttons[6]?.value||0);
 f.pad=x||y||lookX||lookY||Math.abs(lift)>.05?{x,y,lookX,lookY,lift}:null;
}
function installFlightControls(layer,pad){
 const flight=()=>mode==='replay'&&filmWatch?.view==='free'?filmWatch.flight:null;
 const stick=e=>{const f=flight();if(!f)return;const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.38),y=(e.clientY-r.top-r.height/2)/(r.height*.38),n=Math.max(1,Math.hypot(x,y));f.stick=[x/n,y/n];pad.style.setProperty('--pad-x',15*x/n+'px');pad.style.setProperty('--pad-y',15*y/n+'px');};
 layer.addEventListener('pointerdown',e=>{
  const f=flight();if(!f||e.button!==0&&e.button!==2)return;e.preventDefault();focusGame();
  const button=e.target.closest('[data-flight-key]'),role=button?button.dataset.flightKey:pad.contains(e.target)?'stick':'look';
  layer.setPointerCapture(e.pointerId);f.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,role});if(role==='stick')stick(e);else if(flightKeys.has(role))f.keys.add(role);
 });
 layer.addEventListener('pointermove',e=>{
  const f=flight(),p=f?.pointers.get(e.pointerId);if(!p)return;
  if(p.role==='stick'){stick(e);return;}if(p.role!=='look')return;
  const second=[...f.pointers.values()].find(q=>q!==p&&q.role==='look');
  if(second){
   const prev=Math.hypot(second.x-p.x,second.y-p.y),now=Math.hypot(second.x-e.clientX,second.y-e.clientY);f.dolly+=(now-prev)*.18;
  }else{f.yaw=wrap(f.yaw+(e.clientX-p.x)*.0045);f.pitch=clamp(f.pitch-(e.clientY-p.y)*.0045,-1.48,1.45);}
  p.x=e.clientX;p.y=e.clientY;filmWatch.dirty=true;
 });
 const end=e=>{const f=flight(),p=f?.pointers.get(e.pointerId);if(!p)return;f.pointers.delete(e.pointerId);
  if(p.role==='stick'){f.stick=[0,0];pad.style.removeProperty('--pad-x');pad.style.removeProperty('--pad-y');}
  if(flightKeys.has(p.role))f.keys.delete(p.role);
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])layer.addEventListener(event,end);
 layer.addEventListener('wheel',e=>{const f=flight();if(!f)return;e.preventDefault();const mult=e.deltaMode===1?16:e.deltaMode===2?300:1;
  f.dolly=clamp(f.dolly-e.deltaY*mult*(.065+.00065*Math.max(0,f.eye[1])),-100,100);filmWatch.dirty=true;},{passive:false});
 layer.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('keyup',e=>flight()?.keys.delete(e.code));window.addEventListener('blur',stopFilmFlight);
}
