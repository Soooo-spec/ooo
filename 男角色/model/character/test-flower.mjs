import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HairPhysics} from './hair-physics.mjs';
import {applyRunPose} from './motion-demo.mjs';
const bytes=fs.readFileSync(new URL('flower-fairy-rigged.glb',import.meta.url));
async function load(name='flower-fairy-rigged.glb'){
 const b=fs.readFileSync(new URL(name,import.meta.url));
 return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
}
const gltf=await load(),rig=gltf.scene,meshes=[];rig.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});
rig.updateMatrixWorld(true);
let weightError=0,normalError=0;
for(const mesh of meshes){
 const g=mesh.geometry,p=g.attributes.position,w=g.attributes.skinWeight,n=g.attributes.normal,j=g.attributes.skinIndex;
 assert([...p.array,...w.array,...n.array].every(Number.isFinite),mesh.name);
 assert([...g.index.array].every(i=>i>=0&&i<p.count),'Index bounds '+mesh.name);
 for(let i=0;i<p.count;i++){
  const a=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)],b=[j.getX(i),j.getY(i),j.getZ(i),j.getW(i)];
  weightError=Math.max(weightError,Math.abs(a.reduce((x,y)=>x+y,0)-1));
  normalError=Math.max(normalError,Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1));
  assert(a.every(v=>v>=0&&v<=1));assert(b.every(v=>v<mesh.skeleton.bones.length));
 }
}
assert(weightError<1e-6);assert(normalError<1e-5);
assert.equal(meshes[0].skeleton.bones.length,28);
assert(!meshes.some(m=>/mouth|lip|tail|weapon|clip|longhair/i.test(m.name)));
function sample(scene,filter=()=>true){
 scene.updateMatrixWorld(true);const a=[];
 scene.traverse(o=>{if(o.isMesh&&filter(o)){o.skeleton?.update();for(let i=0;i<o.geometry.attributes.position.count;i++)a.push(o.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(o.matrixWorld));}});
 return a;
}
const difference=(a,b)=>Math.max(...a.map((p,i)=>p.distanceTo(b[i])));
const original=await load('flower-fairy.glb'),rest=sample(rig),staticRest=sample(original.scene);
const bindError=difference(rest,staticRest);assert(bindError<1e-6);
const clipResults=[];
for(const clip of gltf.animations){
 const mixer=new THREE.AnimationMixer(rig),action=mixer.clipAction(clip).play();mixer.setTime(0);const start=sample(rig);
 mixer.setTime(.5);const displacement=difference(start,sample(rig));mixer.setTime(clip.duration);const loopError=difference(start,sample(rig));
 action.paused=true;const before=sample(rig);mixer.update(.2);const pauseError=difference(before,sample(rig));action.paused=false;mixer.update(.2);const resumeDelta=difference(before,sample(rig));
 assert(displacement>.001&&loopError<1e-5&&pauseError<1e-7&&resumeDelta>.001,clip.name);
 clipResults.push({name:clip.name,displacement,loopError,pauseError,resumeDelta});mixer.stopAllAction();mixer.uncacheRoot(rig);
}
// Actual production run-pose function, full cycle, local left/right elbow and wrist.
const nodes=new Map();rig.traverse(o=>{if(o.isBone)nodes.set(o.name,o);});
const bone=(name,side)=>nodes.get(name+side)||nodes.get(name+'.'+side);
const runSamples=[];let minArmOutside=Infinity,minKneeBend=Infinity,maxKneeBend=-Infinity;
for(let frame=0;frame<=48;frame++){
 const phase=frame/48*Math.PI*2;applyRunPose(nodes,rig,phase);rig.updateMatrixWorld(true);
 const row={phase};
 for(const [side,sign] of [['L',1],['R',-1]]){
  const positions={};
  for(const name of ['upper_arm','forearm','hand','thigh','shin','foot'])positions[name]=bone(name,side).getWorldPosition(new THREE.Vector3()).toArray();
  const outer=Math.min(sign*positions.forearm[0],sign*positions.hand[0]);minArmOutside=Math.min(minArmOutside,outer);
  assert(outer>.24,'Arm crossed torso '+side+' at '+phase);
  const bend=bone('shin',side).rotation.x;minKneeBend=Math.min(minKneeBend,bend);maxKneeBend=Math.max(maxKneeBend,bend);
  assert(bend>=-1e-8,'Wrong knee bend');
  row[side]=positions;
 }
 runSamples.push(row);
}
assert(maxKneeBend>.45);assert(minKneeBend>=0);
for(const o of nodes.values())o.quaternion.identity();rig.position.set(0,0,0);rig.updateMatrixWorld(true);
// New spring implementation: validate frame rate, impulse, settling and lifecycle.
const physicsResults=[];
for(const fps of [30,60,144]){
 const {scene:subject}=await load(),physics=new HairPhysics(subject);
 const filter=m=>m.name.startsWith('Vine_')||m.name.startsWith('Sleeve_');
 const neutral=sample(subject,filter);physics.kick();
 let response=0,peakAngle=0;
 for(let i=0;i<fps*2;i++){physics.update(1/fps);peakAngle=Math.max(peakAngle,...physics.chains.map(c=>Math.abs(c.a)));if(i%Math.max(1,Math.floor(fps/10))===0)response=Math.max(response,difference(neutral,sample(subject,filter)));}
 assert(response>.003&&response<.16,'Finite visible impulse response at '+fps);
 for(let i=0;i<fps*8;i++)physics.update(1/fps);
 const settle=Math.max(...physics.chains.map(c=>Math.abs(c.a)+Math.abs(c.b)));
 assert(settle<1e-4,'Spring settling '+fps);
 // Drive the actual root transform, not an independent test skeleton.
 let driven=0;
 for(let i=0;i<fps*2;i++){subject.rotation.y=.35*Math.sin(i/fps*2);physics.update(1/fps);driven=Math.max(driven,...physics.chains.map(c=>Math.abs(c.a)));}
 assert(driven>.0005&&driven<=.12,'Root-driven response '+fps);
 physics.enabled=false;physics.update(1/fps);assert(physics.chains.every(c=>c.a===0&&c.b===0));
 physics.enabled=true;physics.kick();physics.update(.05);assert(physics.chains.some(c=>Math.abs(c.a)>.001));
 subject.position.x+=3;physics.update(1/fps);assert(physics.chains.every(c=>c.a===0&&c.b===0));
 physics.kick();physics.update(.05);physics.update(2);assert(physics.chains.every(c=>c.a===0&&c.b===0));
 assert(physics.metrics.finite);
 physicsResults.push({fps,response,peakAngle,settle,driven,lifecyclePass:true});
}
assert(Math.max(...physicsResults.map(r=>r.response))-Math.min(...physicsResults.map(r=>r.response))<.008);
const report={pass:true,sourceSHA256:crypto.createHash('sha256').update(bytes).digest('hex'),geometry:{triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0),vertices:meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),meshes:meshes.length,bones:28,weightError,normalError,bindError},clips:clipResults,physics:physicsResults,run:{frames:49,minArmOutside,minKneeBend,maxKneeBend,samples:runSamples},scope:['Actual GLB finite values, indices, hard normals, skin weights, static-to-bind equality','Idle/Rig_Test playback, loop, pause/resume','Actual production run pose through one full cycle, arms remain on their own sides, knees bend backwards','Three vine chains and sleeve edges: actual skinned geometry response and convergence','30/60/144 FPS, disable/reset/re-enable, teleport, long-frame recovery'],limits:['No full mesh self-collision solver or all-action collision guarantee','In-place running is a demonstration, not a game-ready locomotion/IK system','Other engines and multi-character performance are unverified']};
fs.writeFileSync(new URL('validation-report.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,run:{...report.run,samples:'saved in validation-report.json'}},null,2));
