import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {loadRigAsset} from './rig/loadRigAsset.test-utils.mjs';
import {characterRegistry} from './players/characterRegistry.ts';
import {tableCharacterPaths} from './players/tableCharacterPaths.ts';
import {prepareSeatedRig} from './rig/prepareSeatedRig.ts';
import {sceneInstancesPrepared} from './scenePreparation.ts';

test('entry loads only occupied table characters and deduplicates the human Igor resource',()=>{
 const players=Array.from({length:4},(_,i)=>({id:`p${i}`,seat:['bottom','top','left','right'][i]}));
 const names=n=>tableCharacterPaths(players.slice(0,n)).map(p=>p.split('/').at(-1)).sort();
 assert.deepEqual(names(2),['igor_final_rigged.glb']);
 assert.deepEqual(names(3),['ana_final_rigged.glb','igor_final_rigged.glb']);
 assert.deepEqual(names(4),['ana_final_rigged.glb','igor_final_rigged.glb','rogerio_final_rigged.glb']);
 assert.equal(new Set(tableCharacterPaths(players)).size,3);
});

for(const id of ['ana','igor','rogerio'])test(`${id} clone is seated before mounting, with unchanged shared geometry and an independent skeleton`,()=>{
 const source=loadRigAsset(`${id}_final_rigged.glb`);let original;source.traverse(n=>{if(n.isSkinnedMesh)original=n;});
 const before=original.skeleton.bones.map(b=>b.quaternion.toArray()),c=characterRegistry[id];
 const a=prepareSeatedRig(source,c),b=prepareSeatedRig(source,c);
 assert(a.validProfile);assert(a.bones.every((bone,i)=>bone.quaternion.equals(a.poses[c.poses.initial][i])));
 assert.equal(a.meshes[0].geometry,original.geometry);assert.equal(a.meshes[0].material,original.material);
 assert.notEqual(a.meshes[0].skeleton,b.meshes[0].skeleton);a.bones[7].rotation.x+=.1;
 assert(b.bones[7].quaternion.equals(b.poses.table[7]));
 assert.deepEqual(original.skeleton.bones.map(b=>b.quaternion.toArray()),before);
 const invalid=source.clone();invalid.getObjectByName('bone_5').name='invalid-head';
 assert.throws(()=>prepareSeatedRig(invalid,c),/Invalid character rig/);
});

test('readiness waits for each occupied instance and the human pose rather than downloaded models',()=>{
 const scene=new Group(),left=new Group(),top=new Group(),human=new Group();
 left.name='avatar-left';top.name='avatar-top';human.name='human-igor-player';scene.add(left,top,human);
 assert.equal(sceneInstancesPrepared(scene,['left','top'],true),false);
 left.userData.presentationPrepared=true;top.userData.presentationPrepared=true;
 assert.equal(sceneInstancesPrepared(scene,['left','top'],true),false);
 human.userData.presentationPrepared=true;assert(sceneInstancesPrepared(scene,['left','top'],true));
 assert.equal(sceneInstancesPrepared(scene,['left','top','right'],true),false);
 assert(sceneInstancesPrepared(scene,['left'],false),'unoccupied seats do not delay entry');
});
