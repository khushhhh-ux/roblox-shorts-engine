/**
 * One supported, component-owned schoolyard interaction. No cast lookup,
 * renderer/engine hooks, global scene registry, or replacement hands.
 *
 * EVERY active shot: hub FIRST, then its actual aliases; same explicit key.
 * {thing:'schoolyard hub',key:'three-blinks-yard',owner:'jax',at:[0,0],
 *  hold:false,size:1,facing:'camera',clock:'global',cues:{...absolute times}}
 * subject:'hub jax face' / 'hub radio' / 'hub lever action', who:[], talk absent.
 * All walking is internal. Never use engine from/to/speed/arc/gone on aliases.
 * All controls are absolute, seekable functions; the end stays frozen.
 */
import { Classic as nativeClassic } from '../lib/blocky/classic.js';
import { collisions } from '../lib/blocky/check.js';
import { OBB } from 'three/addons/math/OBB.js';
import staticBloom from './static-bloom.js';
import { applyCreatureStoryPose } from './shared/creature-story-motion.js';
import { HUB_KEY, HUB_LAYOUT as L, HUB_CUES, sampleHub, progress } from './shared/hub-timeline.js';
import { block, cylinder, wire, sign, node, material, nativeRecord, restore, actorRecords } from './shared/hub-geometry.js';
import { buildPortalLight, posePortalLight } from './shared/portal-light.js';
export { HUB_KEY, HUB_CUES, sampleHub } from './shared/hub-timeline.js';
export const HUB_LAYOUT = L;

