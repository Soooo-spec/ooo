import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {attachExpressions,symbolDepthFromHair,templates,blinkTemplates,defaults,irisPalette} from './expressions.mjs';
import {palette} from './model.mjs';
const baseline=JSON.parse(fs.readFileSync(new URL('expression-depth-baseline.json',import.meta.url)));
assert.deepEqual(templates,baseline.templates);assert.deepEqual(blinkTemplates,baseline.blinkTemplates);assert.deepEqual(defaults,baseline.defaults);
for(const [hex,value] of baseline.irisSamples)assert.deepEqual(irisPalette(hex),value);
// A greedy quad can contain the whole XY rectangle while every vertex is outside it.
const fixture=new THREE.Group(),wide=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshBasicMaterial());wide.name='Hair';wide.position.z=.91;fixture.add(wide);
const bounds={minX:-.1,maxX:.1,minY:-.1,maxY:.1};
assert(Math.abs(symbolDepthFromHair(fixture,bounds)-.93)<1e-8);
assert.equal(symbolDepthFromHair(fixture,{minX:20,maxX:21,minY:20,maxY:21}),.554);
wide.rotation.y=Math.PI;assert.equal(symbolDepthFromHair(fixture,bounds),.554);wide.rotation.y=0;
const far=new THREE.Mesh(new THREE.PlaneGeometry(1,1),wide.material);far.name='Fringe';far.position.set(20,20,10);fixture.add(far);
assert(Math.abs(symbolDepthFromHair(fixture,bounds)-.93)<1e-8,'Unrelated high Z outside XY range');
wide.geometry=wide.geometry.toNonIndexed();assert(Math.abs(symbolDepthFromHair(fixture,bounds)-.93)<1e-8);
const bytes=fs.readFileSync(new URL('flower-fairy-rigged.glb',import.meta.url));
const {scene:rig}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const materialsBefore=new Set(),bonesBefore=new Set();rig.traverse(o=>{if(o.isMesh)materialsBefore.add(o.material);if(o.isBone)bonesBefore.add(o);});
const api=attachExpressions(rig,palette);api.set('Normal');
const inverseHead=rig.getObjectByName('head').matrixWorld.clone().invert(),headWorld=rig.getObjectByName('head').matrixWorld;
const results={};
for(const [key,m] of Object.entries(api.layers)){
 const old=baseline.layers[key],p=m.geometry.attributes.position;
 assert.deepEqual([...m.geometry.index.array],old.index,key+' indices');
 assert.deepEqual([...m.geometry.attributes.color.array],old.color,key+' colors/pixel pattern');
 for(let i=0;i<p.count;i++){
  assert.equal(p.getX(i),old.position[i*3],key+' x');assert.equal(p.getY(i),old.position[i*3+1],key+' y');
  if(!['anger','sweat','spark'].includes(key))assert.equal(p.getZ(i),old.position[i*3+2],key+' unchanged depth');
 }
 assert.equal(m.material,rig.getObjectByName('Face').material);
 if(['anger','sweat','spark'].includes(key)){
  const authorPoints=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(headWorld));
  const b={minX:Math.min(...authorPoints.map(p=>p.x)),maxX:Math.max(...authorPoints.map(p=>p.x)),minY:Math.min(...authorPoints.map(p=>p.y)),maxY:Math.max(...authorPoints.map(p=>p.y))};
  const expected=symbolDepthFromHair(rig,b),z=authorPoints[0].z;
  assert(Math.abs(z-expected)<1e-6);assert(authorPoints.every(p=>Math.abs(p.z-z)<1e-6));
  assert.equal(m.renderOrder,6);assert.equal(m.material.depthTest,true);
  const depthWrite=m.material.depthWrite;m.onBeforeRender(null,null,null,m.geometry,m.material);assert.equal(m.material.depthWrite,false);assert.equal(m.material.depthTest,true);m.onAfterRender(null,null,null,m.geometry,m.material);assert.equal(m.material.depthWrite,depthWrite);
  results[key]={z,expected,clearance:.02,xyPatternColorAndIndicesUnchanged:true,sharedMaterial:true,depthTest:true,depthWriteDuringDraw:false,restoredDepthWrite:depthWrite,renderOrder:6};
 }
}
const materialsAfter=new Set(),bonesAfter=new Set();rig.traverse(o=>{if(o.isMesh)materialsAfter.add(o.material);if(o.isBone)bonesAfter.add(o);});
assert.deepEqual(materialsAfter,materialsBefore);assert.deepEqual(bonesAfter,bonesBefore);assert.equal(api.stats().addedMaterials,0);assert.equal(api.stats().addedBones,0);
const report={pass:true,sourceSHA256:crypto.createHash('sha256').update(bytes).digest('hex'),results,materialsBefore:materialsBefore.size,materialsAfter:materialsAfter.size,addedMaterials:0,addedBones:0,checks:['Indexed and non-indexed hair','Greedy face with no vertices inside region','Only +Z triangles','Outside region excluded','No-hair fallback 0.554','Original symbol XY, colors, indices and outline unchanged','Other layers retain XYZ','Eye/blink templates and iris palette unchanged','Shared material restored after emblem draw'],limit:'An unchanged front-facing plane has zero projected area at exact orthographic side view; no billboard or depthTest bypass was introduced.'};
fs.writeFileSync(new URL('expression-depth-validation.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
