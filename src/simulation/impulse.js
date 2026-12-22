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
// A rigid roadside surface sheds the inward component. A shallow brush
// loads the tyres against the wall, so the nose tracks it without spinning.
// Floating markers and other vehicles still exchange a full two-body impulse.
function roadImpact(a,c,kind){
 const b=a.b,{nx,nz}=c,normal=b.vx*nx+b.vz*nz,slide=b.vz*nx-b.vx*nz;
 const speed=Math.hypot(normal,slide),ratio=Math.max(0,-normal)/Math.max(1,speed);
 const load=smooth01((ratio-.12)/.50),glance=ratio<.245&&Math.abs(slide)>8&&!b.tumbling;
 // When pinned nose first, the steerable wheels need some lock even at
 // crawling speed. Release the extra authority as soon as the nose clears.
 if(!b.flight&&normal<0&&(Math.sin(b.yaw)*nx-Math.cos(b.yaw)*nz)<-.63)b.pinnedUntil=a.seaTime+.38;
 // Paint brushes slide freely. Once the sidewall is squeezed against
 // a guard the tyre scrubs speed even if the blow is still oblique.
 const scrub=kind==='rail'?smooth01((ratio-.08)/.17):load;
 const friction=(kind==='rail'?.032:.058)+scrub*contactFriction(b)*.79;
 const hit=solveContact(b,null,c,1/a.model.mass,0,yawInverse(a.model)*(.06+.24*load),0,.025+.29*load,friction);
 if(hit.normal>0){
  b.omega=clamp(b.omega,-2.8,2.8);
  if(glance&&!b.flight){
   const tangent=Math.atan2(-nz*Math.sign(slide),-nx*Math.sign(slide));
   const error=wrap(tangent-motionHeading(b));
   if(Math.abs(error)<.65)b.omega=lerp(b.omega,clamp(error*9,-1.8,1.8),.43);
  }
 }
 hit.scrape=glance;
 if(glance&&normal<.5&&a.seaTime-(a.hitSpot?.t??-Infinity)>(a.hitSpot?.scrape?.065:.18)){
  a.hitSpot={kind,x:c.x,y:c.y??b.y+.31,z:c.z,nx,nz,wet:false,scrape:true,
   strength:clamp(.24+Math.abs(slide)*.012+.016*hit.closing,.32,.93),
   vx:-nz*slide,vz:nx*slide,t:a.seaTime};
 }
 return hit;
}
