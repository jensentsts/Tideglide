// Dynamic, non-solid machinery. Only the water and wind reach the racing line.
// The normal of each duct points in the direction of its discharge.
function drawFlowMachine(mesh,r,d,t,power,lite=false){
 const pump=d.kind==='jet',sign=Math.sign(d.lane)||1,span=d.end-d.at;
 const on=smooth01(power),gust=pump?0:gustStrength(d,t);
 const steel=col(0x344d61),trim=col(0x638196),shadow=col(0x142536),white=col(0xfff8dd);
 const paint=blend(col(0xf07627),col(0x0c9e97),on),lamp=blend(col(0xffbf26),col(0x40ffd6),on);
 const blue=col(0x198caa),foam=col(0xe2ffff),light=col(0x63e2f1);
 const face=(a,b,c,e,color)=>mesh.quad(a,b,c,e,color);
 const pipe=(a,b,radius,c,n=4)=>tube(mesh,a,b,radius,radius,c,n);
 // A rigid local frame for each support, even when the water underneath moves.
 function frame(s){
  const q=r.at(s),w=drivingWidth(q);
  const y=pump?0:q.h+q.bank*w*sign;
  const p=(u,v,h)=>[q.x+q.fx*u-q.fz*v,y+h,q.z+q.fz*u+q.fx*v];
  return {p,w};
 }
 function block(p,u,v,h,du,dv,dh,c){
  const a=p(u-du,v-dv,h),b=p(u-du,v+dv,h),f=p(u+du,v+dv,h),e=p(u+du,v-dv,h);
  const top=q=>[q[0],q[1]+dh,q[2]];
  face(a,b,top(b),top(a),c);face(b,f,top(f),top(b),tone(c,.79));
  face(f,e,top(e),top(f),tone(c,.89));face(e,a,top(a),top(e),tone(c,.68));
  face(top(a),top(b),top(f),top(e),tone(c,1.14));face(a,e,f,b,tone(c,.52));
 }
 function rotor(p,lane,high,radius,angle,spin){
  const ca=Math.cos(angle),sa=Math.sin(angle),n=lite?12:pump?18:24;
  const point=(a,r,v)=>{
   const x=r*radius*Math.cos(a),z=v*radius;
   return p(ca*z-sa*x,lane+sa*z+ca*x,high+Math.sin(a)*r*radius);
  };
  // The fan is open at both ends. The pump's rear face sits in its housing.
  for(let j=0;j<n;j++){
   const a=TAU*j/n,b=TAU*(j+1)/n;
   const strip=(r,u,s,v,c)=>face(point(a,r,u),point(b,r,u),point(b,s,v),point(a,s,v),c);
   strip(1,-.28,1,.28,tone(steel,.92+.23*Math.sin(a)));
   strip(1.01,-.095,1.01,.095,j%n===Math.floor(mod(t*12,n))?white:paint);
   strip(.815,-.28,.815,.28,tone(shadow,.92-.23*Math.sin(a)));
   for(const side of pump?[-1]:[-1,1]){
    const z=side*.28,k=side*.32;
    strip(1,z,.938,k,j%Math.round(n/4)===0?white:paint);
    strip(.938,k,.866,k,j%Math.round(n/4)===0?steel:on>.1&&mod(j-t*9,5)<1.3?white:lamp);
    strip(.866,k,.815,z,trim);
   }
   if(pump)mesh.tri(point(a,.817,.23),point(b,.817,.23),point(0,0,.23),shadow);
  }
  const blades=pump?8:6;
  for(let j=0;j<blades;j++){
   const a=spin+TAU*j/blades;
   const p0=point(a,.13,-.04),p1=point(a+.60,.13,.11),mid=point(a+.20,.52,-.1),back=point(a+.67,.48,.05);
   const tip=point(a+.49,.797,-.10),end=point(a+.77,.742,.03);
   face(p0,p1,back,mid,j%2?trim:lamp);
   face(mid,back,end,tip,j%2?white:col(0xc7d9d9));
   face(point(a+.40,.69,-.118),point(a+.72,.67,.019),point(a+.77,.742,.016),point(a+.49,.797,-.114),paint);
  }
  pipe(point(0,0,-.235),point(0,0,.235),radius*.215,steel,lite?6:10);
  for(const side of pump?[-1]:[-1,1]){
   tube(mesh,point(0,0,.23*side),point(0,0,.355*side),radius*.218,radius*.108,paint,8);
   pipe(point(0,0,.35*side),point(0,0,.371*side),radius*.095,lamp,6);
  }
 }
 function mast(p,edge,top){
  block(p,0,edge,-1.11,.62,.58,2.20,steel);
  block(p,0,edge,.85,.64,.60,.34,paint);
  block(p,0,edge,1.19,.34,.32,top-1.19,steel);
  for(let k=0;k<3&&top>1.72+k*.46;k++)block(p,0,edge,1.38+k*.46,.36,.34,.21,k===1?white:lamp);
  block(p,0,edge,top-.23,.43,.43,.38,paint);
 }
 function pumpHouse(){
  const {p,w}=frame(d.at),edge=sign*(w+3.61),tip=d.lane-sign*4.82,back=edge+sign*3.04;
  const middle=(tip+back)*.5,width=Math.abs(back-tip)*.5;
  block(p,0,edge,-1.28,3.38,3.10,2.36,steel);
  block(p,0,edge,.55,3.43,3.14,.32,paint);
  block(p,.92,edge,1.04,1.53,2.56,4.71,shadow);
  for(const side of [-1,1])mast(p,edge+side*2.64,8.77);
  block(p,0,edge,6.02,.86,2.72,.37,paint);
  for(const side of [-1,1])pipe(p(-.12,edge+side*2.64,6.08),p(-.12,edge,8.23),.095,trim);
  for(let i=-2;i<=2;i++){
   const k=1.12*i;
   face(p(-3.39,edge+k-.52,.07),p(-3.39,edge+k,.07),p(-3.39,edge+k+.54,.51),p(-3.39,edge+k+.02,.51),lamp);
  }
  // The intake gets a full-speed impeller when the shutters open.
  const housing=(u,v,h)=>p(u-1.32,v,h);
  rotor(housing,edge,3.73,2.55,sign*.15,on>.005?t*4.3:.21);
  if(on<.98)for(const side of [-1,1]){
   const gap=2.04*on;
   for(let i=0;i<3;i++){
    const a=lerp(gap,2.04,i/3),b=lerp(gap,2.04,(i+1)/3);
    const half=Math.sqrt(Math.max(0,2.05**2-((a+b)*.50)**2));
    const point=(u,v)=>housing(-1.015-sign*.15*u,edge+u,3.73+side*v);
    face(point(-half,a),point(half,a),point(half,b),point(-half,b),i===0?paint:i===1?trim:steel);
   }
  }
  block(p,0,middle,7.75,.48,width,.93,steel);
  const bracing=lite?5:9;
  for(let j=0;j<bracing;j++){
   const v=lerp(back,tip,j/bracing),e=lerp(back,tip,(j+1)/bracing);
   const u=lerp(v,e,.88);
   face(p(-.51,v,7.96),p(-.51,u,7.96),p(-.51,u,8.47),p(-.51,v,8.47),mod(j-t*(on*8+3),5)<1.2?white:lamp);
   pipe(p(0,v,j%2?10.22:8.4),p(0,e,j%2?8.4:10.22),.15,paint);
  }
  pipe(p(0,back,10.22),p(0,tip,10.22),.21,steel);
  for(const side of [-1,1]){
   const lane=d.lane+side*4.2;
   block(p,0,lane,7.47,1.03,1.13,1.95,paint);
   tube(mesh,p(0,lane,7.68),p(.38,lane,7.05),.96,.76,steel,8);
   pipe(p(.38,lane,7.08),p(.52,lane,6.84),.83,lamp,8);
   block(p,-1.04,lane,7.68,.02,.9,1.44,steel);
   for(let k=0;k<3;k++)block(p,-1.08,lane,7.82+k*.45,.02,.75,.24,k===0||on>.32*k?lamp:trim);
   if(on>.02)waterSpout(p,lane,side);
  }
 }
 // Falling curtains have a common ballistic spine. The outer strands shear
 // away from the dense core as they break up over the surface.
 function waterSpout(p,lane,side){
  const reach=3+6.25*on,n=lite?5:7,segments=lite?5:7;
  const foot=p(.52+reach,lane,0),sea=waterHeight(foot[0],foot[2],t,r.id);
  const point=(i,x,dist=1)=>{
   const a=i*TAU/n+x*1.34,rad=dist*(.61+.67*x*x+.11*Math.sin(i+10*x-t*15))*on;
   const h=6.84-(6.84-sea)*(.44*x+.56*x*x);
   return p(.52+reach*x-rad*Math.cos(a),lane+rad*Math.sin(a),h-rad*.41*Math.cos(a));
  };
  const colors=[light,blue,light,foam,blue];
  for(let j=0;j<segments;j++){
   const x=j/segments,y=(j+1)/segments;
   for(let i=0;i<n;i++)face(point(i,x),point(i+1,x),point(i+1,y),point(i,y),colors[i%5]);
  }
  for(let i=0;i<(lite?8:23);i++){
   const x=mod(i*.63+t*1.12,1.1),a=i*2.4+t*.17;
   const f=u=>point(i,u,1.14+u*u*(.91+.72*Math.sin(i)));
   if(x<.92)mesh.tri(f(x),f(x+.14),point(i+.6,x+.095,1.32),foam);
   const arc=u=>p(.52+reach+(1.7+2.7*Math.sin(a))*u*on,lane+2.4*Math.cos(a)*u*on,
    sea+(1.16+.8*Math.sin(i*4))*4*u*(1-u)*on);
   const u=mod(i*.733+t*1.6,1),b=arc(u);
   mesh.tri(arc(Math.max(u-.21,0)),b,add(b,[.15*on,.13*on,side*.23*on]),i%3?foam:light);
  }
 }
 function jetTrail(){
  const rows=2*Math.ceil(span/(lite?23:17));
  for(let j=0;j<rows;j++){
   const along=mod((j+.5)*span/rows+t*23,span);
   const size=on*smooth01(Math.min(along,span-along)/4);
   if(size<.02)continue;
   const p=(u,v,h)=>signalPoint(r,d.at+along+u,d.lane+v,t,true,h);
   for(const side of [-1,1]){
    // Crests curl away from the faster current at each edge.
    const n=lite?3:5;
    let base,lip,rim;
    const seed=j*4.83+side+t*4;
    for(let k=0;k<=n;k++){
     const u=k/n,lift=Math.sin(u*Math.PI)*size,v=(4.11+.29*Math.sin(seed+4*u))*side;
     const x=(u-.44)*(8.3+Math.sin(seed)),h=.11+.53*lift;
     const a=p(x,v-.95*lift*side,.025),b=p(x,v,h);
     const c=p(x-.68*lift,v+(.49+.33*Math.sin(seed+7*k))*lift*side,.031);
     if(k){face(base,a,b,lip,k%2?light:col(0x64cdda));face(lip,b,c,rim,k%3?foam:light);}
     if(k>0&&k<n){
      const tail=p(x-1.84,v+side*(.6+.37*Math.sin(seed+k)),.063);
      mesh.tri(c,p(x-.27,v+.56*side,h+.085),tail,foam);
      if(!lite){
       const fleck=p(x-.74,v+side*(.74+.36*Math.sin(seed+k)),h+.21*Math.sin(seed+k));
       mesh.tri(fleck,add(fleck,[.06,.084,.07]),p(x-.38,v+.31*side,h),foam);
      }
     }
     base=a;lip=b;rim=c;
    }
    if(j%2===0)for(const s of [-1,1]){
     const k=s*.77;
     face(p(k,0,.096),p(k-1.2*size,side*2.54*size,.096),
      p(k-.69*size,side*2.54*size,.096),p(k+.72*size,0,.096),s>0?foam:light);
    }
   }
  }
 }
 function windTower(){
  const {p,w}=frame(d.at),overhead=r.id!==8&&r.id!==9;
  const edge=sign*(w+.85),lane=overhead?d.lane+sign*1.1:sign*(w+4.79);
  const radius=overhead?4.26:4.49,high=overhead?11.47:6.82;
  const arm=high-radius-.36,middle=(edge+lane)*.5,width=Math.abs(edge-lane)*.5;
  // On bridges and tight streets, cantilever the motor over the road.
  mast(p,edge,arm);
  block(p,0,middle,arm-.38,.57,width+.38,.66,steel);
  for(let j=0;j<6;j++){
   const a=lerp(edge,lane,j/6),b=lerp(edge,lane,(j+.9)/6);
   face(p(-.6,a,arm-.3),p(-.6,b,arm-.3),p(-.6,b,arm+.18),p(-.6,a,arm+.18),mod(j-t*7,4)<1?white:lamp);
  }
  for(const i of [-1,1]){
   pipe(p(i*.35,edge,arm-(overhead?1.48:1.16)),p(i*.35,middle,arm-.36),.17,trim);
   pipe(p(i*.35,edge,1.2),p(i*.35,sign*(w+.19),.07),.17,steel);
  }
  tube(mesh,p(0,lane,arm+.28),p(0,lane,arm+.85),.96,.71,paint,8);
  const yaw=-sign*lerp(Math.PI*.5+(overhead?.55:.45),.07,on);
  rotor(p,lane,high,radius,yaw,t*4.41+gust*.96+on*1.6);
 }
 function windsock(s){
  const {p,w}=frame(s),edge=sign*(w+.66),h=7.92;
  pipe(p(0,edge,-1.42),p(0,edge,.87),.132,steel);
  pipe(p(0,edge,.85),p(0,edge,h-.22),.093,white);
  pipe(p(0,edge,h-.27),p(0,edge,h+.41),.18,paint);
  const a=-sign*lerp(Math.PI*.5,.028,on),ca=Math.cos(a),sa=Math.sin(a);
  const fill=lerp(gust,1,on),n=lite?4:6;
  function cloth(j,k){
   const r=.73-j*.081,theta=k*TAU/n;
   const length=.87+j*(.73+.32*fill),wave=t*6-j*1.47+s;
   const side=r*Math.cos(theta)+.074*j*Math.sin(wave);
   return p(ca*length-sa*side,edge+sa*length+ca*side,
    h-(1-fill)*.069*j*j+.046*j*Math.cos(wave)+r*Math.sin(theta));
  }
  for(let i=0;i<5;i++)for(let k=0;k<n;k++){
   face(cloth(i,k),cloth(i,k+1),cloth(i+1,k+1),cloth(i+1,k),tone(i%2?white:on>.5?paint:RED,.84+.16*Math.sin(k*TAU/n)));
  }
  for(const k of [0,n/2])pipe(p(0,edge,h),cloth(0,k),.036,steel,3);
 }
 function windTrail(follow){
  const amount=follow?on:(1-on)*(.55+.45*gust);
  if(amount<.03)return;
  const count=Math.ceil(span/(lite?6.6:4.3)),snow=r.id===9;
  const color=follow?col(0x7effdf):snow?col(0x84c8ff):col(0xffcd72);
  for(let j=0;j<count;j++){
   const phase=mod(t*(follow?31/span:.58)+j*.618,1);
   const k=amount*smooth01(Math.min(phase,1-phase)*8);
   if(k<.025)continue;
   const along=span*(follow?phase:(j+.5)/count),q=r.at(d.at+along);
   const height=.63+mod(j*.823,1)*1.86,swirl=j*.517+t*4.24;
   const width=drivingWidth(q),side=follow?d.lane+Math.sin(j*4.24)*Math.min(4.9,width*.42):sign*(1-2*phase)*width;
   const length=Math.min(follow?along:2*phase*width,(follow?9:7.4)*k);
   const gustPoint=(x,rise=0,offset=0)=>{
    const u=follow?-x*length:.49*Math.sin(swirl-x*2.3)+offset;
    const v=follow?side+.27*Math.sin(swirl-x*2.1)+offset:side+sign*x*length;
    const a=r.at(d.at+along+u);
    return [a.x-a.fz*v,a.h+v*a.bank+height+.24*Math.cos(swirl-x*2.8)+rise,a.z+a.fx*v];
   };
   // A thick head and a fine vanishing tail read clearly from either side.
   const head=gustPoint(0),pieces=lite?2:4;
   let base=head,rim=gustPoint(0,.2*k,.14*k);
   if(j%3===0)for(const side of [-1,1]){
    const tip=x=>gustPoint(x,follow?.09*k:side*.63*k,follow?side*.81*k:0);
    face(gustPoint(-.09,.09*k),tip(.05),tip(.116),gustPoint(-.025,.09*k),follow?lamp:GOLD);
   }
   for(let i=1;i<=pieces;i++){
    const x=i/pieces,point=gustPoint(x),w=k*(1-x);
    const upper=gustPoint(x,.2*w,.14*w);
    const ink=i===1&&j%2?foam:color;
    if(i===pieces)mesh.tri(base,point,rim,ink);
    else face(base,point,upper,rim,ink);
    base=point;rim=upper;
   }
   if(!lite||j%2===0){
    const flap=.19*Math.cos(t*14+j);
    const a=gustPoint(-.033,.04,-.15),b=gustPoint(-.076,.27,.16);
    const leaf=follow?lamp:snow?white:j%2?GOLD:paint;
    mesh.tri(a,head,b,leaf);
    mesh.tri(a,b,gustPoint(-.044,.12+flap,.17),tone(leaf,.73));
   }
  }
 }
 if(pump){
  pumpHouse();
  if(on>.02)jetTrail();
 }else{
  windTower();
  const count=span>120?3:2;
  for(let i=1;i<=count;i++)windsock(lerp(d.at,d.end,i/(count+.24)));
  windTrail(false);
  windTrail(true);
 }
}
