import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Bone, BufferGeometry, BufferAttribute, Group, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { prepareRig, rotationOffset } from './rigProfile.ts';
import { characterRegistry, DEFAULT_CHARACTER_ID, resolveCharacter, getCharacterPosition } from '../players/characterRegistry.ts';
import { resolveCardAnchor, cardFanLayout, cardFanTransform } from './cardAnchors.ts';
import { defaultRigControls } from './rigTypes.ts';

// Read the actual asset's rest transforms, weights and inverse bind matrices.
// Textures are validated by the browser test; this test needs no DOM or WebGL.
function loadActualRig(){
 const bytes=fs.readFileSync('public/models/characters/meu-personagem.glb');
 const length=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+length)),bin=bytes.subarray(28+length);
 const accessor=index=>{const a=g.accessors[index],v=g.bufferViews[a.bufferView],arity={VEC3:3,VEC4:4,SCALAR:1,MAT4:16}[a.type];const T=a.componentType===5126?Float32Array:a.componentType===5121?Uint8Array:Uint16Array;const start=(v.byteOffset??0)+(a.byteOffset??0);const copy=bin.subarray(start,start+a.count*arity*T.BYTES_PER_ELEMENT);return new BufferAttribute(new T(copy.buffer.slice(copy.byteOffset,copy.byteOffset+copy.byteLength)),arity);};
 const jointSet=new Set(g.skins[0].joints),nodes=g.nodes.map((n,i)=>{const node=jointSet.has(i)?new Bone():new Group();node.name=n.name;node.position.fromArray(n.translation??[0,0,0]);node.quaternion.fromArray(n.rotation??[0,0,0,1]);node.scale.fromArray(n.scale??[1,1,1]);return node;});
 g.nodes.forEach((n,i)=>(n.children??[]).forEach(child=>nodes[i].add(nodes[child])));
 const scene=new Group();g.scenes[0].nodes.forEach(i=>scene.add(nodes[i]));scene.updateMatrixWorld(true);
 const geometry=new BufferGeometry();geometry.setAttribute('position',accessor(0));geometry.setAttribute('skinIndex',accessor(3));geometry.setAttribute('skinWeight',accessor(4));
 const inverse=accessor(6),skeleton=new Skeleton(g.skins[0].joints.map(i=>nodes[i]),Array.from({length:inverse.count},(_,i)=>new Matrix4().fromArray(inverse.array,i*16)));
 const mesh=new SkinnedMesh(geometry,new MeshStandardMaterial());scene.add(mesh);mesh.bind(skeleton,new Matrix4());scene.updateMatrixWorld(true);return scene;
}

test('actual 34-bone rig is recognized, with real head/limb weights',()=>{
 const rig=prepareRig(loadActualRig());assert(rig.validProfile);assert.equal(rig.bones.length,34);
 assert(rig.info[5].influencedVertices>4000);assert.equal(rig.info[19].parent,'bone_18');
 assert.deepEqual(rig.info[9].children,['bone_10','bone_13']);
});
test('pose generation leaves the imported rest pose and skin buffers unchanged',()=>{
 const scene=loadActualRig(),before=[];scene.traverse(n=>{if(n.isBone)before.push([n,n.position.clone(),n.quaternion.clone(),n.scale.clone()]);});
 const mesh=scene.children.find(n=>n.isSkinnedMesh),weights=Array.from(mesh.geometry.getAttribute('skinWeight').array);const rig=prepareRig(scene);
 for(const [b,p,q,s] of before){assert(b.position.equals(p));assert(b.quaternion.equals(q));assert(b.scale.equals(s));}
 assert.deepEqual(Array.from(mesh.geometry.getAttribute('skinWeight').array),weights);assert.notDeepEqual(rig.poses.table[26].toArray(),rig.rest[26].toArray());
});
test('all presets preserve segment lengths, finite skinning and cached source isolation',()=>{
 const source=loadActualRig(),copy=clone(source),rig=prepareRig(copy),original=[];source.traverse(n=>{if(n.isBone)original.push(n.quaternion.toArray());});
 const lengths=rig.bones.map(b=>b.position.length());const vertex=new Vector3();
 for(const [name,pose] of Object.entries(rig.poses)){
  rig.bones.forEach((b,i)=>b.quaternion.copy(pose[i]));copy.updateMatrixWorld(true);rig.meshes.forEach(m=>m.skeleton.update());
  rig.bones.forEach((b,i)=>{assert(Math.abs(b.position.length()-lengths[i])<1e-9,name);assert(Math.abs(b.quaternion.length()-1)<1e-5);});
  const mesh=rig.meshes[0];for(let i=0;i<mesh.geometry.getAttribute('position').count;i+=31){mesh.getVertexPosition(i,vertex);assert(vertex.toArray().every(Number.isFinite),name);}
 }
 let i=0;source.traverse(n=>{if(n.isBone)assert.deepEqual(n.quaternion.toArray(),original[i++]);});
});
test('a changed hierarchy disables anatomical presets instead of guessing',()=>{
 const scene=loadActualRig();scene.getObjectByName('bone_5').name='unknown';const rig=prepareRig(scene);assert.equal(rig.validProfile,false);assert(rig.info.every(b=>b.anatomy==='Anatomia não verificada'));
});

