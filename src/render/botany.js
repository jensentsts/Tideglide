// Four 256x512 fir portraits above eight 256x256 branch and ground-cover
// studies. Draw once per GL context. All pigments and seeds are local so
// the atlas needs no network, image decoding, or changes to a course RNG.
const foliageTiles={fir:0,spruce:1,larch:2,snow:3,spray:4,leaves:5,rose:6,peach:7,grass:8,meadow:9,reeds:10,fern:11};
function foliageCanvas(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const c=canvas.getContext('2d'),random=rng(579102),range=(a,b)=>lerp(a,b,random());
 const ink=(rgb,s)=>'rgb('+rgb.map(x=>Math.min(255,Math.round(x*s))).join(',')+')';
 function stroke(x,y,a,b,u,v,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a,b,u,v);c.stroke();
 }
 function oval(x,y,a,b,angle,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,angle,0,TAU);c.fill();
 }
 // A limb has a downturned spine and upturned shoots. Lighting varies
 // between fans, individual tips, and the two sides of the crown.
 function limb(x,y,length,drop,scale,palette,shade,snow){
  const sag=range(.15,.51)*scale,bias=range(-.5,.5)*scale;
  const point=t=>[x+length*t,y+drop*t+4*t*(1-t)*sag];
  stroke(x,y,x+.46*length,y+.5*drop+2*sag,x+length,y+drop,'#5b4233',Math.max(.84,scale*.18));
  const count=6+Math.round(Math.abs(length)*.15);
  for(let i=0;i<count;i++){
   const t=(i+random())/count,[px,py]=point(t),dir=i%2?1:-1;
   const w=scale*range(.72,1.6)*(1.15-.54*t),ax=px+length*range(.03,.16),ay=py+bias+dir*w;
   const pigment=ink(palette,shade*range(.64,1.12));
   stroke(px,py,ax,py+w*.25,ax,ay,pigment,.47*w);
   for(let j=0;j<5;j++){
    const u=.18+.18*j,a=lerp(px,ax,u),b=lerp(py,ay,u);
    const dx=w*range(-.56,.65),dy=w*range(.14,.84);
    stroke(a,b,a+dx*.75,b+.32*w,a+dx,b+dy*dir,
     snow&&dir<0&&j>1?ink([207,228,236],.76+.25*random()):ink(palette,shade*range(.78,1.46)),w*range(.1,.26)+.48);
   }
  }
 }
 function conifer(style){
  const lean=range(-9,9),larch=style===2,snow=style===3;
  const rgb=[[52,103,77],[38,89,76],[207,134,47],[61,107,101]][style];
  const stem=t=>[128+lean*t+1.4*Math.sin(8*t),501-486*t],top=stem(1);
  for(let j=0;j<12;j++){
   const a=stem(j/12),b=stem((j+1)/12);
   stroke(...a,...b,...b,'#574435',9.5-.79*j);
   stroke(a[0]+2,a[1],...b,b[0]+1,b[1],'#826043',1.6);
  }
  const ranks=larch?17:22,base=larch?.20:style===1?.075:.13;
  for(let j=0;j<ranks;j++){
   const u=j/ranks,t=lerp(base,.984,u),[x,y]=stem(t);
   const span=(larch?92:96)*(1-.91*u)*(.91+.09*Math.sin(9*u+.4));
   for(const i of [2,1,3,0,4,5]){
    const a=j*2.405+i*TAU/6+range(-.25,.25),v=Math.sin(a),w=Math.cos(a);
    const reach=span*range(.78,1.14),depth=(style===1?.51:.28)+range(-.09,.23);
    limb(x,y+range(-4,4),reach*w,reach*(depth+.21*v),(.58+.65*random())*(9-5*u),
     rgb,(.73+.47*u+.10*w+.07*v)*range(.91,1.13),snow);
   }
  }
  for(let i=0;i<12;i++)limb(top[0],top[1]+i*3,(i%2?1:-1)*(3+i*1.3),i*.72,2.6,rgb,1.09,snow);
 }
 function flowers(x,y,amount,palette,light){
  const shade=ink(palette,.76*light),petal=ink(palette,light),rim=ink(palette,1.15*light);
  for(let i=0;i<amount;i++){
   const a=i*2.4,d=Math.sqrt(i/amount)*15,px=x+d*Math.cos(a),py=y+d*.74*Math.sin(a);
   const r=range(1.6,3.6);
   oval(px,py+.5,r*1.75,r*1.35,a,shade);
   for(let j=0;j<5;j++){
    const b=a+j*TAU/5;
    oval(px+r*Math.cos(b),py+r*Math.sin(b),r,r*.79,b,j>2?rim:petal);
   }
   oval(px,py,.85,.76,0,'#ffdf81');
  }
 }
 function canopy(style){
  const bloom=style!==5,rose=style===6,back=bloom?[50,99,60]:[80,133,65];
  // Unequal lobes leave windows of sky between twigs without a
  // hard circular outline. Paired leaves follow their own twig.
  const clumps=[];
  for(let j=0;j<30;j++){
   const a=j*2.39,r=Math.sqrt(j/30)*range(58,94);
   const x=128+r*Math.cos(a),y=121+.86*r*Math.sin(a);
   stroke(128,218,x*.74+28,175,x,y,'#584736',range(1.5,3.4));
   clumps.push({x,y,light:.68+.6*(1-y/240)+range(-.1,.18)});
  }
  for(const {x,y,light} of clumps){
   for(let i=0;i<17;i++){
    const a=i*2.4,r=range(16,37),dx=Math.cos(a)*r,dy=Math.sin(a)*r*.82-3;
    stroke(x,y,x+dx*.6,y+dy*.7,x+dx,y+dy,ink(back,.52*light),1.7);
    for(let n=0;n<5;n++){
     const t=.32+.16*n,angle=a+(n%2?-.81:.72);
     oval(x+dx*t+4*Math.cos(angle),y+dy*t+5*Math.sin(angle),
      range(4.6,8.2),range(2,4.7),angle,ink(back,light*range(.61,1.37)));
    }
   }
   if(bloom){
    const petal=rose?[250,129,155]:[255,209,179];
    for(let j=0;j<4;j++)flowers(x+range(-19,19),y+range(-25,12),9,petal,light*range(.87,1.15));
   }
  }
 }
 function herbs(style){
  const reed=style===10,fern=style===11,meadow=style===9;
  const hue=reed?[142,148,73]:fern?[67,122,60]:[117,150,63];
  for(let j=0;j<(fern?17:90);j++){
   const x=range(67,190),y=range(211,246),px=clamp(x+range(-76,76),13,242);
   const py=range(27,178)+Math.abs(px-128)*.19,mx=lerp(x,px,.38),my=py-range(7,19);
   const light=range(.52,1.16);
   c.fillStyle=ink(hue,light);c.beginPath();c.moveTo(x-3,y);c.quadraticCurveTo(mx-5,my,px,py);
   c.quadraticCurveTo(mx+4,my+4,x+4,y);c.fill();
   if(fern)for(let i=1;i<15;i++){
    const u=i/16,a=lerp(lerp(x,mx,u),lerp(mx,px,u),u),b=lerp(lerp(y,my,u),lerp(my,py,u),u);
    for(const side of [-1,1])oval(a+side*8,b,13-7*u,2.9-u,side*-.58,ink(hue,light*range(.74,1.27)));
   }else if(reed&&j%4===1)oval(px,py,2.8,13,(px-mx)*.01,ink([215,183,112],light));
   else if(meadow&&j%6===0)flowers(px,py,3,j%3===0?[249,210,86]:[255,245,214],range(.88,1.07));
  }
 }
 for(let i=0;i<12;i++){
  c.save();c.translate((i%4)*256,i<4?0:i<8?512:768);c.lineCap='round';
  const height=i<4?512:256;c.beginPath();c.rect(6,6,244,height-12);c.clip();
  if(i<4)conifer(i);
  else if(i===4){
   for(let j=0;j<10;j++)limb(128,207,Math.sin(j*2.4)*range(50,92),-range(85,155),13,[55,108,77],.75+.046*j,false);
  }else if(i<8)canopy(i);
  else herbs(i);
  c.restore();
 }
 return canvas;
}
function foliageTexture(gl){
 const texture=gl.createTexture(),premultiply=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
 gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,foliageCanvas());
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiply);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
 return texture;
}
// Only the uploaded copy carries the texture coordinates. Keep unit
// normals in the CPU mesh for camera queries, testing and other readers.
function packFoliage(data,offset,bands){
 for(let i=0;i<bands.length;i+=2){
  const tile=bands[i+1]&15,x=(tile%4)*.25,y=tile<4?0:tile<8?.5:.75,h=tile<4?.5:.25;
  for(let j=0;j<6;j++){
   const v=offset+bands[i]+j*STRIDE,top=j===2||j>=4,right=j===1||j===2||j===4;
   data[v+6]=x+(right?.25:0);data[v+7]=y+(top?0:h);data[v+8]=32+(top?1:0);
  }
 }
}
// Remove optional foliage at upload time. Retain the original offsets in
// cached parts so switching detail levels doesn't rebuild a whole course.
function foliageBlocks(parts,joined,level){
 const data=joined.data;
 let offset=0,write=0;
 const blocks=parts.map(part=>{
  const first=write/STRIDE,end=offset+part.data.length,bands=part.botany;
  let read=offset;
  if(bands){
   packFoliage(data,offset,bands);
   if(level<2)for(let i=0;i<bands.length;i+=2){
    if((bands[i+1]>>4)<=level)continue;
    const skip=offset+bands[i];
    if(read!==write&&skip>read)data.copyWithin(write,read,skip);
    write+=skip-read;read=skip+6*STRIDE;
   }
  }
  if(write!==read&&end>read)data.copyWithin(write,read,end);
  write+=end-read;offset=end;
  return {first,count:write/STRIDE-first,bounds:part.bounds};
 });
 joined.data=data.subarray(0,write);
 return blocks;
}
function stemSeed(x,z){
 return rng((Math.round(x*37)*73856093^Math.round(z*41)*19349663)>>>0);
}
// The fan is fixed to the branch in world space. Cross and tilt several
// fans so a driver can pass beside or above a tree without it rotating.
function leafFan(m,p,span,rise,tile,tint,level=0){
 (m.botany??=[]).push(m.data.length,tile|(level<<4));
 const a=sub(p,span),b=add(p,span);
 m.quad(a,b,add(b,rise),add(a,rise),tint);
}
function plantClump(m,p,r,h,tile,tint,angle,level=0){
 const crown=tile>=foliageTiles.leaves&&tile<=foliageTiles.peach;
 for(let j=0;j<3;j++){
  const a=angle+j*2.09,c=Math.cos(a),s=Math.sin(a),tilt=crown?.73:.29;
  const v=[r*c,.12*h*Math.sin(a+1),r*s],w=[-tilt*r*s,h*(1-.07*j),tilt*r*c];
  const detail=Math.min(2,level+(j===2?1:0));
  leafFan(m,add(p,[.14*s*r,-.1*h,-.14*c*r]),v,w,tile,tone(tint,1-.056*j),detail);
 }
 // An oblique upper canopy closes the crown from elevated chase cameras.
 if(crown){
  const c=Math.cos(angle),s=Math.sin(angle);
  leafFan(m,add(p,[s*r,.41*h,-c*r]),[r*c,0,r*s],[-2*r*s,.31*h,2*r*c],tile,tint,level);
 }
}
function plantFir(m,x,y,z,h,phase,tile,near){
 const angle=phase*TAU,size=h*(.27+.054*Math.sin(17*phase+x*.28));
 const tint=[.92+.2*phase,.94+.15*phase,.94+.13*phase];
 const root=[x,y-h*.022,z],tip=[.036*Math.cos(angle)*h,h*1.04,.033*Math.sin(angle)*h];
 if(near){
  const base=[x,y-h*.23,z];
  tube(m,base,add(root,mul(tip,.71)),h*.024,h*.006,col(0x684b38),5);
 }
 for(let j=0;j<3;j++){
  const a=angle+j*2.06,c=Math.cos(a),s=Math.sin(a);
  const w=size*(1+.13*Math.sin(j*3+phase*23));
  const layer=tile<2&&j===1?1-tile:tile;
  leafFan(m,root,[w*c,0,w*s],mul(tip,1-.041*j),layer,tone(tint,1-.045*j),j<2?0:near?1:2);
 }
 if(!near)return;
 // Offset boughs give the trunk real depth up close and break up the
 // outline against the sky. Larches use a different autumn pigment.
 const needle=tile===2?[3.75,1.34,.52]:tile===3?[1.58,1.55,1.85]:[1,1,1];
 for(let i=0;i<10;i++){
  const a=angle+2.4*i,c=Math.cos(a),s=Math.sin(a),u=.26+.054*i,d=size*(1.09-u);
  const start=add(root,mul(tip,u)),out=[c*d,-.28*d,s*d];
  leafFan(m,add(start,mul(out,.25)),[-s*d*.51,.1*d,c*d*.51],
   [1.04*out[0],out[1]+(i%2?.13:-.39)*d,1.04*out[2]],foliageTiles.spray,tone(needle,.79+u*.4),i%2?2:1);
 }
}
function floweringCrown(m,p,h,r,color,style,random,level=0){
 const angle=random()*TAU;
 plantClump(m,p,r,h,style,color,angle,level);
 // A lower, smaller cluster sits off axis. This prevents each canopy
 // being a single ball of blossom even in the absence of wind.
 const shift=[.53*r*Math.cos(angle),.17*h,.53*r*Math.sin(angle)];
 plantClump(m,add(p,shift),r*.62,h*.63,style,tone(color,.88),angle+.61,Math.min(2,level+1));
}
function orchardCrown(m,x,y,z,h,color,dry=false,flower=false,near=true){
 const random=stemSeed(x,z),root=[x,y-h*.08,z],bark=col(dry?0x795238:0x614334);
 const tint=flower?[1.07,1,1.02]:blend([1.02,1,.97],mul(color,1.85),.43);
 const trunk=add(root,[h*.03,h*.44,h*.02]);
 if(!near){
  tube(m,root,add(trunk,[0,.22*h,0]),h*.033,h*.016,bark,4);
  plantClump(m,add(trunk,[0,.01*h,0]),h*(dry?.38:.45),h*.69,foliageTiles.leaves,tint,random()*TAU);
  return;
 }
 tube(m,root,trunk,h*.036,h*.021,bark,5);
 for(let j=0;j<5;j++){
  const a=j*2.4+.53*random(),d=h*(j===4?.034:.12+.077*random());
  const tip=[x+Math.cos(a)*d,y+h*(j===4?.68:.415+.15*random()),z+Math.sin(a)*d];
  tube(m,trunk,tip,.018*h,.003*h,tone(bark,1.07),3);
  const style=flower&&j!==1?foliageTiles.peach:foliageTiles.leaves;
  plantClump(m,add(tip,[0,-.063*h,0]),h*(dry?.205:.26),h*(.36+.11*random()),style,
   tone(tint,.84+.23*random()),a,j===3||j===1?1:0);
 }
}
function gardenRhododendron(m,p,h,d){
 const tall=h>1,random=rng(87631+73*d),rose=random()<.66;
 const wood=col(0x73513f),dark=col(0x513832),axis=random()*TAU;
 const stem=p(.19,.07,h*.58);
 if(tall){
  const knee=p(-.16,-.1,h*.26);
  tube(m,p(0,0,-1.44),knee,.235,.18,dark,7);
  tube(m,knee,stem,.18,.12,wood,7);
 }
 for(let j=0;j<(tall?9:6);j++){
  const a=axis+j*2.4,r=(tall?2.42:1.56)*Math.sqrt(j/9),u=r*Math.cos(a),v=r*Math.sin(a);
  const y=tall?h*(.99-.26*r/2.42+.18*random()):.18*random();
  const tip=p(u,v,y);
  if(tall){
   const elbow=p(u*.69,v*.61,lerp(h*.58,y,.37));
   tube(m,stem,elbow,.099,.068,wood,5);
   tube(m,elbow,tip,.068,.021,j%2?wood:dark,4);
  }
  const size=(tall?1.53:1.08)*(.75+random()*.42);
  const style=j===4?foliageTiles.leaves:(random()>.19?rose:!rose)?foliageTiles.rose:foliageTiles.peach;
  const tint=[1.11,.8+.24*random(),.86+.23*random()];
  floweringCrown(m,add(tip,[0,-size*.34,0]),size,size*(1.06+.43*random()),
   tone(tint,.83+.2*random()),style,random);
 }
}
// Leave clearings at the start, at road junctions and on exposed rock.
// These small plants belong to the terrain batches, outside the racing
// surface. Increasing their density doesn't insert new collision objects.
function woodlandEdge(r,batch){
 const random=rng(86194+r.id);
 for(let s=76;s<r.length-44;s+=5.6+random()*4.6){
  const q=r.at(s);
  if(q.kind!=='asphalt'||q.h>374||r.tunnels?.some(([a,b])=>s>a-4&&s<b+4))continue;
  for(const side of [-1,1]){
   const patch=.5+.5*Math.sin(s*.096+side*2.67);
   if(patch<.13||random()<.2)continue;
   const off=side*(drivingWidth(q)+2.2+random()*3.1);
   const x=q.x-q.fz*off,z=q.z+q.fx*off;
   const near=r.nearestCorridor(x,z);
   if(near.dist<drivingWidth(near)+1.85)continue;
   const y=hillsideFace(r,x,z);
   if(Math.abs(y-q.h)>4.5||y<0)continue;
   const m=batch(x,z),berry=patch>.8&&random()<.29;
   const style=berry?foliageTiles.leaves:patch>.68?foliageTiles.meadow:foliageTiles.grass;
   const h=.55+.51*patch+(berry?.47:0);
   plantClump(m,[x,y-.12,z],h*.95,h,style,[.92,.97,.92],s,random()<.4?0:1);
   for(const u of [-1,1]){
    const px=x+q.fx*u,pz=z+q.fz*u;
    plantClump(m,[px,hillsideFace(r,px,pz)-.1,pz],.9,h*.68,foliageTiles.grass,[.91,.92,.86],s+u,2);
   }
  }
 }
}
