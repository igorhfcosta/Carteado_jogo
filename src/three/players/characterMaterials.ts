import { MeshStandardMaterial } from "three";

// Finite palette, shared across all body parts and seats. Owned by the library,
// not by individual meshes, so unmounting a seat must not dispose these materials.
const palette = new Map<string, MeshStandardMaterial>();
export function characterMaterial(color: string) {
  let material = palette.get(color);
  if (!material) {
    const eye = ["#f1e8df", "#693e26", "#181218", "#ffffff"].includes(color);
    material = new MeshStandardMaterial({ color, roughness: eye ? 0.38 : 0.88 });
    palette.set(color, material);
  }
  return material;
}
