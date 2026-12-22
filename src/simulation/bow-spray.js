// The free surface carries the displacement itself. These samples locate
// aerated water at the chine and give the outward velocity of its droplets.
function bowFlow(b,model,side,t){
 const speed=smooth01((b.speed-1.8)/32),wet=b.flight?0:(1-b.land)*b.contact;
 const slam=sat(b.slam||0),load=wet*speed;if(load<.012)return null;
 const slip=clamp(-side*b.slip/.52,-1,1)*(.45+.55*b.slide);
 const thrust=sat(Math.max(b.jet,(b.reverse?-b.forwardAccel:b.forwardAccel)/17));
 const support=side<0?b.portLoad:b.starboardLoad;
 const pressure=load*(1+.62*slip)*(.64+.36*sat(support??1))*(1+.23*slam);
 const yaw=motionHeading(b),fx=Math.sin(yaw),fz=-Math.cos(yaw);
 return {x:b.x,z:b.z,fx,fz,side,t,width:model.width,length:model.length,load,pressure,
  fan:(.55+.97*speed+.26*thrust)*pressure,
  lift:(.048+.087*speed+.053*thrust+.074*Math.max(0,slip)+.11*slam)*pressure,
  sweep:.42+.58*speed+.19*thrust,phase:side*1.43+model.width};
}
function bowSection(f,u){
 const entry=smooth01(u/.25),release=smooth01((u-.26)/.74);
 const roll=.59*Math.sin(14*u-8*f.t+f.phase)+.28*Math.sin(25*u-17*f.t-f.phase)+.13*Math.sin(47*u-21*f.t);
 const along=(2.48-4.63*u)*f.length;
 const side=f.side*((.41+.84*smooth01(u/.35))*f.width+.06*release*f.fan);
 const x=f.x+along*f.fx-side*f.fz,z=f.z+along*f.fz+side*f.fx;
 const fan=entry*f.fan*(.38+1.15*u)*(.97+.10*roll);
 const aft=(entry*.11+u*u*.83)*f.sweep;
 const height=entry*f.lift*(1-release)*(.94+.27*roll);
 return {x,z,dx:-f.fz*f.side*fan-f.fx*aft,dz:f.fx*f.side*fan-f.fz*aft,height,roll,
  ink:Math.min(1.15,f.pressure*1.05)*entry*(1-smooth01((u-.54)/.46))};
}
