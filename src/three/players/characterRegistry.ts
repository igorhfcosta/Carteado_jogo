import type { RigMotionProfile } from '../rig/rigMotion';
import { Vector3, type Object3D } from 'three';
import type { PlayerSeat, PlayerState } from '../../game/state/types';
import { prepareRig, rotationOffset, type Degrees, type RigData, type RigPose, type RigReference } from '../rig/rigProfile.ts';
import type { CharacterCardAnchors } from '../rig/cardAnchors';
import { sceneProportions } from '../sceneProportions.ts';

export type CharacterVector = [number, number, number];
export interface CharacterDefinition {
  id: string;
  name: string;
  modelPath: string;
  placement: {
    scale: number; offset: CharacterVector; rotation: Degrees;
    seatedHip: CharacterVector; standingY: number;
  };
  // Each asset supplies its own adapter: no shared bone names/hierarchy assumed.
  rigProfile: {id:string; prepare:(scene:Object3D)=>RigData};
  poses: {initial:RigPose; available:readonly RigPose[]};
  cards?: CharacterCardAnchors;
  motion?: RigMotionProfile;
}

export const DEFAULT_CHARACTER_ID = 'unirig-original';
const legacyRegistry: Readonly<Record<string,CharacterDefinition>> = {
  [DEFAULT_CHARACTER_ID]: {
    id:DEFAULT_CHARACTER_ID, name:'Personagem UniRig',
    modelPath:'models/characters/meu-personagem.glb',
    placement:{scale:3.7,offset:[0,0,0],rotation:[0,0,0],seatedHip:sceneProportions.seatedHip,standingY:-1.5},
    rigProfile:{id:'unirig-34',prepare:prepareRig},
    motion:{chest:'bone_2',neck:'bone_4',head:'bone_5',shoulders:['bone_6','bone_16'],leftArm:['bone_7','bone_8','bone_9'],rightArm:['bone_17','bone_18','bone_19'],breathDegrees:.18,headDegrees:7,reachDegrees:6},
    poses:{initial:'table',available:['rest','seated','table','raise','reach','grip']},
    cards:{active:'leftHandCardAnchor',anchors:{
      leftHandCardAnchor:{bone:'bone_9',palmBones:['bone_10','bone_13'],referencePose:'table',position:[.003,.049,-.040],rotation:[0,0,0],scale:.91,
        fan:{cardScale:.31,width:.36,spacing:.075,angle:.075,tilt:-12,gripX:-.18}},
      rightHandCardAnchor:{bone:'bone_19',palmBones:['bone_20','bone_23'],referencePose:'table',position:[0,0,0],rotation:[0,0,0],scale:1,
        fan:{cardScale:.31,width:.36,spacing:.075,angle:.075,tilt:-12,gripX:.18}},
    }},
  },
};

/** Verified against each supplied GLB, retaining the proven UniRig seated pose and sockets. */
function seatedCharacter(id: string, name: string, reference: RigReference): CharacterDefinition {
  const original = legacyRegistry[DEFAULT_CHARACTER_ID];
  return {
    ...original, id, name, modelPath: `models/characters/${id}_final_rigged.glb`,
    placement: { ...original.placement, offset: [...original.placement.offset] },
    rigProfile: { id: `${id}-unirig-34`, prepare: scene => prepareRig(scene, reference) },
    cards: structuredClone(original.cards),
  };
}

export const characterRegistry: Readonly<Record<string,CharacterDefinition>> = {
  ...legacyRegistry,
  ana: seatedCharacter('ana', 'Ana', {
    hip: [.001953125, .509765625, .029296875], head: [.001953122, .802734412, .009765676], vertices: 161101,
  }),
  igor: seatedCharacter('igor', 'Igor', {
    hip: [.001953125, .470703125, -.005859374], head: [.001953110, .767577945, -.029296832], vertices: 122888,
  }),
  rogerio: seatedCharacter('rogerio', 'Rogério', {
    hip: [.001953125, .466796875, -.005859374], head: [.001953100, .755859380, -.025390622], vertices: 121330,
  }),
};

/** Screen-relative placement, independent of player IDs and authoritative seat labels. */
export function getTableCharacterId(position: CharacterVector): 'ana' | 'igor' | 'rogerio' {
  return position[0] < -3 ? 'ana' : position[0] > 3 ? 'rogerio' : 'igor';
}

/** Presentation assignments only. Seat keys are authoritative player.seat, not screen order. */
export const characterAssignments: {
  players:Readonly<Record<string,string>>;
  seats:Readonly<Partial<Record<PlayerSeat,string>>>;
} = {players:{},seats:{}};

/** Align the hip after the asset's own rotation; rigs need not share an origin. */
export function getCharacterPosition(character:CharacterDefinition,hip:Vector3,
  options:{scale:number;yaw:number;height:number;seated:boolean}) {
  const {placement}=character;
  const rotation=placement.rotation.map((n,i)=>n+(i===1?options.yaw:0)) as Degrees;
  const rotatedHip=hip.clone().multiplyScalar(options.scale).applyQuaternion(rotationOffset(rotation));
  return new Vector3(placement.seatedHip[0]-rotatedHip.x,
    options.seated?placement.seatedHip[1]-rotatedHip.y:placement.standingY,
    placement.seatedHip[2]-rotatedHip.z).add(new Vector3(...placement.offset)).add(new Vector3(0,options.height,0));
}

export function resolveCharacter(
  player:Pick<PlayerState,'id'|'seat'|'characterId'>,
  override?:string,
  registry:Readonly<Record<string,CharacterDefinition>>=characterRegistry,
  assignments=characterAssignments,
): CharacterDefinition {
  const id=override??player.characterId??assignments.players[player.id]??assignments.seats[player.seat]??DEFAULT_CHARACTER_ID;
  const match=Object.hasOwn(registry,id)?registry[id]:undefined;
  const fallback=Object.hasOwn(registry,DEFAULT_CHARACTER_ID)?registry[DEFAULT_CHARACTER_ID]:undefined;
  return match??fallback??characterRegistry[DEFAULT_CHARACTER_ID];
}
