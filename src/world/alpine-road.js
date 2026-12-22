function flywayMesh(r){
 const mesh=new Mesh(),f=flyway,deck=col(0x50646a),edge=col(0xe88f56);
 const point=(s,l,up=0)=>{const q=r.at(s),d=q.w*f.lane+l,x=q.x-q.fz*d,z=q.z+q.fx*d;
  return [x,ridgeSurface(x,z).h+flywayProfile(s).h+up,z];};
 for(const [start,end] of [[f.start,f.lip],[f.landing,f.end]]){
  const count=Math.ceil((end-start)/3);for(let j=0;j<count;j++){
   const s=lerp(start,end,j/count),t=lerp(start,end,(j+1)/count),half=f.half;
   for(const d of [-half,0]){
    const e=d+half;
    mesh.quad(point(s,d),point(t,d),point(t,e),point(s,e),deck);
    mesh.quad(point(s,d,-.52),point(s,e,-.52),point(t,e,-.52),point(t,d,-.52),NAVY);
    for(const cut of [s,t])if(cut===f.lip||cut===f.landing){
     mesh.quad(point(cut,d),point(cut,e),point(cut,e,-.52),point(cut,d,-.52),edge);
    }
   }
   for(const side of [-1,1]){
    const d=side*half;
    mesh.quad(point(s,d),point(t,d),point(t,d,-.52),point(s,d,-.52),NAVY);
    mesh.quad(point(s,d,.045),point(t,d,.045),point(t,d*.89,.045),point(s,d*.89,.045),j%4<2?edge:CHALK);
    // The lower carriageway stays open. Cantilever each beam off the
    // outside shoulder, clear of the centre line and both racing lanes.
    if(side===1&&start===f.landing&&s<f.descent&&j%7===1){
     const q=r.at(s),offset=drivingWidth(q)+1.55-q.w*f.lane;
     const top=point(s,offset,-.50),shoe=point(s,-half+.34,-.6);
     const base=ridgeSurface(top[0],top[2]).h;
     cyl(mesh,top[0],base-.34,top[2],top[1]-base+.35,.46,.36,NAVY,7);
     tube(mesh,top,shoe,.36,.23,NAVY,5);
     tube(mesh,add(top,[0,-2.41,0]),point(s,0,-.67),.254,.19,edge,5);
    }
   }
   if(j%3===0&&(start===f.start||s<f.landing+18))for(const sign of [-1,1])
    mesh.quad(point(s,sign*half*.67,.06),point(s+.65,sign*half*.67,.06),point(s+2.1,0,.06),point(s+1.45,0,.06),start===f.start?GOLD:MINT);
  }
 }
 return mesh.seal();
}
function iceCavern(r,start,end){
 const m=new Mesh(),count=Math.ceil((end-start)/8),ice=[0x497f99,0x659bb0,0x81b7c4,0x9bcbd0,0x80b2c1,0x59899e].map(col);
 const row=(s,i)=>iceArch(r,s,i);
 let previous=row(start,0);
 for(let i=1;i<=count;i++){const s=lerp(start,end,i/count),next=row(s,i);
  const centre=r.at(s),shelter=1-.34*smooth01(Math.min(s-start,end-s)/35);
  for(let j=0;j<next.length-1;j++){
   const k=ice[j<4?j:Math.min(5,8-j)],shift=(.95+.08*Math.sin(i*.48+j*.75))*shelter;
   m.tri(previous[j],next[j],next[j+1],tone(k,shift));m.tri(previous[j],next[j+1],previous[j+1],tone(k,shift+.045));
   if((j===1||j===5)&&i%4===2){
    const onFace=(u,v)=>{const a=previous[j],b=next[j],c=next[j+1],p=a.map((x,k)=>x*(1-u-v)+u*b[k]+v*c[k]);
     return [lerp(p[0],centre.x,.014),p[1]-.045,lerp(p[2],centre.z,.014)];};
    const joint=onFace(.33,.39);tube(m,onFace(.14,.13),joint,.065,.043,col(0xd7f2ef),4);
    tube(m,joint,onFace(.12,.80),.043,.018,col(0xbde7eb),4);tube(m,joint,onFace(.51,.35),.033,.012,col(0xd7f2ef),4);
   }
  }
  if(i%6===2){const side=i%12<6?-1:1,d=side*drivingWidth(centre);
   for(let j=0;j<3;j++){
    const x=centre.x-centre.fz*d+centre.fx*j*.57,z=centre.z+centre.fx*d+centre.fz*j*.57,y=centre.h+centre.bank*d;
    const tip=[x-centre.fz*side*(.28+j*.16),y+1.05+.47*j,z+centre.fx*side*(.28+j*.16)];
    tube(m,[x,y-.08,z],tip,.18+j*.08,.12,col(0x90d6de),5);tube(m,tip,[tip[0],tip[1]+.41,tip[2]],.12,0,CHALK,5);
   }
  }
  if(i%2===1)for(const j of [2,5]){const a=next[j],b=next[j+1],tip=lerp(.16,.81,(i*17+j*9)%23/22),p=a.map((v,k)=>lerp(v,b[k],tip));
   tube(m,[p[0],p[1]+.12,p[2]],[p[0]+.25,p[1]-(1.05+(i+j)%4*.44),p[2]],.48,0,CHALK,6);}
  previous=next;
 }
 lightBand(m,0,4+r.caves.findIndex(v=>v[0]===start));
 return m.seal();
}
function quarryMesh(r){
 const m=new Mesh(),stone=[0x9d826f,0xbfaa8f,0x85786d,0xc0ae93,0xa79782].map(col);
 for(let i=0;i<13;i++){
  const s=1550+9*i,t=s+9,qa=r.at(s),qb=r.at(t);
  const face=(u,q,j,index)=>{const d=q.w+7.5+[0,.8,3.7,4.6,8.2,10.4,16][j]+.50*Math.sin(index*.75+j);
   return quarryPoint(r,u,d,[-.4,3.3,3.5,7.5,7.7,11.0,11.2][j]*(.51+.45*Math.sin(index/13*Math.PI)));};
  for(let j=0;j<6;j++)m.quad(face(s,qa,j,i),face(t,qb,j,i+1),face(t,qb,j+1,i+1),face(s,qa,j+1,i),tone(stone[j%5],.95+.055*Math.sin(i*.91+j)));
 }
 if(pinePartner(r)){markAlpine(m,0);polishHills([m]);}
 for(let s=1550;s<1671;s+=10.8){
  const q=r.at(s),l=-q.w*.68,u=q.w*(.38+.22*Math.sin(s));
  m.quad(quarryPoint(r,s,l,.045),quarryPoint(r,s+.19,l,.045),quarryPoint(r,s+1.1,u,.045),quarryPoint(r,s+.88,u,.045),col(0x756e62));
 }
 for(const [s,sign] of [[445,-1],[496,1],[552,1]]){
  const q=r.at(s),d=sign*(q.w+8.5),base=quarryPoint(r,s,d),ends=col(0xd4a670),bark=col(0x82624d);
  for(let row=0;row<2;row++)for(let j=0;j<4-row;j++){
   const normal=(j-(3-row)/2)*.87,h=base[1]-.03+.45+row*.74;
   const at=(l,y=h)=>[base[0]+q.fx*l-q.fz*normal,y,base[2]+q.fz*l+q.fx*normal];
   tube(m,at(5.2),at(-5.2),.44,.42,bark,7);tube(m,at(-5.18),at(-5.26),.385,.38,ends,7);
   if(j%2===0)tube(m,at(-5.26),at(-5.30),.21,.19,col(0xb7885e),6);
  }
 }return m.seal();
}
