import { BufferGeometry, Float32BufferAttribute, Vector2, Vector3 } from "three";
import type { DiceType } from "../../game/state/types";

export const DIE_RADIUS = 0.37;
export const ATLAS_COLUMNS = 4;
export const ATLAS_ROWS = 3;

export interface DieFace {
  indices: number[];
  normal: Vector3;
  center: Vector3;
  uv: Vector2[];
  value: number;
}

export interface DieDefinition {
  sides: DiceType;
  vertices: Vector3[];
  faces: DieFace[];
  hull: Float32Array;
}

function finishDefinition(sides: DiceType, vertices: Vector3[], polygons: number[][]): DieDefinition {
  vertices.forEach((vertex) => vertex.multiplyScalar(DIE_RADIUS));
  const faces = polygons.map((polygon, index): DieFace => {
    const indices = [...polygon];
    const center = indices.reduce((sum, i) => sum.add(vertices[i]), new Vector3()).divideScalar(indices.length);
    const normal = new Vector3().crossVectors(
      vertices[indices[1]].clone().sub(vertices[indices[0]]),
      vertices[indices[2]].clone().sub(vertices[indices[0]])
    ).normalize();
    if (normal.dot(center) < 0) {
      normal.negate();
      indices.reverse();
    }
    const vertical = vertices[indices[0]].clone().sub(center).normalize();
    // A square's label should follow its edges, not its diagonal.
    if (sides === 6) vertical.copy(vertices[indices[1]]).sub(vertices[indices[2]]).normalize();
    const horizontal = new Vector3().crossVectors(vertical, normal).normalize();
    const projected = indices.map((i) => {
      const relative = vertices[i].clone().sub(center);
      return new Vector2(relative.dot(horizontal), relative.dot(vertical));
    });
    const extent = Math.max(...projected.flatMap((point) => [Math.abs(point.x), Math.abs(point.y)])) * 2.2;
    return { indices, center, normal, uv: projected.map((point) => point.divideScalar(extent).addScalar(0.5)), value: index + 1 };
  });

  if (sides !== 4) {
    // Opposite faces add up to sides + 1 on the centrally symmetric dice.
    const assigned = new Set<number>();
    let value = 1;
    faces.forEach((face, index) => {
      if (assigned.has(index)) return;
      const opposite = faces.findIndex((candidate) => candidate.normal.dot(face.normal) < -0.999);
      face.value = value;
      assigned.add(index);
      if (opposite >= 0) {
        faces[opposite].value = sides + 1 - value;
        assigned.add(opposite);
      }
      value += 1;
    });
  }

  return { sides, vertices, faces, hull: new Float32Array(vertices.flatMap((vertex) => vertex.toArray())) };
}

export function createDieDefinition(sides: DiceType): DieDefinition {
  if (sides === 4) {
    const vertices = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map((v) => new Vector3(v[0], v[1], v[2]).normalize().multiplyScalar(1.12));
    return finishDefinition(sides, vertices, [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]]);
  }
  if (sides === 6) {
    const vertices = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ].map((v) => new Vector3(v[0], v[1], v[2]).multiplyScalar(0.73));
    return finishDefinition(sides, vertices, [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]);
  }
  if (sides === 8) {
    const vertices = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map((v) => new Vector3(v[0], v[1], v[2]).multiplyScalar(1.16));
    return finishDefinition(sides, vertices, [
      [4, 0, 1], [4, 1, 2], [4, 2, 3], [4, 3, 0],
      [5, 1, 0], [5, 2, 1], [5, 3, 2], [5, 0, 3],
    ]);
  }

  // Alternating ring heights make each group of four vertices coplanar:
  // beltHeight / poleHeight = (1 - cos(pi/5)) / (1 + cos(pi/5)).
  const poleHeight = 1.25;
  const cosine = Math.cos(Math.PI / 5);
  const beltHeight = poleHeight * (1 - cosine) / (1 + cosine);
  const vertices = [new Vector3(0, poleHeight, 0), new Vector3(0, -poleHeight, 0)];
  for (let i = 0; i < 10; i += 1) {
    const angle = i * Math.PI / 5;
    vertices.push(new Vector3(Math.cos(angle), i % 2 === 0 ? beltHeight : -beltHeight, Math.sin(angle)));
  }
  const ring = (index: number) => 2 + (index + 10) % 10;
  const polygons: number[][] = [];
  for (let i = 0; i < 10; i += 1) {
    polygons.push([i % 2 === 1 ? 0 : 1, ring(i - 1), ring(i), ring(i + 1)]);
  }
  return finishDefinition(sides, vertices, polygons);
}

export function createDieGeometry(definition: DieDefinition) {
  const positions: number[] = [];
  const normals: number[] = [];
  const uv: number[] = [];
  definition.faces.forEach((face, faceIndex) => {
    for (let triangle = 1; triangle < face.indices.length - 1; triangle += 1) {
      for (const corner of [0, triangle, triangle + 1]) {
        positions.push(...definition.vertices[face.indices[corner]].toArray());
        normals.push(...face.normal.toArray());
        uv.push(
          (faceIndex % ATLAS_COLUMNS + face.uv[corner].x) / ATLAS_COLUMNS,
          (ATLAS_ROWS - 1 - Math.floor(faceIndex / ATLAS_COLUMNS) + face.uv[corner].y) / ATLAS_ROWS
        );
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  return geometry;
}
