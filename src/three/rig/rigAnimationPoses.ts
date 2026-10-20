import { Quaternion, Vector3, type Bone, type Object3D } from 'three';
import type { RigMotionProfile } from './rigMotion';

/** Precompute from verified child directions, keeping imported wrist twist and bone lengths. */
export function victoryPose(scene:Object3D,bones:Bone[],base:readonly Quaternion[],profile:RigMotionProfile,characterId:string){
  const saved=bones.map(b=>b.quaternion.clone());bones.forEach((b,i)=>b.quaternion.copy(base[i]));
  const byName=new Map(bones.map(b=>[b.name,b]));
  const aim=(name:string,childName:string,direction:Vector3)=>{
    scene.updateWorldMatrix(true,true);const bone=byName.get(name),child=byName.get(childName);if(!bone||!child||!bone.parent)return;
    const current=child.getWorldPosition(new Vector3()).sub(bone.getWorldPosition(new Vector3())).normalize();
    const desired=direction.normalize().transformDirection(scene.matrixWorld);
    const world=new Quaternion().setFromUnitVectors(current,desired).multiply(bone.getWorldQuaternion(new Quaternion()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(world));
  };
  const spread=characterId==='rogerio'?.82:characterId==='ana'?.74:.65;
  for(const [arm,side] of [[profile.leftArm,1],[profile.rightArm,-1]] as const){
    aim(arm[0],arm[1],new Vector3(side*spread,.68,.24));
    aim(arm[1],arm[2],new Vector3(-side*.08,.98,.16));
  }
  const result=bones.map(b=>b.quaternion.clone());bones.forEach((b,i)=>b.quaternion.copy(saved[i]));scene.updateWorldMatrix(true,true);return result;
}
