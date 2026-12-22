// Tyre prints belong to a meeting, never to the transient water/spray trail.
// Every segment has four short vertices in a 64 m local frame. Keeping this
// format on the CPU and GPU avoids rebuilding past laps on every frame.
const markSpan=64,markWords=24,markScale=512;
const markGround={ice:1,snow:2,sand:3,grass:4,gravel:5,basalt:6};
function tireArchive(field=1){
 // A convoy can cover one racing line dozens of times in a few seconds.
 // Reduce each rival's contribution without fading any existing pass.
 return {tiles:new Map(),heads:[],time:0,next:0,count:0,rivalInk:Math.min(1,Math.sqrt(7/field))};
}
function markCell(x,y,z){return (x*8192+z)*8192+y;}
function markTile(store,p){
 const x=Math.floor(p.x/markSpan),y=Math.floor(p.y/markSpan),z=Math.floor(p.z/markSpan),key=markCell(x,y,z);
 let tile=store.tiles.get(key);
 if(!tile){
  tile={x:x*markSpan+32,y:y*markSpan+32,z:z*markSpan+32,used:0,
   data:new Int16Array(markWords*64),times:new Float64Array(64)};
  store.tiles.set(key,tile);
 }
 return tile;
}
// Repeated laps in large fields or donuts at a standstill eventually
// saturate a patch. Preserve the first layers and every distinct direction,
// instead of discarding the oldest marks when the car leaves the area.
function markSaturated(tile,a,b){
 if(tile.used<512)return false;
 const dx=b.x-a.x,dz=b.z-a.z;
 const sector=Math.abs(dx)>Math.abs(dz)*2?1:Math.abs(dz)>Math.abs(dx)*2?2:dx*dz>0?4:8;
 const bit=sector*(Math.max(a.ink,b.ink)>.56?16:1);
 const cx=Math.floor(b.x-tile.x+32),cz=Math.floor(b.z-tile.z+32);
 const band=Math.floor((b.y-tile.y)/4);
 tile.wear??=new Map();
 let cells=tile.wear.get(band);
 if(!cells){cells=new Uint8Array(64*64);tile.wear.set(band,cells);}
 const key=cx+cz*64;
 if(cells[key]&bit)return true;
 cells[key]|=bit;
 return false;
}
function writeFootprint(tile,i,p,kind,phase){
 const d=tile.data;
 for(let sign=-1;sign<=1;sign+=2){
  d[i++]=Math.round((p.x-tile.x+sign*p.dx)*markScale);
  d[i++]=Math.round((p.y-tile.y+sign*p.dy)*markScale);
  d[i++]=Math.round((p.z-tile.z+sign*p.dz)*markScale);
  d[i++]=sign;d[i++]=Math.round(phase*markScale);d[i++]=kind*2048+Math.round(p.ink*1792);
 }
}
function stampTire(store,a,b,kind,tip){
 const span=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 if(span<.05||span>13)return;
 const phase=a.phase||0;
 b.phase=(phase+span)%8;
 if(Math.max(a.ink,b.ink)<.045)return;
 const tile=tip||markTile(store,b);
 if(!tip&&markSaturated(tile,a,b))return;
 if(tile.used===tile.times.length){
  const more=new Int16Array(tile.data.length*2),times=new Float64Array(tile.used*2);
  more.set(tile.data);times.set(tile.times);tile.data=more;tile.times=times;
 }
 const i=tile.used*markWords;
 writeFootprint(tile,i,a,kind,phase);writeFootprint(tile,i+12,b,kind,phase+span);
 tile.times[tile.used++]=store.time;if(!tip)store.count++;
}
function tireContactLost(b){
 return b.flight||b.tumbling||b.surface==='water'||b.land*b.contact<.62||(b.driveBlend??b.land)<.66||
  Math.cos(b.roll)<.65||b.speed<1.9||!Number.isFinite(b.floor);
}
function tireSample(store,row,vehicle,slot,seaTime,jump,tip=null){
 const b=row.b,road=b.surface;
 if(row.done||tireContactLost(b)){
  if(!tip)store.heads[slot]=null;
  return;
 }
 const material=seaTime<row.powderUntil?'snow':seaTime<row.gravelUntil?'gravel':road;
 const kind=markGround[material]??(row.wetness>.17?7:0),wheels=wheelLayouts[vehicle],car=VEHICLES[vehicle];
 let head=store.heads[slot];
 if(!head){
  if(tip)return;
  head=store.heads[slot]={points:wheels.map(()=>({})),next:wheels.map(()=>({}))};
 }
 const delta=(tip?tip.time:store.time)-head.t,dist2=(head.x-b.x)**2+(head.z-b.z)**2;
 const link=!jump&&head.kind===kind&&head.relocations===row.relocations&&head.penalty===row.penalty&&
  delta>0&&delta<.35&&dist2<Math.min(11,1.1+delta*(Math.max(b.speed,head.speed)+7))**2&&Math.abs(head.floor-b.floor)<6;
 if(tip&&!link||!tip&&link&&dist2<.55**2&&delta<.16)return;
 const sn=Math.sin(b.yaw),cs=Math.cos(b.yaw),lateral=b.vx*cs+b.vz*sn;
 const load=sat(b.land*b.contact),wet=sat(row.wetness||0);
 const loose=kind>=2&&kind<=5,ice=kind===1;
 const roll=loose?.36:ice?.17:kind===6?.075:0;
 const speed=sat((b.speed-1.9)/12),brake=smooth01((b.brake-.15)/.79)*(.68+.32*sat(-b.forwardAccel/20));
 // Ground-relative lateral speed at each axle includes the yaw lever arm.
 // A held drift alone leaves no rubber. Brake lock, steering load and the
 // lighter inside tyres give each wheel a different strip in a corner.
 for(let i=0;i<wheels.length;i++){
  const wheel=wheels[i],front=wheel[1]<0,side=wheel[0]*car.width,along=-wheel[1]*car.length;
  const vx=cs*side+sn*along,vz=sn*side-cs*along;
  const slip=Math.abs(lateral+b.omega*along);
  const slide=smooth01((slip-.75)/(3.7+.125*b.speed));
  const pressure=clamp(1-Math.sign(side)*b.sideAccel*.008+(front?-1:1)*b.forwardAccel*.006,.5,1.35)*load;
  const drag=slide*(front?.62:.81)+b.slide*sat(slip/3)*(front?.08:.22);
  const ink=sat(pressure*speed*(roll+.42*wet+drag+.82*brake));
  const width=(.144+.071*ink+(loose?.037:0))*(front?.92:1);
  const p=head.next[i];
  p.x=b.x+vx;p.y=b.floor+b.floorX*vx+b.floorZ*vz+.042;p.z=b.z+vz;
  p.dx=cs*width;p.dz=sn*width;p.dy=p.dx*b.floorX+p.dz*b.floorZ;p.ink=slot?ink*store.rivalInk:ink;p.phase=i*.27;
  if(link)stampTire(store,head.points[i],p,kind,tip);
 }
 if(tip)return;
 const prev=head.points;head.points=head.next;head.next=prev;
 head.x=b.x;head.z=b.z;head.floor=b.floor;head.t=store.time;head.kind=kind;
 head.speed=b.speed;head.relocations=row.relocations;head.penalty=row.penalty;
}
function traceTires(m){
 const store=m.tireMarks??=tireArchive(m.racers.length);
 if(m.time+1e-8<store.next){
  // A brief hop over a kerb can start and end between distance samples.
  for(const a of m.racers)if(store.heads[a.slot]&&tireContactLost(a.b))store.heads[a.slot]=null;
  return;
 }
 const hz=m.racers.length>48?8:m.racers.length>18?12:15;
 store.next=(Math.floor((m.time+1e-8)*hz)+1)/hz;store.time=m.time;
 for(const a of m.racers)tireSample(store,a,a.vehicle,a.slot,a.seaTime,false);
}
// Reconstruct the tape once, progressively. Backward seeks only move the
// visibility cursor. Replay frames are pooled so keep no references to them.
function seekTireMarks(reader,index,t){
 const store=reader.m.tireMarks??=tireArchive(reader.m.racers.length);
 for(let j=(store.frame??-1)+1;j<=index;j++){
  const frame=reader.frame(j);store.time=frame.time;
  for(const a of reader.m.racers)tireSample(store,frame.rows[a.slot],a.vehicle,a.slot,
   reader.tape.epoch+reader.start+frame.time,filmJump(frame,a.slot));
  store.frame=j;
 }
 store.time=t;store.start=reader.start;
 if(index<store.frame){
  const view=store.rewind??=tireArchive(reader.m.racers.length);
  if(view.frame!==index){
   const frame=reader.frame(index);view.time=frame.time;view.frame=index;
   for(const a of reader.m.racers)tireSample(view,frame.rows[a.slot],a.vehicle,a.slot,
    reader.tape.epoch+reader.start+frame.time,true);
  }
 }else store.rewind=null;
}
function visibleTireCount(tile,time){
 let lo=0,hi=tile.used;
 if(tile.times[hi-1]<=time)return hi;
 while(lo<hi){const mid=(lo+hi)>>>1;if(tile.times[mid]<=time)lo=mid+1;else hi=mid;}
 return lo;
}