// Exact saved drawing-town-jax.json. The native constructor is given a copy;
// it may enrich its option object. skinKeep preserves the saved skin.
export const JAX_LOOK = Object.freeze({
  skin: '#f3d1b0', body: 'normal', scale: 1,
  hair: Object.freeze({ style: 'fluffy', color: '#f2da91' }),
  top: Object.freeze({ kind: 'hoodie', color: '#1557d6', sleeve: 0.9, print: 'none' }),
  pants: Object.freeze({ kind: 'plain', color: '#161920', shoes: '#1e2026', sole: '#f4f3ef' }),
  wear: Object.freeze([]),
});
export const JAX_SEED = 42;
const hubs = new WeakMap(), keyed = new Map();
const radians = x => x * Math.PI / 180;
const PARTS = ['torso', 'head', 'armL', 'armR', 'legL', 'legR'];
const point = (state, object) => object.getWorldPosition(new state.T.Vector3()).toArray();
function obb(mesh, shrink = 0) {
  mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
  return new OBB().fromBox3(mesh.geometry.boundingBox.clone().expandByScalar(-shrink)).applyMatrix4(mesh.matrixWorld);
}
function setHubPose(s, object, parent, at, yaw = 0) {
  if (object.parent !== parent) parent.add(object);
  parent.updateWorldMatrix(true, false); s.group.updateWorldMatrix(true, false);
  const matrix = parent.matrixWorld.clone().invert().multiply(s.group.matrixWorld);
  object.position.copy(new s.T.Vector3(...at).applyMatrix4(matrix));
  const q = new s.T.Quaternion().setFromAxisAngle(new s.T.Vector3(0, 1, 0), yaw);
  object.quaternion.copy(parent.getWorldQuaternion(new s.T.Quaternion()).invert().multiply(s.group.getWorldQuaternion(new s.T.Quaternion())).multiply(q));
  object.scale.setScalar(1); object.visible = true; object.userData.carried = false;
  object.userData.path = null; object.userData.spin = 0;
}
function buildRadio(T, group) {
  const bench = node(T, group, 'repair-bench', L.bench);
  block(T, bench, 'repair bench top', [4.4, 0.18, 1.8], [0, 2.0, 0], '#716657');
  for (const x of [-1.85, 1.85]) for (const z of [-0.62, 0.62]) block(T, bench, 'repair bench leg', [0.15, 1.91, 0.15], [x, 0.955, z], '#364652');
  block(T, bench, 'repair bench rear rail', [3.9, 0.13, 0.12], [0, 1.15, -0.62], '#364652');
  const radio = node(T, group, 'old-radio', [-7.85, 2.09, 4.4]);
  block(T, radio, 'radio cabinet', [2.9, 1.8, 0.82], [0, 0.9, 0], '#5d4334');
  block(T, radio, 'radio front bezel', [2.72, 1.6, 0.09], [0, 0.9, 0.465], '#303c3c');
  for (let i = 0; i < 11; i++) block(T, radio, 'radio speaker grille', [0.07, 1.15, 0.045], [-1.16 + i * 0.115, 0.78, 0.535], '#b5a88a');
  block(T, radio, 'radio tuning dial surround', [1.12, 0.38, 0.05], [0.65, 1.36, 0.53], '#b9ac87');
  const display = block(T, radio, 'radio tuning display', [0.99, 0.24, 0.04], [0.65, 1.36, 0.565], '#2b3027', { emissive: '#7bffad', emissiveIntensity: 0 });
  for (let i = 0; i < 9; i++) block(T, radio, 'radio dial tick', [0.018, i % 2 ? 0.05 : 0.09, 0.018], [0.21 + i * 0.105, 1.34, 0.595], '#c8d7b1');
  const needle = block(T, radio, 'radio tuning needle', [0.025, 0.18, 0.018], [0.65, 1.36, 0.607], '#e76746');
  for (const x of [-0.95, 0.95]) block(T, radio, 'radio foot', [0.26, 0.13, 0.5], [x, -0.065, 0], '#21262b');
  wire(T, radio, 'radio carry handle', [[-0.8,1.8,0],[-0.78,2.08,0],[0.78,2.08,0],[0.8,1.8,0]], 0.07, '#222a2d');
  wire(T, radio, 'radio antenna', [[-1.15,1.82,-0.15],[-1.37,2.86,-0.27],[-1.46,3.35,-0.31]], 0.025, '#b3bdc3');
  const warning = sign(T, radio, 'TURN THEM OFF', [1.25, 0.3], [0.64, 1.36, 0.622], { bg: '#171e1d', ink: '#9cfdb5', font: 105 });
  // A real extended service knob, on the radio's own shaft; calibrated to the
  // native fist below. The body remains behind the hand's swept envelope.
  const knob = node(T, group, 'radio-tuning-knob');
  const knobMesh = cylinder(T, knob, 'radio tuning knob grip', 0.22, 0.18, [0,0,0], '#d3bb8a', [Math.PI/2,0,0]);
  const knobMark = block(T, knob, 'radio tuning knob marker', [0.035,0.11,0.015], [0,0.09,0.099], '#423b32');
  const shaft = cylinder(T, group, 'radio service knob shaft', 0.055, 0.61, [-7.5,3.0382728,5.14], '#9ba4a6', [Math.PI/2,0,0]);
  wire(T, group, 'radio receiver cable', [[-8.8,2.1,4.2],[-9.15,1.0,4.3],[-9.2,0.12,4.5],[-7.0,0.12,3.9],[-6.7,0.7,4.3],[-6.65,2.4,4.3]], 0.04, '#202b31');
  block(T, bench, 'radio repair parts tray', [0.72,0.07,0.48], [1.55,2.12,0.13], '#738085');
  for (let i=0;i<3;i++) cylinder(T, bench, 'spare radio valve', 0.07, 0.23, [1.35+i*0.17,2.26,0.13], '#a09877');
  cylinder(T,bench,'repair work light foot',0.22,0.08,[1.9,2.13,-0.58],'#47555d');
  cylinder(T,bench,'repair work light stem',0.045,1.6,[1.9,2.97,-0.58],'#86979e');
  wire(T,bench,'repair work light neck',[[1.9,3.77,-0.58],[1.65,3.99,-0.3],[1.3,3.99,0.2]],0.045,'#86979e');
  cylinder(T,bench,'repair work light hood',0.25,0.20,[1.3,3.94,0.2],'#4b6470');
  cylinder(T,bench,'repair work light lens',0.19,0.025,[1.3,3.825,0.2],'#d7e8e3',[0,0,0],{emissive:'#d7e8e3',emissiveIntensity:0.65});
  const taskLight=new T.PointLight('#d4e3ee',18,10,1.55);taskLight.name='radio-physical-work-light';taskLight.position.set(1.3,3.72,0.3);taskLight.userData.dramaRig=true;bench.add(taskLight);
  return { bench, radio, display, needle, warning, knob, knobMesh, knobMark, shaft };
}
function buildLamp(T, group, id, target) {
  const lamp = node(T, group, `yard-lamp-${id}`, [target[0],0,target[2]]); lamp.userData.globalLampID = id;
  lamp.userData.prop = 'yard lamp fixture';
  cylinder(T, lamp, `lamp ${id} anchor`, 0.38, 0.16, [0,0.08,0], '#48545c');
  cylinder(T, lamp, `lamp ${id} post`, 0.105, 5.68, [0,3.0,0], '#536674');
  cylinder(T, lamp, `lamp ${id} collar`, 0.21, 0.16, [0,5.76,0], '#a5a69b');
  const housing = node(T, lamp, `lamp-${id}-housing`, [0,target[1],0]);
  cylinder(T, housing, `lamp ${id} housing base`, 0.46, 0.13, [0,-0.48,0], '#303b44');
  cylinder(T, housing, `lamp ${id} housing lid`, 0.49, 0.16, [0,0.48,0], '#303b44');
  // The luminous lens keeps its red hue under the separate cool moon fill;
  // the real point/spot lights below illuminate the surroundings.
  const lensMaterial = new T.MeshBasicMaterial({color:'#ffb65b',toneMapped:false,fog:false});
  const bulb = new T.Mesh(new T.SphereGeometry(0.35,20,14), lensMaterial); bulb.name=`lamp-${id}-bulb`; bulb.scale.y=1.08; bulb.castShadow=true; bulb.userData.tex='none'; housing.add(bulb);
  const rails=[];
  for (const x of [-0.34,0.34]) for (const z of [-0.26,0.26]) rails.push(block(T,housing,`lamp ${id} cage rail`,[0.055,0.87,0.055],[x,0,z],'#3a4650'));
  const light = new T.PointLight('#ffc185',9,12,1.8); light.position.set(0,0.02,0); light.userData.dramaRig=true; housing.add(light);
  const pool = new T.SpotLight('#ff1208', 0, 20, 0.83, 0.85, 1.5);
  pool.name = `lamp-${id}-red-ground-pool`; pool.position.set(0, 6.0, 0); pool.target.position.set(0, 0.04, 0.8);
  pool.userData.dramaRig = true; lamp.add(pool, pool.target);
  const halo = new T.Mesh(new T.SphereGeometry(0.40, 18, 12), new T.MeshBasicMaterial({ color: '#ff0800', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog:false }));
  halo.material.color.multiplyScalar(0.65);
  halo.name = `lamp-${id}-red-light-halo`; halo.userData.prop = 'lamp glow'; housing.add(halo);
  const plate=sign(T,lamp,`YARD ${id}`,[0.62,0.27],[0,5.28,0.14],{bg:'#d7d1bd',ink:'#293744',font:160});
  return { id, lamp, housing, bulb, light, pool, halo, rails, plate, target:[...target] };
}
function buildPortal(T, group) {
  const portal=node(T,group,'school-wall-opening',[0,0,L.schoolZ]);
  portal.userData.building = { rooms: [] }; // animated masonry of the same exterior shell
  const panels=[-1,1].map(side=>block(T,portal,`school closing panel ${side<0?'left':'right'}`,[3,12.4,0.5],[side*1.5,6.2,0],'#565d65'));
  for (const panel of panels) {
    for (const y of [1.5,4.2,7,9.8]) block(T,panel,'school panel masonry seam',[2.98,0.025,0.015],[0,y-6.2,0.258],'#394953');
  }
  const cap=block(T,portal,'school aperture top panel',[6,1,0.5],[0,11.9,0],'#565d65');
  const edges=[-1,1].map(side=>block(T,portal,`red aperture edge ${side}`,[0.075,12.1,0.10],[side*2.95,6.2,0.30],'#951d35',{emissive:'#f33b4f',emissiveIntensity:1.1}));
  const top=block(T,portal,'red aperture top',[6,0.075,0.10],[0,12.3,0.3],'#951d35',{emissive:'#f33b4f',emissiveIntensity:1.1});
  const bottom=block(T,portal,'red aperture sill',[6,0.02,0.10],[0,0.01,0.3],'#951d35',{emissive:'#f33b4f',emissiveIntensity:1.1});
  const glow=new T.PointLight('#ff3658',0,17,1.7); glow.position.set(0,6,-0.4); glow.userData.dramaRig=true; portal.add(glow);
  // The far-side dark volume belongs to the environment. No opaque plane in
  // the aperture: the real creature can pass through the real wall opening.
  const energy = buildPortalLight(T, portal);
  return { portal, panels, cap, edges, top, bottom, glow, energy };
}
function buildCutoff(T, group) {
  const cutoff=node(T,group,'yard-lights-cutoff');
  const cabinet=block(T,cutoff,'cutoff steel cabinet',[2.15,3.25,0.8],L.cabinet,'#677482');
  block(T,cutoff,'cutoff cabinet face',[1.98,3.05,0.07],[7.5,1.8,3.94],'#87949a');
  for (const x of [6.7,8.3]) block(T,cutoff,'cutoff ground post',[0.15,0.48,0.2],[x,0.24,3.5],'#343e47');
  sign(T,cutoff,'YARD LIGHTS\nCUTOFF',[1.78,0.65],[7.5,2.88,4.0],{bg:'#edce70',ink:'#1a2732',font:145});
  sign(T,cutoff,'PULL TO CLOSE',[1.6,0.27],[7.5,2.33,4.0],{font:140});
  const indicator=block(T,cutoff,'cutoff power indicator',[0.26,0.16,0.06],[7.5,0.7,4.02],'#aa342f',{emissive:'#fe4338',emissiveIntensity:0.5});
  block(T,cutoff,'cutoff inspection light hood',[0.75,0.22,0.3],[7.5,3.9,4.05],'#536673');
  block(T,cutoff,'cutoff inspection light lens',[0.61,0.09,0.025],[7.5,3.86,4.216],'#d6e0df',{emissive:'#d6e0df',emissiveIntensity:0.8});
  const inspectionLight=new T.PointLight('#d4e3ee',17,9,1.55);inspectionLight.name='cutoff-physical-inspection-light';inspectionLight.position.set(7.5,3.84,4.3);inspectionLight.userData.dramaRig=true;cutoff.add(inspectionLight);
  // Outrigger carries the hinge just OUTSIDE the right arm's real surface.
  // The lever and fist have the same YZ pivot and radius, not the same mesh.
  wire(T,cutoff,'cutoff hinge outrigger',[[8.32,3.35,3.9],[8.32,3.5,4.55],[8.32,3.5,5.6],[8.12,3.5,5.6]],0.075,'#4d5f68');
  cylinder(T,cutoff,'cutoff fixed pivot bearing',0.19,0.22,L.leverPivot,'#a0a7a0',[0,0,Math.PI/2]);
  const lever=node(T,cutoff,'cutoff-lever-hinge',L.leverPivot);
  cylinder(T,lever,'cutoff lever steel arm',0.065,L.leverRadius,[0,-L.leverRadius/2,0],'#bfc4bb');
  const handle=cylinder(T,lever,'cutoff lever grip',0.12,0.96,[-0.38,-L.leverRadius,0],'#b74431',[0,0,Math.PI/2]);
  const grip=node(T,lever,'cutoff-actual-handle-contact',[L.leverContactX,-L.leverRadius,0]);
  sign(T,cutoff,'ON',[0.43,0.25],[8.55,3.08,4.03],{bg:'#bad5bf'});
  sign(T,cutoff,'OFF',[0.43,0.25],[8.55,2.59,4.03],{bg:'#e6b18d'});
  return { cutoff, cabinet, indicator, lever, handle, grip };
}
function buildCables(T, group) {
  const cable=node(T,group,'yard-light-power-cable');
  cable.userData.prop = 'connected yard light cable';
  wire(T,cable,'yard lights main feeder',[[7.5,1.0,3.5],[7.5,0.14,3.5],[7.5,0.13,1.1],[5,0.13,1.1],[0,0.13,1.1],[-5,0.13,1.1]],0.055,'#242e36');
  const junctions=[];
  for (const [id,x] of [['A',-5],['B',0],['C',5]]) {
    junctions.push(block(T,cable,`lamp ${id} cable junction`,[0.34,0.20,0.28],[x,0.17,1.1],'#718391'));
    wire(T,cable,`lamp ${id} connected branch`,[[x,0.14,1.1],[x,0.14,-0.78],[x,0.4,-0.78],[x,5.75,-0.78],[x,5.9,-1]],0.043,'#24333c');
  }
  const feeds=[];
  for (const [id,x] of [['A',-5],['B',0],['C',5]]) {
    const m=wire(T,cable,`red light feed ${id}`,[[x,6.3,-1],[x*0.68,6.5,-3.4],[x*0.3,6.2,-6.4],[0,6.2,-8.16]],0.035,'#b93345');
    m.material.emissive.set('#e43c52');m.material.emissiveIntensity=0.7;feeds.push(m);
  }
  return { cable, junctions, feeds };
}

