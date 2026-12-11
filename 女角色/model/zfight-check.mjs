import * as THREE from 'three';
import fs from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import { createCharacter } from '/Users/hawalalilongla/Documents/Codex/2026-12-08/a/outputs/blue-braid-chibi/model/character/model.mjs';

const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1];};
const glb=arg('--glb');
let root;
if(glb){const b=fs.readFileSync(glb);root=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;}else root=createCharacter();
root.updateMatrixWorld(true);

const tris = [];
root.traverse(o => {
  if (!o.isMesh) return;
  const g = o.geometry;
  const pos = g.attributes.position;
  const idx = g.index;
  const name = o.name || '(unnamed)';
  const m = o.matrixWorld;
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const n = idx ? idx.count : pos.count;
  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) {
      const j = idx ? idx.getX(i + k) : i + k;
      if(o.isSkinnedMesh){o.skeleton.update();o.getVertexPosition(j,v[k]).applyMatrix4(m);}else v[k].fromBufferAttribute(pos,j).applyMatrix4(m);
    }
    const e1 = v[1].clone().sub(v[0]), e2 = v[2].clone().sub(v[0]);
    const nrm = e1.clone().cross(e2);
    const len = nrm.length();
    if (len < 1e-9) continue;
    nrm.divideScalar(len);
    const d = nrm.dot(v[0]);
    tris.push({ part: name, v: [v[0].clone(), v[1].clone(), v[2].clone()], n: nrm, d, area: len / 2 });
  }
});

function overlap2D(A, B, n) {
  // project both triangles onto plane, test 2D polygon intersection roughly with SAT
  const up = Math.abs(n.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(n, up).normalize();
  const w = new THREE.Vector3().crossVectors(n, u).normalize();
  const proj = t => t.v.map(p => new THREE.Vector2(p.dot(u), p.dot(w)));
  const a = proj(A), b = proj(B);
  const axes = [];
  for (const poly of [a, b]) for (let i = 0; i < 3; i++) {
    const p = poly[i], q = poly[(i + 1) % 3];
    const e = new THREE.Vector2().subVectors(q, p);
    axes.push(new THREE.Vector2(-e.y, e.x));
  }
  for (const ax of axes) {
    if (ax.lengthSq() < 1e-12) continue;
    const pa = a.map(p => p.dot(ax)), pb = b.map(p => p.dot(ax));
    if (Math.max(...pa) < Math.min(...pb) + 1e-5 || Math.max(...pb) < Math.min(...pa) + 1e-5) return false;
  }
  return true;
}

const hits = new Map();
const EPS_N = 1e-3, EPS_D = 2e-3;
for (let i = 0; i < tris.length; i++) {
  const A = tris[i];
  for (let j = i + 1; j < tris.length; j++) {
    const B = tris[j];
    if (A.part === B.part) continue;
    if (Math.abs(A.n.dot(B.n)) < 1 - EPS_N) continue;
    // Preserve the original tolerance; measure B on A's signed plane.
    // abs(abs(dA)-abs(dB)) incorrectly conflates mirrored, separated planes.
    if (Math.abs(A.n.dot(B.v[0]) - A.d) > EPS_D) continue;
    if (!overlap2D(A, B, A.n)) continue;
    const key = [A.part, B.part].sort().join(' × ');
    const rec = hits.get(key) || { count: 0, sample: A.v[0].toArray().map(x => +x.toFixed(3)) };
    rec.count++;
    hits.set(key, rec);
  }
}

const list = [...hits.entries()].sort((a, b) => b[1].count - a[1].count);
console.log('triangles', tris.length, 'conflict pairs', list.length);
for (const [k, v] of list.slice(0, 25)) console.log(String(v.count).padStart(4), k, 'sample', v.sample.join(','));
const pairs={A:[['Sleeve_L','Sleeve_R'],['Leg_L','Leg_R'],['Braid_L','Braid_R']],B:[['Bow','Collar'],['Cap','Hair'],['Fringe','Hair'],['Cap','CapBand'],['Bodice','Collar'],['Hem','Shorts']],C:[['Badge','Hair'],['Badge','Cap'],['CapBand','Fringe'],['Bow','BowTail_L'],['Bow','BowTail_R']]};
const classes=Object.fromEntries(Object.entries(pairs).map(([name,pairs])=>[name,pairs.map(p=>{const key=p.sort().join(' × ');return {pair:key,count:hits.get(key)?.count??0};})]));
for(const [name,records]of Object.entries(classes))console.log('CLASS '+name,records.reduce((n,p)=>n+p.count,0),JSON.stringify(records));
const result={source:glb||'createCharacter()',triangles:tris.length,tolerances:{normal:EPS_N,plane:EPS_D},planeDistanceFormula:'abs(dot(A.normal,B.vertex)-A.d)',classes,allPairs:Object.fromEntries(hits),pass:Object.values(classes).flat().every(p=>p.count===0)};
if(arg('--output'))fs.writeFileSync(arg('--output'),JSON.stringify(result,null,2));
if(!result.pass)process.exitCode=1;
