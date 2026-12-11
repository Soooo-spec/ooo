// Modified 2026-12-08: blue-braid elf character geometry, bindings, preview or dynamics; derived from @Douglath voxel-chibi-character.

import * as THREE from 'three';
import {irisPalette} from './expressions.mjs';
import {CHARACTER_BASELINE} from './character-baseline.mjs';
export const palette={skin:'#f3d9cb',hair:'#edf5fa',hairLight:'#ffffff',hairShade:'#a9cddd',hairSoftLight:'#f8fcff',hairSoftShade:'#c6dfed',braid:'#68bed5',braidLight:'#99deea',braidShade:'#4296bb',coat:'#f0f6fc',coatLight:'#ffffff',lining:'#c6deed',trim:'#799bd4',blue:'#658bd1',blueLight:'#8bb5e4',blueShade:'#456aa7',pink:'#eaa9bf',badgeDark:'#754666',eyeWhite:'#f5f4ed',eyeHighlight:'#ffffff',iris:'#57b8b3',dark:'#30364e',sole:'#4c78b2',ear:'#f3d9cb',innerEar:'#e9b1bd',cream:'#fff1ce',metal:'#c7d9ea'};
Object.assign(palette,{irisUpper:irisPalette(palette.iris).U,irisLower:irisPalette(palette.iris).L});
// Chosen from the measured arm envelope. Only the below-shoulder front braid is reshaped.
export const frontBraidProfile={shoulderY:CHARACTER_BASELINE.shoulderY,oldTipY:1.445,tipY:1.945,depthReduction:.085,backwardOffset:.085,transitionLength:.17};
export function createCharacter(){
 const vox=new Map(),s=.085;
 const headParts=new Set(['Head','Hair','Fringe','Face','Ears','Cowlick','CapBand','Badge']);
 function motionGroup(p){return headParts.has(p)?'head':p;}
 function put(x,y,z,c,p){vox.set(`${motionGroup(p)}|${x},${y},${z}`,{x,y,z,c,p});}
 function box(x0,x1,y0,y1,z0,z1,c,p){for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)put(x,y,z,c,p);}
 // Unchanged face landmarks and closed skull from the v5 approved template.
 for(let x=-8;x<=8;x++)for(let y=28;y<=42;y++)for(let z=-6;z<=6;z++)if(Math.abs(x)+Math.abs(z)<=12)put(x,y,z,'skin','Head');
 box(-1,1,26,28,-1,1,'skin','Neck');
 for(const sign of [-1,1]){
  box(sign<0?-6:3,sign<0?-3:6,32,35,6,6,'eyeWhite','Face');
  for(let y=32;y<=34;y++)box(sign<0?-5:3,sign<0?-3:5,y,y,6,6,y===34?'irisUpper':y===32?'irisLower':'iris','Face');
  box(sign<0?-5:3,sign<0?-3:5,35,35,6,6,'dark','Face');put(sign*4,34,6,'eyeHighlight','Face');
 }
 // Full short back/side coverage; large connected locks, staggered tapered ends.
 for(let x=-10;x<=10;x++)for(let y=27;y<=45;y++)for(let z=-8;z<=6;z++){
  const corner=Math.abs(x)+Math.abs(z)<=15;
  const bottom=z<=-5?27+Math.floor((Math.abs(x)+1)%5/2):29;
  const top=45-Math.floor(Math.abs(x)/5)-Math.floor(Math.max(0,Math.abs(z)-3)/4);
  if(corner&&y>=bottom&&y<=top&&(Math.abs(x)>=8||z<=-6||y>=41)){
   let c=z<=-6?'hairShade':'hair';
   if(z<=-7&&((x>=-6&&x<=-3)||(x>=1&&x<=4)))c='hair';
   if(y>=43)c='hairLight';put(x,y,z,c,'Hair');
  }
 }
 // Asymmetric broad swept bangs; eyes remain uncovered.
 const bangs=[
  {x0:-9,x1:-5,y0:35,y1:42,z:7},
  {x0:-6,x1:-1,y0:38,y1:44,z:8},
  {x0:-2,x1:3,y0:35,y1:43,z:8},
  {x0:4,x1:8,y0:37,y1:42,z:7}
 ];
 for(const [i,b]of bangs.entries())for(let y=b.y0;y<=b.y1;y++){
  const t=(y-b.y0)/(b.y1-b.y0),w=Math.max(1,Math.round((b.x1-b.x0+1)*Math.min(1,.35+t)));
  const cx=i===1?-5+Math.round(t*4):(b.x0+b.x1)/2;
  const x0=Math.round(cx-w/2);box(x0,x0+w-1,y,y,b.z-1,b.z,y===b.y0?'hairShade':i===1?'hairLight':'hair','Fringe');
 }
 for(const sign of [-1,1]){
  for(let y=29;y<=38;y++){const cx=sign*(y<32?8:9);const w=y<31?1:2;box(cx-w,cx+w,y,y,3,6,y<32?'hairShade':'hair','Fringe');}
  // Long elf ears, pink recessed interior; broad root narrows to a short stepped tip.
  for(let i=0;i<=6;i++){const x=sign*(8+i),cy=32+Math.floor(i/3),h=Math.max(0,3-Math.floor(i/2));box(x,x,cy-h,cy+h,-1,2,'skin','Ears');if(i<6&&h>0)box(x,x,cy-h+1,cy+h-1,2,2,'innerEar','Ears');}
  // Cyan interlocking braid blocks, rooted under the ear, with small tassel.
  const side=sign>0?'L':'R';
  for(let k=0;k<4;k++){
   const cy=27-k*2,cx=sign*(8+(k%2?1:0));
   for(let dx=-2;dx<=2;dx++)for(let dy=-1;dy<=1;dy++)for(let z=4;z<=7;z++)
    if(Math.abs(dx)+Math.abs(dy)<=2)put(cx+dx,cy+dy,z,dx*sign<0?'braidLight':z<5?'braidShade':'braid','Braid_'+side);
  }
  box(sign>0?7:-10,sign>0?10:-7,19,20,5,6,'blueShade','Braid_'+side);
  box(sign>0?7:-10,sign>0?10:-7,17,18,5,6,'braid','Braid_'+side);
 }
 // Two white cowlicks emerge through the cap band.
 for(let y=44;y<=51;y++){const x=Math.floor((y-44)/3);box(x-1,x+1,y,y,4,5,y===51?'hairLight':'hair','Cowlick');}
 for(let y=45;y<=48;y++){const x=3+Math.floor((y-45)/2);box(x,x+1,y,y,4,5,'hairLight','Cowlick');}
 // Knit dome and left droop are one bounded soft component, with rigid sewn band.
 for(let x=-11;x<=14;x++)for(let y=33;y<=48;y++)for(let z=-11;z<=6;z++){
  const dome=(x/11)**2+((y-43)/5.1)**2+((z+2)/9)**2<=1&&y>=42;
  const drape=((x-8)/6.2)**2+((y-40)/7.1)**2+((z+4)/6.2)**2<=1&&x>=6;
  if(dome||drape)put(x,y,z,z<-6?'blueShade':y>=45?'blueLight':'blue','Cap');
 }
 for(let x=-10;x<=10;x++)for(let y=41;y<=43;y++)for(let z=-8;z<=7;z++)
  if(Math.abs(x)+Math.abs(z)<=16&&(Math.abs(x)>=9||z<=-7||z>=6))
   put(x,y,z,x%3===0?'blueLight':'blue','CapBand');
 // Temple badge: blue pixel disc, cream lower face, two rosy eyes and cheeks.
 for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)if(Math.abs(dx)+Math.abs(dy)<=3)
  box(7+dx,7+dx,39+dy,39+dy,8,8,dy<0?'eyeWhite':'blueLight','Badge');
 for(const x of [6,8])put(x,39,9,'badgeDark','Badge');
 put(5,38,9,'pink','Badge');put(9,38,9,'pink','Badge');put(7,37,9,'badgeDark','Badge');
 // Closed white pullover body, slightly fuller hem, blue shorts beneath.
 for(let y=13;y<=26;y++){
  const w=y<18?5:4,d=y<21?4:3;
  box(-w,w,y,y,-d,d,'coat','Bodice');
  for(let x=-w;x<=w;x++)if(y<18)put(x,y,4,Math.abs(x)>=4?'lining':'coat','Bodice');
 }
 box(-5,5,13,13,-4,4,'lining','Bodice');
 box(-4,4,12,12,-3,3,'coatLight','Hem');
 box(-4,4,11,12,-2,2,'blueShade','Shorts');
 box(-4,-1,10,11,-2,2,'blue','Shorts');box(1,4,10,11,-2,2,'blue','Shorts');
 // High neck, sailor V front and blue square collar at back.
 box(-2,2,26,28,-2,2,'blue','Collar');
 for(const sign of [-1,1])for(let i=0;i<=4;i++){
  const x=sign*(4-i),y=26-Math.floor(i/2);
  // The sewn collar root extends one voxel into the blouse instead of only touching it.
  box(x,x,y,y+1,3,4,'blueLight','Collar');put(x,y,5,'coatLight','Collar');
 }
 box(-4,4,23,26,-5,-5,'blue','Collar');
 box(-4,-4,23,26,-6,-6,'coatLight','Collar');box(4,4,23,26,-6,-6,'coatLight','Collar');box(-4,4,23,23,-6,-6,'coatLight','Collar');
 box(-3,3,22,25,-5,-4,'coat','Hood');
 // Chest bow wings, center knot and two substantial short tails.
 for(const sign of [-1,1]){
  // Extend only the hidden bow root inward by one voxel; the exterior bow is unchanged.
  for(let x=1;x<=4;x++){
   const h=x>=3?1:0,xx=sign*x,color=x===4?'blueShade':'blue';box(xx,xx,23-h,24+h,5,6,color,'Bow');
   for(let y=23-h;y<=24+h;y++)if(vox.get(`Collar|${xx},${y},4`)?.p==='Collar')put(xx,y,4,color,'Bow');
  }
  const side=sign>0?'L':'R';
  for(let y=19;y<=23;y++){const x=sign*(2+Math.floor((23-y)/3));box(x-1,x+1,y,y,5,6,y===19?'blueShade':'blue','BowTail_'+side);}
 }
 box(-1,1,23,24,6,7,'blueShade','Bow');
 // Blue left-hip satchel with connected flap, patterned surface and real buckle opening.
 box(6,11,11,18,1,5,'blueShade','Bag');box(6,11,13,18,6,6,'blue','Bag');
 box(6,11,17,18,6,7,'blueLight','Bag');
 for(const [dx,dy]of [[0,1],[1,0],[0,-1],[-1,0]])put(8+dx,15+dy,6,'pink','Bag');
 put(8,15,6,'cream','Bag');for(const [dx,dy]of [[0,0],[-1,0],[1,0],[0,1],[0,-1]])put(10+dx,12+dy,6,'cream','Bag');
 box(11,11,7,12,2,2,'blue','BagTail');
 // B-class seam ownership: intersecting layers keep one visible surface.
 // This only removes covered faces at the listed contacts. The original same-group
 // neighbor rejection below still runs first; no previously culled internal face returns.
 const seamPairs=[['Bow','Collar'],['Cap','Hair'],['Fringe','Hair'],['Cap','CapBand'],['Bodice','Collar'],['Hem','Shorts'],['Cap','Cowlick'],['Collar','Hood']];
 const surfacePriority={Hair:0,Bodice:0,Shorts:0,Hood:0,Collar:1,Cap:2,Fringe:2,Hem:2,CapBand:3,Bow:3,Cowlick:4};
 const partCells=new Map();for(const v of vox.values()){if(!partCells.has(v.p))partCells.set(v.p,new Set());partCells.get(v.p).add(`${v.x},${v.y},${v.z}`);}
 const seamPartners=new Map();for(const [a,b]of seamPairs){for(const [p,q]of [[a,b],[b,a]]){if(!seamPartners.has(p))seamPartners.set(p,[]);seamPartners.get(p).push(q);}}
 function coveredSeamFace(v,neighbor){
  for(const other of seamPartners.get(v.p)??[]){const cells=partCells.get(other);if(!cells)continue;
   if(cells.has(neighbor.join(',')))return true;
   if(surfacePriority[other]>surfacePriority[v.p]&&cells.has(`${v.x},${v.y},${v.z}`))return true;
  }return false;
 }
 // Greedy mesh only exposed faces; merge coplanar cells by region and color.
 const planes=new Map();
 for(const v of vox.values())for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const xyz=[v.x,v.y,v.z],nb=[...xyz];nb[axis]+=sign;if(vox.has(`${motionGroup(v.p)}|${nb.join(',')}`))continue;
  if(coveredSeamFace(v,nb))continue;
  // C-class: offset only existing tail faces coincident with the bow, along their
  // own outward normal. Free tail surfaces and the silhouette stay unchanged.
  const bowCells=partCells.get('Bow');
  const decalOffset=v.p.startsWith('BowTail_')&&bowCells?.has(xyz.join(','))&&!bowCells.has(nb.join(','))?sign*.005/s:0;
  const u=(axis+1)%3,w=(axis+2)%3,key=[v.p,v.c,axis,sign,xyz[axis]+sign*.5+decalOffset,(v.p.startsWith('SideHair_')||v.p.startsWith('Coat_')||v.p.startsWith('LongHair')||v.p.startsWith('Ribbon_'))?Math.floor(v.y/2):v.p==='Tail'?v.z:0].join('|');
  if(!planes.has(key))planes.set(key,new Set());planes.get(key).add(`${xyz[u]},${xyz[w]}`);
 }
 const parts=new Map();
 for(const [key,cells] of planes){const [part,color,aa,ss,pp]=key.split('|'),axis=+aa,sign=+ss,plane=+pp,u=(axis+1)%3,w=(axis+2)%3;
  if(!parts.has(part))parts.set(part,{position:[],normal:[],color:[],index:[]});const data=parts.get(part),rgb=new THREE.Color(palette[color]);
  while(cells.size){const [a,b]=cells.values().next().value.split(',').map(Number);let width=1,height=1;
   while(cells.has(`${a+width},${b}`))width++;
   outer:while(true){for(let i=0;i<width;i++)if(!cells.has(`${a+i},${b+height}`))break outer;height++;}
   for(let i=0;i<width;i++)for(let j=0;j<height;j++)cells.delete(`${a+i},${b+j}`);
   const corners=[[a-.5,b-.5],[a+width-.5,b-.5],[a+width-.5,b+height-.5],[a-.5,b+height-.5]],base=data.position.length/3;
   for(const [xx,yy]of corners){const p=[0,0,0],n=[0,0,0];p[axis]=plane;p[u]=xx;p[w]=yy;p[1]+=.5;n[axis]=sign;data.position.push(...p.map(v=>v*s));data.normal.push(...n);data.color.push(rgb.r,rgb.g,rgb.b);}
   data.index.push(...(sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]).map(i=>i+base));
  }
 }
 const root=new THREE.Group();root.name='blue-braid-chibi_Voxel_Static';const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});
 for(const [name,d]of parts){const g=new THREE.BufferGeometry();for(const attr of ['position','normal','color'])g.setAttribute(attr,new THREE.Float32BufferAttribute(d[attr],3));g.setIndex(d.index);g.computeBoundingBox();const mesh=new THREE.Mesh(g,material);mesh.name=name;
  const order={Badge:31,CapBand:30,BowTail_L:32,BowTail_R:33}[name];
  if(order)mesh.userData.renderPolicy={depthWrite:false,renderOrder:order,normalOffset:name.startsWith('BowTail_')?.005:0};
  root.add(mesh);}

 // Split crossing triangles at the protected shoulder plane BEFORE reshaping;
 // otherwise moving a low vertex would also deform its triangle above that plane.
 function fitFrontBraid(source){
  const profile=frontBraidProfile,S=profile.shoulderY,position=[],color=[],normal=[],indices=[];
  const g=source.geometry,p=g.attributes.position,c=g.attributes.color,n=g.attributes.normal;
  function clip(poly,above){const out=[];for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],inside=above?a.p[1]>=S:a.p[1]<=S,next=above?b.p[1]>=S:b.p[1]<=S;
   if(inside)out.push(a);if(inside!==next){const t=(S-a.p[1])/(b.p[1]-a.p[1]);out.push({p:a.p.map((x,k)=>x+(b.p[k]-x)*t),c:a.c,n:a.n});}
  }return out;}
  function add(poly,lower){
   for(let i=1;i<poly.length-1;i++){
    const tri=[poly[0],poly[i],poly[i+1]],ps=tri.map(v=>{const [x,y,z]=v.p;if(!lower||y>=S-1e-9)return [x,y,z];
     const t=THREE.MathUtils.clamp((S-y)/profile.transitionLength,0,1),depthT=THREE.MathUtils.clamp((z-.2975)/.34,0,1)-.5;
     return [x,S-(S-y)*(S-profile.tipY)/(S-profile.oldTipY),z-profile.backwardOffset*t-profile.depthReduction*t*depthT];
    });
    const a=new THREE.Vector3(...ps[0]),b=new THREE.Vector3(...ps[1]),cc=new THREE.Vector3(...ps[2]),nn=b.sub(a).cross(cc.sub(a));if(nn.lengthSq()<1e-16)continue;nn.normalize();
    for(let k=0;k<3;k++){position.push(...ps[k]);color.push(...tri[k].c);normal.push(...(lower?nn.toArray():tri[k].n));indices.push(indices.length);}
   }
  }
  for(let i=0;i<g.index.count;i+=3){const tri=[0,1,2].map(k=>{const j=g.index.getX(i+k);return {p:[p.getX(j),p.getY(j),p.getZ(j)],c:[c.getX(j),c.getY(j),c.getZ(j)],n:[n.getX(j),n.getY(j),n.getZ(j)]};});
   if(tri.every(v=>v.p[1]>=S))add(tri,false);else if(tri.every(v=>v.p[1]<=S))add(tri,true);else{add(clip(tri,true),false);add(clip(tri,false),true);}
  }
  const result=new THREE.BufferGeometry();result.setAttribute('position',new THREE.Float32BufferAttribute(position,3));result.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));result.setAttribute('color',new THREE.Float32BufferAttribute(color,3));result.setIndex(indices);result.computeBoundingBox();return result;
 }
 const braidLeft=root.getObjectByName('Braid_L'),braidRight=root.getObjectByName('Braid_R');
 braidLeft.geometry=fitFrontBraid(braidLeft);
 // Common symmetric tessellation removes greedy-merge ordering differences without
 // changing the number of braid pieces, surface colors or the protected upper shape.
 braidRight.geometry=braidLeft.geometry.clone();
 for(const attr of ['position','normal']){const a=braidRight.geometry.attributes[attr];for(let i=0;i<a.count;i++)a.setX(i,-a.getX(i));}
 const mirrored=braidRight.geometry.index;for(let i=0;i<mirrored.count;i+=3){const b=mirrored.getX(i+1);mirrored.setX(i+1,mirrored.getX(i+2));mirrored.setX(i+2,b);}braidRight.geometry.computeBoundingBox();

 const {detailScale:k,shoulderY,shoulderX,elbowX,wristX,tipX,hipY,kneeY,ankleY,legX,thickness}=CHARACTER_BASELINE;
 function prism(name,x0,x1,y0,y1,z0,z1,color,axis=0,cuts=[]){
  // Every longitudinal ring is retained so later elbow/knee weights can vary.
  const low=[x0,y0,z0],high=[x1,y1,z1],u=(axis+1)%3,v=(axis+2)%3;
  const rings=[low[axis],...cuts.filter(t=>t>low[axis]&&t<high[axis]),high[axis]].sort((a,b)=>a-b),pos=[],idx=[];
  for(const t of rings)for(const [a,b]of [[0,0],[1,0],[1,1],[0,1]]){const p=[0,0,0];p[axis]=t;p[u]=a?high[u]:low[u];p[v]=b?high[v]:low[v];pos.push(...p);}
  idx.push(0,2,1,0,3,2);const end=(rings.length-1)*4;idx.push(end,end+1,end+2,end,end+2,end+3);
  for(let r=0;r<rings.length-1;r++)for(let c=0;c<4;c++){const a=r*4+c,b=r*4+(c+1)%4;idx.push(a,b,b+4,a,b+4,a+4);}
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  // Explicit hard face normals survive GLB export (flatShading is not glTF data).
  g=g.toNonIndexed();g.computeVertexNormals();g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
  const rgb=new THREE.Color(palette[color]),colors=[];for(let i=0;i<g.attributes.position.count;i++)colors.push(rgb.r,rgb.g,rgb.b);g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,material);mesh.name=name;root.add(mesh);
 }

 // Hollow balloon sleeves, longitudinal sections preserve elbow deformation.
 function balloonSleeve(side,sign){
  const stations=[
   [shoulderX-.06,.17,.17],[.43,.21,.20],[.57,.27,.23],
   [elbowX-.04,.29,.25],[elbowX,.29,.25],[elbowX+.04,.285,.245],
   [.86,.26,.23],[wristX-.04,.18,.16],[wristX+.02,.155,.145],[1.11,.15,.14]
  ],pos=[],col=[],idx=[];
  const armHalf=thickness/2;
  function ring(st,inner){const [x,a,b]=st,d=inner?armHalf+.018:b,h=inner?armHalf+.018:a;return [[-h,-d],[h,-d],[h,d],[-h,d]].map(([y,z])=>[sign*x,shoulderY+y,z]);}
  function quad(a,b,c,d,color){const pts=sign>0?[a,b,c,d]:[d,c,b,a],base=pos.length/3,rgb=new THREE.Color(palette[color]);for(const p of pts){pos.push(...p);col.push(rgb.r,rgb.g,rgb.b);}idx.push(base,base+1,base+2,base,base+2,base+3);}
  for(let j=0;j<stations.length-1;j++){
   const a=ring(stations[j],false),b=ring(stations[j+1],false),ai=ring(stations[j],true),bi=ring(stations[j+1],true);
   for(let c=0;c<4;c++){const n=(c+1)%4;quad(a[c],a[n],b[n],b[c],j>=7?'blue':c===0?'lining':c===2?'coatLight':'coat');quad(ai[n],ai[c],bi[c],bi[n],'lining');}
  }
  for(const [j,flip]of [[0,true],[stations.length-1,false]]){const a=ring(stations[j],false),b=ring(stations[j],true);for(let c=0;c<4;c++){const n=(c+1)%4;if(flip)quad(a[n],a[c],b[c],b[n],'coat');else quad(a[c],a[n],b[n],b[c],'coatLight');}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();const m=new THREE.Mesh(g,material);m.name='Sleeve_'+side;root.add(m);
 }
 for(const sign of [-1,1]){
  const side=sign>0?'L':'R',span=(a,b)=>sign>0?[a,b]:[-b,-a],h=thickness/2,cx=sign*legX;
  prism('Arm_'+side,...span(shoulderX,tipX),shoulderY-h,shoulderY+h,-h,h,'skin',0,[shoulderX+.1,elbowX-.04,elbowX,elbowX+.04,wristX].map(x=>sign*x));
  balloonSleeve(side,sign);
  prism('Leg_'+side,cx-h,cx+h,ankleY,hipY,-h,h,'skin',1,[kneeY-.04,kneeY,kneeY+.04]);
  // White chunky shoes, broad blue sole and two white Velcro bands.
  prism('Sole_'+side,cx-.195,cx+.195,0,.09,-.19,.34,'sole');
  prism('Shoe_'+side,cx-.18,cx+.18,.09,.27,-.18,.32,'coat');
  prism('ShoeBand_'+side,cx-.19,cx+.19,.20,.26,.12,.34,'coatLight');
  prism('ShoeBuckle_'+side,cx+.12,cx+.20,.21,.27,.09,.16,'blueLight');
  prism('Sock_'+side,cx-.15,cx+.15,.26,.50,-.15,.16,'blue');
  prism('SockFold_'+side,cx-.18,cx+.18,.34,.40,-.18,.19,'blueLight');
  prism('SockCuff_'+side,cx-.16,cx+.16,.49,.55,-.16,.17,'blue');
 }
 // A continuous strap wraps the opposite shoulder, back and bag. Width has thickness.
 function strapSegment(a,b,width,depth,name,color){
  const u=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
  const n=new THREE.Vector3(0,0,1),v=new THREE.Vector3().crossVectors(u,n).normalize().multiplyScalar(width/2),d=n.multiplyScalar(depth/2);
  const ps=[],ix=[],rgb=new THREE.Color(palette[color]),cs=[];
  const points=[a,b].flatMap(c=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>new THREE.Vector3(...c).addScaledVector(v,i).addScaledVector(d,j)));
  for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]){const base=ps.length/3;for(const k of f){ps.push(...points[k].toArray());cs.push(rgb.r,rgb.g,rgb.b);}ix.push(base,base+1,base+2,base,base+2,base+3);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingBox();const m=new THREE.Mesh(g,material);m.name=name;root.add(m);
 }
 // Follow one rigid chest transform to retain exact two-end contact during idle/run.
 const front=[[-.36,2.29,.39],[-.23,2.01,.43],[.10,1.64,.45],[.56,1.48,.51]];
 const back=[[-.36,2.29,-.34],[-.16,2.02,-.55],[-.08,1.92,-.39],[.32,1.63,-.39],[.47,1.48,-.39],[.57,1.48,.09]];
 for(const [label,points]of [['Front',front],['Back',back]])for(let i=0;i<points.length-1;i++)strapSegment(points[i],points[i+1],.11,.035,'Strap'+label+i,'blueShade');
 strapSegment(front[0],back[0],.11,.035,'StrapShoulder','blueShade');
 // Open square frame buckle laid over the diagonal strap.
 for(const [i,a,b]of [[0,[-.005,1.72,.49],[.10,1.79,.49]],[1,[.10,1.79,.49],[.17,1.68,.49]],[2,[.17,1.68,.49],[.06,1.61,.49]],[3,[.06,1.61,.49],[-.005,1.72,.49]]])strapSegment(a,b,.022,.022,'Buckle'+i,'metal');
 material.flatShading=true;
 root.userData={
  reference:'../design/source.jpg and ../design/sheet-v1.png',styleBaseline:CHARACTER_BASELINE.id,
  style:'stepped voxel chibi',pose:'T-pose authored geometry; Idle naturally lowers arms',static:true,voxelSize:s,voxelCount:vox.size,
  headRefinement:{headOffsetY:-s,neckWidth:3*s,neckJointY:2.26,headJointY:2.465-s},
  limbReference:{source:CHARACTER_BASELINE.id,detailScale:k,shoulderX,shoulderY,elbowX,wristX,tipX,hipY,kneeY,ankleY,legX,thickness},
  frontBraidProfile,
  triangles:root.children.reduce((n,m)=>n+m.geometry.index.count/3,0),
  noMouth:true,excluded:['background stickers','drink','chicks','fruit','signature','wolf ears','tail']
 };
 return root;
}
