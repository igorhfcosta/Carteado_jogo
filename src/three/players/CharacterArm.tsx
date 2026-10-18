import { Vector3, type Group } from "three";
import type { RefObject } from "react";
import { limb } from "./characterGeometry";
import { characterMaterial } from "./characterMaterials";
import type { CharacterIdentity } from "./characterIdentity";

const upper = limb(new Vector3(0, 0.07, -0.035), new Vector3(0.055, -0.38, 0.15), [0, 0.145, 0.16, 0.15, 0.135, 0.115, 0.09]);
const grips = [0.25, 0.09, 0.135, 0.18, 0.225, 0.25, 0.25, 0.25];
const lowers = grips.map(x => limb(new Vector3(0, -0.055, -0.055), new Vector3(x - 0.48, 0.13, 0.53), [0, 0.105, 0.115, 0.11, 0.094, 0.077, 0.066, 0.045]));

export function CharacterArm({ side, identity, pivot, cardCount }: { side: number; identity: CharacterIdentity; pivot: RefObject<Group | null>; cardCount: number }) {
  const count = Math.min(7, Math.max(0, cardCount));
  return <group ref={pivot} position={[side * 0.40, 0.33, -0.025]} name={side < 0 ? "LeftShoulder" : "RightShoulder"}>
    <group scale={[side, 1, 1]}><group name="UpperArm">
      <mesh geometry={upper} material={characterMaterial(identity.shirt)} dispose={null} castShadow receiveShadow />
      <group name="Elbow" position={[0.055, -0.35, 0.15]}><group name="Forearm">
        <mesh scale={[0.105, 0.105, 0.105]} material={characterMaterial(identity.skin)} castShadow><sphereGeometry args={[1, 16, 12]} /></mesh>
        <mesh geometry={lowers[count]} material={characterMaterial(identity.skin)} dispose={null} castShadow receiveShadow />
        <group name={side < 0 ? "LeftHandAnchor" : "RightHandAnchor"} position={[grips[count] - 0.455, 0.11, 0.485]}>
          <group name="Hand" rotation={[0.05, -0.18, -0.16]}>
            <mesh scale={[0.083, 0.06, 0.105]} material={characterMaterial(identity.skin)} castShadow><sphereGeometry args={[1, 16, 12]} /></mesh>
            <mesh position={[-0.007, 0.019, 0.063]} scale={[0.078, 0.064, 0.041]} material={characterMaterial(identity.skin)} castShadow><sphereGeometry args={[1, 16, 10]} /></mesh>
            <mesh position={[-0.064, 0.064, 0.018]} rotation={[0.1, 0, -0.5]} scale={[0.033, 0.062, 0.033]} material={characterMaterial(identity.skin)} castShadow><sphereGeometry args={[1, 12, 10]} /></mesh>
          </group>
        </group>
      </group></group>
    </group></group>
  </group>;
}
