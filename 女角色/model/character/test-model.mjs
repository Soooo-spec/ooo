import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HairPhysics} from './hair-physics.mjs';
import {captureArmFrames,applyArmSwing} from '../assets/playground/arm-motion.mjs';
const path=new URL('./blue-braid-chibi-rigged.glb',import.meta.url),bytes=fs.readFileSync(path);
async function load(){
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 gltf.scene.updateMatrixWorld(true);return gltf;
}
function positions(rig,name){
 const m=rig.getObjectByName(name);rig.updateMatrixWorld(true);m.skeleton.update();
 return Array.from({length:m.geometry.attributes.position.count},(_,i)=>m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld));
}
function distance(a,b){return Math.max(...a.map((p,i)=>p.distanceTo(b[i])));}
const gltf=await load(),rig=gltf.scene,meshes=[];rig.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});
let vertices=0,triangles=0,maxWeightError=0;
const influences=new Map();
for(const m of meshes){
 const g=m.geometry;assert(g.index);assert([...g.index.array].every(i=>i<g.attributes.position.count));
 for(const a of ['position','normal','color','skinWeight'])assert([...g.attributes[a].array].every(Number.isFinite),m.name+' '+a);
 const w=g.attributes.skinWeight,j=g.attributes.skinIndex;
 for(let i=0;i<w.count;i++){
  let sum=0;for(let k=0;k<4;k++){const v=w.array[i*4+k],id=j.array[i*4+k];assert(id<m.skeleton.bones.length);sum+=v;if(v>.001)influences.set(m.skeleton.bones[id].name,(influences.get(m.skeleton.bones[id].name)||0)+1);}
  maxWeightError=Math.max(maxWeightError,Math.abs(sum-1));
 }
 vertices+=g.attributes.position.count;triangles+=g.index.count/3;
}
assert(maxWeightError<1e-6);
// BagTail is the observed free end of the satchel strap, not an animal tail.
assert(!meshes.some(m=>/mouth|lip|wolf/i.test(m.name)||m.name==='Tail'));
const dynamicsNames=['braid_L_1','braid_L_2','braid_R_1','braid_R_2','bow_tail_L','bow_tail_R','cap_tip'];
for(const n of dynamicsNames)assert(influences.get(n)>0,'Unused secondary bone '+n);
const physicsResults=[];
for(const fps of [30,60,144]){
 const {scene:r}=await load(),physics=new HairPhysics(r),names=['Braid_L','Braid_R','BowTail_L','BowTail_R','Cap'];
 const baseline=Object.fromEntries(names.map(n=>[n,positions(r,n)])),body=positions(r,'Bodice');
 physics.kick();let peak=0,peakAngle=0;
 for(let i=0;i<fps*.5;i++){physics.update(1/fps);peakAngle=Math.max(peakAngle,...physics.states.flatMap(s=>[Math.abs(s.x),Math.abs(s.z)]));if(i%Math.max(1,Math.floor(fps/20))===0)for(const n of names)peak=Math.max(peak,distance(baseline[n],positions(r,n)));}
 assert(peak>.003&&peak<.13,'Skin response range: '+peak);assert(peakAngle<=.100001);assert(distance(body,positions(r,'Bodice'))<1e-8);
 for(let i=0;i<fps*6;i++)physics.update(1/fps);
 let settled=0;for(const n of names)settled=Math.max(settled,distance(baseline[n],positions(r,n)));
 assert(settled<.0001,'Did not settle: '+settled);
 physics.kick();for(let i=0;i<fps*.1;i++)physics.update(1/fps);
 physics.enabled=false;const frozen=positions(r,'Braid_L');for(let i=0;i<fps;i++)physics.update(1/fps);assert(distance(frozen,positions(r,'Braid_L'))===0);
 physics.reset();for(const n of names)assert(distance(baseline[n],positions(r,n))<1e-8);
 physics.enabled=true;physics.kick();physics.update(.8);assert(physics.states.every(s=>s.x===0&&s.z===0),'Long pause reset');
 physics.kick();r.position.x=3;physics.update(1/fps);assert(physics.states.every(s=>s.x===0&&s.z===0),'Teleport reset');
 physicsResults.push({fps,peakSkinDisplacement:peak,peakAngle,settledSkinDisplacement:settled,pass:true});
}
const bone=n=>rig.getObjectByName(n)||rig.getObjectByName(n.replaceAll('.','')),frames=captureArmFrames(rig,bone);
let minElbowX=Infinity,minWristX=Infinity,minForwardElbowBend=Infinity;
const armSamples=[];
for(let i=0;i<=120;i++){
 const phase=i/120*2*Math.PI;applyArmSwing(rig,frames,phase,'run');rig.updateMatrixWorld(true);
 for(const [side,sign]of [['L',1],['R',-1]]){
  const shoulder=bone('upper_arm.'+side).getWorldPosition(new T.Vector3()),elbow=bone('forearm.'+side).getWorldPosition(new T.Vector3()),wrist=bone('hand.'+side).getWorldPosition(new T.Vector3());
  minElbowX=Math.min(minElbowX,sign*elbow.x);minWristX=Math.min(minWristX,sign*wrist.x);
  const upper=elbow.clone().sub(shoulder).normalize(),lower=wrist.clone().sub(elbow).normalize();
  const bend=lower.z-upper.z;minForwardElbowBend=Math.min(minForwardElbowBend,bend);
  if(i%30===0)armSamples.push({phase,side,shoulder:shoulder.toArray(),elbow:elbow.toArray(),wrist:wrist.toArray()});
 }
}
assert(minElbowX>.33&&minWristX>.33,'Arms crossed torso');
assert(minForwardElbowBend>.25,'Forearm must bend toward character front');
const report={pass:true,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),geometry:{vertices,triangles,meshes:meshes.length,bones:meshes[0].skeleton.bones.length,maxWeightError},secondaryBones:influences.size,physicsResults,runCycle:{samples:242,minElbowX,minWristX,minForwardElbowBend,keyFrames:armSamples},scope:['Actual GLB and skin weights','All selected secondary bones affect geometry','Bounded skin response, settling and resets at 30/60/144 FPS','Full run arm cycle calibrated from bind pose','No mouth nodes; Face and expression geometry visually checked separately'],limits:['No full garment/hair self-collision solver','No foot IK or game-engine integration','Run motion is an in-place demonstration']};
fs.writeFileSync(new URL('./model-validation.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({pass:true,...report.geometry,physics:physicsResults,runCycle:{minElbowX,minWristX,minForwardElbowBend}}));
