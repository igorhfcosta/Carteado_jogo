import { useMemo } from "react";
import { Shape, SphereGeometry } from "three";
import type { PlayerState } from "../../game/state/types";
import type { ScenePosition } from "../utils/playerPositions";
import { CharacterArm } from "./CharacterArm";
import { faceGeometry, torsoGeometry } from "./characterGeometry";
import { CharacterBeard } from "./CharacterBeard";
import { CharacterHair } from "./CharacterHair";
import { getCharacterIdentity, type CharacterIdentity } from "./characterIdentity";
import { OpponentHand } from "./OpponentHand";
import { useCharacterAnimator } from "./CharacterAnimator";
import { characterMaterial } from "./characterMaterials";
import type { AvatarAnimationState, CharacterSnapshot } from "./characterAnimations";
export type { AvatarAnimationState } from "./characterAnimations";

export interface PlayerAvatarProps { player: PlayerState; position?: ScenePosition; visualIndex?: number; animationState?: AvatarAnimationState; snapshot?: CharacterSnapshot; lowQuality?: boolean; showCards?: boolean; staticPose?: boolean }

// Shared by all rounded body parts; survives individual avatar mounts.
const bodyGeometry = new SphereGeometry(1, 12, 10);

function Form({ position = [0, 0, 0], scale, color, rotation = [0, 0, 0] }: {
  position?: ScenePosition; scale: ScenePosition; color: string; rotation?: ScenePosition;
}) {
  return <mesh position={position} scale={scale} rotation={rotation} castShadow receiveShadow>
    <primitive object={bodyGeometry} attach="geometry" dispose={null} /><primitive object={characterMaterial(color)} attach="material" dispose={null} />
  </mesh>;
}

function Emblem({ identity, scale = 1 }: { identity: CharacterIdentity; scale?: number }) {
  const shape = useMemo(() => {
    const s = new Shape();
    if (identity.symbol === "diamond") {
      s.moveTo(0, 0.12); s.lineTo(0.085, 0); s.lineTo(0, -0.12); s.lineTo(-0.085, 0); s.closePath();
      const hole = new Shape(); hole.moveTo(0, 0.07); hole.lineTo(-0.045, 0); hole.lineTo(0, -0.07); hole.lineTo(0.045, 0); hole.closePath(); s.holes.push(hole);
    } else {
      const sign = identity.symbol === "spade" ? -1 : 1;
      s.moveTo(0, -0.09 * sign);
      s.bezierCurveTo(-0.19, 0.025 * sign, -0.07, 0.16 * sign, 0, 0.065 * sign);
      s.bezierCurveTo(0.07, 0.16 * sign, 0.19, 0.025 * sign, 0, -0.09 * sign);
      s.closePath();
    }
    return s;
  }, [identity]);
  return <group scale={scale}>
    <mesh><shapeGeometry args={[shape, 8]} /><meshStandardMaterial color={identity.accent} roughness={0.9} /></mesh>
    {identity.symbol === "spade" && <mesh position={[0, -0.085, 0]}><circleGeometry args={[0.046, 3]} /><meshStandardMaterial color={identity.accent} /></mesh>}
  </group>;
}

