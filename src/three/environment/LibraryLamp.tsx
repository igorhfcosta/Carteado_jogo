import type { ScenePosition } from "../utils/playerPositions";

/** Decorative emissive shades share room lights; no light per lamp. */
export function LibraryLamp({ position }: { position: ScenePosition }) {
  return <group position={position} name="library-lamp">
    <mesh position={[0, 0, -0.12]}><boxGeometry args={[0.15, 0.75, 0.09]} /><meshStandardMaterial color="#8a7050" metalness={0.65} roughness={0.42} /></mesh>
    <mesh position={[0, 0.23, 0.08]}><cylinderGeometry args={[0.19, 0.34, 0.48, 20, 1, true]} /><meshStandardMaterial color="#e5c08d" roughness={0.86} side={2} emissive="#c88943" emissiveIntensity={0.48} /></mesh>
    <mesh position={[0, 0.2, 0.08]}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial color="#ffe1a7" /></mesh>
  </group>;
}
