const SEA_FS = `precision highp float;
varying vec2 uv;
uniform vec3 eye,dir,side,up,sky,haze,sun,water,deep,foam,lightDir;
uniform vec2 lens;
uniform float time,night,seaScale,hasReflection,dryLand,airDensity;
uniform vec4 boatContact,boatFlow;
uniform vec4 wakePath[7];
uniform mat4 shadowVP;
uniform sampler2D reflections;
@WATER@
@SHADOW@
float hash(vec2 p){vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float noise(vec2 p){
 vec2 g=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(g),hash(g+vec2(1,0)),f.x),mix(hash(g+vec2(0,1)),hash(g+1.),f.x),f.y);
}
const mat2 ROT=mat2(.80,-.60,.60,.80);
float ripple(vec2 p,float t){
 vec2 q=p*.42;q+=1.9*vec2(noise(q*.31+vec2(t*.07,0.)),noise(q*.31+vec2(5.2,-t*.06)));
 float h=.50*noise(q+vec2(t*.55,-t*.38));
 q=ROT*q*2.07;h+=.28*noise(q+vec2(-t*.83,t*.61));
 q=ROT*q*2.13;h+=.15*noise(q+vec2(t*1.21,t*.97));
 q=ROT*q*1.97;h+=.07*noise(q-vec2(t*1.6,-t*1.3));
 return h;
}
vec3 flowField(vec2 p){
 if(boatFlow.z<.02)return vec3(0.);
 vec2 f=vec2(sin(boatContact.z),-cos(boatContact.z)),rt=vec2(-f.y,f.x),rel=p-boatContact.xy;
 float along=dot(rel,f),across=dot(rel,rt);
 float behind=smoothstep(4.,-2.,along)*exp(along*.018);
 float width=1.6+max(0.,-along)*.24;
 float zone=boatFlow.z*behind*exp(-across*across/(width*width*2.2));
 if(zone<.003)return vec3(0.);
 vec2 s=vec2(across*1.25,(along+boatFlow.w*1.35)*.22);
 float e=.12,a=noise(s),bx=noise(s+vec2(e,0.)),by=noise(s+vec2(0.,e));
 float streak=smoothstep(.55,.92,noise(s*vec2(1.,3.)+vec2(0.,boatFlow.w*.15))+.25*a);
 vec2 g=(vec2(bx-a,by-a)/e)*vec2(1.25,.22);
 return vec3(g.x*rt+g.y*f,1.)*vec3(zone*.55,zone*.55,zone*streak);
}
vec2 wakeGradient(vec2 p){
 vec2 delta=p-boatContact.xy;
 if(wakePath[0].z<0.||dot(delta,delta)>9216.)return vec2(0.);
 float best=100.,age=0.,ink=0.;vec2 outward=vec2(0.);
 for(int i=0;i<6;i++){
  vec4 a=wakePath[i],b=wakePath[i+1];vec2 d=b.xy-a.xy;
  float dd=dot(d,d);
  if(dd>.015){
   float raw=dot(p-a.xy,d)/dd,u=clamp(raw,0.,1.);vec2 off=p-a.xy-u*d;
   float dist=dot(off,off);
   if(dist<best){
    best=dist;age=mix(a.z,b.z,u);ink=mix(a.w,b.w,u);
    if((i==0&&raw<0.)||(i==5&&raw>1.))ink*=1.-smoothstep(.0,1.6,abs(raw-u)*sqrt(dd));
    outward=off*inversesqrt(max(dist,.003));
   }
  }
 }
 float front=sqrt(best)-1.04-(2.3+3.9*ink)*age,width=.48+.21*age;
 float outer=front/width,inner=(front+1.04+.18*age)/width;
 float slope=-.23*outer*exp(-outer*outer)-.085*inner*exp(-inner*inner);
 return outward*(slope*ink*(1.-smoothstep(.55,2.12,age)));
}
vec3 skyLight(vec3 r,bool details){
 float h=r.y,phi=atan(r.x,-r.z),dist=length(r-lightDir);
 vec3 c=mix(haze,sky,smoothstep(-.025,.54,h));
 c=mix(c,sun,exp(-dist*8.)*.27);
 if(night>.5){
  float edge=.183+.054*sin(phi*4.+time*.046)+.030*sin(phi*8.5-.4);
  float curtain=exp(-max(0.,h-edge)*11.)*smoothstep(edge-.021,edge+.014,h);
  float rays=.70+.30*sin(phi*57.+sin(phi*23.)*2.2+time*.18);
  c+=vec3(.085,.61,.39)*curtain*(.83+.22*cos(phi*3.))*rays;
  float second=edge+.077+.04*sin(phi*3.+time*.06);
  c+=vec3(.14,.08,.21)*exp(-abs(h-second)*24.)*smoothstep(.07,.29,h);
  if(details)c+=vec3(.67,.78,.86)*step(.9981,hash(floor(vec2(phi,h)*445.)))*smoothstep(.10,.34,h);
 }else if(details&&h>.025){
  vec2 p=mat2(.91,-.41,.41,.91)*r.xz/(h+.13);
  p=p*vec2(1.55,3.1)+vec2(time*.010,0.);
  p+=vec2(.44*sin(p.y*.42),.33*sin(p.x*.54+1.));
  float n=.57*noise(p)+.29*noise(p*2.07+3.7)+.14*noise(p*4.13-1.8);
  float cloud=smoothstep(.49,.73,n)*(1.-smoothstep(.48,.84,h))*smoothstep(.025,.11,h);
  c=mix(c,mix(haze,vec3(1.,.94,.83),.68),cloud*.39);
 }
 c=mix(c,sun,exp(-dist*23.)*.43);
 return details?mix(c,sun,1.-smoothstep(.030,.035,dist)):c;
}
void main(){
 vec3 ray=normalize(dir+side*uv.x*lens.x+up*uv.y*lens.y);
 if(ray.y>=-.0015){gl_FragColor=vec4(skyLight(ray,true),1.);return;}
 if(dryLand>.5){gl_FragColor=vec4(mix(haze,deep,smoothstep(.0,.13,-ray.y)),1.);return;}
 float tHit=-eye.y/ray.y;
 vec2 p=eye.xz+ray.xz*tHit;
 if(tHit<155.){
  tHit=(waveHeight(p,time)-eye.y)/ray.y;p=eye.xz+ray.xz*tHit;
  if(whirl.w>.01&&dot(p-whirl.xy,p-whirl.xy)<205.){
   for(int i=0;i<3;i++){vec3 s=waveSurface(p,time);float den=min(-.085,ray.y-dot(s.yz,ray.xz));tHit=max(.08,tHit-clamp((eye.y+tHit*ray.y-s.x)/den,-5.,5.));p=eye.xz+ray.xz*tHit;}
  }
 }
 float near=exp(-max(tHit,0.)*.0092);
 vec3 swell=waveSurface(p,time);
 float wind=.53+.47*noise(p*.11+vec2(time*.035,-time*.056));
 float rh=0.,microA=0.;vec2 small=vec2(0.);
 if(near>.04){
  float e=.09;rh=ripple(p,time);
  small=vec2(ripple(p+vec2(e,0.),time)-rh,ripple(p+vec2(0.,e),time)-rh)/e*(.085+.07*wind)*near;
  microA=rh*6.283;
 }
 vec3 flow=tHit<90.?flowField(p):vec3(0.);
 small+=flow.xy;
 vec2 wakeSlope=tHit<140.?wakeGradient(p):vec2(0.);
 vec3 n=normalize(vec3(-swell.y-small.x-wakeSlope.x,1.,-swell.z-small.y-wakeSlope.y));
 vec3 reflected=reflect(ray,n);reflected.y=max(.014,reflected.y);
 float fresnel=.040+.91*pow(1.-clamp(dot(-ray,n),0.,1.),3.7);
 vec3 env=skyLight(reflected,false);
 vec2 normalScreen=vec2(dot(vec3(n.x,0.,n.z),side),dot(vec3(n.x,0.,n.z),dir));
 vec2 lookup=clamp(uv*.5+.5+vec2(normalScreen.x*1.1,normalScreen.y*.62)*(.043+.072*near),.002,.998);
 vec4 mirror=texture2D(reflections,lookup);
 env=mix(env,mirror.rgb/max(mirror.a,.001),mirror.a*hasReflection*.91);
 float shade=shadowAt((shadowVP*vec4(p.x,swell.x,p.y,1.)).xyz*.5+.5);
 float pattern=.65*noise(ROT*p*.045+vec2(time*.021,-time*.017))+.35*noise(p*.11-vec2(time*.03,0.));
 float litFace=clamp(dot(n,normalize(vec3(-lightDir.x,.18,-lightDir.z))),0.,1.);
 vec3 body=mix(deep,water,.38+.17*pattern+.36*litFace+.12*clamp(swell.x+.3,0.,1.));
 body*=mix(vec3(.61,.77,.81),vec3(1.),shade);
 body=mix(body,body*vec3(.72,.89,.96),1.-airDensity);
 vec3 c=mix(body,env,fresnel);
 vec3 halfVec=normalize(lightDir-ray);
 float halfLight=max(dot(n,halfVec),0.);
 float glitter=pow(halfLight,mix(110.,335.,near))*(.37+.57*wind);
 c+=sun*(glitter+.115*pow(halfLight,38.))*shade*mix(.76,.38,night);
 float slope=swell.y*.46+swell.z*.89;
 float crest=smoothstep(.029,.078,slope)*smoothstep(.45,.75,noise(ROT*p*.27+vec2(time*.17,-time*.09)+rh));
 float tiny=smoothstep(.70,.86,rh)*smoothstep(.0,.06,slope+.03*wind);
 c=mix(c,foam,(crest*.17+tiny*.06*wind)*near+flow.z*.42);
 vec2 rot=p-whirl.xy;float rr=length(rot)*sqrt(whirl.z);
 if(whirl.w>.01&&rr<1.16){
  float radius=max(rr,.025),angle=atan(rot.y,rot.x),spiral=angle*3.+8.5*log(radius+.19)-time*(1.48+.26/(radius+.21));
  float lip=exp(-pow((rr-.63)/.27,2.)),core=1.-smoothstep(.08,.69,rr);
  float threads=smoothstep(.82,.98,cos(spiral+.40*sin(spiral*1.7+radius*13.)))*lip;
  c=mix(c,deep*.39,core*.83);c=mix(c,foam,(.10+.55*wind)*threads);c+=sun*.09*lip*halfLight;
 }
 float clearance=boatContact.w;
 vec2 boatDelta=p-boatContact.xy+lightDir.xz*(.36+.72*clearance);
 vec2 f=vec2(sin(boatContact.z),-cos(boatContact.z)),rt=vec2(-f.y,f.x);
 float keel=length(vec2(dot(boatDelta,rt)/(1.50+.25*clearance),dot(boatDelta,f)/(3.00+.23*clearance)));
 c*=1.-(1.-smoothstep(.28,1.22,keel))*.43/(1.+.78*clearance);
 c=mix(c,mix(water,haze,.70),1.-exp(-max(0.,tHit)*.0025*airDensity));
 gl_FragColor=vec4(c,1.);
}`;
const MESH_VS = `precision highp float;
attribute vec3 position,paint,normal;
attribute vec4 instancePose;
uniform vec3 eye,dir,side,up,origin;
uniform mat3 basis;
uniform mat4 shadowVP;
uniform vec2 lens;
uniform float useInstances,seaScale,time;
uniform mediump float material;
varying mediump vec3 shade,faceNormal,shadowPos,viewDir;
varying highp vec2 waterPoint;
varying mediump vec2 depthWet;
@WATER@
void main(){
 vec3 p=basis*position+origin;
 vec3 n=basis*normal;
 if(useInstances>.5){p+=instancePose.xyz;p.x+=position.y*instancePose.w;n.y-=normal.x*instancePose.w;}
 vec3 delta=p-eye;float depth=dot(delta,dir);
 gl_Position=vec4(dot(delta,side)/lens.x,dot(delta,up)/lens.y,depth*1.00022-.220024,depth);
 waterPoint=paint.b>4.5?normal.xy:p.xz;shade=paint;faceNormal=normalize(n+vec3(0.,.00001,0.));viewDir=normalize(-delta);
 shadowPos=(shadowVP*vec4(p,1.)).xyz*.5+.5;
 depthWet=vec2(depth,p.y-((p.y<1.1||(material>.5&&material<.95))?waveHeight(p.xz,time):0.));
}`;
const MESH_FS = `precision mediump float;
varying mediump vec3 shade,faceNormal,shadowPos,viewDir;
varying mediump vec2 depthWet;
varying highp vec2 waterPoint;
uniform highp float time;
uniform vec3 haze,overlay,lightDir,sun,foam;
uniform float opacity,tintAmount,material,night,arctic,airDensity;
@SHADOW@
highp float foamHash(highp vec2 cell){
 highp vec3 h=fract(vec3(cell.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
}
highp float foamNoise(highp vec2 p){
 highp vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(foamHash(i),foamHash(i+vec2(1.,0.)),f.x),mix(foamHash(i+vec2(0.,1.)),foamHash(i+vec2(1.)),f.x),f.y);
}
void main(){
 if(material>4.5){
  vec3 base=mix(vec3(.12,.36,.81),vec3(.35,.78,1.),shade.g);
  gl_FragColor=vec4(mix(base,vec3(.89,1.,.96),shade.b),shade.r);return;
 }
 if(material>3.5){gl_FragColor=vec4(.035,.078,.095,shade.r);return;}
 if(material>2.5){
  if(shade.b>9.5){
   float angle=waterPoint.y*6.283185,tear=.70+.30*cos(3.*angle+waterPoint.x*3.4);
   vec3 lip=mix(vec3(.08,.64,.74),vec3(1.,.93,.73),smoothstep(-.39,.26,shade.g));
   gl_FragColor=vec4(lip,shade.r*tear*.90);return;
  }
  if(shade.b>8.5){
   vec3 light=mix(vec3(.36,.83,.91),vec3(1.,.96,.76),shade.g*.80);
   gl_FragColor=vec4(light,shade.r*.89);return;
  }
  if(shade.b>6.5){
   float band=1.-smoothstep(.13,1.,abs(shade.g));
   float grain=.5+.5*sin(waterPoint.x*32.+waterPoint.y*2.1+shade.g*3.)*cos(shade.g*7.-waterPoint.x*11.);
   if(shade.b<7.5){
    float lip=1.-smoothstep(.04,.32,abs(abs(shade.g)-.57-.08*grain));
    vec3 wash=mix(vec3(.17,.49,.56),mix(foam,vec3(.93,.99,.97),.58),lip);
    gl_FragColor=vec4(wash,shade.r*band*(.18+.59*lip)*(.57+.43*grain));return;
   }
   float patch=smoothstep(.25,.77,grain);
   vec3 earth=mix(haze,vec3(.69,.53,.37),smoothstep(.45,1.1,abs(waterPoint.y))*.56);
   vec3 dust=mix(earth,vec3(.81,.93,.97),step(1.5,abs(waterPoint.y)));
   gl_FragColor=vec4(dust,shade.r*band*(.06+.32*patch));return;
  }
  if(shade.b>5.5){
   float u=waterPoint.x,az=waterPoint.y*6.283185,p=6.283185*(u*2.7-shade.g);
   float moving=pow(max(0.,cos(p+.20*sin(az*3.))),6.);
   float thread=pow(max(0.,cos(az*3.+u*4.-.41*sin(p))),6.);
   float core=1.-smoothstep(.0,.62,u);
   vec3 fringe=mix(vec3(.31,.79,.92),vec3(.07,.59,.69),step(1.5,shade.g));
   vec3 gas=mix(fringe,vec3(1.,.89,.64),core*.64+.28*moving);
   float edge=pow(max(0.,cos(p+.75)),5.)*(1.-moving);
   gas=mix(gas,fringe*.78,edge*.80);
   float strength=shade.r*(.035+.79*moving+.35*thread+.46*edge)*(1.-smoothstep(.64,1.,u));
   gl_FragColor=vec4(gas,min(.81,strength));return;
  }
  if(shade.b>4.5){
   float u=waterPoint.x,p=shade.g,seed=waterPoint.y;
   vec2 tube=vec2(u*14.-p*1.8,p*4.1-time*2.4+seed);
   float fold=sin(1.7*tube.x-.78*tube.y+sin(tube.x*.68+seed));
   float cords=abs(sin(tube.x+1.09*sin(tube.y+fold))+.72*cos(tube.y*1.43-.47*tube.x));
   vec2 grain=tube*vec2(3.1,2.7)+vec2(fold,p*2.2);
   float flecks=.5+.5*sin(grain.x+1.35*cos(grain.y)) * cos(grain.y+.76*sin(grain.x));
   highp vec2 cells=vec2(u*28.-p*3.4,p*8.)+vec2(1.24*fold-time*1.7,-time*4.8+seed*3.);
   float bubbles=foamNoise(cells),spritz=foamNoise(2.32*cells+vec2(bubbles*.72,fold*.42));
   float lace=1.-smoothstep(.022,.13,abs(bubbles+.26*spritz-.62));
   float web=(1.-smoothstep(.08,.37,cords))*(.38+.62*flecks);
   float rim=1.-smoothstep(.02,.17,abs(p-.84-.035*fold));
   float curl=smoothstep(.43,.90,p);
   float holes=smoothstep(.26,.94,cords*.52+flecks*.64)*smoothstep(.72,1.10,p);
   holes=max(holes,smoothstep(.50,.73,bubbles+.18*spritz)*smoothstep(.62,.96,p));
   float fresnel=1.-abs(normalize(viewDir).y);
   vec3 film=mix(vec3(.12,.48,.55),haze,.20+.21*fresnel);
   vec3 white=mix(foam,vec3(.99,1.,.98),.68);
   float froth=clamp(.06+.17*curl+(.28+.24*curl)*web+.25*rim+(.19+.44*curl)*lace+.36*curl*smoothstep(.59,.82,spritz),0.,1.);
   float alpha=shade.r*(.15+.11*fresnel+.55*froth+.11*rim)*(1.-.95*holes);
   gl_FragColor=vec4(mix(film,white,froth)+sun*(rim*.10),min(.96,alpha));return;
  }
  highp vec2 uv=waterPoint;
  highp vec2 eddy=uv*1.37+vec2(.45*sin(uv.y*.67-time*.38),.37*sin(uv.x*.8+time*.4));
  float fleck=.5+.5*sin(eddy.x*4.2+sin(eddy.y*3.1+time*.45)*1.9)*cos(eddy.y*3.72-eddy.x*.83);
  float fine=.5+.5*sin(eddy.x*12.1+eddy.y*5.7+time*.75)*sin(eddy.y*11.4-eddy.x*3.2);
  float band=1.-smoothstep(.20,1.,abs(shade.g)),v=.61*fleck+.39*fine;
  float cells=abs(sin(eddy.x*2.17+.8*sin(eddy.y*1.6))+cos(eddy.y*2.04+sin(eddy.x*1.38)));float lace=1.-smoothstep(.11,.39,cells);
  float a=shade.r*band*(.14+.63*smoothstep(.32,.70,v+band*.17)+.37*lace);
  if(shade.b>2.5){
   float coverage=shade.b>3.5?smoothstep(.29,.67,v+.12*band):.55+.42*v;
   float strength=shade.r*coverage*(.46+.5*band);
   vec3 dye=shade.b>3.5?mix(foam,vec3(1.,1.,.97),.55+.35*v):mix(vec3(.055,.36,.43),foam,.12+.25*v+.19*lace);
   gl_FragColor=vec4(dye,min(.91,strength*(.79+.22*lace)));return;
  }
  if(shade.b>1.5){float edge=lace*.50+.50*smoothstep(.4,.79,v);vec3 sheet=mix(vec3(.20,.59,.64),foam,edge*.74+.22*band);
   gl_FragColor=vec4(mix(sheet,vec3(1.,1.,.96),.48*edge),min(.91,shade.r*band*(.20+.88*edge)));return;}
  if(a<.009)discard;
  vec3 dye=mix(foam,vec3(.99,1.,.98),.16+.53*v+step(1.5,shade.b)*.12);
  gl_FragColor=vec4(dye,min(.93,a));return;
 }
 bool wetHull=material>.5&&material<.95;
 if((material<.5&&depthWet.y<-.13)||(wetHull&&depthWet.y<-.012))discard;
 vec3 c=shade;
 if(material<1.8){
  vec3 n=normalize(faceNormal);vec3 v=normalize(viewDir);if(dot(n,v)<0.)n=-n;
  float key=max(dot(n,lightDir),0.),lit=shadowAt(shadowPos),hemi=.5+.5*n.y;
  vec3 ambient=mix(vec3(.60,.71,.79),vec3(.82,.87,.89),hemi);
  ambient=mix(ambient,ambient*vec3(.82,.94,1.10),night*.74);
  c*=ambient+sun*(key*lit*.41);
  if(material>.5){
   float shine=pow(max(dot(n,normalize(lightDir+v)),0.),43.)*.61*lit;
   float rim=pow(1.-max(0.,dot(v,n)),3.);
   c+=sun*shine+vec3(.13,.20,.23)*rim;
   if(wetHull)c=mix(c,foam,(1.-smoothstep(0.,.085,depthWet.y))*.29);
  }
  if(material<.5&&arctic>.5&&shade.b-shade.r>.12&&shade.g-shade.r>.095){
   highp vec2 p=waterPoint,distort=vec2(sin(p.y*.14+sin(p.x*.052)),cos(p.x*.13-p.y*.067));
   vec3 film=normalize(n+vec3(.021*distort.x,0.,.023*distort.y));
   float grazing=pow(1.-max(0.,dot(film,v)),2.7),spec=pow(max(dot(film,normalize(lightDir+v)),0.),80.);
   highp vec2 vein=p*.11+distort*.37;
   float fissure=abs(sin(vein.x+.7*vein.y)+.66*sin(vein.y*1.36));
   float detail=1.-smoothstep(22.,79.,depthWet.x),seam=(1.-smoothstep(.008,.031,fissure))*detail;
   c=mix(c,haze,grazing*.25);c+=vec3(.21,.27,.28)*(seam*.8+spec*.88*lit);
  }
  if(material<.5&&depthWet.y<.82)c*=mix(.77,1.,smoothstep(.0,.82,depthWet.y));
  float lamp=smoothstep(.69,.93,shade.r)*smoothstep(.16,.50,shade.r-shade.b);
  c+=vec3(.26,.145,.035)*lamp*night;
 }
 c=mix(c,overlay,tintAmount);
 c=mix(c,haze,(1.-exp(-max(0.,depthWet.x-42.)*.0032*airDensity))*.85);
 gl_FragColor=vec4(c,opacity);
}`;

