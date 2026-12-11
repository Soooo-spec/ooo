import fs from 'node:fs';
import path from 'node:path';
import * as T from '/Users/hawalalilongla/Documents/Codex/2026-12-08/a/outputs/blue-braid-chibi/model/node_modules/three/build/three.module.js';
import {GLTFLoader} from '/Users/hawalalilongla/Documents/Codex/2026-12-08/a/outputs/blue-braid-chibi/model/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {captureArmFrames,applyArmSwing} from '/Users/hawalalilongla/Documents/Codex/2026-12-08/a/outputs/blue-braid-chibi/model/assets/playground/arm-motion.mjs';
import {HairPhysics} from '/Users/hawalalilongla/Documents/Codex/2026-12-08/a/outputs/blue-braid-chibi/model/character/hair-physics.mjs';
const base='/Users/hawalalilongla/Documents/Codex/2026-12-08/a',project=base+'/outputs/blue-braid-chibi/model',out=base+'/outputs/blue-braid-chibi/evidence/arm-clearance';
const EPS=1e-8,STEP=.085;
const bytes=fs.readFileSync(project+'/character/blue-braid-chibi-rigged.glb');
async function load(){const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');gltf.scene.updateMatrixWorld(true);return gltf;}
const source=await load(),r=source.scene.children[0].userData.limbReference,shoulderY=r.shoulderY;
const hairNames=['Braid_L','Braid_R'];
function actualTriangleIntersections(hairTriangles,armTriangles){
 const hits=[];
 for(const H of hairTriangles)for(const A of armTriangles){
  if([0,1,2].some(k=>Math.max(...H.points.map(p=>p.getComponent(k)))<Math.min(...A.points.map(p=>p.getComponent(k)))-1e-9||Math.max(...A.points.map(p=>p.getComponent(k)))<Math.min(...H.points.map(p=>p.getComponent(k)))-1e-9))continue;
  for(const [from,to]of [[H,A],[A,H]])for(let edge=0;edge<3;edge++){
   const p=from.points[edge],q=from.points[(edge+1)%3],direction=q.clone().sub(p),length=direction.length();if(length<1e-10)continue;
   const hit=new T.Ray(p,direction.divideScalar(length)).intersectTriangle(...to.points,false,new T.Vector3());
   if(hit&&hit.distanceTo(p)<=length+1e-8){hits.push({hairTriangle:H.id,armTriangle:A.id,point:hit.toArray()});break;}
  }
 }
 return hits;
}
function segmentPoint(p,a,b){const u=b.clone().sub(a),t=T.MathUtils.clamp(p.clone().sub(a).dot(u)/u.lengthSq(),0,1);const q=a.clone().addScaledVector(u,t);return {distance:p.distanceTo(q),point:q};}
function segmentSegment(a,b,c,d){
 const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),A=u.dot(u),B=u.dot(v),C=v.dot(v),D=u.dot(w),E=v.dot(w),den=A*C-B*B;
 let s=den>1e-15?T.MathUtils.clamp((B*E-C*D)/den,0,1):0,t=C>1e-15?(B*s+E)/C:0;
 if(t<0){t=0;s=T.MathUtils.clamp(-D/A,0,1);}else if(t>1){t=1;s=T.MathUtils.clamp((B-D)/A,0,1);}
 const p=a.clone().addScaledVector(u,s),q=c.clone().addScaledVector(v,t);return {distance:p.distanceTo(q),hairPoint:q,armPoint:p};
}
function segmentTriangle(a,b,points){
 const tri=new T.Triangle(...points),direction=b.clone().sub(a),len=direction.length(),ray=new T.Ray(a,direction.clone().normalize()),hit=ray.intersectTriangle(...points,false,new T.Vector3());
 if(hit&&hit.distanceTo(a)<=len+1e-9)return {distance:0,hairPoint:hit,armPoint:hit};
 let result={distance:Infinity};
 for(const p of [a,b]){const q=tri.closestPointToPoint(p,new T.Vector3()),distance=p.distanceTo(q);if(distance<result.distance)result={distance,hairPoint:q,armPoint:p};}
 for(let i=0;i<3;i++){const q=segmentSegment(a,b,points[i],points[(i+1)%3]);if(q.distance<result.distance)result=q;}return result;
}
function clipAbove(points,y){
 const result=[];for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],inside=a.y>=y-1e-9,next=b.y>=y-1e-9;
  if(inside)result.push(a);if(inside!==next)result.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
 }return result;
}
function meshTriangles(rig,name,protectedOnly=false){
 const mesh=rig.getObjectByName(name),g=mesh.geometry,ix=g.index,p=g.attributes.position,points=[];rig.updateMatrixWorld(true);mesh.skeleton.update();
 const inverse=rig.matrixWorld.clone().invert();for(let i=0;i<p.count;i++)points.push(mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse));
 const tris=[];for(let i=0;i<ix.count;i+=3){let v=[0,1,2].map(k=>points[ix.getX(i+k)]);if(protectedOnly){v=clipAbove(v,shoulderY);for(let k=1;k<v.length-1;k++)tris.push({points:[v[0],v[k],v[k+1]],id:i/3});}else tris.push({points:v,id:i/3});}return tris;
}
function capsules(rig,cloth=false){
 rig.updateMatrixWorld(true);const inverse=rig.matrixWorld.clone().invert(),bone=n=>rig.getObjectByName(n.replaceAll('.',''))||rig.getObjectByName(n),pos=n=>bone(n).getWorldPosition(new T.Vector3()).applyMatrix4(inverse),list=[];
 for(const side of ['L','R']){
  const shoulder=pos('upper_arm.'+side),elbow=pos('forearm.'+side),wrist=pos('hand.'+side);
  // square skin cross-section .2326316; radius circumscribes all four corners.
  const radius=r.thickness/Math.sqrt(2);
  list.push({part:'upper_arm.'+side,side,a:shoulder,b:elbow,radius:cloth?.383:radius});
  list.push({part:'forearm.'+side,side,a:elbow,b:wrist,radius:cloth?.383:radius});
 }return list;
}
function minimum(triangles,cap){
 let best={clearance:Infinity};for(const tri of triangles){
  const lo=new T.Vector3().copy(cap.a).min(cap.b),hi=new T.Vector3().copy(cap.a).max(cap.b),margin=cap.radius+STEP;
  if(tri.points.every(p=>p.x<lo.x-margin)||tri.points.every(p=>p.x>hi.x+margin)||tri.points.every(p=>p.y<lo.y-margin)||tri.points.every(p=>p.y>hi.y+margin)||tri.points.every(p=>p.z<lo.z-margin)||tri.points.every(p=>p.z>hi.z+margin))continue;
  const result=segmentTriangle(cap.a,cap.b,tri.points),clearance=result.distance-cap.radius;
  if(clearance<best.clearance)best={clearance,triangle:tri.id,hairPoint:result.hairPoint.toArray(),armPoint:result.armPoint.toArray()};
 }return best;
}
async function production(action){
 const {scene:rig,animations}=await load(),bone=n=>rig.getObjectByName(n.replaceAll('.',''))||rig.getObjectByName(n),frames=captureArmFrames(rig,bone),mixer=new T.AnimationMixer(rig),hair=new HairPhysics(rig);
 mixer.clipAction(animations.find(c=>c.name==='Idle')).play();mixer.setTime(0);hair.reset();
 const rows=[],protectedRows=[],clearances=[],actualProtectedIntersections=[];
 for(let frame=0;frame<60;frame++){
  const t=(frame+1)/60;mixer.update(1/60);
  if(action==='Run'){
   for(const [side,sign]of [['L',1],['R',-1]]){bone('thigh.'+side).rotation.x=sign*.46*Math.sin(t*10);bone('shin.'+side).rotation.x=.62*Math.max(0,sign*Math.sin(t*10));}
   applyArmSwing(rig,frames,t*10,'run');rig.position.y=.055*(1-Math.cos(t*20));
  }else{bone('upper_arm.R').rotation.set(0,0,-.7+Math.sin(t*7)*.16);bone('forearm.R').rotation.y=1.5+Math.sin(t*7)*.35;}
  hair.update(1/60);rig.updateMatrixWorld(true);const caps=capsules(rig),record={frame,minimumClearance:Infinity};
  for(const name of hairNames){
   const all=meshTriangles(rig,name),protectedTris=meshTriangles(rig,name,true);
   for(const cap of caps){
    const a=minimum(all,cap),p=minimum(protectedTris,cap);record.minimumClearance=Math.min(record.minimumClearance,a.clearance);
    if(a.clearance<0)rows.push({part:name,against:cap.part,frame,penetrationDepth:-a.clearance,...a});
    if(p.clearance<0)protectedRows.push({part:name,against:cap.part,frame,penetrationDepth:-p.clearance,...p});
   }
  }
  if(action==='Wave'){
   const hairMesh=meshTriangles(rig,'Braid_R',true);
   for(const name of ['Arm_R','Sleeve_R']){
    const actual=actualTriangleIntersections(hairMesh,meshTriangles(rig,name));
    if(actual.length)actualProtectedIntersections.push({hair:'Braid_R',arm:name,frame,intersectionCount:actual.length,samples:actual.slice(0,4)});
   }
  }
  clearances.push(record);
 }
 return {action,frameCount:60,penetrations:rows,protectedAboveShoulderPenetrations:protectedRows,actualProtectedIntersections,clearances};
}
// Required envelope first: independent yaw fans of the upper-arm and forearm in XZ.
// A-pose fixes the vertical component; arm yaw = ±60°/±35°, elbow adds same-sign 0..45°.
const envelope={method:'3D capsules with XZ projection; base A pose is outward 30deg from vertical, yaw about +Y. Upper angles sampled every 2.5deg, elbow extra 0..45deg same sign every 2.5deg. These discrete fans plus actual production poses are recorded before geometry changes.',gridStep:STEP,shoulderY,minTipY:r.hipY+STEP*2,capsuleRadius:r.thickness/Math.sqrt(2),actions:{}};
const bindRig=source.scene,staticHair=Object.fromEntries(hairNames.map(n=>[n,meshTriangles(bindRig,n)])),protectedHair=Object.fromEntries(hairNames.map(n=>[n,meshTriangles(bindRig,n,true)]));
for(const [action,maxDegrees]of [['Run',35],['Wave',60]]){
 const samples=[],hits=[],protectedHits=[];let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const [side,sign]of [['L',1],['R',-1]])for(let upper=-maxDegrees;upper<=maxDegrees+1e-6;upper+=2.5)for(let extra=0;extra<=45;extra+=2.5){
  const dir=Math.sign(upper)||1,yaw=T.MathUtils.degToRad(upper),fore=T.MathUtils.degToRad(upper+dir*extra),a=new T.Vector3(sign*r.shoulderX,r.shoulderY,0),u=new T.Vector3(sign*.5,-Math.sqrt(.75),0).applyAxisAngle(new T.Vector3(0,1,0),yaw),v=new T.Vector3(sign*.5,-Math.sqrt(.75),0).applyAxisAngle(new T.Vector3(0,1,0),fore),b=a.clone().addScaledVector(u,r.elbowX-r.shoulderX),c=b.clone().addScaledVector(v,r.wristX-r.elbowX),radius=r.thickness/Math.sqrt(2);
  for(const p of [a,b,c]){minX=Math.min(minX,p.x-radius);maxX=Math.max(maxX,p.x+radius);minZ=Math.min(minZ,p.z-radius);maxZ=Math.max(maxZ,p.z+radius);}
  samples.push({side,upperDegrees:upper,forearmExtraDegrees:dir*extra,shoulder:a.toArray(),elbow:b.toArray(),wrist:c.toArray(),radius});
  for(const [part,aa,bb]of [['upper_arm.'+side,a,b],['forearm.'+side,b,c]]){
   const cap={a:aa,b:bb,radius};for(const name of hairNames){const h=minimum(staticHair[name],cap),p=minimum(protectedHair[name],cap);if(h.clearance<STEP)hits.push({part:name,against:part,upperDegrees:upper,forearmExtraDegrees:dir*extra,...h});if(p.clearance<STEP)protectedHits.push({part:name,against:part,upperDegrees:upper,forearmExtraDegrees:dir*extra,...p});}
  }
 }
 envelope.actions[action]={upperAngleDegrees:[-maxDegrees,maxDegrees],forearmExtraDegrees:[-45,45],xzBounds:{minX,maxX,minZ,maxZ},samples,underOneVoxelClearance:hits,protectedAboveShoulderUnderOneVoxel:protectedHits};
}
const results=[];for(const action of ['Run','Wave'])results.push(await production(action));
const report={revision:'v2-zfight-before-hair-edit',geometryUnchanged:true,mapping:{requested:'SideHair_L/R front z>0',actual:hairNames,noLongHairInCurrentProject:true},capsule:'skin circumscribed radius thickness/sqrt(2); garment sleeve extends beyond this and is not excused by these results',shoulderY,envelope,production:results};
fs.writeFileSync(out+'/before-envelope-and-collisions.json',JSON.stringify(report,null,2));
const lines=['action,part,against,frame,penetrationDepth,hairX,hairY,hairZ,protectedAboveShoulder'];
for(const a of results)for(const p of a.penetrations)lines.push([a.action,p.part,p.against,p.frame,p.penetrationDepth,...p.hairPoint,p.hairPoint[1]>=shoulderY].join(','));
fs.writeFileSync(out+'/before-penetrations.csv',lines.join('\n'));
console.log(JSON.stringify({shoulderY,minTipY:envelope.minTipY,envelope:Object.fromEntries(Object.entries(envelope.actions).map(([k,v])=>[k,{samples:v.samples.length,xzBounds:v.xzBounds,underOneVoxel:v.underOneVoxelClearance.length,protectedUnderOneVoxel:v.protectedAboveShoulderUnderOneVoxel.length,worstProtected:v.protectedAboveShoulderUnderOneVoxel.sort((a,b)=>a.clearance-b.clearance)[0]}])),production:results.map(a=>({action:a.action,penetrations:a.penetrations.length,protectedPenetrations:a.protectedAboveShoulderPenetrations.length,actualProtectedMeshPairs:a.actualProtectedIntersections.length,firstActualIntersection:a.actualProtectedIntersections[0],worstProtected:[...a.protectedAboveShoulderPenetrations].sort((a,b)=>b.penetrationDepth-a.penetrationDepth)[0],minClearance:Math.min(...a.clearances.map(c=>c.minimumClearance))}))},null,2));
