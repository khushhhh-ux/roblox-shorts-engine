// Geometry-only verification: native Three/Classic/OBB and inert texture canvases.
// No browser, renderer, audio generation, network, or engine changes.
// node --preserve-symlinks custom/shared/hub-verify.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { OBB } from 'three/addons/math/OBB.js';
import { setThree } from '../../lib/blocky/core.js';
import { Classic } from '../../lib/blocky/classic.js';
import hub, { HUB_CUES, JAX_LOOK, sampleHub, describeHub, getHubJax, hubAlias } from '../schoolyard-hub.js';
setThree(T);
const noop=()=>{},gradient={addColorStop:noop};
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,measureText:text=>({width:String(text).length*70})},{get:(target,key)=>key in target?target[key]:noop})})};
globalThis.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
const directed=JSON.parse(fs.readFileSync(new URL('../../out/directed-cues.json',import.meta.url),'utf8'));
const cues={...HUB_CUES,...directed.cues},key='hub-geometry-check';
const group=hub.build({T,key,cues});
const actor=getHubJax(group),scene=new T.Scene();scene.add(group);
const parts=['jax','jax-face','bench','radio','radio-action','radio-knob','lamps','lamp-a','lamp-b','lamp-c','portal','cable','cable-junction','cutoff','lever','lever-action','creature','creature-head','yard'];
const aliases=parts.map(part=>{const mod=hubAlias(part);return {part,mod,root:mod.build({T,key})};});
const near=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
function frame(t){hub.update(group,{T,key,cues,t});group.updateWorldMatrix(true,true);return describeHub(group);}
function snapshot(){return [...Object.values(actor.parts),actor.joints.neck,...aliases.map(x=>x.root)].map(object=>({uuid:object.uuid,parent:object.parent?.uuid,visible:object.visible,matrix:[...object.matrixWorld.elements]}));}
let report=describeHub(group);
assert.deepEqual(report.errors,[],JSON.stringify(report.errors));
assert.deepEqual(JSON.parse(JSON.stringify(JAX_LOOK)),JSON.parse(fs.readFileSync(`${process.env.USERPROFILE}/.config/roblox-shorts/characters/drawing-town-jax.json`,'utf8')));
assert.equal(actor.identity,'focused-plain');assert.equal(actor.seed,42);assert.equal(actor.allow.length,0);
let maxRadio=0,maxLever=0,maxSole=0,frames=0;
const wallHits=[];
function realObb(mesh){mesh.geometry.boundingBox??mesh.geometry.computeBoundingBox();return new OBB().fromBox3(mesh.geometry.boundingBox.clone().expandByScalar(-0.018)).applyMatrix4(mesh.matrixWorld);}
const seekTimes=[];
for(let i=0;i<=Math.ceil(directed.duration*30);i++){
  const t=Math.min(directed.duration,i/30);hub.update(group,{T,key,cues,t});frames++;
  if(t>=cues.emergeStart&&t<=cues.retreatEnd){
    const creature=aliases.find(x=>x.part==='creature').root;
    const panels=['school closing panel left','school closing panel right','school aperture top panel'].map(name=>group.getObjectByName(name)).filter(x=>x.visible);
    const panelBoxes=panels.map(realObb);
    creature.traverse(mesh=>{if(mesh.isMesh&&!mesh.isInstancedMesh&&panelBoxes.some(box=>realObb(mesh).intersectsOBB(box)))wallHits.push({t,name:mesh.name});});
  }
  if(i%10===0||Math.abs(t-cues.pullStart)<0.04||Math.abs(t-cues.pullEnd)<0.04){
    report=describeHub(group);assert.deepEqual(report.errors,[],`t=${t}: ${report.errors.join('; ')}`);
    maxSole=Math.max(maxSole,...report.contact.soleOffsets.map(Math.abs));
    if(t<cues.jaxBackStart)maxRadio=Math.max(maxRadio,report.contact.radioError);
    if(t>=cues.graspEnd&&t<=cues.sealEnd)maxLever=Math.max(maxLever,report.contact.leverError);
    if(i%40===0)seekTimes.push({t,snapshot:snapshot()});
  }
}
assert.ok(maxRadio<0.044,`radio grip miss ${maxRadio}`);assert.ok(maxLever<1e-8,`lever grip miss ${maxLever}`);assert.ok(maxSole<1e-7,`sole offset ${maxSole}`);
assert.deepEqual(wallHits,[],`creature/wall contact: ${JSON.stringify(wallHits.slice(0,8))}`);
const lampContacts={};
for(const id of ['A','B']){
  const contact=frame(cues[`lamp${id}Hit`]);const measured=contact.creatureMotion.grips[id];
  assert.ok(measured.contact&&measured.error<0.005,`${id} palm misses actual lamp ${measured.error}`);
  const target=contact.anchors.lampTargets[id==='A'?0:1];
  target.forEach((value,i)=>near(value,measured.target[i]));
  const fixture=contact.lamps[id==='A'?0:1].housingBounds;
  const surface=new T.Box3(new T.Vector3(...fixture.min),new T.Vector3(...fixture.max));
  const tipGaps=measured.fingertips.map(tip=>surface.distanceToPoint(new T.Vector3(...tip)));
  assert.ok(Math.min(...tipGaps)<0.06,`${id} claws miss real housing: ${tipGaps}`);
  lampContacts[id]={palmError:measured.error,nearestClawToHousing:Math.min(...tipGaps)};
}
// A deterministic permutation of actual whole-component seeks.
for(let i=0;i<seekTimes.length;i++){
  const item=seekTimes[(i*13)%seekTimes.length];frame(item.t);assert.deepEqual(snapshot(),item.snapshot,`seek t=${item.t}`);
}
// Reproduce the director's real-object alias placement, including hierarchy,
// visibility, scale and arbitrary translation. Every alias restores all real
// geometry before the object camera can inspect it.
let aliasChecks=0;
for(const t of [0,10.0,cues.lampAHit,cues.lampBHit,30.5,cues.pullStart,(cues.pullStart+cues.pullEnd)/2,40]){
  frame(t);const expected=snapshot();
  for(const alias of aliases){
    scene.add(alias.root);alias.root.position.set(31,8,-20);alias.root.rotation.set(0.4,0.6,0.8);alias.root.scale.setScalar(0.61);alias.root.visible=true;alias.root.userData.carried=true;
    alias.mod.update(alias.root,{T,key,t});group.updateWorldMatrix(true,true);assert.deepEqual(snapshot(),expected,`${alias.part} t=${t}`);aliasChecks++;
  }
}
// Pair-check negative control: an independently created real Classic is placed
// inside Jax. This must be reported by the actual native collision function.
frame(0);const intruder=Classic({name:'contact-negative-control',...JSON.parse(JSON.stringify(JAX_LOOK)),skinKeep:true,seed:42});
scene.add(intruder.root);intruder.root.position.copy(actor.root.getWorldPosition(new T.Vector3()));intruder.root.rotation.copy(actor.root.rotation);intruder.pose({armL:[0,5],armR:[0,5]});
assert.ok(describeHub(group,{otherActors:[intruder]}).errors.some(x=>x.includes('contact-negative-control')),'native pair negative control must fail');
scene.remove(intruder.root);
// Floor and solid checks are likewise live, without allow/touching bypasses.
actor.root.position.y-=0.2;group.updateWorldMatrix(true,true);assert.ok(describeHub(group).errors.some(x=>x.includes('under the floor')));
frame(cues.pullEnd);const actualCabinet=group.getObjectByName('cutoff steel cabinet'),savedCabinet=actualCabinet.position.clone();actualCabinet.position.set(6,2,5.6);group.updateWorldMatrix(true,true);
assert.ok(describeHub(group).errors.some(x=>x.includes('cutoff steel cabinet')),'owned cabinet negative control must fail');
// Restore just this test mutation, never production files/engine state.
actualCabinet.position.copy(savedCabinet);
for(const [t,state] of [[cues.lampAHit+0.2,0.62],[cues.lampBHit+0.2,0.28]])near(sampleHub(t,cues).opening,state);
assert.equal(sampleHub(cues.retreatStart+0.56,cues).bloom,0);
assert.equal(sampleHub(40,cues).opening,0);assert.equal(sampleHub(40,cues).lampPower[2],0);
frame(40);const frozen=snapshot();frame(directed.duration);assert.deepEqual(snapshot(),frozen,'end geometry must freeze');
const final=describeHub(group);
console.log(JSON.stringify({ok:true,frames,aliasChecks,seekFrames:seekTimes.length,maxRadioGripError:maxRadio,maxLeverGripError:maxLever,maxSoleOffset:maxSole,lampContacts,groundY:0,bounds:final.bounds,creatureReturned:final.anchors.creatureRoot,finalErrors:final.errors},null,2));