export function ReferenceAvatar({ player, position = [0, 0, 0], visualIndex = 1, animationState = "idle", snapshot, lowQuality = false, showCards = false, staticPose = false }: PlayerAvatarProps) {
  const identity = getCharacterIdentity(visualIndex);
  const { root, body, head, arms, eyes, mouth, leftArm, rightArm } = useCharacterAnimator(visualIndex, animationState, snapshot, lowQuality, staticPose);
  return <group ref={root} position={position} name={`avatar-${player.id}`} userData={{ characterIdentity: identity.id }}>
    {/* Seated legs and footwear remain coherent when seen from the sides/back. */}
    {[-1, 1].map(side => <group key={`leg-${side}`}>
      <Form position={[side * 0.24, -0.43, 0.27]} scale={[0.24, 0.22, 0.52]} color="#282730" />
      <Form position={[side * 0.25, -0.96, 0.62]} scale={[0.19, 0.47, 0.20]} color="#282730" />
      <Form position={[side * 0.25, -1.43, 0.78]} scale={[0.22, 0.12, 0.35]} color="#e3dce9" />
      <Form position={[side * 0.25, -1.51, 0.78]} scale={[0.23, 0.045, 0.36]} color={identity.shirt} />
      <Form position={[side * 0.25, -1.41, 0.62]} scale={[0.22, 0.09, 0.13]} color={identity.shirt} />
      <group position={[side * 0.25, -1.40, 1.10]}><Emblem identity={identity} scale={0.4} /></group>
      <Form position={[side * 0.43, -0.43, 0.36]} scale={[0.035, 0.15, 0.18]} color="#35333c" />
      {!lowQuality && [0, 1, 2].map(lace => <Form key={lace} position={[side * 0.25, -1.33, 0.79 + lace * 0.07]} scale={[0.115, 0.014, 0.018]} color="#f1e8ff" />)}
    </group>)}
    <group ref={body}>
      <mesh name="Torso" geometry={torsoGeometry} material={characterMaterial(identity.shirt)} dispose={null} castShadow receiveShadow />
      <Form position={[0, 0.79, 0.03]} scale={[0.145, 0.22, 0.14]} color={identity.skin} />
      <mesh position={[0, 0.705, 0.03]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.15, 0.024, 6, 20]} /><meshStandardMaterial color={identity.shirt} /></mesh>
      <group position={[0.20, 0.48, 0.285]}><Emblem identity={identity} scale={0.85} /></group>
      <group ref={head} position={[0, 1.20, 0.045]}>
        <mesh name="Face" geometry={faceGeometry} material={characterMaterial(identity.skin)} dispose={null} castShadow receiveShadow />
        <CharacterHair identity={identity} lowQuality={lowQuality} />
        {[-1, 1].map(side => <group key={`ear-${side}`}>
          <Form position={[side * 0.34, -0.035, -0.012]} scale={[0.073, 0.105, 0.065]} color={identity.skin} />
          <Form position={[side * 0.356, -0.035, 0.032]} scale={[0.033, 0.056, 0.019]} color="#754332" />
          {identity.glasses && <mesh position={[side * 0.355, -0.135, 0.018]}><torusGeometry args={[0.054, 0.009, 5, 16]} /><meshStandardMaterial color="#d5a753" metalness={0.5} roughness={0.4} /></mesh>}
          <Form position={[side * 0.139, 0.143, 0.265]} scale={[0.105, 0.029, 0.024]} rotation={[0, 0, side * -0.1]} color={identity.hair} />
        </group>)}
        <group ref={eyes} position={[0, 0.025, 0]}>
          {[-1, 1].map(side => <group key={`eye-${side}`} position={[side * 0.137, 0, 0.274]}>
            <Form scale={[0.073, 0.062, 0.028]} color="#f1e8df" />
            <Form position={[0, -0.003, 0.031]} scale={[0.036, 0.047, 0.014]} color="#693e26" />
            <Form position={[0, -0.002, 0.043]} scale={[0.022, 0.034, 0.007]} color="#181218" />
            <Form position={[-0.013, 0.024, 0.050]} scale={[0.012, 0.015, 0.006]} color="#ffffff" />
          </group>)}
        </group>
        {identity.glasses && <group>
          {[-1, 1].map(side => <group key={`glasses-${side}`}>
            <mesh position={[side * 0.14, 0.028, 0.329]} scale={[1.13, 1, 1]}><torusGeometry args={[0.105, 0.012, 6, 20]} /><meshStandardMaterial color="#251b29" roughness={0.5} /></mesh>
            <mesh position={[side * 0.26, 0.038, 0.16]} rotation={[0, side * -0.4, 0]}><boxGeometry args={[0.015, 0.018, 0.32]} /><meshStandardMaterial color="#251b29" /></mesh>
          </group>)}
          <Form position={[0, 0.04, 0.331]} scale={[0.04, 0.012, 0.013]} color="#251b29" />
        </group>}
        <Form position={[0, -0.09, 0.298]} scale={[0.07, 0.059, 0.073]} color={identity.skin} />
        {identity.beard && <CharacterBeard color={identity.hair} />}
        <group ref={mouth} position={[0, -0.207, 0.287]}>
          <Form scale={[0.087, 0.016, 0.013]} color="#4b2427" />
          <Form position={[0, 0.012, 0.016]} scale={[0.064, 0.007, 0.007]} color="#f1dfcf" />
        </group>
      </group>
      <group ref={arms} position={[0, 0.22, 0.05]}>
        {showCards && <OpponentHand count={player.hand.length} position={[0, 0.245, 0.70]} />}
        <CharacterArm side={-1} identity={identity} pivot={leftArm} cardCount={showCards ? player.hand.length : 0} />
        <CharacterArm side={1} identity={identity} pivot={rightArm} cardCount={showCards ? player.hand.length : 0} />
      </group>
    </group>
  </group>;
}
