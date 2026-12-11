// Blue Braid z-fighting fix: per-draw policy preserves the shared material object.
export function applyRenderLayers(root){
 let count=0;
 root.traverse(mesh=>{
  const policy=mesh.userData.renderPolicy;
  if(!mesh.isMesh||!policy||!['Badge','CapBand','BowTail_L','BowTail_R'].includes(mesh.name))return;
  if(mesh.userData.renderPolicyInstalled)return;
  mesh.userData.renderPolicyInstalled=true;mesh.renderOrder=policy.renderOrder;
  const before=mesh.onBeforeRender,after=mesh.onAfterRender,stack=[];
  mesh.onBeforeRender=function(...args){before?.apply(this,args);const material=args[4];stack.push(material.depthWrite);material.depthWrite=false;};
  mesh.onAfterRender=function(...args){const material=args[4];material.depthWrite=stack.pop();after?.apply(this,args);};
  count++;
 });return count;
}
