import {Bone,Box3,Euler,Matrix4,Quaternion,Vector3,type Object3D} from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {characterRegistry} from '../players/characterRegistry.ts';
import type {RigData} from '../rig/rigProfile.ts';
import type {ArmSettings,Triple} from './humanSettings.ts';

export const humanArmChains={left:[7,8,9,13],right:[17,18,19,23]} as const;
const armIndex=(i:number)=>i>=7&&i<=15||i>=17&&i<=25;

/** Clone the whole model. Geometry, indices, material and skin weights are shared
 * unchanged with the loader cache. Only the skeleton and Object3Ds are private. */
export function createFullIgor(source:Object3D) {
  const rig=characterRegistry.igor.rigProfile.prepare(clone(source));
  if(!rig.validProfile)throw new Error('O Igor humano requer o rig original validado.');
  rig.scene.name='human-igor-complete-model';
  rig.bones.forEach((b,i)=>b.quaternion.copy(rig.poses.rest[i]));
  rig.scene.updateWorldMatrix(true,true);
  const body:number[]=[],box=new Box3(),v=new Vector3();
  for(const mesh of rig.meshes){
    mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.raycast=()=>{};
    mesh.skeleton.update();
    const modelSpace=new Matrix4().copy(rig.scene.matrixWorld).invert().multiply(mesh.matrixWorld);
    const joints=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
    for(let i=0;i<joints.count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(modelSpace);box.expandByPoint(v);
      let armWeight=0;
      for(let k=0;k<4;k++)if(armIndex(Number(mesh.skeleton.bones[joints.getComponent(i,k)].name.slice(5))))armWeight+=weights.getComponent(i,k);
      // These positions are used ONLY to calculate the group's framing.
      // Every vertex and every triangle still goes to the renderer.
      if(armWeight<.98)body.push(v.x,v.y,v.z);
    }
  }
  return {rig,body:new Float32Array(body),box};
}

/** Place the complete body's vertices below the camera's bottom half-plane.
 * This computes a translation; it never clips, hides or edits any geometry. */
export function frameFullBody(body:Float32Array,shoulder:Vector3,scale:number,fov:number,unit:number,rotation:Triple) {
  const q=new Quaternion().setFromEuler(new Euler((60+rotation[0])*Math.PI/180,(180+rotation[1])*Math.PI/180,rotation[2]*Math.PI/180));
  const k=Math.tan(fov*Math.PI/360),s=shoulder.clone().applyQuaternion(q).multiplyScalar(scale);
  const z=-2.5+60*unit-s.z;
  // max dot(body, inverseRotation * bottomPlaneNormal) avoids skinning per frame.
  const normal=new Vector3(0,1,-k).applyQuaternion(q.clone().invert());
  let support=-Infinity;
  for(let i=0;i<body.length;i+=3)support=Math.max(support,(body[i]*normal.x+body[i+1]*normal.y+body[i+2]*normal.z)*scale);
  return {position:new Vector3(0,k*z-support-14*unit,z),quaternion:q};
}

/** Connected two-bone IK: quaternions only. Bone positions, scales and hierarchy
 * remain exactly as imported, including the clavicles attached to the torso. */
export class ConnectedArmPose {
  private rig:RigData;
  private q=new Quaternion();private parentQ=new Quaternion();private rotation=new Euler();
  private current=new Vector3();private desired=new Vector3();private input=new Vector3();private world=new Vector3();
  private s=new Vector3();private t=new Vector3();private e=new Vector3();private axis=new Vector3();private pole=new Vector3();
  private inverse=new Matrix4();
  private lengths:{left:[number,number];right:[number,number]};
  constructor(rig:RigData){
    this.rig=rig;
    const length=(a:number,b:number)=>rig.bones[a].getWorldPosition(new Vector3()).distanceTo(rig.bones[b].getWorldPosition(new Vector3()));
    this.lengths={left:[length(7,8),length(8,9)],right:[length(17,18),length(18,19)]};
  }
  reset(){this.rig.bones.forEach((b,i)=>b.quaternion.copy(this.rig.poses.rest[i]));this.rig.scene.updateWorldMatrix(true,true);}
  private aim(bone:Bone,child:Bone,direction:Vector3){
    this.input.copy(direction);bone.updateWorldMatrix(true,true);
    this.current.copy(child.getWorldPosition(this.world)).sub(bone.getWorldPosition(this.desired)).normalize();
    this.desired.copy(this.input).transformDirection(this.rig.scene.matrixWorld);
    this.q.setFromUnitVectors(this.current,this.desired).multiply(bone.getWorldQuaternion(this.parentQ));
    bone.parent!.getWorldQuaternion(this.parentQ).invert();bone.quaternion.copy(this.parentQ.multiply(this.q));bone.updateWorldMatrix(false,true);
  }
  private offset(bone:Bone,angles:Triple,tilt=0){
    this.rotation.set((angles[0]+tilt)*Math.PI/180,angles[1]*Math.PI/180,angles[2]*Math.PI/180);
    this.q.setFromEuler(this.rotation);bone.quaternion.multiply(this.q);bone.updateWorldMatrix(false,true);
  }
  solve(side:'left'|'right',target:Vector3,settings:ArmSettings,tilt:number,elbowHeight:number){
    const chain=humanArmChains[side],upper=this.rig.bones[chain[0]],forearm=this.rig.bones[chain[1]],wrist=this.rig.bones[chain[2]];
    this.inverse.copy(this.rig.scene.matrixWorld).invert();
    this.s.copy(upper.getWorldPosition(this.world)).applyMatrix4(this.inverse);this.t.copy(target);
    const [a,b]=this.lengths[side];this.axis.subVectors(this.t,this.s);
    const distance=Math.min(a+b-.00001,Math.max(Math.abs(a-b)+.00001,this.axis.length()));
    this.axis.normalize();this.t.copy(this.s).addScaledVector(this.axis,distance);
    const along=(a*a-b*b+distance*distance)/(2*distance),sign=side==='left'?1:-1;
    this.pole.set(sign,-.4+elbowHeight,.2).addScaledVector(this.axis,-this.pole.dot(this.axis)).normalize();
    this.e.copy(this.s).addScaledVector(this.axis,along).addScaledVector(this.pole,Math.sqrt(Math.max(0,a*a-along*along)));
    this.desired.subVectors(this.e,this.s);this.aim(upper,forearm,this.desired);this.offset(upper,settings.shoulder);
    this.desired.subVectors(this.t,this.e);this.aim(forearm,wrist,this.desired);this.offset(forearm,settings.elbow);
    // In model space the human faces +Z; its presentation group faces the table.
    this.desired.set(-sign*.15,.35,1).normalize();this.aim(wrist,this.rig.bones[chain[3]],this.desired);this.offset(wrist,settings.wrist,tilt);
  }
}
