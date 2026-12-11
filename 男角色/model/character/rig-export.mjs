// Modified for Flower Fairy: 28-bone rig, flower vines, sleeve weights and restrained clips.
import fs from 'node:fs';
import {addAccessoryBones,accessoryWeights} from './accessories/accessory-kit.mjs';
import {Quaternion,Vector3,Matrix4} from 'three';
const b=fs.readFileSync(new URL('flower-fairy.glb',import.meta.url)),jl=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+jl));
let bin=Buffer.from(b.subarray(28+jl,28+jl+b.readUInt32LE(20+jl)));
const r=j.nodes[0].extras.limbReference;
function add(values,type,integer=false){const array=integer?new Uint16Array(values):new Float32Array(values),raw=Buffer.from(array.buffer),view=j.bufferViews.push({buffer:0,byteOffset:bin.length,byteLength:raw.length})-1;bin=Buffer.concat([bin,raw,Buffer.alloc((4-raw.length%4)%4)]);const n={SCALAR:1,VEC4:4,MAT4:16}[type],acc={bufferView:view,componentType:integer?5123:5126,count:values.length/n,type};if(type==='SCALAR'){acc.min=[Math.min(...values)];acc.max=[Math.max(...values)];}return j.accessors.push(acc)-1;}
const bones=[];
function bone(name,parent,position){const index=bones.length;bones.push({name,parent,position,node:j.nodes.length});const parentPos=parent===null?[0,0,0]:bones[parent].position;j.nodes.push({name,translation:position.map((v,i)=>v-parentPos[i]),children:[]});if(parent===null)j.nodes[0].children.push(bones[index].node);else j.nodes[bones[parent].node].children.push(bones[index].node);return index;}
const refinement=j.nodes[0].extras.headRefinement;
const root=bone('root',null,[0,0,0]),hips=bone('hips',root,[0,r.hipY,0]),spine=bone('spine',hips,[0,1.65,0]),chest=bone('chest',spine,[0,r.shoulderY,0]),neck=bone('neck',chest,[0,refinement?.neckJointY??2.28,0]),head=bone('head',neck,[0,refinement?.headJointY??2.465,0]);
for(const sign of [1,-1]){const s=sign>0?'L':'R',shoulder=bone('shoulder.'+s,chest,[sign*.25,r.shoulderY,0]),arm=bone('upper_arm.'+s,shoulder,[sign*r.shoulderX,r.shoulderY,0]),forearm=bone('forearm.'+s,arm,[sign*r.elbowX,r.shoulderY,0]);bone('hand.'+s,forearm,[sign*r.wristX,r.shoulderY,0]);const thigh=bone('thigh.'+s,hips,[sign*r.legX,r.hipY,0]),shin=bone('shin.'+s,thigh,[sign*r.legX,r.kneeY,0]);bone('foot.'+s,shin,[sign*r.legX,r.ankleY,0]);}
const vineSpecs=j.nodes[0].extras.vineSpecs;
for(const v of vineSpecs){const first=bone('vine_'+v.id+'_1',chest,[v.x,v.y-.10,v.z]);bone('vine_'+v.id+'_2',first,[v.x+v.spread*.5,v.y-v.length*.5,v.z+.018]);}
for(const [side,sign] of [['L',1],['R',-1]])bone('sleeve_soft_'+side,bones.findIndex(b=>b.name==='forearm.'+side),[sign*.88,r.shoulderY,0]);
const id=name=>{const i=bones.findIndex(b=>b.name===name);if(i<0)throw Error(name);return i;};
for(const anchor of Object.values(j.nodes[0].extras.accessories?.anchors??{}))id(anchor.bone);
const clamp=v=>Math.max(0,Math.min(1,v));
let vertices=0,maxWeightError=0;
for(const node of j.nodes){if(node.mesh===undefined)continue;node.skin=0;
 for(const p of j.meshes[node.mesh].primitives){const a=j.accessors[p.attributes.POSITION],v=j.bufferViews[a.bufferView],joints=[],weights=[];
  for(let k=0;k<a.count;k++){const off=(v.byteOffset??0)+(a.byteOffset??0)+k*12,x=bin.readFloatLE(off),y=bin.readFloatLE(off+4),z=bin.readFloatLE(off+8),name=node.name,s=name.endsWith('_L')?'L':'R';let w;
   if(['Head','Hair','BackHair','Fringe','Face','HumanEars'].includes(name))w=[[head,1]];
   else if(name==='Neck')w=[[neck,1]];
   else if(['Waistband','PantsTop'].includes(name))w=[[hips,1]];
   else if(['Bodice','Jacket','Collar','NeckRibbon','Flower_L','Flower_R','Flower_Front'].includes(name))w=[[chest,1]];
   else if(name.startsWith('Vine_')){const v=vineSpecs.find(v=>'Vine_'+v.id===name);if(!v)throw Error(name);const a=clamp((v.y-y)/.20),b=clamp(((v.y-y)/v.length-.36)/.25);w=[[chest,1-a],[id('vine_'+v.id+'_1'),a*(1-b)],[id('vine_'+v.id+'_2'),a*b]];}
   else if(name.startsWith('Arm_')||name.startsWith('Sleeve_')){const t=clamp((Math.abs(x)-(r.elbowX-.04))/.08),h=clamp((Math.abs(x)-(r.wristX-.03))/.06);w=[[id('upper_arm.'+s),1-t],[id('forearm.'+s),t*(1-h)],[id('hand.'+s),t*h]];if(name.startsWith('Sleeve_')){const a=.22*clamp((r.shoulderY-y-.08)/.20)*clamp((Math.abs(x)-.65)/.30);w=w.map(([b,v])=>[b,v*(1-a)]);w.push([id('sleeve_soft_'+s),a]);}}
   else if(name.startsWith('Pants_')){const t=clamp((y-(r.kneeY-.045))/.09),a=clamp((y-1.08)/.12);w=[[hips,a],[id('thigh.'+s),(1-a)*t],[id('shin.'+s),(1-a)*(1-t)]];}
   else if(name.startsWith('Shoe_')||name.startsWith('Sole_'))w=[[id('foot.'+s),1]];
   else throw new Error('Missing explicit binding for '+name);
   maxWeightError=Math.max(maxWeightError,Math.abs(w.reduce((n,v)=>n+v[1],0)-1));while(w.length<4)w.push([0,0]);joints.push(...w.map(v=>v[0]));weights.push(...w.map(v=>v[1]));vertices++;
  }p.attributes.JOINTS_0=add(joints,'VEC4',true);p.attributes.WEIGHTS_0=add(weights,'VEC4');
 }
}
j.skins=[{name:'FlowerFairy_Humanoid',skeleton:bones[root].node,joints:bones.map(b=>b.node),inverseBindMatrices:add(bones.flatMap(b=>new Matrix4().makeTranslation(...b.position.map(v=>-v)).toArray()),'MAT4')}];
function clip(name,specs){const duration=name==='Idle'?4:2,times=Array.from({length:duration*24+1},(_,i)=>i/24),input=add(times,'SCALAR'),anim={name,samplers:[],channels:[]};for(const [name,axis,fn]of specs){const vec=new Vector3(...({x:[1,0,0],y:[0,1,0],z:[0,0,1]}[axis])),vals=times.flatMap(t=>new Quaternion().setFromAxisAngle(vec,fn(t)*Math.PI/180).toArray());anim.channels.push({sampler:anim.samplers.length,target:{node:bones[id(name)].node,path:'rotation'}});anim.samplers.push({input,output:add(vals,'VEC4'),interpolation:'LINEAR'});}return anim;}
j.animations=[clip('Idle',[['head','y',t=>1.5*Math.sin(Math.PI*t/2)],['upper_arm.L','z',t=>-60+.65*Math.sin(Math.PI*t/2+.8)],['upper_arm.R','z',t=>60-.55*Math.sin(Math.PI*t/2+2.2)]]),clip('Rig_Test',[['head','y',t=>10*Math.sin(Math.PI*t)],...['L','R'].flatMap((s,i)=>{const sign=i?-1:1;return [['upper_arm.'+s,'z',t=>-sign*60+sign*8*Math.sin(Math.PI*t)],['forearm.'+s,'y',t=>-sign*18*Math.sin(Math.PI*t)**2],['thigh.'+s,'x',t=>sign*12*Math.sin(Math.PI*t)],['shin.'+s,'x',t=>16*Math.sin(Math.PI*t)**2],['hand.'+s,'y',t=>sign*6*Math.sin(Math.PI*t)],['foot.'+s,'x',t=>6*Math.sin(Math.PI*t)]];})])];
j.nodes[0].name='FlowerFairy_Rigged';j.nodes[0].extras={...j.nodes[0].extras,static:false,rig:bones.length+' deform/control bones; T-pose bind; no IK solver',animations:j.animations.map(a=>a.name)};
j.buffers[0].byteLength=bin.length;const raw=Buffer.from(JSON.stringify(j)),json=Buffer.alloc(Math.ceil(raw.length/4)*4,32);raw.copy(json);const h=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);h.writeUInt32LE(0x46546c67);h.writeUInt32LE(2,4);h.writeUInt32LE(28+json.length+bin.length,8);jh.writeUInt32LE(json.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length);bh.writeUInt32LE(0x004e4942,4);
fs.writeFileSync(new URL('flower-fairy-rigged.glb',import.meta.url),Buffer.concat([h,jh,json,bh,bin]));fs.writeFileSync(new URL('rig-info.json',import.meta.url),JSON.stringify({bones,vertices,maxWeightError,clips:j.animations.map(a=>({name:a.name,tracks:a.channels.length,duration:a.name==='Idle'?4:2})),source:'flower-fairy.glb; geometry and T-pose preserved'},null,2));console.log({bones:bones.length,vertices,maxWeightError});
