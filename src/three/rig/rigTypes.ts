import type { BoneInfo, Degrees, RigPose } from './rigProfile';
import type { CharacterDefinition } from '../players/characterRegistry';
import type { CardAnchorName, HandCardAnchor } from './cardAnchors';

export interface RigControls {
  animationPaused?:boolean;
  pose: RigPose; selected: number; bonesVisible: boolean; wiggle: boolean;
  offsets: Record<number, Degrees>; scale: number; yaw: number; height: number;
  anchors:Partial<Record<CardAnchorName,HandCardAnchor>>;
  activeAnchor:CardAnchorName;selectedAnchor:CardAnchorName;anchorsVisible:boolean;
}
export interface RigMeta { info: BoneInfo[]; validProfile: boolean; vertices: number; clips: number }
export const defaultRigControls = (character:CharacterDefinition): RigControls => ({
  pose:character.poses.initial, selected:0, bonesVisible:false, wiggle:false, offsets:{},
  scale:character.placement.scale, yaw:0, height:0,
  anchors:structuredClone(character.cards?.anchors??{}),
  activeAnchor:character.cards?.active??'rightHandCardAnchor',selectedAnchor:character.cards?.active??'rightHandCardAnchor',anchorsVisible:false,
});
