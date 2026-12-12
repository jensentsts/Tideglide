const PI=Math.PI,TAU=2*PI,HZ=120,STEP=1/HZ;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sat=x=>clamp(x,0,1),lerp=(a,b,t)=>a+(b-a)*t;
const ease=(k,dt)=>1-Math.exp(-k*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const turn=(a,b,t)=>a+wrap(b-a)*t,mod=(a,n)=>(a%n+n)%n;
const ROUTES=TideData.courses, VEHICLES=TideData.vehicles, FORMATS=TideData.formats;
const roomLimits=TideData.room;
const gridCapacity=roomLimits.gridColumns;
function fieldRange(rule){return [rule.minPlayers??1,Math.min(rule.maxPlayers??roomLimits.maxPlayers,roomLimits.maxPlayers)];}
function roomRule(rule,count){
 const [min,max]=fieldRange(rule),grid=clamp(Number.isInteger(count)?count:rule.grid,min,max);
 return grid===rule.grid?rule:{...rule,grid};
}
const gridApronWidth=gridCapacity*Math.max(...VEHICLES.map(v=>v.halfWidth))+(gridCapacity-1)*.5+1.55;
const itemSwapDuration=.42;
const ITEMS={arc:'电弧',ray:'追潮鳐',flash:'闪光弹',smoke:'烟幕',shield:'护盾',turbo:'涡轮',pulse:'冲击环',snare:'磁阻场'};
const NIGHT=id=>id===2||id===7;
const wheelLayouts=VEHICLES.map((_,id)=>id===4?[[0,-2.1],[-1.02,1.38],[1.02,1.38]]:[-1,1].flatMap(n=>(id===3?[-1.62,.12,1.64]:[-1.52,1.53]).map(z=>[n*(id===2?1.48:1.16),z])));
const wheelRadius=id=>id===3?.53:id===1?.49:.40;
function smooth01(x){x=sat(x);return x*x*(3-2*x);}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
