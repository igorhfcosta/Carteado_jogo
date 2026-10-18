import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { DieDefinition } from './diceGeometry.ts';

/** Presentation only; physical hulls, results and throw parameters stay unchanged. */
export const dicePresentation = { previousScale: 1, scale: 0.82 };

export const resultPresentation = { duration: 0.55, height: 0.95, minPixels: 50, maxPixels: 76 };

/** Local basis follows the texture's UV basis, including the D4 vertex labels. */
export function getResultOrientation(definition: DieDefinition, value: number) {
  const face = definition.sides === 4
    ? definition.faces.find(candidate => candidate.indices.includes(value - 1))!
    : definition.faces.find(candidate => candidate.value === value)!;
  const up = definition.sides === 4
    ? definition.vertices[value - 1].clone().sub(face.center).normalize()
    : definition.sides === 6
      ? definition.vertices[face.indices[1]].clone().sub(definition.vertices[face.indices[2]]).normalize()
      : definition.vertices[face.indices[0]].clone().sub(face.center).normalize();
  const right = new Vector3().crossVectors(up, face.normal).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, face.normal)).invert();
}

export function presentationEase(progress: number) {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

/** A screen-sized pair in the empty dice region. Never writes to the camera. */
export function getResultLayout(camera: PerspectiveCamera, width: number, height: number) {
  const anchor = new Vector3(-1.85, resultPresentation.height, 0.45);
  const depth = -anchor.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const worldPerPixel = 2 * depth * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, height);
  const pixels = Math.min(resultPresentation.maxPixels, Math.max(resultPresentation.minPixels, Math.min(height * 0.105, width * 0.09)));
  const projected = anchor.clone().project(camera);
  // Keep clear of the left panel, central piles, bottom hand and upper portraits.
  projected.x = Math.max(-0.34, Math.min(-0.21, projected.x));
  projected.y = Math.max(-0.02, Math.min(0.12, projected.y));
  anchor.copy(projected).unproject(camera);
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const spacing = pixels * 1.3 * worldPerPixel;
  return { positions: [anchor.clone().addScaledVector(right, -spacing / 2), anchor.clone().addScaledVector(right, spacing / 2)],
    diameter: pixels * worldPerPixel, pixels };
}

/** Preserve the physical hull's lowest point so smaller meshes do not float.
 * Returns a mesh-local offset; scratch objects belong to the calling component.
 */
export function getDieVisualOffset(
  definition: DieDefinition, rotation: Quaternion, result: Vector3,
  scratch: Vector3, inverse: Quaternion,
) {
  let bottom = Infinity;
  for (const vertex of definition.vertices) {
    bottom = Math.min(bottom, scratch.copy(vertex).applyQuaternion(rotation).y);
  }
  return result.set(0, bottom * (1 - dicePresentation.scale), 0)
    .applyQuaternion(inverse.copy(rotation).invert());
}
