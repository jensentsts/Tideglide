// Masses are measured in multiples of referenceMassKg. All contact velocities
// include yaw at the contact point. A null second body represents a fixed wall.
function solveContact(a,b,h,invA,invB,inertiaA,inertiaB,restitution,friction){
 const {x,z,nx,nz}=h,ax=x-a.x,az=z-a.z,bx=inertiaB?x-b.x:0,bz=inertiaB?z-b.z:0;
 const armA=ax*nz-az*nx,armB=bx*nz-bz*nx,leverA=ax*nx+az*nz,leverB=bx*nx+bz*nz;
 const av=a.omega||0,bv=b?.omega||0,vx=a.vx-av*az-(b?.vx||0)+bv*bz,vz=a.vz+av*ax-(b?.vz||0)-bv*bx;
 const closing=-(vx*nx+vz*nz),slide=-nz*vx+nx*vz;
 if(closing<=0)return {closing:0,slide,normal:0,tangent:0};
 const inverseMass=invA+invB;
 const normal=(1+restitution)*closing/(inverseMass+armA*armA*inertiaA+armB*armB*inertiaB);
 // The normal impulse may change tangential speed at an eccentric contact.
 const after=slide+normal*(armA*leverA*inertiaA+armB*leverB*inertiaB);
 const tangent=clamp(-after/(inverseMass+leverA*leverA*inertiaA+leverB*leverB*inertiaB),-friction*normal,friction*normal);
 const jx=normal*nx-tangent*nz,jz=normal*nz+tangent*nx;
 a.vx+=jx*invA;a.vz+=jz*invA;
 if(inertiaA)a.omega=av+(ax*jz-az*jx)*inertiaA;
 if(b){b.vx-=jx*invB;b.vz-=jz*invB;if(inertiaB)b.omega=bv-(bx*jz-bz*jx)*inertiaB;}
 return {closing,slide,normal,tangent};
}
function contactFriction(b){
 return b.surface==='ice'?.075:b.land<.5?.18:.38;
}
function yawInverse(model){
 return 1/(model.mass*(4*model.width**2+30.25*model.length**2)/12);
}
