// Actual-GLB coplanar triangle overlap regression; shared edges have zero area.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const here=path.dirname(fileURLToPath(import.meta.url));
const before=path.resolve(process.argv[2]??path.join(here,'../revisions/backhair-before-v3/flower-fairy-rigged.glb'));
const after=path.resolve(process.argv[3]??path.join(here,'flower-fairy-rigged.glb'));
const epsilon=1e-6,areaEpsilon=1e-9;
async function triangles(filename){
 const b=fs.readFileSync(filename),gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');gltf.scene.updateMatrixWorld(true);
 const buckets=new Map();
 gltf.scene.traverse(m=>{
  if(!m.isMesh)return;
  const p=m.geometry.attributes.position,index=m.geometry.index;
  for(let i=0;i<index.count;i+=3){
   const pts=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,index.getX(i+k)).applyMatrix4(m.matrixWorld));
   const n=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();if(n.lengthSq()<.5)continue;
   let d=n.dot(pts[0]);const dominant=[Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)].indexOf(Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)));
   if(n.getComponent(dominant)<0){n.negate();d=-d;}
   const key=[n.x,n.y,n.z,d].map(v=>Math.round(v/epsilon)).join(',');
   const uv=pts.map(p=>p.toArray().filter((_,axis)=>axis!==dominant));
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push({name:m.name,triangle:i/3,uv,min:[0,1].map(k=>Math.min(...uv.map(p=>p[k]))),max:[0,1].map(k=>Math.max(...uv.map(p=>p[k])))});
  }
 });return buckets;
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function overlapArea(a,b){
 let polygon=a.map(p=>[...p]);const sign=Math.sign(cross(b[0],b[1],b[2]));
 for(let k=0;k<3;k++){
  const edgeA=b[k],edgeB=b[(k+1)%3],next=[];
  for(let i=0;i<polygon.length;i++){
   const p=polygon[i],q=polygon[(i+1)%polygon.length],dp=sign*cross(edgeA,edgeB,p),dq=sign*cross(edgeA,edgeB,q);
   if(dp>=0)next.push(p);
   if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq);next.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
  }
  polygon=next;if(polygon.length<3)return 0;
 }
 return Math.abs(polygon.reduce((n,p,i)=>{const q=polygon[(i+1)%polygon.length];return n+p[0]*q[1]-p[1]*q[0];},0))*.5;
}
function groups(buckets){
 const result=new Map();
 for(const [plane,list] of buckets)for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const a=list[i],b=list[j];if([0,1].some(k=>Math.min(a.max[k],b.max[k])-Math.max(a.min[k],b.min[k])<=epsilon))continue;
  const area=overlapArea(a.uv,b.uv);if(area<=areaEpsilon)continue;
  const names=[a.name,b.name].sort(),key=names.join('/')+'@'+plane;
  if(!result.has(key))result.set(key,{meshes:names,plane,pairs:0,projectedOverlapArea:0});
  const group=result.get(key);group.pairs++;group.projectedOverlapArea+=area;
 }
 return result;
}
const old=groups(await triangles(before)),current=groups(await triangles(after));
const added=[...current].filter(([key,g])=>!old.has(key)||g.pairs>old.get(key).pairs).map(([key,g])=>({key,...g,previousPairs:old.get(key)?.pairs??0}));
const newHairGroups=[...current].filter(([,g])=>g.meshes.includes('BackHair')).map(([key,g])=>({key,...g}));
const report={pass:added.length===0&&newHairGroups.length===0,before,after,planeTolerance:epsilon,positiveAreaTolerance:areaEpsilon,baselineCoplanarGroups:old.size,currentCoplanarGroups:current.size,newCoplanarGroups:added,backHairCoplanarGroups:newHairGroups,scope:'All actual bind-pose GLB triangles, including same-mesh pairs; exact coplanarity within 1e-6 and positive projected intersection area. Shared edges/points excluded. Existing unrelated groups are reported as baseline, not repaired.'};
fs.writeFileSync(path.join(here,'zfight-validation.json'),JSON.stringify({...report,existingGroups:[...current.values()]},null,2));console.log(JSON.stringify(report,null,2));if(!report.pass)process.exitCode=1;
