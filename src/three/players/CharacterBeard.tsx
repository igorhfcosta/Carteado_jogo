import { BufferGeometry, Float32BufferAttribute } from "three";
import { characterMaterial } from "./characterMaterials";

// A continuous jaw wrap. The high center forms the moustache; a shallow recess
// below it leaves the mouth readable without detached balls or strips.
const positions: number[] = [], indices: number[] = [];
for (let row = 0; row <= 8; row++) for (let column = 0; column <= 32; column++) {
  const a = -Math.PI / 2 + column / 32 * Math.PI, t = row / 8;
  const center = Math.cos(a);
  const top = -0.035 - 0.12 * center;
  const bottom = -0.27 - 0.09 * center;
  const y = top + (bottom - top) * t;
  const sections = [[-0.37,0.05,0.065,0.025],[-0.34,0.14,0.15,0.035],[-0.27,0.24,0.23,0.025],[-0.13,0.305,0.278,0],[0.04,0.327,0.29,0]];
  const index = Math.max(0, sections.findIndex((_, i) => i < sections.length - 1 && y <= sections[i+1][0]));
  const lo = sections[index], hi = sections[index+1];
  const f = (y - lo[0]) / (hi[0] - lo[0]);
  const width = lo[1] + (hi[1] - lo[1]) * f + 0.009;
  const depth = lo[2] + (hi[2] - lo[2]) * f + 0.011;
  const z = lo[3] + (hi[3] - lo[3]) * f;
  positions.push(Math.sin(a) * width, y, Math.cos(a) * depth + z);
}
for (let row = 0; row < 8; row++) for (let column = 0; column < 32; column++) {
  if (row >= 1 && row <= 3 && column >= 13 && column <= 18) continue;
  const a = row * 33 + column, b = a + 33;
  indices.push(a, b, a + 1, b, b + 1, a + 1);
}
const beard = new BufferGeometry();
beard.setAttribute("position", new Float32BufferAttribute(positions, 3)); beard.setIndex(indices); beard.computeVertexNormals();
export function CharacterBeard({ color }: { color: string }) {
  return <mesh name="Beard" geometry={beard} material={characterMaterial(color)} dispose={null} castShadow />;
}
