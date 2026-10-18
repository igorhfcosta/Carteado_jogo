import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { CylinderGeometry, Vector3, type Group, type Mesh } from "three";
import { characterMaterial } from "../players/characterMaterials";

const geometry = new CylinderGeometry(0.85, 1, 1, 10);
const axis = new Vector3(0, 1, 0);
/** A short visible forearm with its sleeve continuing beyond the camera edge.
 * Visual segment only: no shoulder, IK solver, joints or physics. */
export function Forearm({ hand, side, lowQuality }: { hand: RefObject<Group | null>; side: -1 | 1; lowQuality: boolean }) {
  const skin = useRef<Mesh>(null), sleeve = useRef<Mesh>(null);
  const vectors = useRef({ wrist: new Vector3(), lower: new Vector3(), cuff: new Vector3(), direction: new Vector3(), ray: new Vector3() });
  useFrame(({camera}) => {
    if (!hand.current || !skin.current || !sleeve.current) return;
    const v = vectors.current;
    v.wrist.set(0, 0, 0.40).applyQuaternion(hand.current.quaternion).add(hand.current.position);
    v.ray.set(side * 0.5, -1.18, 0.5).unproject(camera).sub(camera.position).normalize();
    v.lower.copy(camera.position).addScaledVector(v.ray, (0.30 - camera.position.y) / v.ray.y);
    v.direction.subVectors(v.lower, v.wrist).normalize();
    v.cuff.copy(v.wrist).addScaledVector(v.direction, 0.88);
    const fit = (mesh: Mesh, a: Vector3, b: Vector3, radius: number) => {
      mesh.position.copy(a).lerp(b, 0.5);
      v.direction.subVectors(a,b);
      mesh.scale.set(radius, v.direction.length() + 0.07, radius * 0.78);
      mesh.quaternion.setFromUnitVectors(axis, v.direction.normalize());
    };
    fit(skin.current, v.wrist, v.cuff, 0.255);
    fit(sleeve.current, v.cuff, v.lower, 0.28);
  });
  return <group name={side===1?'right-forearm':'left-forearm'}>
    <mesh ref={skin} castShadow={!lowQuality} receiveShadow>
      <primitive object={geometry} attach="geometry" dispose={null}/><primitive object={characterMaterial('#aa704d')} attach="material" dispose={null}/>
    </mesh>
    <mesh ref={sleeve} castShadow={!lowQuality} receiveShadow>
      <primitive object={geometry} attach="geometry" dispose={null}/><primitive object={characterMaterial('#54276e')} attach="material" dispose={null}/>
    </mesh>
  </group>;
}
