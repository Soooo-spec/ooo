// Modified for Flower Fairy: custom flower-fairy voxel geometry, garments, face palette and decorations.
// Flower Fairy, customized from the licensed voxel-chibi-character template.
import * as THREE from 'three';
import {irisPalette} from './expressions.mjs';
import {CHARACTER_BASELINE} from './character-baseline.mjs';
export const palette={skin:'#f3d9cb',skinShade:'#e7b9ad',blush:'#efbbc1',hair:'#725c53',hairLight:'#8a7165',hairShade:'#5d4943',hairSoft:'#7b6359',coat:'#c4a2d6',coatLight:'#d8bce8',coatShade:'#af8bc3',lining:'#e9d7f1',trim:'#e4cfee',ivory:'#fff2e9',ivoryShade:'#e9d8dc',petal:'#eee0f2',petalLight:'#fff3ee',petalShade:'#d9c3e3',flowerCenter:'#efd6a1',vine:'#b591bd',bud:'#e3b9d4',eyeWhite:'#f5f4ed',eyeHighlight:'#ffffff',iris:'#71574c',dark:'#382f30',sole:'#e2d8db'};
Object.assign(palette,{irisUpper:irisPalette(palette.iris).U,irisLower:irisPalette(palette.iris).L});
const STEP=.085;
export const vineSpecs=[
 {id:'L',x:.43,y:2.16,z:.43,length:1.02,spread:.13},
 {id:'R',x:-.43,y:2.16,z:.43,length:1.05,spread:-.13},
 {id:'Front',x:-.255,y:1.63,z:.46,length:.88,spread:-.035}
];
export function createCharacter(){
 const root=new THREE.Group();root.name='FlowerFairy_Voxel';
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,flatShading:true});
 const data=new Map(),vox=new Map();
 const bucket=name=>{if(!data.has(name))data.set(name,{position:[],normal:[],color:[],index:[]});return data.get(name);};
 function quad(name,points,color){
  const d=bucket(name),base=d.position.length/3,c=new THREE.Color(palette[color]??color);
  const normal=new THREE.Vector3().subVectors(new THREE.Vector3(...points[1]),new THREE.Vector3(...points[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...points[2]),new THREE.Vector3(...points[0]))).normalize();
  for(const p of points){d.position.push(...p);d.normal.push(...normal);d.color.push(c.r,c.g,c.b);}
  d.index.push(base,base+1,base+2,base,base+2,base+3);
 }
 function block(name,x0,x1,y0,y1,z0,z1,color){
  quad(name,[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],color);
  quad(name,[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],color);
  quad(name,[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],color);
  quad(name,[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],color);
  quad(name,[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],color);
  quad(name,[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],color);
 }
 function group(name){return ['Head','Face','Fringe','Hair','BackHair','HumanEars'].includes(name)?'head':name;}
 function put(x,y,z,color,name){vox.set(`${group(name)}|${x},${y},${z}`,{x,y,z,color,name});}
 function box(x0,x1,y0,y1,z0,z1,color,name){for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)put(x,y,z,color,name);}
 // Preserve the v5 face/eye coordinates for all eight expressions.
 for(let x=-8;x<=8;x++)for(let y=28;y<=42;y++)for(let z=-6;z<=6;z++)
  if(Math.abs(x)+Math.abs(z)<=12)put(x,y,z,'skin','Head');
 box(-1,1,26,28,-1,1,'skin','Neck');
 box(-10,-9,29,32,0,3,'skin','HumanEars');box(9,10,29,32,0,3,'skin','HumanEars');
 box(-10,-10,30,31,2,3,'skinShade','HumanEars');box(10,10,30,31,2,3,'skinShade','HumanEars');
 // Rounded stepped cap, broad swept curls; front fringe stays above the eye line.
 for(let x=-11;x<=11;x++)for(let y=31;y<=47;y++)for(let z=-9;z<=7;z++){
  const ellipsoid=(x/11.1)**2+((y-37)/10.4)**2+(z/9.4)**2;
  const shell=Math.abs(x)>=8||z<=-5||y>=41;
  const bottom=31+Math.floor(Math.abs(x)/5);
  if(ellipsoid<=1.06&&shell&&y>=bottom){
   let col='hair';
   if(z<-5)col=(x>=-6&&x<=-2&&y>=35&&y<=43)||(x>=1&&x<=5&&y>=33&&y<=40)?'hairSoft':'hairShade';
   else if(y>=44&&x<3)col='hairLight';
   put(x,y,z,col,'Hair');
  }
 }
 // Few independent-width, changing-direction fringe lobes, rather than straight strips.
 const locks=[
  [[-5,44,7,7,3],[-5,42,8,7,3],[-6,39,8,6,3],[-7,37,7,4,2],[-6,36,7,2,2]],
  [[-1,45,7,7,3],[-1,42,8,6,3],[0,40,9,6,3],[2,38,8,4,3],[2,37,7,2,2]],
  [[4,44,7,6,3],[5,42,8,6,3],[6,40,8,5,3],[6,38,7,4,2],[5,37,7,2,2]]
 ];
 for(let k=0;k<locks.length;k++)for(let i=0;i<locks[k].length-1;i++){
  const a=locks[k][i],b=locks[k][i+1];
  for(let y=b[1];y<=a[1];y++){
   const t=(a[1]-y)/(a[1]-b[1]),cx=a[0]+(b[0]-a[0])*t,cz=a[2]+(b[2]-a[2])*t,w=a[3]+(b[3]-a[3])*t,d=a[4]+(b[4]-a[4])*t;
   for(let x=Math.ceil(cx-w/2);x<=Math.floor(cx+w/2);x++)for(let z=Math.ceil(cz-d/2);z<=Math.floor(cz+d/2);z++)
    put(x,y,z,y>=43?'hairSoft':x>=cx+w/2-1&&y<42?'hairShade':'hair','Fringe');
  }
 }
 // Outward side curls join the temple coverage, taper back above the ears.
 for(const sign of [-1,1]){
  box(sign<0?-11:8,sign<0?-8:11,37,40,2,5,'hair','Hair');
  box(sign<0?-10:8,sign<0?-8:10,35,36,3,6,'hairSoft','Hair');
  box(sign<0?-9:8,sign<0?-8:9,34,34,3,5,'hair','Hair');
 }
 box(-3,-1,47,48,-1,1,'hair','Hair');box(-2,1,49,49,-1,1,'hairLight','Hair');box(1,2,48,48,-1,1,'hairSoft','Hair');
 // BackHair v3: reuse the existing crown-to-occiput surface; extend only the rear.
 // Hair already contains the side hair. One occupancy group removes interior seam faces.
 for(const v of vox.values()){
  if(v.name==='Hair'&&v.z<=-5&&v.y<=46)v.name='BackHair';
  // At the nape the lower posterior skull is inside the hair volume. Relabel its
  // underside too, so looking upwards cannot reveal an exposed skin-colored cap.
  if(v.name==='Head'&&v.y<=31&&v.z<0&&(v.z<=-3||Math.abs(v.x)>=3)){v.name='BackHair';v.color='hairShade';}
 }
 for(let x=-8;x<=8;x++)for(let y=28;y<=33;y++){
  const skullRear=-Math.min(6,12-Math.abs(x));
  // Add one .085-deep voxel behind the original chamfered skull, without
  // widening the head or changing frontal curls, temples, fringe or crown curl.
  const z=skullRear-1,key=`head|${x},${y},${z}`;
  if(!vox.has(key))put(x,y,z,Math.abs(x)<3?'hairShade':'hairSoft','BackHair');
 }
 for(const sign of [-1,1]){
  box(sign<0?-6:3,sign<0?-3:6,32,35,6,6,'eyeWhite','Face');
  for(let y=32;y<=34;y++)box(sign<0?-5:3,sign<0?-3:5,y,y,6,6,y===34?'irisUpper':y===32?'irisLower':'iris','Face');
  box(sign<0?-5:3,sign<0?-3:5,35,35,6,6,'dark','Face');put(sign*4,34,6,'eyeHighlight','Face');
 }
 // Ivory blouse inside a cropped open jacket, with real front/side/back layers.
 block('Bodice',-.31,.31,1.43,2.20,-.20,.245,'ivory');
 block('Jacket',-.38,.38,1.45,2.19,-.285,-.205,'coat');
 block('Jacket',-.385,-.31,1.45,2.15,-.205,.305,'coatShade');
 block('Jacket',.31,.385,1.45,2.15,-.205,.305,'coat');
 for(const sign of [-1,1]){
  const x0=sign<0?-.38:.23,x1=sign<0?-.23:.38;
  block('Jacket',x0,x1,1.45,2.12,.25,.32,'coat');
  block('Jacket',x0,x1,1.445,1.49,.32,.34,'coatLight');
 }
 function strip(name,points,width,depth,color){
  for(let i=0;i<points.length-1;i++){
   const a=new THREE.Vector3(...points[i]),b=new THREE.Vector3(...points[i+1]),side=new THREE.Vector3(-(b.y-a.y),b.x-a.x,0).normalize().multiplyScalar(width/2);
   const p=[a.clone().sub(side),b.clone().sub(side),b.clone().add(side),a.clone().add(side)];
   const front=p.map(v=>[v.x,v.y,v.z+depth/2]),back=p.map(v=>[v.x,v.y,v.z-depth/2]);
   quad(name,front,color);quad(name,[...back].reverse(),color);
   for(let k=0;k<4;k++)quad(name,[back[k],back[(k+1)%4],front[(k+1)%4],front[k]],color);
  }
 }
 strip('Collar',[[-.21,2.21,.281],[-.02,1.94,.282],[.11,1.76,.282]],.058,.028,'ivoryShade');
 strip('Collar',[[.21,2.21,.287],[-.025,1.91,.287]],.062,.03,'ivory');
 block('NeckRibbon',-.14,.14,2.235,2.275,.10,.18,'coatShade');
 block('NeckRibbon',-.035,.035,2.23,2.30,.185,.245,'coatLight');
 block('NeckRibbon',-.14,-.04,2.245,2.285,.18,.22,'coat');block('NeckRibbon',.04,.14,2.245,2.285,.18,.22,'coat');
 strip('NeckRibbon',[[-.03,2.245,.22],[-.09,2.15,.26]],.04,.025,'coatShade');
 strip('NeckRibbon',[[.03,2.245,.22],[.09,2.15,.26]],.04,.025,'coat');
 block('Waistband',-.365,.365,1.36,1.46,-.25,.30,'coatShade');
 block('Waistband',-.368,.368,1.405,1.44,.301,.32,'coatLight');
 block('PantsTop',-.35,.35,1.12,1.365,-.23,.25,'coat');
 const r=CHARACTER_BASELINE;
 function prism(name,x0,x1,y0,y1,z0,z1,color,axis=0,cuts=[]){
  const low=[x0,y0,z0],high=[x1,y1,z1],u=(axis+1)%3,v=(axis+2)%3;
  const ts=[low[axis],...cuts.filter(t=>t>low[axis]&&t<high[axis]),high[axis]].sort((a,b)=>a-b);
  const rings=ts.map(t=>[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>{const p=[0,0,0];p[axis]=t;p[u]=a?high[u]:low[u];p[v]=b?high[v]:low[v];return p;}));
  quad(name,[...rings[0]].reverse(),color);quad(name,rings.at(-1),color);
  for(let i=0;i<rings.length-1;i++)for(let c=0;c<4;c++)quad(name,[rings[i][c],rings[i][(c+1)%4],rings[i+1][(c+1)%4],rings[i+1][c]],color);
 }
 function sleeve(side,sign){
  const xs=[r.shoulderX-.06,.44,.56,r.elbowX-.04,r.elbowX,r.elbowX+.04,.86,1.04,1.09,1.12];
  function ring(x,inner){
   const t=(x-xs[0])/(xs.at(-1)-xs[0]),wall=inner?.035:0,depth=.158+.10*t,lower=.15+.20*t,upper=.16+.045*t;
   return [[-lower+wall,-depth+wall],[upper-wall,-depth+wall],[upper-wall,depth-wall],[-lower+wall,depth-wall]].map(([y,z])=>[sign*x,r.shoulderY+y,z]);
  }
  const q=(pts,c)=>quad('Sleeve_'+side,sign>0?pts:[...pts].reverse(),c);
  for(let i=0;i<xs.length-1;i++){
   const a=ring(xs[i],false),b=ring(xs[i+1],false),ai=ring(xs[i],true),bi=ring(xs[i+1],true);
   for(let k=0;k<4;k++){const n=(k+1)%4;q([a[k],a[n],b[n],b[k]],xs[i]>=1.04?'trim':k===0?'coatShade':k===2?'coatLight':'coat');q([ai[n],ai[k],bi[k],bi[n]],'lining');}
  }
  for(const [x,reverse] of [[xs[0],true],[xs.at(-1),false]]){
   const a=ring(x,false),b=ring(x,true);
   for(let k=0;k<4;k++){const n=(k+1)%4,pts=[a[k],a[n],b[n],b[k]];q(reverse?[...pts].reverse():pts,'coatLight');}
  }
 }
 for(const sign of [-1,1]){
  const side=sign>0?'L':'R',span=(a,b)=>sign>0?[a,b]:[-b,-a],h=r.thickness/2;
  prism('Arm_'+side,...span(r.shoulderX,r.tipX),r.shoulderY-h,r.shoulderY+h,-h,h,'skin',0,[r.elbowX-.04,r.elbowX,r.elbowX+.04,r.wristX].map(x=>sign*x));sleeve(side,sign);
  const rings=[[.13,.29,.245,.24],[.20,.285,.245,.24],[.43,.265,.23,.225],[r.kneeY-.045,.245,.215,.215],[r.kneeY,.245,.215,.215],[r.kneeY+.045,.245,.215,.215],[.98,.23,.195,.22],[1.19,.224,.18,.22]];
  const section=([y,c,w,d])=>[[sign*c-w,y,-d],[sign*c-w,y,d],[sign*c+w,y,d],[sign*c+w,y,-d]];
  quad('Pants_'+side,[...section(rings[0])].reverse(),'coatShade');quad('Pants_'+side,section(rings.at(-1)),'coat');
  for(let i=0;i<rings.length-1;i++){const a=section(rings[i]),b=section(rings[i+1]);for(let k=0;k<4;k++)quad('Pants_'+side,[a[k],a[(k+1)%4],b[(k+1)%4],b[k]],i===0?'coatLight':k===1?'coat':k===3?'coatShade':'coat');}
  const cx=sign*.285;
  block('Sole_'+side,cx-.19,cx+.19,0,.045,-.20,.32,'sole');
  block('Shoe_'+side,cx-.18,cx+.18,.045,.145,-.185,.29,'ivory');
  block('Shoe_'+side,cx-.15,cx+.15,.145,.20,-.14,.20,'ivoryShade');
 }
 // Five-lobed relief orchids on two shoulders and the right lower front.
 function flower(name,cx,cy,cz,radius){
  const h=.029;
  for(let ix=-8;ix<=8;ix++)for(let iy=-8;iy<=8;iy++){
   const x=ix*h,y=iy*h;let inside=false,petal=-1;
   for(let k=0;k<5;k++){const a=Math.PI/2+k*Math.PI*2/5,dx=x-Math.cos(a)*radius*.54,dy=y-Math.sin(a)*radius*.54,along=dx*Math.cos(a)+dy*Math.sin(a),across=-dx*Math.sin(a)+dy*Math.cos(a);
    if((along/(radius*.53))**2+(across/(radius*.39))**2<=1){inside=true;petal=k;}}
   if(!inside)continue;
   const center=Math.hypot(x,y)<radius*.25,color=center?'flowerCenter':(ix+iy+petal)%5===0?'petalShade':iy>0?'petalLight':'petal';
   block(name,cx+x-h/2,cx+x+h/2,cy+y-h/2,cy+y+h/2,cz,cz+(center?.085:.045),color);
  }
 }
 flower('Flower_L',.43,2.13,.335,.20);flower('Flower_R',-.43,2.13,.335,.20);flower('Flower_Front',-.255,1.64,.34,.18);
 for(const v of vineSpecs)for(const offset of [-.065,.065]){
  const length=v.length*(offset<0?1:.79),pts=[];
  for(let i=0;i<=12;i++){const t=i/12;pts.push([v.x+offset*t+v.spread*t+.025*Math.sin(t*5),v.y-length*t,v.z+.035*t]);}
  strip('Vine_'+v.id,pts,.018,.020,'vine');
  for(let i=2;i<=11;i+=2){
   const t=i/12,x=v.x+offset*t+v.spread*t+.025*Math.sin(t*5),y=v.y-length*t,z=v.z+.035*t,bx=x+(i%4===0?1:-1)*.027;
   block('Vine_'+v.id,Math.min(x,bx)-.009,Math.max(x,bx)+.009,y-.008,y+.012,z-.009,z+.012,'vine');
   block('Vine_'+v.id,bx-.023,bx+.023,y-.054,y-.006,z-.019,z+.03,'bud');
   block('Vine_'+v.id,bx-.014,bx+.014,y-.068,y-.054,z-.013,z+.025,'petalLight');
  }
 }
 // Exposed-face greedy meshing, independently moving parts retain support faces.
 const planes=new Map();
 for(const v of vox.values())for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const xyz=[v.x,v.y,v.z],nb=[...xyz];nb[axis]+=sign;if(vox.has(`${group(v.name)}|${nb.join(',')}`))continue;
  const u=(axis+1)%3,w=(axis+2)%3,key=[v.name,v.color,axis,sign,xyz[axis]+sign*.5].join('|');
  if(!planes.has(key))planes.set(key,new Set());planes.get(key).add(`${xyz[u]},${xyz[w]}`);
 }
 for(const [key,cells] of planes){
  const [name,color,aa,ss,pp]=key.split('|'),axis=+aa,sign=+ss,plane=+pp,u=(axis+1)%3,w=(axis+2)%3;
  while(cells.size){
   const [a,b]=cells.values().next().value.split(',').map(Number);let width=1,height=1;
   while(cells.has(`${a+width},${b}`))width++;
   outer:while(true){for(let i=0;i<width;i++)if(!cells.has(`${a+i},${b+height}`))break outer;height++;}
   for(let i=0;i<width;i++)for(let j=0;j<height;j++)cells.delete(`${a+i},${b+j}`);
   let points=[[a-.5,b-.5],[a+width-.5,b-.5],[a+width-.5,b+height-.5],[a-.5,b+height-.5]].map(([xx,yy])=>{const p=[0,0,0];p[axis]=plane;p[u]=xx;p[w]=yy;p[1]+=.5;return p.map(v=>v*STEP);});
   if(sign<0)points.reverse();quad(name,points,color);
  }
 }
 for(const [name,d] of data){
  const g=new THREE.BufferGeometry();for(const attr of ['position','normal','color'])g.setAttribute(attr,new THREE.Float32BufferAttribute(d[attr],3));g.setIndex(d.index);g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,material);mesh.name=name;root.add(mesh);
 }
 root.userData={reference:'../design/sheet-v1.png',styleBaseline:CHARACTER_BASELINE.id,style:'stepped voxel chibi',pose:'T-pose authored; relaxed A-pose Idle',static:true,voxelSize:STEP,voxelCount:vox.size,mouth:false,backHair:{revision:3,napeY:28*STEP,addedShellThickness:STEP,minOuterSkullGap:STEP,binding:'head:1',dynamic:false,sideConnection:'existing Hair side volume; same occupancy group'},headRefinement:{headOffsetY:-STEP,neckJointY:2.26,headJointY:2.38},limbReference:{...CHARACTER_BASELINE},vineSpecs,triangles:root.children.reduce((n,m)=>n+m.geometry.index.count/3,0)};
 return root;
}
