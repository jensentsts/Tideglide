function tireView(g){
 const store=g.meet?.tireMarks;
 if(!store)return null;
 // Join the last recorded contact to the followed car at render cadence.
 // This one mutable patch is never appended to the permanent archive.
 const tip=store.tip??={data:new Int16Array(6*markWords),times:new Float64Array(6)};
 tip.used=0;tip.x=g.b.x;tip.y=g.b.floor;tip.z=g.b.z;tip.time=g.meet.time-(store.start??0);
 tireSample(store.rewind||store,g,g.vehicle,g.slot,g.seaTime,false,tip);
 return store;
}
// A tile is visited only from the active camera. A pass on the other side
// of a bridge, a race spectator or a film seek all see the same road.
function visibleTireTiles(store,v,range,visit){
 if(!store)return;
 if(store.tip?.used)visit(store.tip,store.tip.used);
 if(!store.count)return;
 const [x,y,z]=v.eye,cells=store.tiles,low=n=>Math.floor((n-range)/markSpan),high=n=>Math.floor((n+range)/markSpan);
 const ax=high(x),ay=high(y),az=high(z);
 for(let i=low(x);i<=ax;i++)for(let j=low(z);j<=az;j++)for(let h=low(y);h<=ay;h++){
  const tile=cells.get(markCell(i,h,j));if(!tile)continue;
  const dx=tile.x-x,dy=tile.y-y,dz=tile.z-z;
  const depth=dx*v.f[0]+dy*v.f[1]+dz*v.f[2],radius=69;
  if(depth< -radius||depth>range+radius||
   Math.abs(dx*v.rt[0]+dy*v.rt[1]+dz*v.rt[2])>Math.max(0,depth)*v.tx+radius*(1+v.tx)||
   Math.abs(dx*v.u[0]+dy*v.u[1]+dz*v.u[2])>Math.max(0,depth)*v.ty+radius*(1+v.ty))continue;
  const count=visibleTireCount(tile,store.time);
  if(count)visit(tile,count);
 }
}
