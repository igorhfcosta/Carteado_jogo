import { RoundedBox } from "@react-three/drei";
export { ReferenceAvatar as PlayerAvatar } from "./ReferenceAvatar";
export type { AvatarAnimationState, PlayerAvatarProps } from "./ReferenceAvatar";

export function PlayerChair() {
  return (
    <group name="player-chair">
      <RoundedBox args={[1.42, 1.68, 0.25]} radius={0.16} smoothness={2} position={[0, 0.26, -0.41]} castShadow>
        <meshStandardMaterial color="#292335" roughness={0.73} />
      </RoundedBox>
      <RoundedBox args={[1.23, 1.42, 0.12]} radius={0.13} smoothness={2} position={[0, 0.27, -0.252]}>
        <meshStandardMaterial color="#363041" roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[1.32, 0.21, 0.91]} radius={0.09} smoothness={2} position={[0, -0.52, -0.015]} castShadow>
        <meshStandardMaterial color="#292335" roughness={0.79} />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <RoundedBox key={side} args={[0.17, 0.13, 0.77]} radius={0.06} smoothness={2}
          position={[side * 0.74, -0.05, 0.015]}>
          <meshStandardMaterial color="#211b2a" roughness={0.68} />
        </RoundedBox>
      ))}
      <mesh position={[0, -1.03, -0.16]}>
        <cylinderGeometry args={[0.105, 0.105, 0.85, 12]} />
        <meshStandardMaterial color="#3a303d" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, -1.49, -0.16]}>
        <cylinderGeometry args={[0.57, 0.62, 0.11, 24]} />
        <meshStandardMaterial color="#2c2430" roughness={0.5} metalness={0.3} />
      </mesh>
    </group>
  );
}
