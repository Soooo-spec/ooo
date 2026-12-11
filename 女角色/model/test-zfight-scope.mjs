import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {applyRenderLayers} from './assets/playground/render-layers.mjs';
const before='/Users/hawalalilongla/Documents/Codex/2026-12-08/a/work/blue-braid-zfight/before/model/character/blue-braid-chibi-rigged.glb';
const after=new URL('./character/blue-braid-chibi-rigged.glb',import.meta.url);
async function load(p){const b=fs.readFileSync(p);return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');}
const [a,b]=await Promise.all([load(before),load(after)]);
function meshes(root){const m=new Map();root.traverse(o=>{if(o.isMesh)m.set(o.name,o);});return m;}
// Cowlick/Hood are also explicitly listed contacts in the supplied report table.
const A=meshes(a.scene),B=meshes(b.scene),allowed=new Set(['Bodice','Collar','Bow','Cap','Hair','Fringe','CapBand','Hem','Shorts','Badge','BowTail_L','BowTail_R','Cowlick','Hood']);
assert.deepEqual([...A.keys()].sort(),[...B.keys()].sort(),'No part may be removed');
function digest(g){const h=crypto.createHash('sha256');for(const name of Object.keys(g.attributes).sort())h.update(Buffer.from(g.attributes[name].array.buffer));h.update(Buffer.from(g.index.array.buffer));return h.digest('hex');}
const changed=[],untouched=[];
for(const [name,m]of A){if(digest(m.geometry)!==digest(B.get(name).geometry)){assert(allowed.has(name),'Unlisted geometry changed: '+name);changed.push(name);}else untouched.push(name);}
const sa=A.get('Face').skeleton,sb=B.get('Face').skeleton;assert.equal(sa.bones.length,sb.bones.length);
sa.bones.forEach((bone,i)=>{assert.equal(bone.name,sb.bones[i].name);assert.deepEqual(bone.position.toArray(),sb.bones[i].position.toArray());assert.deepEqual(sa.boneInverses[i].toArray(),sb.boneInverses[i].toArray());});
assert.equal(a.animations.length,b.animations.length);a.animations.forEach((clip,i)=>{assert.equal(clip.name,b.animations[i].name);clip.tracks.forEach((track,j)=>{assert.equal(track.name,b.animations[i].tracks[j].name);assert.deepEqual([...track.times],[...b.animations[i].tracks[j].times]);assert.deepEqual([...track.values],[...b.animations[i].tracks[j].values]);});});
a.scene.updateMatrixWorld(true);b.scene.updateMatrixWorld(true);const ba=new T.Box3().setFromObject(a.scene),bb=new T.Box3().setFromObject(b.scene);assert(ba.min.distanceTo(bb.min)<1e-7&&ba.max.distanceTo(bb.max)<1e-7,'Overall outline bounds changed');
const oldSource=fs.readFileSync('/Users/hawalalilongla/Documents/Codex/2026-12-08/a/work/blue-braid-zfight/before/model/character/model.mjs','utf8'),newSource=fs.readFileSync(new URL('./character/model.mjs',import.meta.url),'utf8');
const palette=s=>s.match(/export const palette=\{[^}]+\}/)[0];assert.equal(palette(oldSource),palette(newSource));
const materialSet=new Set([...B.values()].map(m=>m.material));assert.equal(materialSet.size,1);const material=[...materialSet][0];assert.equal(applyRenderLayers(b.scene),4);
const layerChecks=[];for(const m of B.values())if(m.userData.renderPolicy){assert.equal(m.material,material);m.onBeforeRender(null,null,null,null,material);assert.equal(material.depthWrite,false);m.onAfterRender(null,null,null,null,material);assert.equal(material.depthWrite,true);assert.equal(material.polygonOffset,false);layerChecks.push({name:m.name,renderOrder:m.renderOrder,depthWriteDuringDraw:false,restored:true});}
const report={pass:true,changedGeometry:changed,unchangedGeometry:untouched,partsBefore:A.size,partsAfter:B.size,bonesBefore:sa.bones.length,bonesAfter:sb.bones.length,materials:materialSet.size,paletteExact:true,bindAndBaseClipsExact:true,overallBoundsExact:true,layerChecks};
fs.writeFileSync(new URL('../evidence/zfight/scope-validation.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
