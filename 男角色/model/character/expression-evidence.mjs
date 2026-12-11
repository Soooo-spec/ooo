// Optional local acceptance capture, enabled only with ?expressionEvidence=1.
import * as THREE from 'three';
export function installExpressionEvidence({rig,expression,renderer,scene,camera,controls,mixer,hair,motion,center,frame,resize,getPaused,setPaused,save}){
 if(new URLSearchParams(location.search).get('expressionEvidence')!=='1')return;
 const nav=document.createElement('nav'),button=document.createElement('button'),status=document.createElement('pre');
 button.id='captureExpressionEvidence';button.textContent='截取表情深度验收证据';status.id='expressionEvidenceStatus';status.style.cssText='white-space:pre-wrap;font:12px monospace;padding:12px;max-height:240px;overflow:auto';nav.append(button);document.body.append(nav,status);
 const pixels=()=>{const gl=renderer.getContext(),size=renderer.getDrawingBufferSize(new THREE.Vector2()),data=new Uint8Array(size.x*size.y*4);gl.readPixels(0,0,size.x,size.y,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;};
 const hash=data=>{let h=2166136261;for(let i=0;i<data.length;i++)h=Math.imul(h^data[i],16777619);return (h>>>0).toString(16);};
 button.onclick=async()=>{
  button.disabled=true;const paused=getPaused(),ratio=renderer.getPixelRatio(),damping=controls.enableDamping,images={},records=[];
  setPaused(true);controls.enableDamping=false;controls.autoRotate=false;motion.stop();mixer.stopAllAction();hair.reset();rig.rotation.set(0,0,0);rig.position.set(0,0,0);
  renderer.setPixelRatio(1);renderer.setSize(860,1000,false);frame(.86);
  const drawStates=[];
  const hooks=['anger','sweat','spark'].map(key=>{const mesh=expression.layers[key],after=mesh.onAfterRender;mesh.onAfterRender=(...args)=>{const gl=renderer.getContext();drawStates.push({layer:key,depthWrite:gl.getParameter(gl.DEPTH_WRITEMASK),depthTest:gl.isEnabled(gl.DEPTH_TEST),renderOrder:mesh.renderOrder});after(...args);};return {mesh,after};});
  try{
   for(const [state,key] of [['Angry','anger'],['Scared','sweat'],['Hungry','spark']]){
    document.querySelector(`[data-expression="${state}"]`).click();
    for(const [name,dir] of [['front',[0,0,10]],['45',[10,0,10]],['side',[10,0,0]],['back',[0,0,-10]]]){
     camera.position.copy(center).add(new THREE.Vector3(...dir));controls.target.copy(center);camera.lookAt(center);controls.update();
     renderer.render(scene,camera);const full=pixels(),sign=expression.layers[key],fullImage=renderer.domElement.toDataURL('image/png');
     const hashes=[hash(full)];for(let i=0;i<5;i++){renderer.render(scene,camera);hashes.push(hash(pixels()));}
     // Compare opaque interior pixels with the same emblem rendered alone in the SAME camera.
     const visibility=[];rig.traverse(o=>{if(o.isMesh){visibility.push([o,o.visible]);o.visible=o===sign;}});
     renderer.render(scene,camera);const alone=pixels();for(const [o,visible] of visibility)o.visible=visible;
     const width=860,height=1000,bg=alone.slice(0,4),foreground=i=>Math.abs(alone[i]-bg[0])+Math.abs(alone[i+1]-bg[1])+Math.abs(alone[i+2]-bg[2])>8;
     let interior=0,matched=0;
     for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const i=(y*width+x)*4;
      if(![i,i-4,i+4,i-width*4,i+width*4].every(foreground))continue;
      interior++;if([0,1,2].every(k=>Math.abs(alone[i+k]-full[i+k])<=3))matched++;
     }
     sign.visible=false;renderer.render(scene,camera);const without=pixels();sign.visible=true;
     let changedPixels=0;for(let i=0;i<full.length;i+=4)if([0,1,2].some(k=>Math.abs(full[i+k]-without[i+k])>3))changedPixels++;
     const cost=document.getElementById('expressionCost').textContent;
     images[`${state}-${name}`]=fullImage;
     records.push({state,view:name,interiorPixels:interior,matchedInteriorPixels:matched,unoccludedInteriorFraction:interior?matched/interior:null,changedPixels,stableFrameHashes:hashes,stable:hashes.every(h=>h===hashes[0]),stats:expression.stats(),panel:cost,placement:sign.userData.symbolDepth});
    }
   }
   const gpu=drawStates.length>0&&drawStates.every(x=>x.depthWrite===false&&x.depthTest===true&&x.renderOrder===6);
   const report={revision:'flower-fairy-v2-expression-depth',gpuDrawStatesPass:gpu,drawStates:drawStates.slice(0,12),records,frontAnd45Pass:records.filter(r=>['front','45'].includes(r.view)).every(r=>r.interiorPixels>0&&r.unoccludedInteriorFraction>.995&&r.stable),backPass:records.filter(r=>r.view==='back').every(r=>r.changedPixels===0),sideComplete:false,sideReason:'Only depth changed. At exact orthographic side view, the unchanged XY plane is edge-on and has zero projected area.',sharedMaterialDepthWriteRestored:rig.getObjectByName('Face').material.depthWrite===true,webglError:renderer.getContext().getError()};
   await save({images,report});status.textContent=JSON.stringify(report,null,2);
  }catch(e){status.textContent=String(e.stack);throw e;}
  finally{
   for(const {mesh,after} of hooks)mesh.onAfterRender=after;
   document.querySelector('[data-expression="Normal"]').click();controls.enableDamping=damping;renderer.setPixelRatio(ratio);resize();camera.position.copy(center).add(new THREE.Vector3(7,2.5,10));camera.lookAt(center);controls.target.copy(center);controls.update();setPaused(paused);button.disabled=false;
  }
 };
}
