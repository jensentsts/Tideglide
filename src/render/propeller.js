function propellerMesh(mesh,id,lite){
 const l=VEHICLES[id].length,hinge=[0,.42,2.23*l],hub=[0,.65,hinge[2]+.81],angle=1.13;
 const sy=Math.sin(angle),cz=Math.cos(angle),metal=col(0x536977),dark=col(0x223c43),brass=col(0xe6ad61);
 const start=mesh.data.length/STRIDE;
 tube(mesh,[-.21,hinge[1],hinge[2]],[.21,hinge[1],hinge[2]],.13,.13,metal,8);
 for(const s of [-1,1])tube(mesh,[s*.15,hinge[1],hinge[2]],[s*.07,hub[1]-.06,hub[2]-.12],.095,.07,dark,6);
 const onAxis=d=>[hub[0],hub[1]+sy*d,hub[2]+cz*d];
 tube(mesh,onAxis(-.23),onAxis(.025),.11,.135,metal,8);
 const split=mesh.data.length/STRIDE;
 tube(mesh,onAxis(.015),onAxis(.15),.11,.052,brass,8);
 const blade=(az,r,offset)=>{
  const u=r*Math.cos(az),v=r*Math.sin(az);
  return [hub[0]+u,hub[1]+v*cz+sy*offset,hub[2]-v*sy+cz*offset];
 };
 for(let i=0;i<3;i++){
  const a=i*TAU/3,p=blade(a-.40,.083,.061),q=blade(a+.48,.092,.038),s=blade(a+.60,.33,.045),t=blade(a+.26,.41,.11),tip=blade(a+.49,.432,.091);
  mesh.quad(p,q,s,t,metal);mesh.tri(t,s,tip,brass);
  if(!lite)mesh.tri(p,t,blade(a+.15,.29,.128),CHALK);
 }
 return {hinge,hub,angle,start,split,end:mesh.data.length/STRIDE};
}
function pivotTransform(tr,basis,pivot){
 const rotate=(m,[x,y,z])=>[m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
 const p=rotate(basis,pivot),offset=pivot.map((value,i)=>value-p[i]);
 return {o:add(tr.o,rotate(tr.m,offset)),m:[...rotate(tr.m,basis.slice(0,3)),...rotate(tr.m,basis.slice(3,6)),...rotate(tr.m,basis.slice(6,9))]};
}
function drawPropeller(prop,tr,wet,spin,draw){
 const angle=wet*prop.angle,c=Math.cos(angle),s=Math.sin(angle);
 const leg=pivotTransform(tr,[1,0,0,0,c,s,0,-s,c],prop.hinge);
 draw(prop.leg,leg,prop.start);
 const y=Math.sin(prop.angle),z=Math.cos(prop.angle),co=Math.cos(spin),sn=Math.sin(spin),v=1-co;
 const rotor=pivotTransform(leg,[co,z*sn,-y*sn,-z*sn,co+y*y*v,y*z*v,y*sn,y*z*v,co+z*z*v],prop.hub);
 draw(prop.blades,rotor,prop.split);
}