test('relaxed seated/table poses restore the refined arm directions and open fingers',()=>{
 const rig=prepareRig(loadActualRig());
 for(const pose of ['table','seated']){
  rig.bones.forEach((b,i)=>b.quaternion.copy(rig.poses[pose][i]));rig.scene.updateMatrixWorld(true);
  for(const [arm,elbow,wrist,side] of [[7,8,9,1],[17,18,19,-1]]){
   const p=i=>rig.bones[i].getWorldPosition(new Vector3());
   assert(p(elbow).sub(p(arm)).normalize().distanceTo(new Vector3(side*.24,-.50,.83).normalize())<1e-5);
   assert(p(wrist).sub(p(elbow)).normalize().distanceTo(new Vector3(-side*.08,.16,.987).normalize())<1e-5);
  }
  for(const i of [9,10,11,12,13,14,15,19,20,21,22,23,24,25])assert(rig.bones[i].quaternion.equals(rig.rest[i]),`open fingers ${i}`);
  for(const i of [0,1,2,3,4,5])assert(rig.bones[i].quaternion.equals(rig.rest[i]),`unchanged torso/head ${i}`);
 }
 assert.deepEqual(rig.poses.seated.map(q=>q.toArray()),rig.poses.table.map(q=>q.toArray()));
});

test('character selection supports player IDs, seat assignments and safe unknown-ID fallback',()=>{
 const base=characterRegistry[DEFAULT_CHARACTER_ID];
 assert.deepEqual(Object.keys(characterRegistry).sort(),['ana','igor','rogerio',DEFAULT_CHARACTER_ID].sort(),'only real supplied models');
 const alternate={...base,id:'test-only',name:'Test definition',modelPath:'test-only.glb'};
 const registry={...characterRegistry,[alternate.id]:alternate};
 const assignments={players:{'human-1':alternate.id},seats:{left:alternate.id}};
 assert.equal(resolveCharacter({id:'bot-1',seat:'top'},undefined,registry,assignments),base);
 assert.equal(resolveCharacter({id:'human-1',seat:'top'},undefined,registry,assignments),alternate);
 assert.equal(resolveCharacter({id:'bot-2',seat:'left'},undefined,registry,assignments),alternate);
 assert.equal(resolveCharacter({id:'bot-2',seat:'left',characterId:base.id},undefined,registry,assignments),base);
 assert.equal(resolveCharacter({id:'bot-2',seat:'left'},'missing',registry,assignments),base);
 for(const id of ['__proto__','constructor','toString'])assert.equal(resolveCharacter({id:'bot-2',seat:'left',characterId:id},undefined,registry,assignments),base);
 assert.equal(resolveCharacter({id:'human-1',seat:'top',characterId:base.id},alternate.id,registry,assignments),alternate);
});

test('registry adapters may supply unrelated rigs; cloned skeletons stay independent',()=>{
 const base=characterRegistry[DEFAULT_CHARACTER_ID],source=loadActualRig();
 const first=base.rigProfile.prepare(clone(source)),second=base.rigProfile.prepare(clone(source));
 first.bones[7].quaternion.setFromAxisAngle(new Vector3(1,0,0),.4);
 assert(!first.bones[7].quaternion.equals(second.bones[7].quaternion));
 assert.equal(first.meshes[0].geometry,second.meshes[0].geometry);
 assert.equal(first.meshes[0].material,second.meshes[0].material);
 // In-memory fixture only: no fictitious public GLB or production registration.
 const ownProfile={id:'test-different-rig',prepare:scene=>{
  const chest=new Bone(),head=new Bone();chest.name='Chest';head.name='Head';chest.add(head);scene.add(chest);
  const bones=[chest,head],rest=bones.map(b=>b.quaternion.clone());
  return {scene,bones,meshes:[],info:bones.map(b=>({name:b.name,anatomy:'Test fixture',parent:b.parent?.name??'',children:b.children.map(c=>c.name),position:b.position.toArray(),influencedVertices:0})),
   rest,poses:Object.fromEntries(['rest','seated','table','raise','reach','grip'].map(p=>[p,rest.map(q=>q.clone())])),validProfile:true,hip:new Vector3()};
 }};
 const alternate={...base,id:'test-different',rigProfile:ownProfile};
 const resolved=resolveCharacter({id:'human-2',seat:'right',characterId:alternate.id},undefined,{...characterRegistry,[alternate.id]:alternate});
 const other=resolved.rigProfile.prepare(new Group());
 assert.equal(other.bones.length,2);assert.equal(other.bones[1].name,'Head');assert(other.validProfile);
 other.bones[1].quaternion.setFromAxisAngle(new Vector3(0,1,0),.2);
 assert(first.bones[5].quaternion.equals(first.rest[5]));
 assert.equal(first.bones.length,34);
});

