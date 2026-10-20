import type {Object3D} from 'three';

/** Readiness belongs to the mounted instances, not their downloaded source. */
export function sceneInstancesPrepared(scene:Object3D,opponentIds:readonly string[],human:boolean){
  return opponentIds.every(id=>scene.getObjectByName(`avatar-${id}`)?.userData.presentationPrepared===true)
    &&(!human||scene.getObjectByName('human-igor-player')?.userData.presentationPrepared===true);
}
