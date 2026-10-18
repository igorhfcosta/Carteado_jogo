import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

export function smoothSeam(geometry: BufferGeometry, rows: number, segments: number) {
  const normals = geometry.getAttribute("normal");
  for (let row = 0; row < rows; row++) {
    const a = row * (segments + 1), b = a + segments;
    const normal = new Vector3().fromBufferAttribute(normals, a).add(new Vector3().fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, normal.x, normal.y, normal.z); normals.setXYZ(b, normal.x, normal.y, normal.z);
  }
  return geometry;
}

/** Closed elliptical sections define a shared, authored silhouette. */
export function silhouette(rings: readonly (readonly [number, number, number, number])[], segments = 24) {
  const positions: number[] = [], indices: number[] = [];
  for (const [y, width, depth, z] of rings) for (let j = 0; j <= segments; j++) {
    const angle = j / segments * Math.PI * 2;
    positions.push(Math.sin(angle) * width, y, Math.cos(angle) * depth + z);
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < segments; j++) {
    const a = i * (segments + 1) + j, b = a + segments + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); return smoothSeam(geometry, rings.length, segments);
}

/** Tapered limb laid out from its anatomical pivot. */
export function limb(start: Vector3, end: Vector3, radii: readonly number[]) {
  const positions: number[] = [], indices: number[] = [], segments = 16;
  const axis = end.clone().sub(start).normalize();
  const u = new Vector3(1, 0, 0).cross(axis).normalize(), v = axis.clone().cross(u).normalize();
  radii.forEach((radius, i) => {
    const center = start.clone().lerp(end, i / (radii.length - 1));
    for (let j = 0; j <= segments; j++) {
      const angle = j / segments * Math.PI * 2;
      const p = center.clone().addScaledVector(u, Math.cos(angle) * radius).addScaledVector(v, Math.sin(angle) * radius);
      positions.push(p.x, p.y, p.z);
    }
  });
  for (let i = 0; i < radii.length - 1; i++) for (let j = 0; j < segments; j++) {
    const a = i * (segments + 1) + j, b = a + segments + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setIndex(indices); g.computeVertexNormals(); return smoothSeam(g, radii.length, segments);
}
export const faceGeometry = silhouette([
  [-0.37, 0, 0, 0.025], [-0.34, 0.14, 0.15, 0.035], [-0.27, 0.24, 0.23, 0.025],
  [-0.13, 0.305, 0.278, 0], [0.04, 0.327, 0.29, 0], [0.20, 0.31, 0.274, -0.01],
  [0.32, 0.245, 0.22, -0.025], [0.39, 0.12, 0.115, -0.025], [0.41, 0, 0, -0.025],
]);
export const torsoGeometry = silhouette([
  [-0.42, 0, 0, -0.035], [-0.36, 0.34, 0.235, -0.035], [-0.12, 0.40, 0.265, -0.015],
  [0.18, 0.43, 0.28, 0], [0.43, 0.465, 0.245, 0.01], [0.57, 0.43, 0.21, 0.02],
  [0.68, 0.29, 0.16, 0.025], [0.72, 0.14, 0.13, 0.025], [0.73, 0, 0, 0.025],
]);
