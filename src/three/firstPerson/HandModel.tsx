import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { SphereGeometry, type Group } from "three";
import { characterMaterial } from "../players/characterMaterials";

const geometry = new SphereGeometry(1, 10, 8);
function Part({ position, scale, color, shadows }: { position: [number, number, number]; scale: [number, number, number]; color: string; shadows: boolean }) {
  return <mesh position={position} scale={scale} castShadow={shadows} receiveShadow>
    <primitive object={geometry} attach="geometry" dispose={null}/>
    <primitive object={characterMaterial(color)} attach="material" dispose={null}/>
  </mesh>;
}
/** Palm faces +Y; fingers point -Z. Four paired phalanges and an opposed thumb. */
export function HandModel({ side, curl, lowQuality = false }: { side: "left" | "right"; curl: RefObject<number>; lowQuality?: boolean }) {
  const fingers = useRef<Group>(null);
  const thumb = useRef<Group>(null);
  useFrame(() => {
    fingers.current?.children.forEach(finger => {
      finger.rotation.x = curl.current * 1.0;
      if (finger.children[1]) finger.children[1].rotation.x = curl.current * 0.8;
    });
    if (thumb.current) { thumb.current.rotation.z = -0.35 - curl.current * 0.65; thumb.current.rotation.y = -curl.current * 0.45; }
  });
  const skin = "#aa704d", shadow = !lowQuality;
  return <group scale={[side === "left" ? -1 : 1, 1, 1]} name={`${side}-hand-model`}>
    <Part position={[0, -0.01, 0.35]} scale={[0.25, 0.16, 0.28]} color={skin} shadows={shadow}/>
    <Part position={[0, 0, 0.08]} scale={[0.50, 0.14, 0.41]} color={skin} shadows={shadow}/>
    <group ref={fingers}>
      {[-0.34, -0.115, 0.115, 0.34].map((x, index) => <group key={x} position={[x, 0, -0.24]}>
        <Part position={[0, 0, -0.16]} scale={[0.105, 0.105, index === 3 ? 0.17 : 0.21]} color={skin} shadows={shadow}/>
        <group position={[0, 0, index === 3 ? -0.28 : -0.35]}>
          <Part position={[0, 0, -0.12]} scale={[0.098, 0.10, 0.17]} color={skin} shadows={shadow}/>
        </group>
      </group>)}
    </group>
    <group ref={thumb} position={[-0.43, 0, 0.14]}>
      <Part position={[-0.08, 0.02, -0.09]} scale={[0.13, 0.13, 0.24]} color={skin} shadows={shadow}/>
    </group>
  </group>;
}