function restoreHub(s) {
  // The director is allowed to temporarily reparent/place the ACTUAL targets.
  // Restore canonical hierarchy and rest transforms before the same frame's
  // pose and camera evaluation. Ownership always remains this component's.
  for (const record of s.records) restore(record);
  for (const record of s.actorRecords) restore(record);
  const r=s.creature.userData.staticBloom;
  if (r.head.parent!==r.headParent) r.headParent.add(r.head);
  r.head.position.copy(r.headRest.position);r.head.quaternion.copy(r.headRest.quaternion);r.head.scale.copy(r.headRest.scale);r.head.visible=true;r.head.userData.carried=false;
  if (s.creature.parent!==s.actors) s.actors.add(s.creature);
  s.creature.scale.setScalar(1);s.creature.userData.carried=false;
}
function poseJax(s, sample) {
  const actor=s.jax, {phase,route}=sample;
  // Keep the full performed action together before its camera starts filming.
  // Reparenting Jax only at arrival changed the lever group's bounds by almost
  // ten studs in one frame. The run and pull now share one continuous group.
  const parent=phase==='repair'||phase==='back'?s.radioAction:phase==='run'||phase==='grasp'||phase==='pull'?s.leverAction:s.actors;
  let yaw=route.yaw;
  if ((phase==='trace'||phase==='run')&&!route.moving) yaw=Math.PI;
  if (phase==='back') yaw=Math.PI;
  setHubPose(s,actor.root,parent,route.at,yaw);
  const repair=phase==='repair', lever=phase==='grasp'||phase==='pull';
  actor.pose({armL:[repair?10:8,8],armR:[repair?sample.tuneAngle:lever?8+(sample.leverAngle-8)*sample.grasp:16,0],legL:[0,0],legR:[0,0],torso:[0,0,0],head:[repair?8:0,repair||lever||phase==='back'?-65:0,0]});
  if (route.moving) {
    // Native gait is keyed to actual travelled distance, never shotTe. The
    // measured sole correction below keeps the support on the real y=0 floor.
    const phaseDistance=phase==='back'?-route.distance:route.distance;
    actor.walk(phaseDistance*3.6,phase==='run'?26:22,phase==='run'?0.35:0);
    if (phase==='back') actor.pose({armL:[26,12],armR:[31,9],torso:[-4,0,0],head:[-3,-65,0]});
  }
  actor.setFace(sample.face); actor.speak(null); actor.blink(false);
  s.group.updateWorldMatrix(true,true);
  const ground=s.group.localToWorld(new s.T.Vector3(0,L.groundY,0)).y;
  const low=Math.min(...['soleL','soleR'].map(k=>new s.T.Box3().setFromObject(actor.parts[k]).min.y));
  actor.root.position.y+=(ground-low)/s.group.getWorldScale(new s.T.Vector3()).y;
  actor.root.visible=sample.jaxVisible;
}
function posePortal(s, p) {
  const {panels,cap,edges,top,bottom,glow}=s.portal;
  const w=p.portalWidth,h=p.portalHeight,left=(6-w)/2;
  panels.forEach((m,i)=>{m.visible=left>0.001;m.scale.x=Math.max(left/3,0.00001);m.position.set((i?1:-1)*(w/2+left/2),6.2,0);});
  cap.visible=w>0&&h<12.399;cap.position.set(0,h+(12.4-h)/2,0);cap.scale.set(w/6,Math.max(0.00001,12.4-h),1);
  edges.forEach((m,i)=>{m.visible=w>0.002;m.position.set((i?1:-1)*w/2,h/2,0.3);m.scale.y=h/12.1;});
  for (const m of [top,bottom]) {m.visible=w>0.002;m.scale.x=w/6;}
  top.position.y=Math.max(0.0375,h);glow.intensity=68*p.opening;bottom.position.y=0.01;
  posePortalLight(s.portal.energy, p);
}
function poseLamps(s,p) {
  s.lamps.forEach((lamp,i)=>{
    const broken=i===0?p.brokenA:i===1?p.brokenB:0;
    lamp.housing.position.set(0,6.3,0);lamp.housing.rotation.set(broken*0.13,0,broken*(i===0?-0.16:0.13));
    lamp.housing.scale.set(1+broken*0.12,1-broken*0.65,1+broken*0.08);
    const red=p.red>0, power=p.lampPower[i];
    lamp.bulb.visible=broken<0.45;lamp.light.intensity=(red?140:10)*power;lamp.light.distance=red?18:12;lamp.light.color.set(red?'#ff0200':'#ffc48b');
    // Keep red below the finish's highlight-desaturation knee.
    lamp.bulb.material.color.set(red?'#ff0200':'#ffbd68').multiplyScalar(Math.max(0,power)*(red?0.65:0.8));
    lamp.pool.color.set('#ff0300');lamp.pool.intensity=red?120*power:0;lamp.halo.visible=red&&broken<0.45;lamp.halo.material.opacity=red?0.85*power:0;
    lamp.rails.forEach((rail,j)=>{rail.rotation.z=broken*(j%2?0.25:-0.28);});
    s.cables.feeds[i].visible=p.opening>0.001&&p.lampPower[i]>0.02;
  });
}
function runtimeIssues(s) {
  const T=s.T,ground=s.group.localToWorld(new T.Vector3(0,L.groundY,0)).y;
  const errors=collisions([s.jax],ground);
  if (s.jax.root.visible) for (const name of PARTS) {
    const body=obb(s.jax.parts[name],0.035);
    for (const mesh of s.solids) {
      if (!mesh.visible || (name==='armR' && (mesh===s.cutoff.handle||mesh===s.radio.knobMesh||mesh===s.radio.shaft||mesh===s.radio.knobMark))) continue;
      if (body.intersectsOBB(obb(mesh,0.005))) errors.push(`Jax: ${name} intersects ${mesh.name}`);
    }
  }
  if ((s.sample.phase==='grasp'||s.sample.phase==='pull')&&s.sample.grasp>=0.999) {
    const a=s.jax.grips.R.getWorldPosition(new T.Vector3()),b=s.cutoff.grip.getWorldPosition(new T.Vector3());
    if (a.distanceTo(b)>0.008) errors.push(`Jax misses actual lever handle by ${a.distanceTo(b).toFixed(5)}`);
  }
  return [...new Set(errors)];
}
export function getHubJax(group) { const s=hubs.get(group);if(!s)throw new Error('not a schoolyard hub');return s.jax; }
export function describeHub(group,{otherActors=[]}={}) {
  const s=hubs.get(group);if(!s)throw new Error('not a schoolyard hub');group.updateWorldMatrix(true,true);
  const T=s.T,ground=group.localToWorld(new T.Vector3(0,L.groundY,0)).y;
  const box=object=>{const b=new T.Box3().setFromObject(object);return {min:b.min.toArray(),max:b.max.toArray()};};
  const fist=s.jax.grips.R.getWorldPosition(new T.Vector3()),handle=s.cutoff.grip.getWorldPosition(new T.Vector3()),knob=s.radio.knob.getWorldPosition(new T.Vector3());
  const errors=[...runtimeIssues(s),...collisions([s.jax,...otherActors],ground)];
  // Actual mesh bounds against the owned creature, including fingers; no
  // exemption for owned actors and no broad 'touching' collision allowance.
  if (s.creature.visible&&s.jax.root.visible) for (const name of PARTS) {
    const body=obb(s.jax.parts[name],0.035);
    for (const mesh of s.creatureMeshes) if(body.intersectsOBB(obb(mesh,0.015))) {errors.push(`Jax: ${name} intersects creature ${mesh.name}`);break;}
  }
  const palms=s.creature.userData.staticBloom.palms;
  return {key:s.key,time:s.sample.t,phase:s.sample.phase,sample:JSON.parse(JSON.stringify(s.sample)),
    identity:{name:s.jax.name,seed:s.jax.seed,faceId:s.jax.identity,look:JSON.parse(JSON.stringify(JAX_LOOK)),mouth:s.jax.face},
    anchors:{jaxFeet:point(s,s.jax.root),jaxRightGrip:fist.toArray(),radioKnob:knob.toArray(),leverHandle:handle.toArray(),leverPivot:group.localToWorld(new T.Vector3(...L.leverPivot)).toArray(),lampTargets:s.lamps.map(x=>group.localToWorld(new T.Vector3(...x.target)).toArray()),creatureRoot:point(s,s.creature),creaturePalms:{L:point(s,palms.L),R:point(s,palms.R)}},
    contact:{leverError:fist.distanceTo(handle),radioError:fist.distanceTo(knob),soleOffsets:['soleL','soleR'].map(k=>new T.Box3().setFromObject(s.jax.parts[k]).min.y-ground)},
    bounds:{hub:box(group),cabinet:box(s.cutoff.cabinet),leverHandle:box(s.cutoff.handle),radio:box(s.radio.radio)},
    portal:{state:s.sample.opening,width:s.sample.portalWidth,height:s.sample.portalHeight,schoolZ:L.schoolZ},
    lamps:s.lamps.map((x,i)=>({id:x.id,bulb:point(s,x.bulb),broken:i===0?s.sample.brokenA:i===1?s.sample.brokenB:0,power:s.sample.lampPower[i],housingBounds:box(x.housing)})),
    creatureMotion:s.creature.userData.creatureStoryDiagnostics??s.creature.userData.creatureStoryMotion??null,
    errors:[...new Set(errors)],coverage:'native Classic self/pair/floor plus owned solid OBB, actual fist sockets, Jax/creature OBB; external environment and encoded visual review remain main responsibilities'};
}
export function describeOwnedHub(key,options) {const s=keyed.get(key);if(!s)throw new Error(`no schoolyard hub key ${key}`);return describeHub(s.group,options);}
export function assertHub(group) {const report=describeHub(group);if(report.errors.length)throw new Error(`schoolyard hub: ${report.errors.join('; ')}`);return report;}

