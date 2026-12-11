// Modified 2026-12-08: blue-braid elf character geometry, bindings, preview or dynamics; derived from @Douglath voxel-chibi-character.
import * as THREE from 'three';
// Character-specific bounded angular springs. No inherited wolf/tail solver.
export class HairPhysics {
 constructor(rig){
  this.rig=rig;this.enabled=true;this.strength=1;this.acc=0;this.helpers=new THREE.Group();
  this.states=[];
  for(const side of ['L','R']){
   this.states.push(this.make('braid_'+side+'_1',96,17,.07,'braid'));
   this.states.push(this.make('braid_'+side+'_2',69,14,.10,'braid'));
   this.states.push(this.make('bow_tail_'+side,130,20,.10,'ribbon'));
  }
  this.states.push(this.make('cap_tip',165,24,.07,'cap'));
  this.metrics={steps:0,maxAngle:0,finite:true,scope:'7 bounded bones: braids, bow tails, cap tip; no full mesh collision solver'};
  this.reset();
 }
 make(name,stiffness,damping,maxAngle,category){
  const bone=this.rig.getObjectByName(name);if(!bone)throw Error('Missing secondary bone '+name);
  return {bone,stiffness,damping,maxAngle,category,x:0,z:0,vx:0,vz:0,previous:new THREE.Vector3(),velocity:new THREE.Vector3(),force:new THREE.Vector3()};
 }
 reset(){
  this.acc=0;for(const s of this.states){s.x=s.z=s.vx=s.vz=0;s.bone.quaternion.identity();}
  this.rig.updateMatrixWorld(true);
  for(const s of this.states){s.bone.parent.getWorldPosition(s.previous);s.velocity.set(0,0,0);s.force.set(0,0,0);}
  this.lastPosition=this.rig.getWorldPosition(new THREE.Vector3());
 }
 kick(){
  for(const [i,s]of this.states.entries()){s.vz+=(i%2?-.9:.9);s.vx-=.4;}
 }
 update(dt){
  if(!this.enabled)return;
  if(!Number.isFinite(dt)||dt<=0)return;
  const root=this.rig.getWorldPosition(new THREE.Vector3());
  if(dt>.2||root.distanceTo(this.lastPosition)>1){this.reset();return;}
  this.lastPosition.copy(root);this.rig.updateMatrixWorld(true);
  for(const s of this.states){
   const p=s.bone.parent.getWorldPosition(new THREE.Vector3());
   const velocity=p.clone().sub(s.previous).divideScalar(dt);
   const acceleration=velocity.clone().sub(s.velocity).divideScalar(dt);
   const inv=s.bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
   s.force.copy(acceleration).applyQuaternion(inv).clampLength(0,35);
   s.previous.copy(p);s.velocity.copy(velocity);
  }
  this.acc+=Math.min(dt,.05);const h=1/120;
  while(this.acc>=h){
   this.acc-=h;
   for(const s of this.states){
    const gain=s.category==='cap'?.016:s.category==='ribbon'?.028:.035;
    s.vx+=(-s.stiffness*s.x-s.damping*s.vx+s.force.z*gain*this.strength)*h;
    s.vz+=(-s.stiffness*s.z-s.damping*s.vz-s.force.x*gain*this.strength)*h;
    s.vx=THREE.MathUtils.clamp(s.vx,-2,2);s.vz=THREE.MathUtils.clamp(s.vz,-2,2);
    s.x+=s.vx*h;s.z+=s.vz*h;
    for(const axis of ['x','z'])if(Math.abs(s[axis])>s.maxAngle){s[axis]=Math.sign(s[axis])*s.maxAngle;s['v'+axis]=0;}
    this.metrics.maxAngle=Math.max(this.metrics.maxAngle,Math.abs(s.x),Math.abs(s.z));
    this.metrics.finite&&=[s.x,s.z,s.vx,s.vz].every(Number.isFinite);
   }this.metrics.steps++;
  }
  for(const s of this.states)s.bone.rotation.set(s.x,0,s.z);
  this.rig.updateMatrixWorld(true);
 }
}