function waterGLSL(){
 const phase=SWELLS.map(w=>'dot(p,vec2('+w.x+','+w.z+'))-t*'+w.rate+'+'+w.phase).join(',');
 const vec=field=>'vec3('+SWELLS.map(w=>w[field]).join(',')+')';
 const phases='vec3 a=vec3('+phase+')+wavePhase;';
 return 'uniform vec3 wavePhase;uniform vec4 whirl;vec3 funnel(vec2 p){if(whirl.w<.01)return vec3(0.);vec2 d=p-whirl.xy;float rr=dot(d,d)*whirl.z;if(rr>=1.)return vec3(0.);float a=1.-rr,k=1.+4.*rr,v=a*a/k;return vec3(-whirl.w*v*a,whirl.w*2.*whirl.z*v*(3.+4.*a/k)*d);}'
  +'float waveHeight(vec2 p,float t){'+phases+'return dot(sin(a),'+vec('amp')+')*seaScale+funnel(p).x;}'
  +'vec3 waveSurface(vec2 p,float t){'+phases+'vec3 gradient=cos(a)*'+vec('amp')+';return vec3(dot(sin(a),'+vec('amp')+'),dot(gradient,'+vec('x')+'),dot(gradient,'+vec('z')+'))*seaScale+funnel(p);}';
}
const SHADOW_GLSL = `
uniform sampler2D shadowMap;
uniform float useShadow;
float shadowTest(vec2 uv,float z){vec2 rg=texture2D(shadowMap,uv).rg;return step(z,rg.x+rg.y/255.);}
float shadowAt(vec3 s){
 if(useShadow<.5||min(s.x,s.y)<.003||max(s.x,s.y)>.997||s.z<0.||s.z>1.)return 1.;
 vec2 e=vec2(.00078);float z=s.z-.0021;
 return (shadowTest(s.xy+e,z)+shadowTest(s.xy-e,z)+shadowTest(s.xy+vec2(e.x,-e.y),z)+shadowTest(s.xy+vec2(-e.x,e.y),z))*.25;
}
`;
function oceanProgram(src){return src.replace('@WATER@',waterGLSL()).replace('@SHADOW@',SHADOW_GLSL);}
