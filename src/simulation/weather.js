// Cool air pools below the pass. The first three banks run along the
// foothills, the next four wrap around the eastern and western slopes,
// and the two narrow tongues follow the streams below the high bridges.
// Both Pine races, replays and free cameras use the same world coordinates.
// Each row is [east, elevation, south, radii X/Y/Z, density, gust phase].
const pineClouds=[
 [ -84,148,-1436,372,23,134,.75,5.7],
 [ 573,139,-1377,462,21,129,.64,3.7],
 [1276,164,-1339,405,25,111,.79, .4],
 [1370,192,-1654,459,27,158,.69,2.2],
 [1577,233,-1922,334,28,174,.78,5.1],
 [ -43,237,-1937,378,28,142,.85,4.3],
 [ 207,194,-1662,338,23,121,.71,1.4],
 [ 389,264,-2240,138,22,306,.76,3.3],
 [1343,252,-2236,156,25,295,.70, .8]
];
function pineWeather(r){return r.id===8||r.id===11;}
function cloudEast(bank,t){return bank[0]+53*Math.sin(t*.092+bank[7]);}
function cloudBase(bank,t){return bank[1]+6*Math.sin(t*.124+bank[7]*1.5);}
function cloudSouth(bank,t){return bank[2]+26*Math.sin(t*.065+bank[7]);}
function cloudDensity(r,b,t=0){
 if(!pineWeather(r)||b.z> -1180||b.y<110||b.y>295)return 0;
 let mist=0;
 for(const a of pineClouds){
  if(Math.abs(b.x-a[0])>a[3]+53||Math.abs(b.z-a[2])>a[5]+26||Math.abs(b.y-a[1])>a[4]+6)continue;
  const x=(b.x-cloudEast(a,t))/a[3],y=(b.y-cloudBase(a,t))/a[4],z=(b.z-cloudSouth(a,t))/a[5];
  const dot=x*x+y*y+z*z;
  if(dot>=1)continue;
  // Screen detail is finer than the visibility calculation. The latter
  // stays smooth for the car's reaction time and is seekable in a replay.
  mist=Math.max(mist,a[6]*smooth01((1-dot)*1.23));
 }
 return sat(mist);
}