const component={
  kind:'thing',
  build({T,key=HUB_KEY,...options}={}) {
    if(!T?.Group)throw new Error('schoolyard hub needs native Three');
    if(typeof key!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(key))throw new Error('hub requires a short explicit key');
    if(keyed.has(key))throw new Error(`duplicate schoolyard hub key ${key}`);
    const group=new T.Group();group.name='three-blinks-schoolyard-hub';
    const actors=node(T,group,'hub-owned-actors');
    const radioAction=node(T,group,'radio-performed-interaction',[-7.8,0,5.9]);radioAction.rotation.y=Math.PI/2;
    const leverAction=node(T,group,'lever-performed-interaction',[6.9,0,5.1]);leverAction.rotation.y=Math.PI*5/12;
    const lampCluster=node(T,group,'three-yard-lamps');
    const radio=buildRadio(T,group),lamps=['A','B','C'].map(id=>buildLamp(T,lampCluster,id,L[`lamp${id}`]));
    const portal=buildPortal(T,group),cutoff=buildCutoff(T,group),cables=buildCables(T,group);
    const jax=nativeClassic({name:'Jax',...JSON.parse(JSON.stringify(JAX_LOOK)),faceId:'focused-plain',seed:JAX_SEED,skinKeep:true});
    jax.identity='focused-plain';jax.root.name='hub-owned-native-Jax';actors.add(jax.root);
    const creature=staticBloom.build({T,bloom:0,pose:'neutral',breathing:0});creature.name='hub-approved-static-bloom';creature.userData.person=true;actors.add(creature);
    group.updateWorldMatrix(true,true);
    // Actual interaction groups hold their complete performed cause/effect.
    // Their +Z points across the action; camera:'right' shows controls and hand.
    for(const object of [radio.bench,radio.radio])radioAction.attach(object);
    for(const object of [radio.knob,radio.shaft])radio.radio.attach(object);
    leverAction.attach(cutoff.cutoff);
    const state={T,key,group,actors,radioAction,leverAction,radio,lamps,lampCluster,portal,cutoff,cables,jax,creature,
      actorRecords:actorRecords(jax),records:[],solids:[],creatureMeshes:[],framePoses:new Map(),sample:null,lastOptions:null};
    // Save aliasable native roots and the native head pivot before director
    // ever handles them. Children remain their original actual geometry.
    state.records=[radioAction,leverAction,lampCluster,radio.bench,radio.radio,radio.knob,cutoff.cutoff,cutoff.lever,portal.portal,cables.cable,...lamps.map(x=>x.housing)].map(nativeRecord);
    group.traverse(mesh=>{if(mesh.isMesh&&mesh.userData.storyThing)state.solids.push(mesh);});
    creature.traverse(mesh=>{if(mesh.isMesh&&!mesh.isInstancedMesh)state.creatureMeshes.push(mesh);});
    state.aliases={jax:jax.root,'jax-face':jax.joints.neck,bench:radio.bench,radio:radio.radio,'radio-action':radioAction,'radio-knob':radio.knob,lamps:lampCluster,'lamp-a':lamps[0].housing,'lamp-b':lamps[1].housing,'lamp-c':lamps[2].housing,portal:portal.portal,cable:cables.cable,'cable-junction':cables.junctions[2],cutoff:cutoff.cutoff,lever:cutoff.lever,'lever-action':leverAction,creature,'creature-head':creature.userData.staticBloom.head,yard:group};
    // The real junction is also a direct camera target.
    state.records.push(nativeRecord(cables.junctions[2]));
    hubs.set(group,state);keyed.set(key,state);
    try{component.update(group,{...options,T,key,t:0});}catch(error){keyed.delete(key);throw error;}
    return group;
  },
  update(group,options={}) {
    const s=hubs.get(group);if(!s)throw new Error('not a schoolyard hub');
    if(options.key!==undefined&&options.key!==s.key)throw new Error('schoolyard hub key mismatch');
    for(const key of ['from','to','speed','arc'])if(options[key]!==undefined)throw new Error(`hub uses internal paths, not engine ${key}`);
    if(options.hold||options.gone)throw new Error('hub must be an unheld present floor component');
    const clock=options.clock??'global';if(!['global','shot','local'].includes(clock))throw new Error('hub clock must be global/shot/local');
    const t=options[clock==='global'?'t':clock==='shot'?'shotTe':'te']??0;
    const p=sampleHub(t,options.cues,options);restoreHub(s);group.userData.carried=false;
    // Numeric at [0,0] in the unturned custom place is the production contract.
    // Native director floor-normalizes things before update. This component's
    // real panels have bottom y=0; restore y=0 even while the opening is wide.
    group.position.y=0;group.rotation.set(0,0,0);group.scale.setScalar(1);
    posePortal(s,p);poseLamps(s,p);poseJax(s,p);
    s.cutoff.lever.rotation.set(radians(p.leverAngle),0,0);s.cutoff.indicator.material.emissiveIntensity=p.pull>=0.985?0:0.6;
    // Use the true native grip at its calibrated neutral repair pose, including
    // the actual arm/hand relationship. No fake palm/sleeve or new rig joints.
    const nominal=new s.T.Vector3(-7.5,3.5-1.35*Math.cos(radians(70)),6.8-1.35*Math.sin(radians(70)));
    setHubPose(s,s.radio.knob,s.radio.radio,nominal.toArray(),0);
    s.radio.knob.rotation.z=Math.sin(Math.min(t,p.cues.radioWarnStart)*2.1)*0.14;
    s.radio.display.material.emissiveIntensity=1.7*p.radioPower;s.radio.warning.visible=p.radioWarning&&p.radioPower>0.12;
    s.radio.needle.position.x=0.65+Math.sin(Math.min(t,p.cues.radioWarnStart)*2.1)*0.2;
    staticBloom.update(s.creature,{t,bloom:p.bloom,pose:'neutral',breathing:0});
    applyCreatureStoryPose(s.creature,{T:s.T,t,cues:p.cues,targets:{A:[...L.lampA],B:[...L.lampB],floorY:L.groundY,groundY:L.groundY}});
    s.creature.visible=p.creatureVisible;s.sample=p;s.lastOptions={...options,t};
    group.updateWorldMatrix(true,true);
    const issues=runtimeIssues(s);group.userData.hubIssues=issues;
    if(issues.length)throw new Error(`schoolyard hub: ${issues.join('; ')}`);
    // Director changes only the actual alias root's local placement. Cache the
    // final performed native pose once, after the owning update. Each alias
    // restores that exact root, rather than solving the whole hub again.
    s.framePoses=new Map([...new Set(Object.values(s.aliases))].map(root=>[root,nativeRecord(root)]));
  },
};
export default component;

