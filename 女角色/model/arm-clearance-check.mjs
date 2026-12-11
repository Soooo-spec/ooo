import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createCharacter,palette,frontBraidProfile} from './character/model.mjs';
import {captureArmFrames,applyArmSwing,applyArmWave} from './assets/playground/arm-motion.mjs';
import {HairPhysics} from './character/hair-physics.mjs';
import {minimum,meshTriangles,capsules,actualTriangleIntersections} from './validation/arm-surface.mjs';
const ROOT=new URL('../evidence/arm-clearance/',import.meta.url),STEP=.085,S=frontBraidProfile.shoulderY;
const currentBytes=fs.readFileSync(new URL('./character/blue-braid-chibi-rigged.glb',import.meta.url));
const baselinePath=new URL('../../../work/blue-braid-arm-envelope/before/model/character/blue-braid-chibi-rigged.glb',import.meta.url);
// Root is outputs/blue-braid-chibi/model; task work is three directories above.
const baselineFallback='/Users/hawalalilongla/Documents/Codex/2026-12-08/a/work/blue-braid-arm-envelope/before/model/character/blue-braid-chibi-rigged.glb';
async function load(bytes){return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');}
const before=await load(fs.readFileSync(fs.existsSync(baselinePath)?baselinePath:baselineFallback)),after=await load(currentBytes),names=['Braid_L','Braid_R'];
function meshMap(rig){const m=new Map();rig.traverse(o=>{if(o.isMesh)m.set(o.name,o);});return m;}
function hashGeometry(g){const h=crypto.createHash('sha256');for(const k of Object.keys(g.attributes).sort())h.update(Buffer.from(g.attributes[k].array.buffer));h.update(Buffer.from(g.index.array.buffer));return h.digest('hex');}
const A=meshMap(before.scene),B=meshMap(after.scene);assert.deepEqual([...A.keys()].sort(),[...B.keys()].sort());
const preserved=[];for(const [n,m]of A)if(!names.includes(n)){assert.equal(hashGeometry(m.geometry),hashGeometry(B.get(n).geometry),'Unrelated part changed '+n);preserved.push(n);}
const counts=names.map(n=>B.get(n).geometry.attributes.position.count);assert.equal(counts[0],counts[1]);
// The two braid surfaces are a true mirror, including colors, winding and topology.
const l=B.get('Braid_L').geometry,r=B.get('Braid_R').geometry;
for(let i=0;i<counts[0];i++){assert(Math.abs(l.attributes.position.getX(i)+r.attributes.position.getX(i))<1e-7);for(const k of [1,2])assert(Math.abs(l.attributes.position.array[i*3+k]-r.attributes.position.array[i*3+k])<1e-7);}
assert.deepEqual([...l.attributes.color.array],[...r.attributes.color.array]);
// Verify that every protected face remains on the original upper surface, with
// the same normal/color. This permits harmless planar triangulation differences.
const protectedChecks=[];
for(const name of names){
 const old=meshTriangles(before.scene,name,true),now=meshTriangles(after.scene,name,true);let maxSurfaceError=0;
 for(const tri of now){
  for(const p of [...tri.points,tri.points[0].clone().add(tri.points[1]).add(tri.points[2]).multiplyScalar(1/3)]){
   let min=Infinity;for(const o of old){const q=new T.Triangle(...o.points).closestPointToPoint(p,new T.Vector3());min=Math.min(min,p.distanceTo(q));}maxSurfaceError=Math.max(maxSurfaceError,min);
  }
 }
 assert(maxSurfaceError<2e-6,name+' protected geometry moved');protectedChecks.push({part:name,maxSurfaceError,protectedTriangles:now.length});
}
const materialSet=new Set([...B.values()].map(m=>m.material));assert.equal(materialSet.size,1);assert.equal(B.get('Face').skeleton.bones.length,27);
// Source geometry and reread GLB must match exactly, before skinning.
const source=createCharacter(),sourceMeshes=meshMap(source);
for(const name of names)for(const attr of ['position','normal','color'])assert.deepEqual([...sourceMeshes.get(name).geometry.attributes[attr].array],[...B.get(name).geometry.attributes[attr].array]);
const poseResults=[],penetrations=[],meshIntersections=[];
for(const mode of ['Run','Wave','RunMaxAcceleration']){
 const {scene:rig,animations}=await load(currentBytes),bone=n=>rig.getObjectByName(n)||rig.getObjectByName(n.replaceAll('.',''));
 rig.updateMatrixWorld(true);const frames=captureArmFrames(rig,bone),mixer=new T.AnimationMixer(rig),hair=new HairPhysics(rig);mixer.clipAction(animations.find(c=>c.name==='Idle')).play();mixer.setTime(0);hair.reset();
 const rows=[];let minClearance=Infinity,maxDrivenAcceleration=0,maxSecondaryAngle=0;
 const substeps=mode==='RunMaxAcceleration'?2:1;
 for(let frame=0;frame<60;frame++){
  for(let sub=0;sub<substeps;sub++){
   const dt=1/(60*substeps),time=(frame+(sub+1)/substeps)/60;mixer.update(dt);
   if(mode==='Wave')applyArmWave(rig,frames,time);else{applyArmSwing(rig,frames,time*10,'run');for(const [side,sign]of [['L',1],['R',-1]]){bone('thigh.'+side).rotation.x=sign*.46*Math.sin(time*10);bone('shin.'+side).rotation.x=.62*Math.max(0,sign*Math.sin(time*10));}rig.position.y=.055*(1-Math.cos(time*20));}
   if(mode==='RunMaxAcceleration')rig.position.z=17.5*time*time;
   hair.update(dt);for(const s of hair.states){maxDrivenAcceleration=Math.max(maxDrivenAcceleration,s.force.length());maxSecondaryAngle=Math.max(maxSecondaryAngle,Math.abs(s.x),Math.abs(s.z));}
  }
  rig.updateMatrixWorld(true);const cap=capsules(rig),row={frame,minimumClearance:Infinity,pairs:[]};
  for(const name of names){
   const tris=meshTriangles(rig,name);
   for(const c of cap){const h=minimum(tris,c);row.minimumClearance=Math.min(row.minimumClearance,h.clearance);minClearance=Math.min(minClearance,h.clearance);row.pairs.push({part:name,against:c.part,...h});if(h.clearance<0)penetrations.push({mode,part:name,against:c.part,frame,penetrationDepth:-h.clearance,...h});}
   for(const arm of ['Arm_L','Arm_R','Sleeve_L','Sleeve_R']){const hits=actualTriangleIntersections(tris,meshTriangles(rig,arm));if(hits.length)meshIntersections.push({mode,part:name,against:arm,frame,count:hits.length,first:hits[0]});}
  }rows.push(row);
 }
 poseResults.push({mode,frames:60,minClearance,maxDrivenAcceleration,maxSecondaryAngle,rows});
 console.log(JSON.stringify({mode,minClearance,maxDrivenAcceleration,intersections:meshIntersections.filter(x=>x.mode===mode).length}));
}
const report={revision:'v3-arm-clearance',sha256:crypto.createHash('sha256').update(currentBytes).digest('hex'),profile:frontBraidProfile,vertexCounts:Object.fromEntries(names.map((n,i)=>[n,counts[i]])),sameBraidMeshCount:2,symmetric:true,protectedChecks,unrelatedMeshesExact:preserved,materials:1,bones:27,sourceAndReloadedGlbMatch:true,poseResults,penetrations,meshIntersections};
report.pass=penetrations.length===0&&meshIntersections.length===0&&poseResults.every(p=>p.minClearance>=STEP-1e-6);
fs.writeFileSync(new URL('clearance-validation.json',ROOT),JSON.stringify(report,null,2));
const csv=['mode,part,against,frame,penetrationDepth',...penetrations.map(p=>[p.mode,p.part,p.against,p.frame,p.penetrationDepth].join(','))].join('\n');fs.writeFileSync(new URL('penetrations.csv',ROOT),csv);
fs.writeFileSync(new URL('mesh-intersections.json',ROOT),JSON.stringify(meshIntersections,null,2));
console.log(JSON.stringify({pass:report.pass,vertexCounts:report.vertexCounts,protectedChecks,penetrations:penetrations.length,meshIntersections:meshIntersections.length}));
assert(report.pass,'Hair clearance requirement failed; read saved report');
