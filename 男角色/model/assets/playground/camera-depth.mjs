// Flower Fairy depth-precision fix, 2026-12-08. Only camera clip planes change.
import * as T from 'three';
const worldBounds=new T.Box3(),partBounds=new T.Box3(),point=new T.Vector3();

export function updateCameraDepth(camera,scene){
 if(!camera.isPerspectiveCamera)return null;
 scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);worldBounds.makeEmpty();
 scene.traverse(object=>{
  if(!(object.isMesh||object.isLine||object.isPoints)||!object.geometry)return;
  for(let parent=object;parent;parent=parent.parent)if(!parent.visible)return;
  if(!camera.layers.test(object.layers))return;
  const geometry=object.geometry;if(!geometry.boundingBox)geometry.computeBoundingBox();
  if(!geometry.boundingBox||geometry.boundingBox.isEmpty())return;
  // Cached authored bounds contain the base avatar; a scene margin below reserves motion clearance.
  partBounds.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);worldBounds.union(partBounds);
 });
 if(worldBounds.isEmpty())return null;
 let min=Infinity,max=-Infinity;
 for(const x of [worldBounds.min.x,worldBounds.max.x])for(const y of [worldBounds.min.y,worldBounds.max.y])for(const z of [worldBounds.min.z,worldBounds.max.z]){
  point.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);min=Math.min(min,-point.z);max=Math.max(max,-point.z);
 }
 // A small motion reserve also avoids clipping during camera damping and secondary motion.
 const margin=Math.max(.20,(max-min)*.06),near=Math.max(.101,min-margin),far=Math.max(near+.1,max+margin);
 if(Math.abs(camera.near-near)>1e-7||Math.abs(camera.far-far)>1e-7){camera.near=near;camera.far=far;camera.updateProjectionMatrix();}
 const result={near,far,minVisibleDepth:min,maxVisibleDepth:max,margin};camera.userData.depthRange=result;return result;
}
