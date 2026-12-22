// Terrain tiles share points but are culled in separate batches. Accumulate
// only the exposed rock / grass runs. Leave the survey, trees, tunnel liners,
// guard rails and every face index (including breaker light bands) intact.
function polishHills(parts){
 const points=new Map(),jobs=[];
 for(const m of parts){
  const d=m.data,runs=m.farmland?[0,d.length]:m.alpine;
  if(!runs)continue;
  for(let k=0;k<runs.length;k+=2){
   const start=runs[k],end=runs[k+1],keys=[];
   for(let i=start;i<end;i+=STRIDE){
    // Quantisation snaps the two ends of a floating-point seam for
    // shading only. The original vertex positions remain untouched.
    const key=Math.round(d[i]*32)*17179869184+Math.round(d[i+2]*32)*65536+Math.round(d[i+1]*32);
    let p=points.get(key);
    if(!p){p=[0,0,0,0,0,0,0];points.set(key,p);}
    const sign=d[i+7]<0?-1:1;
    p[0]+=d[i+3];p[1]+=d[i+4];p[2]+=d[i+5];
    p[3]+=d[i+6]*sign;p[4]+=d[i+7]*sign;p[5]+=d[i+8]*sign;
    p[6]++;keys.push(p);
   }
   jobs.push({d,start,keys});
  }
 }
 for(const p of points.values()){
  const n=Math.hypot(p[3],p[4],p[5]);
  if(n<.00001)p[4]=1;
  for(let j=0;j<3;j++){p[j]/=p[6];p[j+3]/=n<.00001?1:n;}
 }
 for(const {d,start,keys} of jobs)for(let i=start,j=0;j<keys.length;i+=STRIDE,j++){
  const p=keys[j],sign=d[i+7]<0?-1:1;
  for(let k=0;k<3;k++){d[i+3+k]=p[k];d[i+6+k]=p[k+3]*sign;}
 }
}

// Only resample the high cirques above the highest road (388 m). The
// same edge test on both adjacent cells avoids cracks at the LOD boundary.
function cirqueTile(m,r,a,b,c,d,dye){
 if(Math.max(a[1],b[1],c[1],d[1])<398)return false;
 const rim=[a,b,c,d],edge=[];
 for(let j=0;j<4;j++){
  const p=rim[j],q=rim[(j+1)%4];
  edge.push(p);
  if(Math.min(p[1],q[1])<398||p[0]===q[0]&&(p[0]===-588||p[0]===2100)||p[2]===q[2]&&p[2]===-2954)continue;
  const x=(p[0]+q[0])*.5,z=(p[2]+q[2])*.5;
  edge.push([x,ridgeMountainHeight(x,z,r),z]);
 }
 if(edge.length===4)return false;
 const x=a[0]+7,z=a[2]+7,mid=[x,ridgeMountainHeight(x,z,r),z];
 for(let j=0;j<edge.length;j++)m.tri(mid,edge[(j+1)%edge.length],edge[j],dye);
 return true;
}

// A short gravel shoulder follows the exact same quad as the tyres.
// GPU length 1.8 selects gravel, and the blue channel carries cross-fall
// position from road edge to verge. Both tones also work without WebGL.
function pineShoulder(m,a,b,c,d){
 const start=m.data.length;
 m.quad(a,b,c,d,[.60,.51,.39]);
 for(let i=start,j=0;i<m.data.length;i+=STRIDE,j++){
  if(j===2||j>=4){m.data[i+3]=.40;m.data[i+4]=.49;m.data[i+5]=.19;}
  for(let k=6;k<9;k++)m.data[i+k]*=.9;
 }
 markAlpine(m,start);
}

// Smooth the height along each of the spurs below the distant skyline.
// Positions at the ends of the range stay on the two diagonal joins.
function divideShelves(rim,x,z,fade){
 const section=[rim[0]];
 for(let j=1;j<rim.length;j++){
  const a=rim[j-1],b=rim[j],p=mul(add(a,b),.5);
  const before=rim[j-2]||a,after=rim[j+1]||b;
  const fold=8*Math.sin(.051*x+.047*z+j*.89)+3*Math.sin(.109*z-.035*x+j*1.96);
  p[1]+=fade*smooth01((p[1]-108)/100)*((a[1]+b[1]-before[1]-after[1])*.059+fold);
  section.push(p,b);
 }
 return section;
}

