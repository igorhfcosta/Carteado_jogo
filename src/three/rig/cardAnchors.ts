import { Matrix4, Quaternion, Vector3, type Bone, type Object3D } from 'three';
import { rotationOffset, type Degrees, type RigData, type RigPose } from './rigProfile.ts';

export type CardAnchorName='leftHandCardAnchor'|'rightHandCardAnchor';
export interface CardFanSettings {
  cardScale:number; width:number; spacing:number; angle:number; tilt:number;
  /** Horizontal distance from the held edge to the fan centre, in avatar units. */
  gripX:number;
}
export interface HandCardAnchor {
  bone:string;
  /** Verified landmarks on the palm; not guessed from names of other assets. */
  palmBones?:readonly [string,string];
  referencePose:RigPose;
  /** Correction in native wrist coordinates relative to the palm landmarks. */
  position:Degrees;
  rotation:Degrees;
  scale?:number;
  fan:CardFanSettings;
}
export interface CharacterCardAnchors {
  active:CardAnchorName;
  anchors:Partial<Record<CardAnchorName,HandCardAnchor>>;
}

/** Keep the held card's lower edge at the socket even as the hand count shrinks. */
export function cardFanLayout(count:number,fan:CardFanSettings) {
  const visibleCount=Math.min(7,Math.max(0,count));
  const spread=visibleCount<=1?0:Math.min(fan.spacing,fan.width/(visibleCount-1));
  const span=Math.max(0,visibleCount-1)*spread;
  return {visibleCount,spread,gripX:Math.sign(fan.gripX)*Math.min(Math.abs(fan.gripX),span/2),width:span+fan.cardScale*.79};
}

export function cardFanTransform(index:number,count:number,fan:CardFanSettings) {
  const layout=cardFanLayout(count,fan),offset=index-(layout.visibleCount-1)/2;
  const angle=-offset*fan.angle,halfHeight=fan.cardScale*.6;
  // Rotate around the held lower edge, not around the card centre.
  return {position:[offset*layout.spread+layout.gripX-Math.sin(angle)*halfHeight,
    Math.cos(angle)*halfHeight,(fan.gripX<0?layout.visibleCount-1-index:index)*.003] as Degrees,
    rotation:[0,0,angle] as Degrees};
}

/** Resolve a true local socket, leaving the imported skeleton untouched. */
export function resolveCardAnchor(rig:RigData,config:HandCardAnchor):{
  bone:Bone;position:Vector3;quaternion:Quaternion;
}|null {
  if(!rig.validProfile)return null;
  const bone=rig.bones.find(b=>b.name===config.bone);
  const landmarks=config.palmBones?.map(name=>rig.bones.find(b=>b.name===name))??[bone,bone];
  if(!bone||landmarks.some(b=>!b))return null;
  // Require the landmarks to belong to this hand, including rigs with extra pivots.
  if(landmarks.some(b=>{let node:Object3D|null=b!;while(node&&node!==bone)node=node.parent;return node!==bone;}))return null;
  rig.scene.updateWorldMatrix(true,true);
  const inverse=new Matrix4().copy(bone.matrixWorld).invert();
  const position=new Vector3();
  landmarks.forEach(b=>position.add(b!.getWorldPosition(new Vector3()).applyMatrix4(inverse)));
  position.multiplyScalar(.5).add(new Vector3(...config.position));
  const chain:Object3D[]=[];
  for(let node:Object3D|null=bone;node&&node!==rig.scene;node=node.parent)chain.push(node);
  const quaternion=new Quaternion();
  for(const node of chain.reverse()){
    const i=rig.bones.findIndex(b=>b===node);
    quaternion.multiply(i<0?node.quaternion:rig.poses[config.referencePose][i]);
  }
  quaternion.invert().multiply(rotationOffset(config.rotation));
  return {bone,position,quaternion};
}
