import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, ExtrudeGeometry, MeshStandardMaterial, Quaternion, Shape, Vector3, type BufferGeometry, type Group } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// One continuous outline, beveled into a low-cost solid. No capsule fingers,
// separate phalanges or overlapping palm spheres are used in this rest model.
const outline = new Shape();
outline.moveTo(-0.16,-1.2);
outline.lineTo(0.19,-1.2);
outline.bezierCurveTo(0.17,-0.65,0.26,-0.28,0.28,-0.05);
outline.lineTo(0.27,0.19);
outline.quadraticCurveTo(0.25,0.29,0.19,0.25);
outline.lineTo(0.17,0.06);
outline.lineTo(0.15,0.36);
outline.quadraticCurveTo(0.13,0.45,0.065,0.40);
outline.lineTo(0.025,0.14);
outline.lineTo(0,0.40);
outline.quadraticCurveTo(-0.025,0.48,-0.095,0.41);
outline.lineTo(-0.12,0.10);
outline.lineTo(-0.145,0.30);
outline.quadraticCurveTo(-0.18,0.38,-0.225,0.30);
outline.lineTo(-0.25,-0.01);
outline.bezierCurveTo(-0.29,-0.12,-0.32,-0.08,-0.35,0.02);
outline.quadraticCurveTo(-0.41,0.10,-0.45,0.03);
outline.bezierCurveTo(-0.52,-0.07,-0.40,-0.29,-0.29,-0.36);
outline.bezierCurveTo(-0.19,-0.48,-0.18,-0.75,-0.16,-1.2);
outline.closePath();
let geometry: BufferGeometry = new ExtrudeGeometry(outline, {depth:0.09,bevelEnabled:true,bevelThickness:0.045,bevelSize:0.025,bevelSegments:3,curveSegments:5,steps:1});
geometry.translate(0,0,-0.045);
// Give the continuous palm volume and curl the grouped fingertips gently inward.
// This avoids a flat cutout without introducing separate finger components.
const vertices = geometry.getAttribute("position");
for (let i=0;i<vertices.count;i++) {
  const x=vertices.getX(i), y=vertices.getY(i), z=vertices.getZ(i);
  const palm=Math.max(0,1-Math.pow((x+0.015)/0.34,2))*Math.max(0,1-Math.pow((y+0.17)/0.44,2));
  const curl=Math.max(0,y)/0.46;
  vertices.setXYZ(i,x,y>0?y*0.78:y,z+(z>0?0.10:-0.04)*palm+0.20*curl*curl);
}
geometry.deleteAttribute("normal");
geometry.deleteAttribute("uv");
const continuousGeometry=mergeVertices(geometry);
geometry.dispose();
geometry=continuousGeometry;
geometry.computeVertexNormals();
const skin = new MeshStandardMaterial({color:"#b2947e",roughness:0.96,metalness:0});

/** Static restLeft/restRight poses, aligned to the existing camera without moving it. */
export function RestHands({ animateRight, children }: {
  animateRight?: (hand: Group, delta: number) => void;
  children?: ReactNode;
} = {}) {
  const left = useRef<Group>(null), right = useRef<Group>(null);
  const point = useRef(new Vector3());
  const poses = useRef([
    new Quaternion().setFromEuler(new Euler(-0.48,0.62,-0.22)),
    new Quaternion().setFromEuler(new Euler(-0.55,-0.66,0.26)),
  ]);
  useFrame(({camera,size}, delta) => {
    const portrait = size.width < size.height;
    const halfWidth = portrait ? 0.69 : 0.53;
    const anchorY = portrait ? -0.32 : -0.87;
    // Constant screen height across viewports, with less exposure on narrow screens.
    const scale = portrait ? 0.49 : 0.57;
    [left,right].forEach((ref,index) => {
      if (!ref.current) return;
      point.current.set((index===0?-1:1)*halfWidth,anchorY,0.5).unproject(camera);
      point.current.sub(camera.position).normalize().multiplyScalar(6).add(camera.position);
      ref.current.position.copy(point.current);
      ref.current.quaternion.copy(camera.quaternion).multiply(poses.current[index]);
      ref.current.scale.setScalar(scale);
    });
    if (right.current) animateRight?.(right.current, delta);
  }, -1);
  return <group name="first-person-rest-hands">
    <group ref={left} name="restLeft"><mesh geometry={geometry} material={skin} scale={[-1,1,1]} receiveShadow dispose={null}/></group>
    <group ref={right} name="first-person-right"><mesh geometry={geometry} material={skin} receiveShadow dispose={null}/>{children}</group>
  </group>;
}