// A tileable geology field used at several scales in world metres. Two
// independent fields displace the bedding. The last two channels carry
// broken seams and small raised fragments. Generate it once per context.
function ridgeGrain(){
 const size=256,rand=rng(878133),out=new Uint8Array(size*size*4);
 const field=()=>{
  const v=new Float32Array(size*size);
  for(let count=4,weight=.5;count<=128;count*=2,weight*=.67){
   const lattice=Float32Array.from({length:count*count},()=>rand()-.5);
   const step=count/size;
   for(let y=0;y<size;y++){
    const r=Math.floor(y*step),v0=r*count,v1=(r+1)%count*count,fy=smooth01(y*step-r);
    for(let x=0;x<size;x++){
     const u=Math.floor(x*step),next=(u+1)%count,fx=smooth01(x*step-u);
     const a=lerp(lattice[v0+u],lattice[v0+next],fx);
     const b=lerp(lattice[v1+u],lattice[v1+next],fx);
     v[y*size+x]+=weight*lerp(a,b,fy);
    }
   }
  }
  return v;
 };
 const a=field(),b=field();
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
  const seam=Math.abs(b[i]+a[i]*.43),cut=smooth01((.048-seam)/.052);
  const dx=b[y*size+((x+1)%size)]-b[y*size+((x+size-1)%size)];
  const dy=a[((y+1)%size)*size+x]-a[((y+size-1)%size)*size+x];
  out[4*i]=sat(.5+1.25*a[i])*255;
  out[4*i+1]=sat(.5+1.39*b[i])*255;
  out[4*i+2]=sat(.56-cut*.55+seam*.69)*255;
  out[4*i+3]=sat(.5+2.85*(dx-dy)+(rand()-.5)*.29)*255;
 }
 return out;
}
function bindRidgeTile(gpu,uniform,r){
 const gl=gpu.gl,active=!!pinePartner(r);
 gl.activeTexture(gl.TEXTURE5);
 if(!gpu.ridgeGrain)gpu.ridgeGrain=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,gpu.ridgeGrain);
 // Other venues need a complete sampler, but never pay for the full tile.
 if(!gpu.ridgeSize||active&&gpu.ridgeSize===1){
  const size=active?256:1;
  const pixels=active?ridgeGrain():new Uint8Array([128,128,128,128]);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gpu.ridgeSize=size;
 }
 gl.uniform1i(uniform,5);
}

