// Modified 2026-12-08: blue-braid elf character geometry, bindings, preview or dynamics; derived from @Douglath voxel-chibi-character.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {setupExpressionUI} from './expressions.mjs';
import {palette} from './model.mjs';
import {HairPhysics} from './hair-physics.mjs';
import {captureArmFrames,applyArmSwing,applyArmWave} from '../assets/playground/arm-motion.mjs';
import {applyRenderLayers} from '../assets/playground/render-layers.mjs';
const scene=new THREE.Scene();scene.background=new THREE.Color('#152336');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
const host=document.getElementById('view');host.appendChild(renderer.domElement);
const camera=new THREE.OrthographicCamera(-2,2,2.5,-2.5,.1,100);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.autoRotateSpeed=1.3;
scene.add(new THREE.HemisphereLight(0xffffff,0x8498b8,2.0));const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(-3,8,6);scene.add(key);
const fill=new THREE.DirectionalLight(0xc4e6ff,.8);fill.position.set(5,3,-4);scene.add(fill);
const center=new THREE.Vector3(0,2.15,0),height=4.9;
const directions={front:[0,0,10],side:[10,0,0],back:[0,0,-10],three:[7,2,10]};
function frame(aspect){const h=height*Math.max(1,.85/aspect);camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();}
function resize(){renderer.setSize(host.clientWidth,host.clientHeight,false);frame(host.clientWidth/host.clientHeight);}
function view(name){camera.position.copy(center).add(new THREE.Vector3(...directions[name]));camera.lookAt(center);controls.target.copy(center);controls.update();}
new ResizeObserver(resize).observe(host);
let rig,hair,mixer,expression,skeleton,action,armFrames,paused=false,running=false,waving=false,turning=false,clock=0,report,errors=[],saved=false,previous=performance.now();
const meshes=[],bone=name=>rig.getObjectByName(name)||rig.getObjectByName(name.replaceAll('.',''));
window.addEventListener('error',e=>errors.push(e.message));
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{controls.autoRotate=false;view(b.dataset.view);});
document.getElementById('rotate').onclick=()=>controls.autoRotate=!controls.autoRotate;
function play(name){running=false;waving=false;paused=false;mixer.stopAllAction();action=mixer.clipAction(mixer._clips.find(c=>c.name===name));action.reset().play();hair.reset();}
function sample(){rig.updateMatrixWorld(true);return meshes.flatMap(m=>{m.skeleton.update();return Array.from({length:m.geometry.attributes.position.count},(_,i)=>m.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(m.matrixWorld).toArray());});}
function delta(a,b){return Math.max(...a.map((p,i)=>new THREE.Vector3(...p).distanceTo(new THREE.Vector3(...b[i]))));}
async function evidence(){
 const images={};renderer.setPixelRatio(1);renderer.setSize(800,900,false);frame(800/900);
 const wasPaused=paused;paused=true;
 for(const name of ['front','side','back','three']){view(name);renderer.render(scene,camera);images[name]=renderer.domElement.toDataURL('image/png');}
 await fetch('/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({images,report})});
 paused=wasPaused;renderer.setPixelRatio(Math.min(devicePixelRatio,2));resize();view('three');return images;
}
try{
 const gltf=await new GLTFLoader().loadAsync('./blue-braid-chibi-rigged.glb');rig=gltf.scene;applyRenderLayers(rig);scene.add(rig);rig.updateMatrixWorld(true);
 rig.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;meshes.push(o);}});
 const bind=sample(),original=await new GLTFLoader().loadAsync('./blue-braid-chibi.glb'),rest=[];
 original.scene.updateMatrixWorld(true);original.scene.traverse(o=>{if(o.isMesh)for(let i=0;i<o.geometry.attributes.position.count;i++)rest.push(new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld).toArray());});
 armFrames=captureArmFrames(rig,bone);mixer=new THREE.AnimationMixer(rig);mixer._clips=gltf.animations;
 const checks=[];
 for(const clip of gltf.animations){
  mixer.stopAllAction();const a=mixer.clipAction(clip);a.reset().play();mixer.setTime(0);const start=sample();mixer.setTime(.5);const pose=sample();mixer.setTime(clip.duration);const end=sample();
  a.paused=true;const before=sample();mixer.update(.2);const after=sample();a.paused=false;mixer.update(.2);
  checks.push({clip:clip.name,displacement:delta(start,pose),loopError:delta(start,end),pauseError:delta(before,after),resumeDelta:delta(after,sample())});
 }
 mixer.stopAllAction();
 report={loadedFrom:'blue-braid-chibi-rigged.glb',threeRevision:THREE.REVISION,triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0),vertices:meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),meshCount:meshes.length,bones:meshes[0].skeleton.bones.length,bindPoseError:delta(bind,rest),checks,errors};
 report.numericPass=report.bindPoseError<1e-5&&checks.every(c=>c.displacement>1e-4&&c.loopError<1e-5&&c.pauseError<1e-7&&c.resumeDelta>1e-4);
 hair=new HairPhysics(rig);expression=setupExpressionUI(rig,palette);skeleton=new THREE.SkeletonHelper(rig);skeleton.visible=false;scene.add(skeleton);
 document.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>play(b.dataset.clip));
 document.getElementById('pause').onclick=()=>{paused=!paused;document.getElementById('pause').textContent=paused?'播放':'暂停';};
 document.getElementById('bind').onclick=()=>{running=false;waving=false;mixer.stopAllAction();paused=true;hair.reset();};
 document.getElementById('bones').onclick=()=>skeleton.visible=!skeleton.visible;
 document.getElementById('hairToggle').onclick=()=>{hair.enabled=!hair.enabled;hair.reset();document.getElementById('hairToggle').textContent=hair.enabled?'关闭全部附加动态':'开启全部附加动态';};
 document.getElementById('hairKick').onclick=()=>{paused=false;hair.kick();};
 document.getElementById('turnDemo').onclick=()=>{turning=!turning;paused=false;};
 document.getElementById('proxies').hidden=true;
 const nav=document.createElement('nav');nav.innerHTML='<button id="runDemo">开启原地跑动</button><button id="waveDemo">开启避让挥手</button><button id="saveViews">保存模型四视图</button>';document.getElementById('hairStatus').before(nav);
 document.getElementById('runDemo').onclick=()=>{running=!running;waving=false;paused=false;if(!running){rig.position.y=0;for(const side of ['L','R'])for(const n of ['thigh','shin','upper_arm','forearm'])bone(n+'.'+side).quaternion.identity();play('Idle');}document.getElementById('runDemo').textContent=running?'停止原地跑动':'开启原地跑动';};
 document.getElementById('waveDemo').onclick=()=>{waving=!waving;running=false;paused=false;rig.position.y=0;if(!waving)play('Idle');document.getElementById('waveDemo').textContent=waving?'停止避让挥手':'开启避让挥手';};
 document.getElementById('saveViews').onclick=evidence;
 play('Idle');mixer.setTime(0);hair.reset();resize();await evidence();
 document.getElementById('status').textContent=`${report.triangles.toLocaleString()} 三角面 · ${report.bones} 骨骼 · 八表情 / 自然眨眼`;
}catch(e){document.getElementById('status').textContent=String(e);console.error(e);}
renderer.setAnimationLoop(()=>{
 const now=performance.now(),raw=(now-previous)/1000;previous=now;const dt=Math.min(raw,.05);
 if(rig&&hair&&!paused){
  if(raw>.2)hair.reset();mixer.update(dt);clock+=dt;
  if(turning)bone('head').rotation.y=.35*Math.sin(clock*2);
  if(running){const phase=clock*10;rig.position.y=.04*(1-Math.cos(phase*2));for(const [s,sign]of [['L',1],['R',-1]]){bone('thigh.'+s).rotation.x=sign*.40*Math.sin(phase);bone('shin.'+s).rotation.x=.5*Math.max(0,sign*Math.sin(phase));}applyArmSwing(rig,armFrames,phase,'run');}
  if(waving)applyArmWave(rig,armFrames,clock);
  hair.update(dt);expression.update(dt);
 }
 controls.update();renderer.render(scene,camera);
 if(hair){document.getElementById('hairStatus').textContent=`双辫 / 帽尾 / 领结轻微动态：${hair.enabled?'开':'关'} · 原地跑动仅作展示`;if(!saved&&clock>4){saved=true;report.webglError=renderer.getContext().getError();report.pass=report.numericPass&&report.webglError===0&&errors.length===0;fetch('/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({report})});}}
});
window.characterDebug=()=>({rig,hair,mixer,expression,renderer,report,paused,running,waving,clock,sample,view,evidence});