test('different asset scale, origin and rotation still align the seated hip',()=>{
 const base=characterRegistry[DEFAULT_CHARACTER_ID];
 const character={...base,placement:{...base.placement,scale:2,rotation:[0,90,0],offset:[.1,.2,-.3]}};
 const hip=new Vector3(.2,.5,.4),options={scale:2,yaw:15,height:.05,seated:true};
 const position=getCharacterPosition(character,hip,options);
 const aligned=hip.clone().multiplyScalar(2).applyQuaternion(rotationOffset([0,105,0])).add(position);
 const desired=new Vector3(...character.placement.seatedHip).add(new Vector3(...character.placement.offset)).add(new Vector3(0,.05,0));
 assert(aligned.distanceTo(desired)<1e-9);
 const defaultPosition=getCharacterPosition(base,new Vector3(.002,.47,.021),{scale:3.7,yaw:0,height:0,seated:true});
 assert(defaultPosition.distanceTo(new Vector3(-.002*3.7,-.38-.47*3.7,.02-.021*3.7))<1e-12);
});

test('refined forearms have moderate elbow bend and neutral wrist skinning',()=>{
 const rig=prepareRig(loadActualRig());rig.bones.forEach((b,i)=>b.quaternion.copy(rig.poses.table[i]));rig.scene.updateMatrixWorld(true);
 for(const [arm,elbow,wrist] of [[7,8,9],[17,18,19]]){
  const p=i=>rig.bones[i].getWorldPosition(new Vector3());
  const flex=p(elbow).sub(p(arm)).angleTo(p(wrist).sub(p(elbow)))*180/Math.PI;
  assert(flex>25&&flex<50,`moderate elbow flexion: ${flex}`);
  assert(rig.bones[wrist].quaternion.equals(rig.rest[wrist]),'no compensating wrist twist');
 }
});

test('hand sockets follow verified palm landmarks through pose, scale and parent rotation',()=>{
 const rig=prepareRig(loadActualRig()),character=characterRegistry[DEFAULT_CHARACTER_ID];
 const config=character.cards.anchors.rightHandCardAnchor;
 const first=resolveCardAnchor(rig,config);assert(first);assert.equal(first.bone.name,'bone_19');
 for(const pose of ['table','raise','grip']){
  rig.bones.forEach((b,i)=>b.quaternion.copy(rig.poses[pose][i]));rig.scene.scale.setScalar(3.7);rig.scene.rotation.y=1.2;rig.scene.updateMatrixWorld(true);
  const socket=resolveCardAnchor(rig,config);assert(socket.position.distanceTo(first.position)<1e-7,'socket stays local');
  const expected=config.palmBones.map(name=>rig.scene.getObjectByName(name).getWorldPosition(new Vector3())).reduce((a,b)=>a.add(b),new Vector3()).multiplyScalar(.5);
  const contact=socket.position.clone();socket.bone.localToWorld(contact);assert(contact.distanceTo(expected)<1e-7);
 }
 assert.equal(resolveCardAnchor(rig,{...config,bone:'missing'}),null);
 assert.equal(resolveCardAnchor(rig,{...config,palmBones:['bone_10','bone_13']}),null,'other hand landmarks refused');
 assert(resolveCardAnchor(rig,{...config,palmBones:undefined,position:[.01,.02,.03]}).position.distanceTo(new Vector3(.01,.02,.03))<1e-9);
});

test('calibration controls are isolated per avatar and preserve registry defaults',()=>{
 const character=characterRegistry[DEFAULT_CHARACTER_ID],before=JSON.stringify(character.cards);
 const a=defaultRigControls(character),b=defaultRigControls(character);
 a.anchors.rightHandCardAnchor.position[0]=.02;a.anchors.rightHandCardAnchor.fan.width=.2;
 assert.equal(b.anchors.rightHandCardAnchor.position[0],0);assert.equal(JSON.stringify(character.cards),before);
});

test('fan contact stays on the held card with one to seven visible cards',()=>{
 const config=characterRegistry[DEFAULT_CHARACTER_ID].cards.anchors.rightHandCardAnchor.fan;
 for(let count=1;count<=7;count++){
  const layout=cardFanLayout(count,config);assert.equal(layout.visibleCount,count);
  assert(Math.abs(-(count-1)/2*layout.spread+layout.gripX)<1e-9,'held outer card stays at the contact origin');
  for(const side of [1,-1]){
   const fan={...config,gripX:side*Math.abs(config.gripX)},held=cardFanTransform(side===1?0:count-1,count,fan);
   const contact=new Vector3(0,-fan.cardScale*.6,0).applyAxisAngle(new Vector3(0,0,1),held.rotation[2]).add(new Vector3(...held.position));
   assert(contact.length()<1e-9,'the rotated lower edge meets the socket exactly');
  }
 }
 assert.equal(cardFanLayout(0,config).visibleCount,0);assert.equal(cardFanLayout(20,config).visibleCount,7);
});