// Repeat the same stratum through a road cutting and its neighbouring
// escarpment. The coordinates stay fixed when the camera or car turns.
const LANDSCAPE_GLSL=`
uniform sampler2D ridgeTile;
vec3 pineHills(vec3 paint,inout vec3 n){
 highp vec2 p=waterPoint;
 highp float h=depthWet.y;
 float depth=depthWet.x;
 // Two oblique projections avoid the long stretched rows of a pure
 // top-down texture on cliffs. Their scale varies with the bedding.
 highp vec2 shelf=p+vec2(.39,-.67)*h;
 highp vec2 face=mat2(.86,-.51,.51,.86)*p-vec2(.47,.52)*h;
 vec4 fold=texture2D(ridgeTile,shelf*.00156);
 vec4 talus=texture2D(ridgeTile,face*.00535+fold.rg*.092);
 highp float line=h+dot(p,vec2(.193,-.122));
 highp vec2 layer=vec2(dot(p,vec2(.67,.43))-.17*h,line);
 vec4 bed=texture2D(ridgeTile,layer*vec2(.0028,.013)+fold.rg*.21+talus.gr*.057);
 vec4 chips=vec4(.5,.5,.60,.5);
 if(surfaceDetail>.5&&depth<630.){
  vec4 sharp=texture2D(ridgeTile,shelf*.031+talus.rg*.123);
  chips=mix(sharp,chips,smoothstep(212.,630.,depth));
 }
 vec4 dust=vec4(.5,.5,.60,.5);
 if(surfaceDetail>.5&&depth<135.){
  vec4 grain=texture2D(ridgeTile,face*.163+chips.gr*.039);
  vec4 shale=texture2D(ridgeTile,layer*vec2(.054,.29)+chips.gr*.21);
  grain=mix(grain,shale,1.-smoothstep(.48,.91,n.y));
  if(surfaceDetail>1.5&&depth<65.){
   vec4 fleck=texture2D(ridgeTile,shelf*.39);
   grain+=.50*(fleck-vec4(.5,.5,.60,.5))*(1.-smoothstep(21.,65.,depth));
  }
  dust=mix(grain,dust,smoothstep(42.,135.,depth));
 }
 float stain=.39*fold.g+.30*talus.r+.19*chips.r+.12*dust.g;
 float relief=clamp(1.+.41*(talus.g-.5)+.29*(chips.g-.5)+.37*(dust.r-.5)+.31*(dust.a-.5),.58,1.42);
 // Cold grey schist with warm oxidised bedding, deep recesses and
 // polished lips where the rock split along an old fracture.
 float cleft=1.-smoothstep(.13,.52,bed.b);
 float fissure=1.-smoothstep(.18,.57,dust.b);
 float split=cleft*.28+.16*(1.-smoothstep(.08,.44,talus.b))+.17*(1.-smoothstep(.15,.56,chips.b))+.31*fissure;
 float seam=smoothstep(.47,.65,bed.g+.09*(chips.r-.5));
 vec3 stone=mix(vec3(.244,.276,.308),vec3(.533,.456,.373),smoothstep(.28,.69,.63*fold.r+.37*bed.r));
 stone*=1.04+.28*(bed.a-.5)+.49*(bed.r-.5)+.12*seam+.34*(dust.g-.5)-min(.57,split);
 stone+=vec3(.099,.080,.058)*smoothstep(.66,.89,bed.g+talus.g*.08);
 // Grass gives way to ochre seed heads on high, wind-scoured slopes.
 float high=smoothstep(162.,366.,h+78.*(stain-.47));
 vec3 leaf=mix(vec3(.162,.292,.206),vec3(.512,.594,.274),smoothstep(.27,.71,stain));
 leaf=mix(leaf,vec3(.676,.564,.284),high*smoothstep(.32,.80,talus.g)*.67);
 vec3 colour;
 if(depthWet.z<.875){
  // Blue is 0.39 on the tarmac side and 0.19 on the hillside side.
  float across=(.39-paint.b)*5.;
  float grass=smoothstep(.42,.88,across+.67*(chips.g-.5)+.56*(dust.r-.5)+.35*(talus.g-.5));
  vec3 gravel=mix(vec3(.36,.33,.29),vec3(.72,.61,.43),.43*chips.r+.32*talus.r+.25*dust.g);
  gravel*=.89+.22*across+.29*(dust.a-.5);
  return mix(gravel,leaf,grass)*relief;
 }
 float slope=abs(n.y)+.29*(talus.g-.5)+.12*(chips.r-.5)+.12*(fold.g-.5);
 float treeline=1.-smoothstep(297.,421.,h+50.*(stain-.44));
 float grass=smoothstep(.61,.91,slope)*treeline;
 colour=mix(stone,leaf,grass)*relief;
 // Preserve exposed shingle on the stream banks and scree below the pass.
 float scree=smoothstep(.04,.16,paint.r-paint.g)*(1.-smoothstep(369.,435.,h));
 colour=mix(colour,paint*relief,.12+.62*scree);
 float cold=smoothstep(364.,468.,h+98.*(fold.r-.5)+72.*(talus.r-.5)-41.*n.z);
 float drift=smoothstep(.525,.752,slope+.21*(bed.g-.5)+.096*cold+.19*(chips.g-.5)+.21*(talus.b-.6));
 float snow=cold*drift;
 vec3 ice=mix(vec3(.56,.717,.807),vec3(.981,.97,.904),smoothstep(.24,.9,abs(n.y)+.21*talus.g));
 colour=mix(colour,ice*(.98+.15*(bed.r-.5)+.26*(relief-1.)),snow);
 vec3 bump=vec3(chips.a-.5,dust.a-.5,bed.r-.5)+.5*(talus.rga-.5);
 n=normalize(n+bump*(.06+.41*(1.-snow)*(1.-grass)));
 // The lower alluvial fields and waterways continue to the open horizon.
 if(depthWet.z>1.5&&p.y> -924.&&h<120.){
  float meadow=smoothstep(-924.,-680.,p.y)*smoothstep(.75,.95,abs(n.y));
  highp vec2 field=mat2(.89,.456,-.456,.89)*p*vec2(.0063,.0107);
  field.y+=.41*sin(field.x*.41)+.11*cos(field.x*1.8);
  float row=foamHash(vec2(floor(field.y),173.));
  field.x=field.x*(.67+row*1.43)+row*11.2;
  vec2 hedge=abs(fract(field)-.5);
  float furrow=smoothstep(.471,.50,max(hedge.x,hedge.y));
  float wheat=foamHash(floor(field));
  vec3 patch=mix(vec3(.272,.449,.259),vec3(.81,.73,.38),wheat);
  patch=mix(patch,vec3(.19,.34,.22),furrow*.79);
  colour=mix(colour,patch*(.91+.18*talus.r),meadow*(.18+.72*smoothstep(140.,455.,depth)));
  if(p.y>370.){
   highp float x=p.x,channel=p.y-849.+184.*sin(x*.0042)+78.*cos(x*.0097)+54.*sin(x*.0024);
   float bank=abs(channel)-(39.+11.*sin(.008*x)+6.*fold.r);
   colour=mix(colour,vec3(.21,.38,.22),.92*(1.-smoothstep(5.,43.+fold.r*38.,bank)));
   colour=mix(colour,vec3(.38,.70,.74),1.-smoothstep(-7.,3.,bank));
  }
 }
 return colour;
}
`;
