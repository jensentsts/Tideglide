function propellerMesh(mesh,id,lite){
 const l=VEHICLES[id].length,hinge=[0,.14,1.73*l],hub=[0,.145,hinge[2]+.695],angle=1.30;
 const sy=Math.sin(angle),cz=Math.cos(angle),metal=col(0x5f7a8d),dark=col(0x172b38),brass=col(0xe6ad61);
 const start=mesh.data.length/STRIDE;
 tube(mesh,[-.21,hinge[1],hinge[2]],[.21,hinge[1],hinge[2]],.13,.13,metal,8);
 for(const s of [-1,1])tube(mesh,[s*.15,hinge[1],hinge[2]],[s*.07,hub[1]-.06,hub[2]-.12],.095,.07,dark,6);
 const onAxis=d=>[hub[0],hub[1]+sy*d,hub[2]+cz*d];
 tube(mesh,onAxis(-.23),onAxis(.025),.10,.127,dark,10);
 const split=mesh.data.length/STRIDE;
 tube(mesh,onAxis(.015),onAxis(.087),.114,.10,metal,10);
 tube(mesh,onAxis(.087),onAxis(.133),.083,.056,brass,10);
 const blade=(az,r,offset)=>{
  const u=r*Math.cos(az),v=r*Math.sin(az);
  return [hub[0]+u,hub[1]+v*cz+sy*offset,hub[2]-v*sy+cz*offset];
 };
 // Swept blades with a pitched root and a rounded, brass-tipped edge.
 for(let i=0;i<4;i++){
  const a=i*TAU/4;
  const sections=[[.086,.0,.52],[.194,.12,.39],[.312,.31,.31],[.378,.51,.235],[.408,.58,.116]];
  const rows=sections.map(([r,sweep,half])=>[blade(a+sweep-half,r,.098),blade(a+sweep,r,.078),blade(a+sweep+half,r,.018)]);
  carPanel(mesh,rows,(j,k)=>j===3?brass:k?dark:metal);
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
