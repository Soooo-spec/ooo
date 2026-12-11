// Modified for Flower Fairy: character-specific bounded vine and sleeve springs.
// Character-specific, bounded flower-vine and sleeve springs.
import * as THREE from 'three';
export class HairPhysics{
 constructor(rig){
  this.rig=rig;this.enabled=true;this.clothEnabled=true;this.strength=1;this.acc=0;
  this.helpers=new THREE.Group();this.helpers.visible=false;this.chains=[];
  for(const id of ['L','R','Front'])for(const segment of [1,2]){
   const bone=rig.getObjectByName('vine_'+id+'_'+segment);
   if(!bone)throw Error('Missing flower-vine bone '+id+' '+segment);
   this.chains.push({bone,bones:[bone],category:'flower vine',a:0,b:0,va:0,vb:0,k:segment===1?100:74,d:segment===1?18:15,limit:segment===1?.085:.12,cloth:false});
  }
  for(const id of ['L','R']){
   const bone=rig.getObjectByName('sleeve_soft_'+id);
   if(!bone)throw Error('Missing sleeve bone '+id);
   this.chains.push({bone,bones:[bone],category:'sleeve edge',a:0,b:0,va:0,vb:0,k:145,d:22,limit:.07,cloth:true});
  }
  this.metrics={steps:0,maxAngle:0,maxLag:0,finite:true,scope:'Bounded local springs on three flower-vine chains and two sleeve lower edges; no full cloth collision'};
  this.reset();
 }
 reset(){
  for(const c of this.chains){c.a=c.b=c.va=c.vb=0;c.bone.quaternion.identity();}
  this.rig.updateMatrixWorld(true);
  this.lastPosition=this.rig.getWorldPosition(new THREE.Vector3());this.velocity=new THREE.Vector3();this.lastVelocity=new THREE.Vector3();
  this.lastQuaternion=this.rig.getWorldQuaternion(new THREE.Quaternion());this.acc=0;
  for(const c of this.chains){c.lastAnchor=c.bone.parent.getWorldPosition(new THREE.Vector3());c.lastAnchorVelocity=new THREE.Vector3();c.lastAnchorRotation=c.bone.parent.getWorldQuaternion(new THREE.Quaternion());}
 }
 kick(){for(let i=0;i<this.chains.length;i++){const c=this.chains[i];c.va+=(i%2?-.55:.55);c.vb+=.34;}}
 update(dt){
  if(!Number.isFinite(dt)||dt<=0)return;
  if(!this.enabled){if(this.chains.some(c=>Math.abs(c.a)+Math.abs(c.b)>0))this.reset();return;}
  if(dt>.2){this.reset();return;}
  this.rig.updateMatrixWorld(true);
  const position=this.rig.getWorldPosition(new THREE.Vector3()),rotation=this.rig.getWorldQuaternion(new THREE.Quaternion());
  if(position.distanceTo(this.lastPosition)>1){this.reset();return;}
  const hInput=Math.max(dt,1/1000),vel=position.clone().sub(this.lastPosition).divideScalar(hInput),acceleration=vel.clone().sub(this.lastVelocity).divideScalar(hInput);
  const turn=this.lastQuaternion.angleTo(rotation)/hInput;
  this.lastPosition.copy(position);this.lastVelocity.copy(vel);this.lastQuaternion.copy(rotation);
  const ax=THREE.MathUtils.clamp(acceleration.x,-12,12),az=THREE.MathUtils.clamp(acceleration.z,-12,12);
  for(const c of this.chains){
   const p=c.bone.parent.getWorldPosition(new THREE.Vector3()),q=c.bone.parent.getWorldQuaternion(new THREE.Quaternion()),v=p.clone().sub(c.lastAnchor).divideScalar(hInput),a=v.clone().sub(c.lastAnchorVelocity).divideScalar(hInput);
   c.drive=THREE.MathUtils.clamp(a.y*.018-a.x*.055,-1.2,1.2)+Math.min(c.lastAnchorRotation.angleTo(q)/hInput,3)*.12;
   c.lastAnchor.copy(p);c.lastAnchorVelocity.copy(v);c.lastAnchorRotation.copy(q);
  }
  this.acc+=Math.min(dt,.05);
  while(this.acc>=1/120){
   this.acc-=1/120;const h=1/120;
   for(const c of this.chains){
    if(c.cloth&&!this.clothEnabled){c.a=c.b=c.va=c.vb=0;c.bone.quaternion.identity();continue;}
    // Local front-to-back motion is smaller than lateral sway to keep vines clear of clothes.
    c.va+=(-c.k*c.a-c.d*c.va-.11*ax+Math.min(turn,3)*.11+c.drive)*h;
    c.vb+=(-c.k*c.b-c.d*c.vb-.045*az)*h;
    c.a+=c.va*h;c.b+=c.vb*h;
    for(const [angle,speed,limit] of [['a','va',c.limit],['b','vb',c.limit*.45]]){
     if(Math.abs(c[angle])>limit){c[angle]=Math.sign(c[angle])*limit;if(c[angle]*c[speed]>0)c[speed]=0;}
    }
    c.bone.rotation.set(c.b,0,c.a);
    this.metrics.maxAngle=Math.max(this.metrics.maxAngle,Math.abs(c.a),Math.abs(c.b));
    this.metrics.maxLag=Math.max(this.metrics.maxLag,Math.abs(c.a)*.5);
    this.metrics.finite&&=[c.a,c.b,c.va,c.vb].every(Number.isFinite);
   }
   this.metrics.steps++;
  }
 }
}
