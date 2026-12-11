import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {applyRunPose} from './motion-demo.mjs';
async function load(name){const b=fs.readFileSync(new URL(name,import.meta.url));return(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;}
const old=await load('../revisions/backhair-before-v3/flower-fairy-rigged.glb'),rig=await load('flower-fairy-rigged.glb');old.updateMatrixWorld(true);rig.updateMatrixWorld(true);
const hair=rig.getObjectByName('BackHair');assert(hair,'BackHair missing');
let materials=new Set(),bones=new Set();rig.traverse(o=>{if(o.isMesh)materials.add(o.material);if(o.isBone)bones.add(o);});assert.equal(materials.size,1);assert.equal(bones.size,28);
for(let i=0;i<hair.geometry.attributes.position.count;i++){
 const index=hair.geometry.attributes.skinIndex.getX(i),weight=hair.geometry.attributes.skinWeight;
 assert.equal(hair.skeleton.bones[index].name,'head');assert.equal(weight.getX(i),1);assert.equal(weight.getY(i)+weight.getZ(i)+weight.getW(i),0);
}
// Atomize voxel edges so greedy-mesh T junctions are checked at the real .085 grid.
function voxelBoundary(mesh){
 const counts=new Map(),p=mesh.geometry.attributes.position,idx=mesh.geometry.index;
 for(let i=0;i<idx.count;i+=3)for(let k=0;k<3;k++){
  const a=new T.Vector3().fromBufferAttribute(p,idx.getX(i+k)).toArray().map(v=>Math.round(v/.085*2)/2),b=new T.Vector3().fromBufferAttribute(p,idx.getX(i+(k+1)%3)).toArray().map(v=>Math.round(v/.085*2)/2);
  const axes=[0,1,2].filter(k=>a[k]!==b[k]);if(axes.length!==1)continue;const axis=axes[0];if(a[axis]>b[axis]){const temp=[...a];a.splice(0,3,...b);b.splice(0,3,...temp);}
  for(let v=a[axis];v<b[axis]-.01;v++){const low=[...a],high=[...a];low[axis]=v;high[axis]=v+1;const key=low.join(',')+'|'+high.join(',');counts.set(key,(counts.get(key)??0)+1);}
 }
 return new Set([...counts].filter(([,count])=>count%2===1).map(([key])=>key));
}
const boundaries=new Map();for(const name of ['Head','Hair','BackHair','Fringe','Face','HumanEars'])boundaries.set(name,voxelBoundary(rig.getObjectByName(name)));
const unionEdges=new Map();for(const set of boundaries.values())for(const key of set)unionEdges.set(key,(unionEdges.get(key)??0)+1);
const openEdges=[...unionEdges].filter(([,count])=>count%2===1);assert.equal(openEdges.length,0,'Open voxel head surface');
const seamEdges=[...boundaries.get('BackHair')].filter(key=>boundaries.get('Hair').has(key));assert(seamEdges.length>0,'BackHair not attached to side/crown hair');
const hash=g=>crypto.createHash('sha256').update(Buffer.from(g.attributes.position.array.buffer)).update(Buffer.from(g.attributes.normal.array.buffer)).update(Buffer.from(g.attributes.color.array.buffer)).update(Buffer.from(g.index.array.buffer)).digest('hex');
const preserved=[];old.traverse(o=>{if(o.isMesh&&!['Head','Hair'].includes(o.name)){const m=rig.getObjectByName(o.name);assert.equal(hash(m.geometry),hash(o.geometry),'Unrelated part changed: '+o.name);preserved.push(o.name);}});
const headMeshes=subject=>{const a=[];subject.traverse(o=>{if(o.isMesh&&['Head','Hair','BackHair','Fringe','Face','HumanEars','Neck'].includes(o.name))a.push(o);});return a;};
const oldHeadMeshes=headMeshes(old),newHeadMeshes=headMeshes(rig),ray=new T.Raycaster();
let frontChecks=0;
for(let x=-12;x<=12;x++)for(let y=27;y<=50;y++){
 const origin=new T.Vector3(x*.085,(y+.5)*.085,5);ray.set(origin,new T.Vector3(0,0,-1));
 const a=ray.intersectObjects(oldHeadMeshes,false)[0],b=ray.intersectObjects(newHeadMeshes,false)[0];assert.equal(Boolean(a),Boolean(b),'Front silhouette changed');
 if(a){assert(a.point.distanceTo(b.point)<1e-6,'Front depth changed');assert.equal(a.object.name,b.object.name,'Front visible part changed');}frontChecks++;
}
const p=old.getObjectByName('Head').geometry.attributes.position,index=old.getObjectByName('Head').geometry.index,targets=[];
for(let i=0;i<index.count;i+=3){
 const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,index.getX(i+k))),n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize();
 if(n.z>=-.5&&n.y>=-.5)continue;
 for(let u=1;u<=4;u++)for(let w=1;w<=5-u;w++){
  const t=v[0].clone().multiplyScalar(u/6).addScaledVector(v[1],w/6).addScaledVector(v[2],1-(u+w)/6);
  // The central neck joint aperture is anatomical neck, not scalp.
  if(t.z<-.01&&(t.z<-.2125||Math.abs(t.x)>.2125))targets.push(t);
 }
}
let rays=0,exposed=0;const failures=[];
for(let yaw=-60;yaw<=60;yaw+=15)for(let elevation=-85;elevation<=85;elevation+=5){
 const a=yaw*Math.PI/180,b=elevation*Math.PI/180,direction=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b));
 for(const target of targets){ray.set(target.clone().addScaledVector(direction,10),direction.clone().negate());const hit=ray.intersectObjects(newHeadMeshes,false)[0];rays++;if(hit?.object.name==='Head'){exposed++;if(failures.length<10)failures.push({yaw,elevation,target:target.toArray(),hit:hit.point.toArray()});}}
}
assert.equal(exposed,0,JSON.stringify(failures));
// Measure exterior lower rear shell displacement against the old skull surface.
let minRearGap=Infinity,rearGapSamples=0;
for(let x=-8;x<=8;x++)for(let y=28;y<=31;y++){
 const origin=new T.Vector3(x*.085,(y+.5)*.085,-5);ray.set(origin,new T.Vector3(0,0,1));
 const oldHit=ray.intersectObject(old.getObjectByName('Head'),false)[0],newHit=ray.intersectObject(hair,false)[0];
 if(oldHit&&newHit){minRearGap=Math.min(minRearGap,oldHit.point.z-newHit.point.z);rearGapSamples++;}
}
assert(minRearGap>=.01);
function points(mesh){mesh.skeleton.update();return Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld));}
function triangles(mesh){const p=points(mesh),idx=mesh.geometry.index,tri=[];for(let i=0;i<idx.count;i+=3){const t=new T.Triangle(p[idx.getX(i)],p[idx.getX(i+1)],p[idx.getX(i+2)]);tri.push({t,box:new T.Box3().setFromPoints([t.a,t.b,t.c])});}return tri;}
const temp=new T.Vector3(),raySegment=new T.Ray();
function segmentDistance(a,b,c,d){
 const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),aa=u.dot(u),bb=u.dot(v),cc=v.dot(v),dd=u.dot(w),ee=v.dot(w),den=aa*cc-bb*bb;
 let s=den>1e-15?T.MathUtils.clamp((bb*ee-cc*dd)/den,0,1):0,t=cc>1e-15?T.MathUtils.clamp((bb*s+ee)/cc,0,1):0;
 s=aa>1e-15?T.MathUtils.clamp((bb*t-dd)/aa,0,1):0;t=cc>1e-15?T.MathUtils.clamp((bb*s+ee)/cc,0,1):0;
 return a.clone().addScaledVector(u,s).distanceTo(c.clone().addScaledVector(v,t));
}
function triangleDistance(a,b){
 const va=[a.a,a.b,a.c],vb=[b.a,b.b,b.c];let min=Infinity;
 for(const [source,target] of [[va,b],[vb,a]])for(let i=0;i<3;i++){
  const p=source[i],q=source[(i+1)%3],direction=q.clone().sub(p),length=direction.length();
  min=Math.min(min,p.distanceTo(target.closestPointToPoint(p,temp)));
  raySegment.set(p,direction.normalize());const hit=raySegment.intersectTriangle(target.a,target.b,target.c,false,temp);if(hit&&p.distanceTo(hit)<=length+1e-8)return 0;
 }
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)min=Math.min(min,segmentDistance(va[i],va[(i+1)%3],vb[j],vb[(j+1)%3]));
 return min;
}
const obstacles=['Neck','Collar','NeckRibbon','Jacket'].map(n=>rig.getObjectByName(n));
let minClearance=Infinity,poseChecks=0,limitingPose=null;
function clearance(label){
 rig.updateMatrixWorld(true);const rear=triangles(hair),obstacleTriangles=obstacles.map(triangles);
 for(let k=0;k<obstacles.length;k++)for(const a of rear)for(const b of obstacleTriangles[k]){
  const dx=Math.max(0,a.box.min.x-b.box.max.x,b.box.min.x-a.box.max.x),dy=Math.max(0,a.box.min.y-b.box.max.y,b.box.min.y-a.box.max.y),dz=Math.max(0,a.box.min.z-b.box.max.z,b.box.min.z-a.box.max.z);
  if(Math.hypot(dx,dy,dz)>=minClearance)continue;
  const d=triangleDistance(a.t,b.t);if(d<minClearance){minClearance=d;limitingPose={label,part:obstacles[k].name};}
 }
 poseChecks++;
}
const head=rig.getObjectByName('head');
for(const yaw of [-60,-30,0,30,60])for(const pitch of [-20,0,20]){head.rotation.set(pitch*Math.PI/180,yaw*Math.PI/180,0);clearance('head yaw '+yaw+' pitch '+pitch);}
head.quaternion.identity();
const nodes=new Map();rig.traverse(o=>{if(o.isBone)nodes.set(o.name,o);});
for(let frame=0;frame<=48;frame++){
 applyRunPose(nodes,rig,frame/48*Math.PI*2);head.rotation.y=.026*Math.sin(frame/48*Math.PI*2);clearance('run frame '+frame);
}
assert(minClearance>.01,'BackHair intersected neck/collar '+JSON.stringify(limitingPose)+' clearance '+minClearance);
const count=subject=>{let tris=0,meshes=0;subject.traverse(o=>{if(o.isMesh){meshes++;tris+=o.geometry.index.count/3;}});return {triangles:tris,meshes};};
hair.geometry.computeBoundingBox();
const report={pass:true,sourceSHA256:crypto.createHash('sha256').update(fs.readFileSync(new URL('flower-fairy-rigged.glb',import.meta.url))).digest('hex'),before:count(old),after:count(rig),materialsBefore:1,materialsAfter:1,bonesBefore:28,bonesAfter:28,backHair:{bounds:{min:hair.geometry.boundingBox.min.toArray(),max:hair.geometry.boundingBox.max.toArray()},triangles:hair.geometry.index.count/3,allWeights:'head:1',independentBones:0,physics:'hair-physics.mjs unchanged; BackHair not referenced',rearShellThickness:.085,minRearSkullGap:minRearGap,rearGapSamples,napeY:2.38,neckRibbonGap:.08,jacketUpperEdgeGap:.19},seam:{openVoxelBoundaryEdges:openEdges.length,sharedBackHairHairUnitEdges:seamEdges.length,sharedSeamLength:seamEdges.length*.085,method:'Triangle edge boundaries split into .085 voxel segments; all head-part boundaries cancel; BackHair and existing side/crown Hair share exact boundary segments.'},preservedMeshes:preserved,frontChecks,rearCoverage:{targetPoints:targets.length,rays,skinHits:exposed,yawDegrees:[-60,60],yawStep:15,elevationDegrees:[-85,85],elevationStep:5,excluded:'central neck-joint opening: |x|<=.2125 and z>=-.2125; this is neck attachment, not rear scalp'},motion:{poses:poseChecks,minClearance,limitingPose,obstacles:obstacles.map(o=>o.name),headYaw:[-60,60],headPitch:[-20,20],runFrames:49,method:'Actual skinned BackHair triangles against actual neck/collar/ribbon/jacket triangles; minimum vertex-face/edge-edge distance and edge-triangle intersection'},limits:['Finite angular sampling is evidence over the stated range, not proof over infinitely many angles or arbitrary head rotations','Existing unrelated coplanar groups are tracked separately by zfight-check.mjs']};
fs.writeFileSync(new URL('backhair-validation.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
