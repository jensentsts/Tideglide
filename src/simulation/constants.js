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
const itemSwapDuration=.42,shieldDuration=6.4;
const ITEMS={arc:'电弧',ray:'追潮鳐',flash:'闪光弹',smoke:'烟幕',shield:'护盾',turbo:'涡轮',pulse:'冲击环',snare:'磁阻场'};
const nitroIgnition=.70;
const NIGHT=id=>id===2||id===7;
// Physical dimensions are shared by the suspension, hull, wheels and renderer.
// The catalog can add editions of a platform without assigning new code paths.
const chassisFamilies={
 hydro:{roof:1.28,radius:.462,track:1.265,axles:[-1.52,1.53],retract:.17,port:[.62,.257,2.566]},
 rally:{roof:1.76,radius:.527,track:1.16,axles:[-1.52,1.53],retract:.07,port:[.79,.25,2.59]},
 cat:{roof:1.38,radius:.445,track:1.48,axles:[-1.52,1.53],retract:.41,port:[1.29,.33,2.31]},
 raid:{roof:1.85,radius:.579,track:1.16,axles:[-1.62,.12,1.64],retract:.035,port:[.84,.32,2.56]},
 dart:{roof:1.20,radius:.441,points:[[0,-2.1],[-1.218,1.38],[1.218,1.38]],retract:.43,port:[.89,.30,2.43]},
 gt:{roof:1.38,radius:.502,track:1.274,axles:[-1.52,1.53],retract:.26,port:[.67,.25,2.53]}
};
const vehicleSpecs=VEHICLES.map((v,i)=>{
 if(!Object.hasOwn(chassisFamilies,v.platform)||!v.key||VEHICLES.findIndex(s=>s.key===v.key)!==i)
  throw Error('Invalid car key or platform at slot '+i);
 return chassisFamilies[v.platform];
});
const wheelLayouts=vehicleSpecs.map(s=>s.points||[-1,1].flatMap(n=>s.axles.map(z=>[n*s.track,z])));
const wheelRadius=id=>vehicleSpecs[id].radius;
function smooth01(x){x=sat(x);return x*x*(3-2*x);}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
