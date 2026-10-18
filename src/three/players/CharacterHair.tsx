import { BufferGeometry, Float32BufferAttribute } from "three";
import type { CharacterIdentity } from "./characterIdentity";
import { characterMaterial } from "./characterMaterials";
import { smoothSeam } from "./characterGeometry";

/** Continuous cap: authored hairline, side silhouette and nape. */
function hairCap(long: boolean) {
  const p: number[] = [], indices: number[] = [], columns = 40, rows = 14;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const a = j / columns * Math.PI * 2, front = (Math.cos(a) + 1) / 2;
    const end = long ? 2.65 - 1.52 * Math.pow(front, 4) : 2.02 - 0.94 * Math.pow(front, 3);
    const t = i / rows, polar = t * end;
    const sweep = Math.sin(a) * Math.pow(front, 5) * t * 0.055;
    const quiff = Math.exp(-Math.pow((a - 5.9) / 0.8, 2) - Math.pow((polar - 0.65) / 0.55, 2)) + Math.exp(-Math.pow((a + 0.38) / 0.8, 2) - Math.pow((polar - 0.65) / 0.55, 2));
    p.push(Math.sin(a) * Math.sin(polar) * (long ? 0.405 : 0.35), Math.cos(polar) * (long ? 0.53 : 0.425) + 0.025 + sweep + quiff * 0.065, Math.cos(a) * Math.sin(polar) * (long ? 0.35 : 0.318) - 0.028 + quiff * 0.05);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
    const a = i * (columns + 1) + j, b = a + columns + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(p, 3)); g.setIndex(indices); g.computeVertexNormals(); return smoothSeam(g, rows + 1, columns);
}
const bob = hairCap(true), cropped = hairCap(false);
export function CharacterHair({ identity }: { identity: CharacterIdentity; lowQuality?: boolean }) {
  return <group name={`hair-${identity.id}`}>
    <mesh geometry={identity.hairStyle === "bob" ? bob : cropped} material={characterMaterial(identity.hair)} dispose={null} castShadow />

  </group>;
}
