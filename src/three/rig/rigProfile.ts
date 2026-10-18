import { Bone, Euler, Matrix4, Quaternion, SkinnedMesh, Vector3, type Object3D } from 'three';

export type RigPose = 'rest' | 'seated' | 'table' | 'raise' | 'reach' | 'grip';
export type Degrees = [number, number, number];
export interface BoneInfo {
  name: string; anatomy: string; parent: string; children: string[];
  position: number[]; influencedVertices: number;
}
export interface RigData {
  scene: Object3D; bones: Bone[]; meshes: SkinnedMesh[]; info: BoneInfo[];
  rest: Quaternion[]; poses: Record<RigPose, Quaternion[]>; validProfile: boolean;
  hip: Vector3;
}

export interface RigReference {
  hip: [number, number, number];
  head: [number, number, number];
  vertices?: number;
}
const originalReference: RigReference = {
  hip: [.00194931, .46978378, .02144242], head: [.00194931, .734675, .00194931],
};

// Verified against this asset's hierarchy, rest coordinates and skin weights.
// X+ is anatomical left for the supplied model, whose feet/face point toward +Z.
export const anatomy = [
  'Quadril / raiz', 'Tronco inferior', 'Tronco médio', 'Tórax / base dos ombros',
  'Pescoço / base da cabeça', 'Cabeça',
  'Ombro/clavícula esquerda (X+)', 'Braço esquerdo', 'Cotovelo/antebraço esquerdo', 'Punho/mão esquerda',
  'Digital esquerda A · proximal', 'Digital esquerda A · intermediária', 'Digital esquerda A · distal',
  'Digital esquerda B · proximal', 'Digital esquerda B · intermediária', 'Digital esquerda B · distal',
  'Ombro/clavícula direita (X−)', 'Braço direito', 'Cotovelo/antebraço direito', 'Punho/mão direita',
  'Digital direita A · proximal', 'Digital direita A · intermediária', 'Digital direita A · distal',
  'Digital direita B · proximal', 'Digital direita B · intermediária', 'Digital direita B · distal',
  'Quadril/coxa esquerda', 'Joelho/canela esquerda', 'Tornozelo/pé esquerdo', 'Extremidade do pé esquerdo',
  'Quadril/coxa direita', 'Joelho/canela direita', 'Tornozelo/pé direito', 'Extremidade do pé direito',
];
const parentIndices = [-1,0,1,2,3,4,3,6,7,8,9,10,11,9,13,14,3,16,17,18,19,20,21,19,23,24,0,26,27,28,0,30,31,32];
const degreesToRadians = Math.PI / 180;
export function rotationOffset(value: Degrees) {
  return new Quaternion().setFromEuler(new Euler(...value.map(n => n * degreesToRadians) as Degrees, 'XYZ'));
}

