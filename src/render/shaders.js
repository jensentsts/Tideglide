// Both the water and the opaque pass use the same world-space sources.
// A bounded near field keeps the cost independent of the circuit length.
const STREET_GLSL=`
uniform highp vec4 beamPose,lampProfile,beacon[${pointLimit}];
uniform highp vec4 headlights[4];
uniform int lightCount,rivalCount;
uniform highp mat4 beamVP;
uniform highp sampler2D beamDepth;
uniform highp float beamPixel;
uniform vec2 passShade;
float lampTap(highp vec2 st,highp float z){
 highp vec2 packedLight=texture2D(beamDepth,st).rg;
 return step(z,packedLight.x+packedLight.y/255.);
}
float visibilityToLamp(highp vec3 point){
 if(beamPixel<=0.)return 1.;
 highp vec4 q=beamVP*vec4(point,1.);
 if(q.w<1.)return 1.;
 highp vec3 p=q.xyz*.5/q.w+.5;
 if(min(p.x,p.y)<.005||max(p.x,p.y)>.995)return 1.;
 highp vec2 d=vec2(.39,.75)*beamPixel;
 highp float z=p.z-.00018-.027*beamPixel-.014/q.w;
 return .25*(lampTap(p.xy+d,z)+lampTap(p.xy-d,z)+lampTap(p.xy+vec2(d.y,-d.x),z)+lampTap(p.xy+vec2(-d.y,d.x),z));
}
vec3 poolLight(highp vec3 p,vec3 n,vec3 v,bool sea){
 vec3 sum=vec3(0.);
 for(int i=0;i<${pointLimit};i++){
  if(i>=lightCount)break;
  highp vec3 d=beacon[i].xyz-p;
  highp float dd=dot(d,d);
  if(dd>484.)continue;
  vec3 L=d*inversesqrt(max(.01,dd));
  float strength=abs(beacon[i].w),fade=1.-dd/484.;
  float down=smoothstep(-.36,.28,L.y);
  float gain=strength*fade*fade*(.22+.78*down)*47./(21.+dd);
  vec3 tint=beacon[i].w<0.?vec3(1.,.675,.34):vec3(.35,.78,1.);
  float cosNL=max(0.,dot(L,n));
  float gloss=max(0.,dot(n,normalize(L+v)));
  float bounce=sea?.11+.61*cosNL:.045+1.08*cosNL;
  sum+=gain*tint*(bounce+(sea?2.6*pow(gloss,44.):.74*pow(gloss,25.)));
 }
 return sum;
}
vec3 carLight(highp vec3 p,vec3 n,highp vec4 pose,highp vec4 profile){
 highp vec2 d=p.xz-pose.xy;
 highp float along=dot(d,pose.zw);
 float side=abs(dot(d,vec2(-pose.w,pose.z)));
 highp float rise=p.y-profile.x-along*profile.y;
 float width=1.02+.269*max(0.,along);
 float rays=1.-smoothstep(.12,1.,abs(side-1.13-.036*along)/width);
 float cut=1.-smoothstep(.32,1.20+.036*max(0.,along),rise);
 float low=smoothstep(-3.6-.15*max(0.,along),-1.,rise);
 float cone=rays*cut*low*smoothstep(.95,4.9,along)*(1.-smoothstep(24.,48.,along));
 cone*=1.8/(1.+.0027*along*along);
 float facing=max(0.,max(n.y,-dot(n.xz,pose.zw)));
 float tail=(1.-smoothstep(.2,1.65,abs(side-1.12)))*smoothstep(.84,2.6,-along)*(1.-smoothstep(2.6,6.,-along))*(1.-smoothstep(.65,2.3,abs(rise)));
 return profile.z*(vec3(.82,.91,1.)*cone*facing+vec3(.51,.039,.011)*tail*(.38+profile.w));
}
vec3 drivingLight(highp vec3 p,vec3 n){
 vec3 sum=vec3(0.);
 if(lampProfile.z>.0)sum=carLight(p,n,beamPose,lampProfile)*visibilityToLamp(p);
 if(rivalCount>0)sum+=carLight(p,n,headlights[0],headlights[1]);
 if(rivalCount>1)sum+=carLight(p,n,headlights[2],headlights[3]);
 return min(sum,vec3(1.38));
}
`;
const SEA_FS = `precision highp float;
varying vec2 uv;
uniform vec3 eye,dir,side,up,sky,haze,sun,water,deep,foam,lightDir;
uniform vec2 lens;
uniform float time,night,seaScale,hasReflection,dryLand,airDensity;
uniform vec4 boatContact,boatFlow,bowLoad;
uniform vec3 whirlMotion;
uniform vec4 wakePath[7],wakeOrigins[5],wakeTravel[5];
uniform int wakeCount;
uniform mat4 shadowVP;
uniform sampler2D reflections;
@WATER@
@SHADOW@
@STREET@
float hash(vec2 p){vec3 h=fract(vec3(p.xyx)*.103515625);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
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
// Height and the two spatial derivatives of the displaced surface.
// Use the same pressure head as the spray particles and passing hulls.
vec3 hullDisplacement(vec2 p){
 vec2 f=vec2(sin(boatContact.z),-cos(boatContact.z)),r=vec2(-f.y,f.x),q=p-boatContact.xy;
 float a=dot(f,q)/bowLoad.y,s=dot(r,q)/bowLoad.x;
 float d=abs(s)-1.55+.32*a+.074*a*a;
 float h=bowLoad.z*exp(-.177*(a-.55)*(a-.55));
 float wave=(1.-.42*sign(s)*bowLoad.w)*exp(-3.45*d*d);
 float trough=.49*exp(-.52*s*s);
 float along=-.354*(a-.55)*(wave-trough)-6.90*d*(.32+.148*a)*wave;
 float side=1.04*s*trough-6.90*d*sign(s)*wave;
 return h*vec3(wave-trough,along*f/bowLoad.y+side*r/bowLoad.x);
}
vec3 flowField(vec2 p){
 if(boatFlow.z<.02)return vec3(0.);
 vec2 f=vec2(sin(boatContact.z),-cos(boatContact.z)),rt=vec2(-f.y,f.x),rel=p-boatContact.xy;
 float along=dot(rel,f),across=dot(rel,rt);
 float behind=(1.-smoothstep(-1.,3.1,along))*smoothstep(-12.,-3.,along);
 float width=1.2+max(0.,-along)*.15;
 float zone=boatFlow.z*behind*exp(-across*across/(width*width*2.2));
 if(zone<.003)return vec3(0.);
 vec2 s=vec2(across*1.25,(along+boatFlow.w*.18)*.67);
 float e=.12,a=noise(s),bx=noise(s+vec2(e,0.)),by=noise(s+vec2(0.,e));
 float streak=smoothstep(.55,.92,noise(s*vec2(1.,3.)+vec2(0.,boatFlow.w*.15))+.25*a);
 vec2 g=(vec2(bx-a,by-a)/e)*vec2(1.25,.22);
 return vec3(g.x*rt+g.y*f,1.)*vec3(zone*.18,zone*.18,zone*streak);
}
vec3 wakeProfile(float d,vec2 gradient,float age,float load){
 float a=.13*exp(-d*d),b=.062*exp(-(d-1.42)*(d-1.42));
 float slope=2.*((d-1.42)*b-d*a);
 return load*(1.-smoothstep(0.,2.,age))*vec3(a-b,slope*gradient);
}
// The same short-range V as passingWaves. Sample only the nearby
// field and let the front travel laterally as it ages. Its gradient
// turns the reflected sky, even where there is no white water.
vec3 fieldWake(vec2 p){
 vec3 result=vec3(0.);
 for(int i=0;i<5;i++){
  if(i>=wakeCount)break;
  vec4 source=wakeOrigins[i],motion=wakeTravel[i];
  vec2 off=p-source.xy;
  float aft=-dot(off,motion.xy);
  if(aft<=1.8||aft>=32.)continue;
  float age=(aft-1.8)*motion.z;
  if(age>=2.)continue;
  vec2 across=vec2(-motion.y,motion.x);
  float side=dot(off,across),spread=2.45+4.9*source.z;
  float width=.46+.25*age;
  float d=(abs(side)-1.16-spread*age*(1.-.073*age))/width;
  if(d< -2.7||d>4.1)continue;
  float mask=smoothstep(1.8,2.65,aft)*(1.-smoothstep(28.,32.,aft));
  vec2 gradient=(sign(side)*across+motion.xy*motion.z*(spread*(1.-.146*age)+.25*d))/width;
  result+=wakeProfile(d,gradient,age,source.z*source.w*mask);
 }
 result.x=clamp(result.x,-.16,.25);
 return result;
}
vec3 wakeDisplacement(vec2 p){
 vec2 delta=p-boatContact.xy;
 if(wakePath[0].z<0.||dot(delta,delta)>9216.)return vec3(0.);
 float best=400.,age=0.,ink=0.;vec2 outward=vec2(0.);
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
 float front=sqrt(best)-1.16-(2.45+4.9*ink)*age*(1.-.073*age),width=.46+.25*age;
 // A displaced crest followed by a trough, in metres. This is the
 // cross-section which the three supports sample in passingWaves().
 return wakeProfile(front/width,outward/width,age,ink);
}
uniform sampler2D skyDome;
vec3 skyLight(vec3 r,bool details){
 float h=r.y,phi=atan(r.x,-r.z),dist=length(r-lightDir);
 vec3 horizon=haze,zenith=sky;
 if(night<.5){
  zenith=mix(sky,vec3(.129,.391,.673),dryLand>1.5?.69:.39);
  horizon=mix(haze,vec3(.83,.902,.946),.34*(1.-exp(-dist*2.)));
 }
 vec3 c=mix(horizon,zenith,smoothstep(-.012,night>.5?.54:.394,h));
 if(night<.5)c*=1.-.21*smoothstep(.30,.90,h);
 c=mix(c,sun,exp(-dist*8.)*.27);
 if(night>.5){
  float edge=.183+.054*sin(phi*4.+time*.046)+.030*sin(phi*8.5-.4);
  float curtain=exp(-max(0.,h-edge)*11.)*smoothstep(edge-.021,edge+.014,h);
  float rays=.70+.30*sin(phi*57.+sin(phi*23.)*2.2+time*.18);
  vec3 veil=sky.r>.09?vec3(.33,.13,.34):vec3(.072,.50,.38);
  c+=veil*curtain*(.83+.22*cos(phi*3.))*rays;
  float second=edge+.077+.04*sin(phi*3.+time*.06);
  c+=vec3(.14,.08,.21)*exp(-abs(h-second)*24.)*smoothstep(.07,.29,h);
  if(details)c+=vec3(.67,.78,.86)*step(.9981,hash(floor(vec2(phi,h)*445.)))*smoothstep(.10,.34,h);
  // The same low moon drives the shadow projection and water highlight.
  c+=sun*(.115*exp(-dist*6.3)+.29*exp(-dist*19.));
  if(details&&dist<.044){
   vec2 disk=vec2(dot(r,normalize(vec3(-lightDir.z,0.,lightDir.x))),h-lightDir.y)/.040;
   float maria=noise(disk*4.6)*.62+noise(disk*11.5)*.38;
   float edge=sqrt(max(0.,1.-dot(disk,disk)));
   vec3 moon=mix(sun,vec3(1.,.99,.93),.55)*(.81+.15*edge+.19*maria);
   moon*=1.-.14*smoothstep(.52,.77,maria);
   c=mix(c,moon,1.-smoothstep(.038,.041,dist));
  }
  return c;
 }
 float disk=1.-smoothstep(.023,.026,dist);
 float halo=exp(-5.1*dist);
 c+=sun*(.21*halo+.31*exp(-dist*18.));
 if(!details)return c+sun*.32*exp(-dist*27.);
 float veil=0.;
 if(h>.012){
  // A finite horizon radius prevents aliasing at shallow angles. Wind
  // shears the cirrus across slower convective tops underneath.
  vec2 p=mat2(.91,-.41,.41,.91)*r.xz/sqrt(h*h+.017);
  p=p*vec2(.18,.24)+eye.xz*.000059;
  vec2 drift=vec2(-.0037,.00052)*time;
  vec3 canopy=texture2D(skyDome,p+drift).rgb;
  vec3 strands=texture2D(skyDome,p*vec2(.43,2.92)+drift*1.47).rgb;
  vec3 fluff=texture2D(skyDome,p.yx*2.2+drift.yx*.84).rgb;
  float cirrus=smoothstep(.39,.78,strands.g+.18*(canopy.g-.5))*smoothstep(.02,.28,h);
  c=mix(c,mix(vec3(.96,.979,1.),sun,.29),.245*cirrus);
  float mass=canopy.r+.25*(fluff.g-.5)+.08*(strands.b-.5);
  float edge=smoothstep(.474,.565,mass);
  float along=texture2D(skyDome,p+drift+lightDir.xz*.021).r;
  float light=clamp(.57+2.8*(canopy.r-along)+.44*(fluff.g-.5)-1.7*(mass-.55),0.,1.);
  vec3 pearl=mix(vec3(.53,.665,.814),vec3(1.,.956,.86),light);
  pearl=mix(pearl,sun,.18+.16*halo);
  pearl+=vec3(1.,.768,.40)*(.12+.43*halo)*(1.-smoothstep(.523,.62,mass));
  veil=edge*smoothstep(.015,.134,h)*(.94-.32*smoothstep(.53,.88,h));
  c=mix(c,pearl,veil);
 }
 return mix(c,vec3(1.,1.,.964),disk*(1.-.81*veil));
}
void main(){
 vec3 ray=normalize(dir+side*uv.x*lens.x+up*uv.y*lens.y);
 if(ray.y>=-.0015){gl_FragColor=vec4(scatterCloud(skyLight(ray,true),7600.),1.);return;}
 if(dryLand>1.5){
  vec3 horizon=skyLight(normalize(vec3(ray.x,.0,ray.z)+vec3(.0001,0.,0.)),false);
  gl_FragColor=vec4(scatterCloud(mix(horizon,vec3(.913,.87,.776),smoothstep(.0,.035,-ray.y)),7600.),1.);return;
 }
 if(dryLand>.5){gl_FragColor=vec4(mix(haze,deep,smoothstep(.0,.13,-ray.y)),1.);return;}
 float tHit=-eye.y/ray.y;
 vec2 p=eye.xz+ray.xz*tHit;
 if(tHit<155.){
  tHit=(waveHeight(p,time)-eye.y)/ray.y;p=eye.xz+ray.xz*tHit;
  if(whirl.w>.01&&dot(p-whirl.xy,p-whirl.xy)<272.){
   for(int i=0;i<3;i++){vec3 s=waveSurface(p,time);float den=min(-.085,ray.y-dot(s.yz,ray.xz));tHit=max(.08,tHit-clamp((eye.y+tHit*ray.y-s.x)/den,-5.,5.));p=eye.xz+ray.xz*tHit;}
  }
 }
 float near=exp(-max(tHit,0.)*.0092);
 vec3 swell=waveSurface(p,time);
 if(bowLoad.z>.001&&dot(p-boatContact.xy,p-boatContact.xy)<87.){
  vec3 lift=hullDisplacement(p);
  float den=min(-.14,ray.y-dot(swell.yz+lift.yz,ray.xz));
  tHit=max(.08,tHit-clamp((eye.y+tHit*ray.y-swell.x-lift.x)/den,-.58,.58));
  p=eye.xz+ray.xz*tHit;
  swell=waveSurface(p,time)+hullDisplacement(p);
 }
 // Solve along the view ray again at a wake. A height offset changes
 // both the mirror lookup and the apparent position of the wave crest.
 vec3 wake=tHit<140.?wakeDisplacement(p):vec3(0.);
 if(wakeCount>0&&tHit<124.)wake+=fieldWake(p);
 if(abs(wake.x)>.0005){
  float old=tHit;
  float den=min(-.16,ray.y-dot(swell.yz+wake.yz,ray.xz));
  tHit=max(.08,old+clamp(wake.x/den,-.46,.46));
  vec2 shift=(tHit-old)*ray.xz;p+=shift;
  swell.x+=dot(shift,swell.yz+wake.yz);
 }
 swell+=wake;
 float wind=.53+.47*noise(p*.11+vec2(time*.035,-time*.056));
 float rh=0.,microA=0.;vec2 small=vec2(0.);
 if(near>.04){
  float e=.09;rh=ripple(p,time);
  small=vec2(ripple(p+vec2(e,0.),time)-rh,ripple(p+vec2(0.,e),time)-rh)/e*(.085+.07*wind)*near;
  microA=rh*6.283;
 }
 vec3 flow=tHit<90.?flowField(p):vec3(0.);
 small+=flow.xy;
 vec3 n=normalize(vec3(-swell.y-small.x,1.,-swell.z-small.y));
 vec3 reflected=reflect(ray,n);reflected.y=max(.014,reflected.y);
 float fresnel=.040+.91*pow(1.-clamp(dot(-ray,n),0.,1.),3.7);
 vec3 env=skyLight(reflected,false);
 vec2 normalScreen=vec2(dot(vec3(n.x,0.,n.z),side),dot(vec3(n.x,0.,n.z),dir));
 vec2 lookup=clamp(uv*.5+.5+vec2(normalScreen.x*1.1,normalScreen.y*.62)*(.043+.072*near),.002,.998);
 vec4 mirror=texture2D(reflections,lookup);
 env=mix(env,mirror.rgb/max(mirror.a,.001),mirror.a*hasReflection*.91);
 vec3 shadowPoint=(shadowVP*vec4(p.x,swell.x,p.y,1.)).xyz*.5+.5;
 // A low moon casts very long shadows. Scatter their edge with the
 // ripples so a shadow texel cannot cut a hard line across the reflection.
 shadowPoint.xy+=night*n.xz*.009;
 float shade=shadowAt(shadowPoint);
 shade=mix(shade,.32+.68*shade,night);
 float pattern=.65*noise(ROT*p*.045+vec2(time*.021,-time*.017))+.35*noise(p*.11-vec2(time*.03,0.));
 float litFace=clamp(dot(n,normalize(vec3(-lightDir.x,.18,-lightDir.z))),0.,1.);
 vec3 body=mix(deep,water,.38+.17*pattern+.36*litFace+.12*clamp(swell.x+.3,0.,1.));
 body*=mix(vec3(.43,.61,.69),vec3(1.),shade)*mix(1.,.53,night);
 body=mix(body,body*vec3(.72,.89,.96),1.-airDensity);
 vec3 c=mix(body,env,fresnel);
 vec3 halfVec=normalize(lightDir-ray);
 float halfLight=max(dot(n,halfVec),0.);
 float glitter=pow(halfLight,mix(110.,335.,near))*(.37+.57*wind);
 c+=sun*(glitter+.115*pow(halfLight,38.))*shade*mix(.76,.56,night);
 if(night>.5&&tHit<115.){
  vec3 point=vec3(p.x,swell.x,p.y);
  c+=poolLight(point,n,-ray,true)*vec3(.39,.41,.48);
  if(lampProfile.z>.0||rivalCount>0)c+=drivingLight(point,n)*(.13+.14*max(0.,n.z)+.08*pattern);
 }
 float slope=swell.y*.46+swell.z*.89;
 float crest=smoothstep(.029,.078,slope)*smoothstep(.45,.75,noise(ROT*p*.27+vec2(time*.17,-time*.09)+rh));
 float tiny=smoothstep(.70,.86,rh)*smoothstep(.0,.06,slope+.03*wind);
 float aeration=smoothstep(.043,.104,wake.x)*smoothstep(.24,.74,rh+.16*microA*wind);
 c=mix(c,foam,(crest*.17+tiny*.06*wind+.39*aeration)*near+flow.z*.27);
 vec2 rot=p-whirl.xy;float rr=length(rot)*sqrt(whirl.z);
 if(abs(whirlMotion.x)>.5&&rr<1.1){
  float force=whirlMotion.z,r=max(.015,rr);
  float turn=whirlMotion.x*atan(rot.y,rot.x+.00001)-whirlMotion.y-2.73*log(r+.18);
  float eddy=noise(p*1.34+rh+vec2(.38,-.27)*time);
  float spiral=turn*3.+(eddy-.5)*1.44+.25*sin(turn*6.+r*24.);
  float edge=1.-smoothstep(.76,1.10,r),pit=1.-smoothstep(.10,.65,r);
  float wave=.5+.5*cos(spiral),breaker=smoothstep(.54,.96,wave)*edge;
  float froth=smoothstep(.50,.88,eddy+.19*rh)*breaker;
  vec3 channel=mix(vec3(.012,.094,.24),vec3(.03,.77,.78),.07+.43*wave+.28*eddy);
  c=mix(c,channel,edge*(.79+.17*force));
  c=mix(c,vec3(.01,.034,.10),pit*(.87+.12*force));
  float lace=smoothstep(.74,.99,cos(spiral*2.+r*12.+1.7*eddy));
  c=mix(c,foam,(.18*breaker+.70*froth+.11*lace*edge)*smoothstep(.13,.31,r));
 }else if(abs(whirlMotion.x)<.5&&whirl.w>.01&&rr<1.16){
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
 vec3 distanceTint=mix(water,haze,.70);
 if(night>.5)distanceTint*=.57;
 c=mix(c,distanceTint,1.-exp(-max(0.,tHit)*.0025*airDensity));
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
uniform vec4 circuit;
varying mediump vec3 electricity;
varying mediump vec3 shade,faceNormal,shadowPos,viewDir;
varying highp vec2 waterPoint;
varying mediump vec3 depthWet;
varying mediump vec2 streamDir;
@WATER@
void main(){
 vec3 p=basis*position+origin;
 vec3 n=basis*normal;
 bool leaves=material<.5&&normal.z>31.;
 float len=leaves?1.:dot(normal,normal);
 // Current direction is encoded in dry mesh normal length, between
 // ordinary geometry and the gravel tag. Both banks keep their positions.
 float current=0.;
 streamDir=vec2(0.);
 if(material<.5&&len>1.3225&&len<2.0449){
  float value=sqrt(len)-1.16,regime=floor((value+.005)/.09);
  float bearing=(value-.09*regime)*78.539816;
  streamDir=vec2(cos(bearing),sin(bearing));
  current=1.+regime;
  // Identical displacements on the two sides of the lip, even when
  // the flow changes from a meander to free fall at that vertex.
  p.y+=.068*sin(dot(p.xz,vec2(.48,.62))-time*2.76)+.038*cos(dot(p.xz,vec2(.39,-.27))+time*1.6);
  p.xz+=.046*vec2(sin(.89*p.y+.21*p.x+time*4.1),cos(.64*p.y+.18*p.z+time*3.8));
 }
 // Bend the free end in a coherent breeze. The root stays attached.
 if(leaves&&normal.z>32.){
  float gust=sin(.19*p.x+.31*p.z+time*1.38)+.32*sin(.77*p.x-.51*p.z+time*3.35);
  p.xz+=vec2(.055,.018)*gust*(normal.z-32.);
 }
 if(useInstances>.5){p+=instancePose.xyz;p.x+=position.y*instancePose.w;n.y-=normal.x*instancePose.w;}
 vec3 delta=p-eye;float depth=dot(delta,dir);
 gl_Position=vec4(dot(delta,side)/lens.x,dot(delta,up)/lens.y,depth*1.000032-.2200035,depth);
 waterPoint=paint.b>4.5&&paint.b<10.5?normal.xy:p.xz;
 if(material>2.5&&paint.b>2.5&&paint.b<4.5)waterPoint+=p.y*vec2(.66,-.83);
 shade=paint;faceNormal=leaves||paint.b>10.5?normal:normalize(n+vec3(0.,.00001,0.));viewDir=normalize(-delta);
 shadowPos=(shadowVP*vec4(p,1.)).xyz*.5+.5;
 float tag=material<.5&&len>12.25?floor(sqrt(len)+.5):0.;
 float index=mod(tag,4.);
 float power=index<.5?circuit.x:index<1.5?circuit.y:index<2.5?circuit.z:circuit.w;
 electricity=vec3(tag>=4.&&tag<12.?1.-power:0.,step(8.,tag),p.y);
 float hill=tag>0.?0.:step(2.25,len)+step(5.5,len);
 if(len>3.10&&len<3.40)hill=.75;
 depthWet=vec3(depth,p.y-((current<.5&&(p.y<1.1||(material>.5&&material<.95)))?waveHeight(p.xz,time):0.),current>.5?-current:hill);
}`;
const MESH_FS = `precision mediump float;
varying mediump vec3 shade,faceNormal,shadowPos,viewDir;
varying mediump vec3 depthWet;
varying mediump vec2 streamDir;
varying highp vec2 waterPoint;
uniform highp float time;
uniform vec3 haze,overlay,lightDir,sun,foam;
uniform sampler2D foliageMap;
uniform float opacity,tintAmount,material,night,arctic,airDensity;
varying mediump vec3 electricity;
uniform vec4 passLight;
uniform float surfaceDetail;
@STREET@
@SHADOW@
highp float foamHash(highp vec2 cell){
 highp vec3 h=fract(vec3(cell.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
}
highp float foamNoise(highp vec2 p){
 highp vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(foamHash(i),foamHash(i+vec2(1.,0.)),f.x),mix(foamHash(i+vec2(0.,1.)),foamHash(i+vec2(1.)),f.x),f.y);
}
${LANDSCAPE_GLSL}
void main(){
 if(material>4.5){
  vec3 base=mix(vec3(.12,.36,.81),vec3(.35,.78,1.),shade.g);
  gl_FragColor=vec4(mix(base,vec3(.89,1.,.96),shade.b),shade.r);return;
 }
 if(material>3.5){gl_FragColor=vec4(.035,.078,.095,shade.r);return;}
 if(material>2.5){
  if(shade.b>10.5){
   // All racers share one surface shader. The turbulence is fixed to water
   // coordinates, so the texture neither swims nor swivels when a racer steers.
   float u=shade.g,age=faceNormal.x,side=faceNormal.y;
   float churn=step(11.5,shade.b),fade=smoothstep(.21,1.65,age);
   highp vec2 uv=waterPoint+vec2(.38,-.24)*age+vec2(.21,-.58)*u;
   float warp=foamNoise(uv*.78+side*7.2);
   highp vec2 p=uv*1.65+vec2(warp-.5,.5-warp)*1.18;
   float patch=foamNoise(p+vec2(-.29,.38)*age);
   float bubble=foamNoise(p*2.77+vec2(patch*1.18,-age*1.15));
   float grain=foamNoise(p*8.36+vec2(bubble*.87,patch-age));
   float textureMix=.52*patch+.31*bubble+.17*grain;
   float bend=u+.47*(warp-.5)+.33*(bubble-.5);
   float edge=1.-smoothstep(.60,1.,abs(u));
   float band=1.-smoothstep(.08,.68,abs(bend));
   float lip=1.-smoothstep(.01,.21,abs(bend-.08));
   float shoal=1.-smoothstep(.04,.29,abs(bend+.53));
   float churnBand=1.-smoothstep(.16,.92,abs(bend));
   float pressure=mix(.48*band+.25*lip+.21*shoal,.61*churnBand,churn);
   float holes=textureMix+.46*pressure-.13*fade;
   float froth=smoothstep(.51,.79,holes);
   float lace=(1.-smoothstep(.025,.13,abs(bubble+.31*grain-.62)))*smoothstep(.35,.60,holes);
   float sparkle=smoothstep(.72,.94,grain)*(.37+.63*pressure);
   float density=clamp(.74*froth+.37*lace+.23*pressure+.46*sparkle,0.,1.);
   float trough=(1.-churn)*smoothstep(.06,.34,bend)*(1.-smoothstep(.45,.77,bend));
   vec3 white=mix(foam,vec3(.99,1.,.99),.63+.3*grain);
   vec3 sea=mix(vec3(.02,.29,.37),vec3(.29,.74,.77),.64+.26*patch-.59*trough);
   vec3 color=mix(sea,white,density)+sun*(.12*sparkle+.07*lip*(1.-churn));
   if(shade.b>12.5){
    vec3 current=mix(vec3(.025,.80,.71),vec3(.58,1.,.88),age*.63+.34*grain);
    gl_FragColor=vec4(mix(current,white,lace*.6),shade.r*edge*(.32+.57*band+.10*patch));return;
   }
   float weight=(.12+.53*trough+.25*pressure)*(1.-.66*fade)+.80*density;
   gl_FragColor=vec4(color,min(.96,shade.r*edge*weight));return;
  }
  if(shade.b>9.5){
   float angle=waterPoint.y*6.283185,tear=.70+.30*cos(3.*angle+waterPoint.x*3.4);
   vec3 lip=mix(vec3(.08,.64,.74),vec3(1.,.93,.73),smoothstep(-.39,.26,shade.g));
   gl_FragColor=vec4(lip,shade.r*tear*.90);return;
  }
  if(shade.b>8.5){
   vec3 tint=waterPoint.y<1.5?vec3(.12,.94,1.):abs(waterPoint.y-3.)<.5?vec3(.96,.17,.94):vec3(1.,.42,.05);
   vec3 light=mix(tint,vec3(1.,.96,.74),smoothstep(.48,.83,shade.g));
   gl_FragColor=vec4(light,shade.r*.93);return;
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
   float u=waterPoint.x,az=waterPoint.y*6.283185,stage=floor(shade.g+.05);
   float inner=step(.25,shade.g-stage);
   vec3 rim=stage<.5?vec3(.036,.23,1.):stage<1.5?vec3(.0,.72,.69):
    stage<2.5?vec3(1.,.29,.03):stage<3.5?vec3(.61,.065,1.):stage<4.5?vec3(1.,.12,.035):vec3(1.,.34,.01);
   vec3 fuel=stage<.5?vec3(.09,.91,1.):stage<1.5?vec3(.4,1.,.74):
    stage<2.5?vec3(1.,.84,.16):stage<3.5?vec3(1.,.23,.79):stage<4.5?vec3(1.,.66,.08):vec3(1.,.92,.34);
   highp vec2 tube=vec2(cos(az),sin(az))*1.84;
   highp float s=u*8.-time*12.;
   float shear=foamNoise(tube+vec2(s*.41,-s*.16));
   float eddy=foamNoise(tube*2.6+vec2(s,.4*s)+shear*1.55);
   float waves=.5+.5*cos(az*3.+u*3.+1.75*shear+sin(s*1.72));
   float fine=foamNoise(tube*4.1+vec2(s*1.7,.19*s)+2.*eddy);
   float flicker=.31*eddy+.18*shear+.34*waves+.17*fine;
   float streak=smoothstep(.36,.73,flicker+.12*(1.-u));
   vec3 hot=mix(fuel,vec3(1.,.985,.85),1.-smoothstep(.03,.55,u+.20*(1.-streak)));
   vec3 shell=mix(rim,fuel,.53*streak+.38*(1.-u));
   float cutoff=1.-smoothstep(.35+.36*streak,.73+.24*streak,u);
   float opacity=mix(.015+.45*streak,.36+.55*streak,inner);
   // A choppy wake can cover one nozzle while the other is still dry.
   float wet=1.-smoothstep(-.42,.035,depthWet.y);
   vec3 gas=mix(mix(shell,hot,inner),vec3(.12,.67,.78),.37*wet);
   gl_FragColor=vec4(gas,shade.r*opacity*cutoff*(1.-.63*wet));return;
  }
  if(shade.b>4.5){
   // A stroke is a rounded patch of separate bubbles. Its edge is fully
   // transparent: no flat polygon is left standing above the free surface.
   highp vec2 p=waterPoint;
   float r=dot(p,p);
   if(r>=1.)discard;
   highp vec2 cell=p*vec2(4.8,2.45)+vec2(19.1,-37.6)*shade.g;
   float swirl=foamNoise(cell*.67);
   float clump=foamNoise(cell+vec2(swirl*1.71,.5-swirl));
   float grain=foamNoise(cell*2.93+vec2(swirl,clump)*2.4);
   float edge=1.-smoothstep(.12,.99,r);
   float lace=1.-smoothstep(.045,.16,abs(clump+.25*grain-.57));
   float f=smoothstep(.36,.73,.49*clump+.32*grain+.19*swirl);
   float alpha=shade.r*edge*(.035+.36*lace+.71*f);
   vec3 white=mix(foam,vec3(.96,.995,1.),.34+.46*grain);
   gl_FragColor=vec4(white+sun*.063*f,min(.90,alpha));return;
  }
  highp vec2 uv=waterPoint;
  highp vec2 eddy=uv*1.37+vec2(.45*sin(uv.y*.67-time*.38),.37*sin(uv.x*.8+time*.4));
  float fleck=.5+.5*sin(eddy.x*4.2+sin(eddy.y*3.1+time*.45)*1.9)*cos(eddy.y*3.72-eddy.x*.83);
  float fine=.5+.5*sin(eddy.x*12.1+eddy.y*5.7+time*.75)*sin(eddy.y*11.4-eddy.x*3.2);
  float band=1.-smoothstep(.20,1.,abs(shade.g)),v=.61*fleck+.39*fine;
  float cells=abs(sin(eddy.x*2.17+.8*sin(eddy.y*1.6))+cos(eddy.y*2.04+sin(eddy.x*1.38)));float lace=1.-smoothstep(.11,.39,cells);
  float a=shade.r*band*(.075+.49*smoothstep(.32,.70,v+band*.17)+.37*lace);
  if(shade.b>2.5){
   float jet=step(3.5,shade.b);
   float ripple=foamNoise(uv*1.24+vec2(.17,-.52)*time);
   float foamlets=foamNoise(uv*4.31+vec2(ripple*2.,time*1.47));
   float flecks=foamNoise(uv*12.3+vec2(foamlets*.72,-time*.85));
   float wear=.40*ripple+.33*foamlets+.27*flecks;
   float lace=1.-smoothstep(.026,.15,abs(foamlets+.33*flecks-.64));
   float clump=smoothstep(.46,.83,wear+.21*band);
   float spray=smoothstep(.47,.72,wear+.19*band-.13*shade.g);
   float crown=clamp(.77*clump+.40*lace+.11*band+.10*jet,0.,1.);
   vec3 cool=mix(vec3(.06,.35,.44),foam,.22+.21*ripple);
   vec3 dye=mix(cool,mix(foam,vec3(1.),.61+.24*flecks),crown);
   float weight=mix(.21+.59*crown,spray*(.19+.78*crown),jet)*smoothstep(1.5,5.,depthWet.x);
   gl_FragColor=vec4(dye,min(.93,shade.r*weight));return;
  }
  if(shade.b>1.5){float edge=lace*.50+.50*smoothstep(.4,.79,v);vec3 sheet=mix(vec3(.20,.59,.64),foam,edge*.74+.22*band);
   gl_FragColor=vec4(mix(sheet,vec3(1.,1.,.96),.48*edge),min(.91,shade.r*band*(.20+.88*edge)));return;}
  if(a<.009)discard;
  vec3 dye=mix(foam,vec3(.99,1.,.98),.16+.53*v+step(1.5,shade.b)*.12);
  gl_FragColor=vec4(dye,min(.93,a));return;
 }
 bool wetHull=material>.5&&material<.95;
 bool stream=depthWet.z<-.5;
 if((material<.5&&depthWet.y<-.13)||(wetHull&&depthWet.y<-.012))discard;
 vec3 c=shade;
 if(material<1.8){
  vec3 n=normalize(faceNormal);vec3 v=normalize(viewDir);if(dot(n,v)<0.)n=-n;
  bool leaves=material<.5&&faceNormal.z>31.;
  if(leaves){
   vec4 tex=texture2D(foliageMap,faceNormal.xy);
   if(tex.a<mix(.40,.29,smoothstep(36.,180.,depthWet.x)))discard;
   // The atlas is premultiplied before mip generation. Restore pigment
   // after filtering so the gaps between needles never acquire black rims.
   c*=tex.rgb/max(tex.a,.01);
   n=normalize(vec3(.4*v.x,.87,.4*v.z));
  }
  bool pineRock=material<.5&&depthWet.z>.5&&weather.z>=0.;
  if(pineRock){
   if(n.y<0.)n=-n;
   c=pineHills(c,n);
  }
  // Advect small wave fronts through bends, using overlapping time
  // intervals to avoid shearing the current as its bearing changes.
  float shimmer=0.;
  if(stream){
   float drop=step(2.5,-depthWet.z),rush=step(1.5,-depthWet.z);
   highp vec2 flow=normalize(streamDir+vec2(.00003));
   highp vec2 p=waterPoint;
   if(drop>.5){
    p=vec2(dot(p,vec2(-flow.y,flow.x))*2.2,(dot(p,flow)-depthWet.y)*.25);
    flow=vec2(0.,1.);
   }
   highp vec2 travel=flow*(.68+2.83*rush+.81*drop);
   highp float a=fract(time*.8),b=fract(a+.5);
   highp vec2 p0=p-travel*a,p1=p-travel*b;
   float blendFlow=abs(a*2.-1.);
   float ridge=mix(foamNoise(p0*.78),foamNoise(p1*.78),blendFlow);
   float fine=ridge;
   if(surfaceDetail>.5&&depthWet.x<330.)fine=mix(foamNoise(p0*2.34+ridge),foamNoise(p1*2.34+ridge),blendFlow);
   float turbulence=.69*ridge+.31*fine;
   float bubbles=smoothstep(.59,.86,turbulence)*(.08+.24*rush+.60*drop);
   vec2 curl=vec2(.5-ridge,fine-.5);
   n=normalize(n+vec3(curl.x,.18*drop*curl.x,curl.y)*(.31+.27*rush));
   float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
   shimmer=pow(max(dot(n,normalize(v+lightDir)),0.),42.)*.71+edge*.23;
   c=mix(c*(.89+.22*turbulence),vec3(.85,.98,.96),bubbles);
   c=mix(c,haze,.08+edge*.23);
  }
  float key=max(dot(n,lightDir),0.),lit=shadowAt(shadowPos),hemi=.5+.5*n.y;
  if(stream)lit=.37+.63*lit;
  // Combine skylight and direct irradiance in linear space. Keep
  // the dark-side colour of the art, without a constant white floor.
  vec3 ambient=mix(vec3(.113,.102,.093),vec3(.435,.517,.622),hemi*hemi);
  ambient*=.64+.36*lit;
  ambient=mix(ambient,vec3(.0045,.010,.023)*(.38+hemi)*(.45+.55*lit),night);
  vec3 direct=sun*sun*key*lit*mix(1.25,.29,night);
  c*=sqrt(ambient+direct);
  if(stream)c+=sun*lit*shimmer*(1.-.8*night);
  if(leaves){
   float through=pow(max(0.,-dot(lightDir,v)),2.);
   c*=1.03+vec3(.44,.34,.13)*through*lit;
  }
  if(material<.5&&depthWet.z>1.5&&!pineRock){
   highp vec2 stone=waterPoint+depthWet.y*vec2(.33,-.74);
   float vein=foamNoise(stone*.018);
   c*=.86+.18*vein+.12*foamNoise(stone*.046+vein);
  }
  if(material<.5&&!pineRock&&!stream&&depthWet.x<125.){
   // World-space aggregate and erosion. Fade fine frequencies before they alias.
   float nearDetail=1.-smoothstep(6.,34.,depthWet.x);
   float patch=foamNoise(waterPoint*.63);
   float grit=foamNoise(waterPoint*18.0);
   float grain=(patch-.5)*.127+(grit-.5)*.174*nearDetail;
   if(surfaceDetail>1.5&&nearDetail>.01){
    float aggregate=foamNoise(waterPoint*39.7+.27);
    float pores=1.-smoothstep(.14,.29,aggregate);
    grain+=nearDetail*(.057*(aggregate-.40)-.07*pores);
   }
   grain*=.34+.66*min(1.,surfaceDetail);
   c*=1.+grain*(1.-smoothstep(42.,125.,depthWet.x))*abs(n.y);
  }
  if(material>.5){
   // Separate clear coat, smoked glazing and brushed alloy by pigment.
   // The horizon moves continuously over the shared panel normals.
   float peak=max(shade.r,max(shade.g,shade.b));
   float glass=step(shade.r,.07)*step(.22,shade.g)*step(.32,shade.b);
   float gloss=smoothstep(.14,.52,peak)*(1.-step(1.12,peak));
   vec3 ray=reflect(-v,n);
   float facing=clamp(dot(n,v),0.,1.),edge=pow(1.-facing,3.);
   float spec=max(dot(ray,lightDir),0.);
   float sky=smoothstep(-.16,.30,ray.y);
   vec3 env=mix(vec3(.065,.109,.135),haze,sky);
   env=mix(env,vec3(.24,.51,.74),smoothstep(.14,.98,ray.y));
   float band=1.-smoothstep(.01,.20,abs(ray.y-.135));
   env=(env+vec3(.17,.22,.23)*band)*mix(1.,.36,night);
   c=mix(c,env,gloss*(.071+.30*edge)+glass*(.28+.12*edge));
   c+=sun*lit*(pow(spec,10.)*.12+pow(spec,72.)*.56)*(.22+.78*gloss);
   c+=vec3(.088,.135,.166)*edge*(.25+gloss);
   if(wetHull)c=mix(c,foam,(1.-smoothstep(0.,.085,depthWet.y))*.29);
  }
  if(material<.5&&arctic>.5&&shade.b-shade.r>.12&&shade.g-shade.r>.095){
   highp vec2 p=waterPoint,distort=vec2(sin(p.y*.14+sin(p.x*.052)),cos(p.x*.13-p.y*.067));
   vec3 film=normalize(n+vec3(.021*distort.x,0.,.023*distort.y));
   float grazing=pow(1.-max(0.,dot(film,v)),2.7),spec=pow(max(dot(film,normalize(lightDir+v)),0.),80.);
   // Break up the large glowing loops on the ice walls. Vary the scale
   // across the track and taper the finer fractures towards the horizon.
   highp vec2 vein=p*.23+distort*.36+vec2(foamNoise(p*.71),foamNoise(p*.43))*.25;
   float fissure=abs(sin(vein.x+.7*vein.y)+.66*sin(vein.y*1.36));
   float detail=1.-smoothstep(16.,68.,depthWet.x);
   float seam=(1.-smoothstep(.009,.035,fissure))*detail*smoothstep(.28,.64,foamNoise(p*.39));
   seam*=.12+.82*abs(n.y);
   c=mix(c,haze,grazing*.25);c+=vec3(.21,.27,.28)*(seam*.8+spec*.88*lit);
  }
  if(material<.5&&!stream&&depthWet.y<.82)c*=mix(.77,1.,smoothstep(.0,.82,depthWet.y));
  if(night>.5&&material>.5)c*=vec3(.72,.84,.98);
  if(material>.5&&passLight.x>.001){
   vec3 fixture=mix(vec3(.65,.91,1.),vec3(1.,.74,.44),passLight.z);
   float local=passLight.x;
   c=mix(c,c*vec3(.028,.042,.072)+fixture*.115*passLight.y*max(n.y,0.),min(1.,local*1.07));
  }
  // Close the skylight only under a roof. The daylight visible
  // through the exit must not be dimmed along with the interior.
  float roof=passShade.x*(1.-smoothstep(38.,90.,depthWet.x));
  if(material<.5)c*=mix(vec3(1.),vec3(.012,.021,.033),min(1.,roof*1.07));
  c*=mix(vec3(1.),vec3(.13,.16,.22),electricity.x);
  if(depthWet.x<120.){
   highp vec3 point=vec3(waterPoint.x,electricity.z,waterPoint.y);
   if(lightCount>0){
    vec3 pool=poolLight(point,n,v,false);
    vec3 bounce=pool*(.097+min(shade,vec3(.90))*.92);
    c=sqrt(c*c+bounce*bounce);
   }
   if(lampProfile.z>.0||rivalCount>0)c+=drivingLight(point,n)*(.058+.56*shade)*(material<.5?1.:.33);
  }
  if(electricity.y>.5)c=mix(shade*1.16+.042,vec3(.003,.005,.009),electricity.x);
  if(material>.5&&(night>.5||passLight.x>.01)&&max(shade.r,max(shade.g,shade.b))>1.12){
   c=max(c,shade*.92);
   if(shade.r>1.45&&shade.g<.12)c+=vec3(.22,.155,.065)*passLight.w;
  }
 }
 c=mix(c,overlay,tintAmount);
 // Fog settles in the valleys. Keep the high cirques above the haze.
 float altitude=material<.5?smoothstep(75.,465.,depthWet.y):0.;
 float density=.85-.32*altitude;
 vec3 mist=mix(haze,vec3(.73,.82,.89),.58*altitude);
 if(weather.z>=0.)mist=mix(vec3(.913,.87,.776),vec3(.58,.748,.879),smoothstep(45.,310.,depthWet.y));
 mist*=mix(1.,.52,night);
 mist*=1.-.85*passShade.x*(1.-smoothstep(70.,155.,depthWet.x));
 if(weather.z>=0.&&depthWet.y<195.){
  float horizon=smoothstep(2300.,4050.,depthWet.x);
  float valley=smoothstep(-1470.,-1030.,waterPoint.y)*(1.-smoothstep(94.,195.,depthWet.y));
  density=mix(density,mix(.61,1.,horizon),valley);
 }
 c=mix(c,mist,(1.-exp(-max(0.,depthWet.x-55.)*(weather.z>=0.?.00168:.00225)*airDensity))*density);
 gl_FragColor=vec4(scatterCloud(c,depthWet.x),opacity);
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
uniform highp float sunPixel;
float shadowTest(vec2 uv,float z){vec2 rg=texture2D(shadowMap,uv).rg;return step(z,rg.x+rg.y/255.);}
float shadowAt(vec3 s){
 if(useShadow<.5||min(s.x,s.y)<.003||max(s.x,s.y)>.997||s.z<0.||s.z>1.)return 1.;
 vec2 e=vec2(.43,.64)*sunPixel;float z=s.z-(.00036+1.13*sunPixel);
 return (shadowTest(s.xy+e,z)+shadowTest(s.xy-e,z)+shadowTest(s.xy+vec2(e.x,-e.y),z)+shadowTest(s.xy+vec2(-e.x,e.y),z))*.25;
}
`;
function oceanProgram(src){return src.replace('@STREET@',STREET_GLSL).replace('@WATER@',waterGLSL()).replace('@SHADOW@',SHADOW_GLSL+CLOUD_GLSL);}