export function hubAlias(part) {
  const owners=new WeakMap();
  const resolve=options=>{if(typeof options.key!=='string'||!keyed.has(options.key))throw new Error(`hub ${part} alias needs its explicit existing owning hub key`);return keyed.get(options.key);};
  return {kind:'thing',build(options){const s=resolve(options),root=s.aliases[part];if(!root?.isObject3D)throw new Error(`unknown actual hub alias ${part}`);owners.set(root,s);return root;},
    update(root,options={}){const s=resolve(options);if(owners.get(root)!==s)throw new Error('hub alias key/root mismatch');
      if(options.gone||options.hold||options.from!==undefined||options.to!==undefined||options.speed!==undefined)throw new Error('hub aliases must remain present/unheld; animate through their owning hub');
      if(!s.lastOptions||(s.lastOptions.t??0)!==(options.t??0))throw new Error('list schoolyard hub FIRST, before all its aliases, in every shot');
      const pose=s.framePoses.get(root);if(!pose)throw new Error('hub alias has no performed pose in this frame');
      if(pose.parent)restore(pose);else{root.position.copy(pose.position);root.quaternion.copy(pose.quaternion);root.scale.copy(pose.scale);root.visible=pose.visible;root.userData.carried=false;}
      s.group.updateWorldMatrix(true,true);
    }};
}
