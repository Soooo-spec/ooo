// Modified for Flower Fairy: current-character preview and screenshot capture.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {setupExpressionUI} from './expressions.mjs';
import {palette} from './model.mjs';
import {HairPhysics} from './hair-physics.mjs';
import {setupMotionDemo} from './motion-demo.mjs';
import {installExpressionEvidence} from './expression-evidence.mjs';
import {installBackHairEvidence} from './backhair-evidence.mjs';
const scene=new THREE.Scene();scene.background=new THREE.Color('#172535');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
const host=document.getElementById('view');host.appendChild(renderer.domElement);
const camera=new THREE.OrthographicCamera(-3,3,3,-3,.1,100),controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.autoRotateSpeed=1.1;
scene.add(new THREE.HemisphereLight(0xffffff,0x94a2bc,1.7));const key=new THREE.DirectionalLight(0xfff8f2,2.2);key.position.set(-4,7,8);scene.add(key);
const fill=new THREE.DirectionalLight(0xd6e3ff,.7);fill.position.set(4,3,-5);scene.add(fill);
const directions={front:[0,0,10],side:[10,0,0],back:[0,0,-10],three:[7,2.5,10]};
let center=new THREE.Vector3(0,2,0),height=4.8,rig,hair,mixer,action,motion,expression,skeleton,paused=false,previous=performance.now(),acc=0,turn=false,time=0,frames=0,report,loops=0;
function frame(aspect){const h=height*Math.max(1,.85/aspect);camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();}
function resize(){renderer.setSize(host.clientWidth,host.clientHeight,false);frame(host.clientWidth/host.clientHeight);}
function view(name){controls.autoRotate=false;camera.position.copy(center).add(new THREE.Vector3(...directions[name]));controls.target.copy(center);camera.lookAt(center);controls.update();}
new ResizeObserver(()=>requestAnimationFrame(resize)).observe(host);
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
document.getElementById('rotate').onclick=()=>{controls.autoRotate=!controls.autoRotate;};
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
try{
 const gltf=await new GLTFLoader().loadAsync('./flower-fairy-rigged.glb');rig=gltf.scene;scene.add(rig);
 const bounds=new THREE.Box3().setFromObject(rig);bounds.getCenter(center);height=bounds.getSize(new THREE.Vector3()).y*1.17;
 const meshes=[];rig.traverse(o=>{if(o.isSkinnedMesh){meshes.push(o);o.frustumCulled=false;}});
 mixer=new THREE.AnimationMixer(rig);mixer.addEventListener('loop',()=>loops++);
 function play(name){mixer.stopAllAction();motion?.stop();action=mixer.clipAction(gltf.animations.find(c=>c.name===name));action.reset().play();paused=false;document.getElementById('pause').textContent='暂停';hair?.reset();}
 play('Idle');mixer.setTime(0);rig.updateMatrixWorld(true);
 hair=new HairPhysics(rig);scene.add(hair.helpers);
 expression=setupExpressionUI(rig,palette);
 skeleton=new THREE.SkeletonHelper(rig);skeleton.visible=false;scene.add(skeleton);
 motion=setupMotionDemo(rig,hair,renderer.domElement,controls,()=>paused);
 document.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>play(b.dataset.clip));
 document.getElementById('bind').onclick=()=>{motion.stop();mixer.stopAllAction();hair.reset();paused=true;document.getElementById('pause').textContent='播放';};
 document.getElementById('pause').onclick=()=>{paused=!paused;document.getElementById('pause').textContent=paused?'播放':'暂停';};
 document.getElementById('bones').onclick=()=>{skeleton.visible=!skeleton.visible;};
 document.getElementById('hairToggle').onclick=()=>{hair.enabled=!hair.enabled;hair.reset();document.getElementById('hairToggle').textContent=hair.enabled?'关闭全部附加动态':'开启全部附加动态';};
 document.getElementById('hairKick').onclick=()=>hair.kick();
 document.getElementById('turnDemo').onclick=()=>{turn=!turn;document.getElementById('turnDemo').textContent=turn?'停止转身演示':'开启转身演示';};
 document.getElementById('proxies').style.display='none';
 const clothButton=document.createElement('button');clothButton.textContent='关闭袖缘动态';document.getElementById('hairKick').after(clothButton);
 clothButton.onclick=()=>{hair.clothEnabled=!hair.clothEnabled;clothButton.textContent=hair.clothEnabled?'关闭袖缘动态':'开启袖缘动态';};
 report={loadedFrom:'flower-fairy-rigged.glb',triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0),vertices:meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),meshCount:meshes.length,bones:meshes[0].skeleton.bones.length,animations:gltf.animations.map(c=>c.name),errors,scope:'Actual GLB loaded/rendered; see validation-report.json for numerical tests'};
 async function capture(){
  const images={};const oldRatio=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(860,1000,false);frame(.86);
  const wasPaused=paused;paused=true;motion.stop();mixer.stopAllAction();action=mixer.clipAction(gltf.animations.find(c=>c.name==='Idle'));action.reset().play();mixer.setTime(0);hair.reset();expression.set('Normal');
  for(const name of ['front','side','back','three']){view(name);renderer.render(scene,camera);images[name]=renderer.domElement.toDataURL('image/png');}
  report.webglError=renderer.getContext().getError();
  await fetch('/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({images,report})});
  renderer.setPixelRatio(oldRatio);resize();view('three');paused=wasPaused;return {views:Object.keys(images),...report};
 }
 window.flowerCapture=capture;
 await capture();
 installExpressionEvidence({rig,expression,renderer,scene,camera,controls,mixer,hair,motion,center,frame,resize,getPaused:()=>paused,setPaused:value=>{paused=value;},save:payload=>fetch('/expression-evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})});
 installBackHairEvidence({rig,expression,renderer,scene,camera,controls,mixer,hair,motion,center,frame,resize,getPaused:()=>paused,setPaused:value=>{paused=value;},save:payload=>fetch('/backhair-evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})});
 document.getElementById('status').textContent=`${report.triangles.toLocaleString()} 三角面 · ${report.bones} 骨骼 · 八表情 / 自动眨眼 / 花藤与袖缘动态`;
 view('three');resize();
}catch(e){document.getElementById('status').textContent=String(e);console.error(e);errors.push(String(e));}
renderer.setAnimationLoop(()=>{
 const now=performance.now(),raw=(now-previous)/1000;previous=now;
 if(raw>.2){hair?.reset();acc=0;}
 if(rig&&!paused){
  acc+=Math.min(raw,.05);
  while(acc>=1/120){acc-=1/120;time+=1/120;mixer.update(1/120);motion.update(1/120);if(turn)rig.rotation.y=.35*Math.sin(time*2);hair.update(1/120);}
  expression.update(Math.min(raw,.05));frames++;
 }
 document.getElementById('hairStatus').textContent=hair?`花藤与袖缘 · ${hair.enabled?'动态开启':'动态关闭'} · ${paused?'已暂停':'播放中'}`:'加载中';
 controls.update();renderer.render(scene,camera);
});
window.characterDebug=()=>({rig,hair,motion,expression,renderer,report,paused,frames,loops});
