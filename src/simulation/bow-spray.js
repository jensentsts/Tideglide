// A cross-section of the spray sheet at the chine, shared by the mesh and its breaking droplets.
function bowFlow(b,model,side,t){
 const speed=smooth01((b.speed-2)/23),wet=b.flight?0:(1-b.land)*b.contact;
 const load=speed*wet;if(load<.025)return null;
 const turn=clamp(-side*b.slip/.52,-1,1)*(.38+.62*b.slide);
 const thrust=clamp(Math.max(b.jet,(b.reverse?-b.forwardAccel:b.forwardAccel)/17),0,1);
 const pressure=load*(1+.75*Math.max(0,turn)+.34*Math.min(0,turn));
 const yaw=motionHeading(b),fx=Math.sin(yaw),fz=-Math.cos(yaw);
 return {x:b.x,z:b.z,fx,fz,side,t,width:model.width,length:model.length,load,pressure,
  fan:(1.10+.83*speed+.60*thrust+.56*Math.max(0,turn))*pressure,
  lift:(.62+.57*speed+.55*thrust+.80*Math.max(0,turn)+.24*b.slam)*pressure,
  sweep:.36+.47*speed+.31*thrust,phase:side*1.43};
}
function bowSection(f,u){
 const entry=smooth01(u/.26),release=smooth01((u-.56)/.44);
 const arch=entry*(.68+.40*Math.sin(Math.PI*u))*(1-.79*release);
 const roll=.54*Math.sin(17*u-8.9*f.t+f.phase)+.29*Math.sin(37*u-14.6*f.t-f.phase)+.17*Math.sin(55*u-17.4*f.t);
 const along=(2.70-4.64*u)*f.length-.44*release*f.load;
 const side=f.side*((.54+.78*smooth01(u/.30)-.21*release)*f.width+.27*release*f.fan);
 const rootX=f.x+along*f.fx-side*f.fz,rootZ=f.z+along*f.fz+side*f.fx;
 // After breaking, the crest keeps moving out and astern as it settles into the wake.
 const fan=entry*f.fan*(.49+.72*u)*(.96+.09*roll);
 const aft=fan*(f.sweep+.23+.51*u)+u*u*f.load*.68;
 return {x:rootX,z:rootZ,dx:-f.fz*f.side*fan-f.fx*aft,dz:f.fx*f.side*fan-f.fz*aft,
  height:arch*f.lift*(.87+.19*roll),ink:f.load*entry*(1-smooth01((u-.71)/.29)),roll};
}
