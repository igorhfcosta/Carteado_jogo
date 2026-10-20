import type {Object3D} from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {CharacterDefinition} from '../players/characterRegistry';

/** Fully posed private skeleton before React attaches the instance or sockets. */
export function prepareSeatedRig(source:Object3D,character:CharacterDefinition){
  const rig=character.rigProfile.prepare(clone(source));
  if(!rig.validProfile)throw new Error(`Invalid character rig: ${character.modelPath}`);
  rig.scene.name='unirig-model';
  rig.bones.forEach((bone,i)=>bone.quaternion.copy(rig.poses[character.poses.initial][i]));
  rig.scene.updateWorldMatrix(true,true);
  rig.meshes.forEach(mesh=>{mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.skeleton.update();});
  return rig;
}
