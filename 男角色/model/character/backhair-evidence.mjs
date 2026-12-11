// V3 local acceptance capture. Production preview stays unchanged unless explicitly enabled.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {applyRunPose} from './motion-demo.mjs';
export function installBackHairEvidence({rig,expression,renderer,scene,camera,controls,mixer,hair,motion,center,frame,resize,getPaused,setPaused,save}){
 if(new URLSearchParams(location.search).get('backHairEvidence')!=='1')return;
 const nav=document.createElement('nav'),button=document.createElement('button'),status=document.createElement('pre');
 button.textContent='截取后脑发片验收证据';button.id='captureBackHairEvidence';status.id='backHairEvidenceStatus';status.style.cssText='white-space:pre-wrap;font:12px monospace;padding:12px;max-height:220px;overflow:auto';nav.append(button);document.body.append(nav,status);
 const pixelHash=()=>{const gl=renderer.getContext(),s=renderer.getDrawingBufferSize(new THREE.Vector2()),data=new Uint8Array(s.x*s.y*4);gl.readPixels(0,0,s.x,s.y,gl.RGBA,gl.UNSIGNED_BYTE,data);let h=2166136261;for(let i=0;i<data.length;i++)h=Math.imul(h^data[i],16777619);return {hash:(h>>>0).toString(16),data};};
 button.onclick=async()=>{
  button.disabled=true;const paused=getPaused(),ratio=renderer.getPixelRatio(),damping=controls.enableDamping,images={},records=[],head=rig.getObjectByName('head');
  let before;
  setPaused(true);controls.enableDamping=false;controls.autoRotate=false;motion.stop();hair.reset();rig.position.set(0,0,0);rig.rotation.set(0,0,0);expression.set('Normal');
  mixer.stopAllAction();const idle=mixer.clipAction([...mixer._actions].map(a=>a.getClip()).find(c=>c.name==='Idle'));idle.reset().play();mixer.setTime(0);
  renderer.setPixelRatio(1);renderer.setSize(860,1000,false);
  const look=(direction,target,height)=>{camera.left=-height*.86/2;camera.right=height*.86/2;camera.top=height/2;camera.bottom=-height/2;camera.updateProjectionMatrix();controls.target.copy(target);camera.position.copy(target).add(direction);camera.lookAt(target);controls.update();};
  function capture(name,dir,target=center,h=4.98){
   look(new THREE.Vector3(...dir),target,h);renderer.render(scene,camera);images[name]=renderer.domElement.toDataURL('image/png');const first=pixelHash(),hashes=[first.hash];for(let i=0;i<5;i++){renderer.render(scene,camera);hashes.push(pixelHash().hash);}records.push({view:name,stable:hashes.every(h=>h===hashes[0]),frameHashes:hashes});return first;
  }
  try{
   const currentFront=capture('front',[0,0,10]);capture('side',[10,0,0]);capture('back',[0,0,-10]);capture('three',[7,2.5,10]);
   const target=new THREE.Vector3(0,3.14,0);
   capture('back-close',[0,0,-10],target,2.50);
   for(const elevation of [-85,-60,-30,30,60,85]){const a=elevation*Math.PI/180;capture('back-elev-'+(elevation<0?'minus':'plus')+Math.abs(elevation),[0,10*Math.sin(a),-10*Math.cos(a)],target,2.55);}
   for(const yaw of [-60,60]){head.rotation.y=yaw*Math.PI/180;capture('turn-'+(yaw<0?'left':'right'),[5,1,-10],target,2.55);}head.rotation.y=0;
   const nodes=new Map();rig.traverse(o=>{if(o.isBone)nodes.set(o.name,o);});
   for(let i=0;i<4;i++){applyRunPose(nodes,rig,i*Math.PI/2);head.rotation.y=.026*Math.sin(i*Math.PI/2);capture('run-'+i,[5,1,-10]);}
   motion.stop();mixer.stopAllAction();idle.reset().play();mixer.setTime(0);head.quaternion.identity();rig.position.set(0,0,0);
   before=(await new GLTFLoader().loadAsync('../revisions/backhair-before-v3/flower-fairy-rigged.glb')).scene;scene.add(before);rig.visible=false;
   const beforeMixer=new THREE.AnimationMixer(before),beforeClip=(await new GLTFLoader().loadAsync('../revisions/backhair-before-v3/flower-fairy-rigged.glb')).animations.find(c=>c.name==='Idle');beforeMixer.clipAction(beforeClip).play();beforeMixer.setTime(0);
   const oldFront=capture('front-before',[0,0,10]);let changed=0;for(let i=0;i<oldFront.data.length;i+=4)if([0,1,2].some(k=>oldFront.data[i+k]!==currentFront.data[i+k]))changed++;
   capture('back-before',[0,0,-10]);scene.remove(before);before=null;rig.visible=true;
   const report={revision:'flower-fairy-v3-backhair',records,frontChangedPixels:changed,frontPixelIdentical:changed===0,webglError:renderer.getContext().getError(),stable:records.every(r=>r.stable),viewAngles:'orthographic rear elevation -85,-60,-30,0,30,60,85 degrees; head yaw +/-60; four production run phases',scope:'Actual current GLB with current runtime and unchanged material; quantitative coverage/clearance in backhair-validation.json'};
   await save({images,report});status.textContent=JSON.stringify(report,null,2);
  }catch(e){status.textContent=e.stack;throw e;}
  finally{if(before)scene.remove(before);rig.visible=true;motion.stop();mixer.stopAllAction();idle.reset().play();mixer.setTime(0);hair.reset();expression.set('Normal');controls.enableDamping=damping;renderer.setPixelRatio(ratio);resize();look(new THREE.Vector3(7,2.5,10),center,4.98);setPaused(paused);button.disabled=false;}
 };
}