/** Isolated clone only. Never changes vertex buffers, weights, materials or bone translations. */
export function prepareRig(scene: Object3D, reference: RigReference = originalReference): RigData {
  scene.updateMatrixWorld(true);
  const bones: Bone[] = [], meshes: SkinnedMesh[] = [];
  scene.traverse(node => { if (node instanceof Bone) bones.push(node); if (node instanceof SkinnedMesh) meshes.push(node); });
  bones.sort((a,b) => Number(a.name.slice(5))-Number(b.name.slice(5)));
  const inverse = new Matrix4().copy(scene.matrixWorld).invert();
  const positions = bones.map(b => b.getWorldPosition(new Vector3()).applyMatrix4(inverse));
  const counts = new Map<Bone, number>();
  for (const mesh of meshes) {
    const joints = mesh.geometry.getAttribute('skinIndex'), weights = mesh.geometry.getAttribute('skinWeight');
    if (!joints || !weights) continue;
    for (let v=0;v<joints.count;v++) for (let k=0;k<4;k++) if (weights.getComponent(v,k)>.2) {
      const bone=mesh.skeleton.bones[joints.getComponent(v,k)];
      counts.set(bone,(counts.get(bone)??0)+1);
    }
  }
  const rest = bones.map(b => b.quaternion.clone());
  // Refuse the anatomical presets if another asset is placed at the same URL.
  const validProfile = bones.length===34 && meshes.length===1 && bones.every((b,i)=>b.name===`bone_${i}` &&
    (i===0 || b.parent===bones[parentIndices[i]])) &&
    positions[0].distanceTo(new Vector3(...reference.hip))<.0001 &&
    positions[5].distanceTo(new Vector3(...reference.head))<.002 &&
    (reference.vertices === undefined || meshes[0].geometry.getAttribute('position').count === reference.vertices);
  const info = bones.map((b,i)=>({name:b.name,anatomy:validProfile?anatomy[i]:'Anatomia não verificada',
    parent:b.parent?.name??'—',children:b.children.filter(n=>n instanceof Bone).map(n=>n.name),
    position:positions[i].toArray(),influencedVertices:counts.get(b)??0}));
  const poses={} as Record<RigPose,Quaternion[]>;
  const snapshot=()=>bones.map(b=>b.quaternion.clone());
  const restore=()=>{bones.forEach((b,i)=>b.quaternion.copy(rest[i]));scene.updateMatrixWorld(true);};
  // Aim the actual child direction in model coordinates, preserving imported twist.
  const aim=(index:number,child:number,direction:Vector3)=>{
    scene.updateMatrixWorld(true);
    const bone=bones[index],parentWorld=bone.parent!.getWorldQuaternion(new Quaternion());
    const current=bones[child].getWorldPosition(new Vector3()).sub(bone.getWorldPosition(new Vector3())).normalize();
    const desired=direction.clone().normalize().transformDirection(scene.matrixWorld);
    const q=new Quaternion().setFromUnitVectors(current,desired).multiply(bone.getWorldQuaternion(new Quaternion()));
    bone.quaternion.copy(parentWorld.invert().multiply(q));
  };
  const offset=(i:number,d:Degrees)=>bones[i].quaternion.multiply(rotationOffset(d));
  for (const pose of ['rest','seated','table','raise','reach','grip'] as const) {
    restore();
    if (validProfile && pose!=='rest') {
      if (pose==='reach') offset(1,[5,0,0]);
      for (const [thigh,knee,ankle,toe,side] of [[26,27,28,29,1],[30,31,32,33,-1]]) {
        aim(thigh,knee,new Vector3(side*.06,-.12,.99));
        aim(knee,ankle,new Vector3(0,-1,.03));
        aim(ankle,toe,positions[toe].clone().sub(positions[ankle]));
      }
      for (const [arm,forearm,wrist,finger,side] of [[7,8,9,13,1],[17,18,19,23,-1]]) {
        const raised=pose==='raise' && side===-1,reaching=(pose==='reach'||pose==='grip')&&side===-1;
        // Moderate elbow bend and a neutral wrist: independent wrist aiming
        // previously counter-rotated the skin across the forearm/wrist junction.
        aim(arm,forearm,new Vector3(side*.24,raised ? .35 : reaching ? -.55 : -.50,
          raised ? .9 : reaching ? .83 : .83));
        aim(forearm,wrist,new Vector3(-side*.08,raised ? .93 : reaching ? .1 : .16,raised ? .35 : .987));
        const gripping=pose==='grip'&&side===-1;
        if(raised||reaching)aim(wrist,finger,new Vector3(side*.08,raised ? .85 : gripping ? .8 : -.12,
          raised ? .52 : gripping ? .6 : .99));
      }
      if (pose==='grip') { offset(20,[12,0,0]);offset(21,[16,0,0]);offset(23,[10,0,0]);offset(24,[14,0,0]); }
    }
    poses[pose]=snapshot();
  }
  restore();
  return {scene,bones,meshes,info,rest,poses,validProfile,hip:positions[0]??new Vector3()};
}
