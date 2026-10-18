import { Quaternion, Vector3 } from "three";
import type { DieDefinition } from "../dice/diceGeometry.ts";

export interface PhysicalDieResult {
  value: number;
  alignment: number;
  margin: number;
  readable: boolean;
}

/** D4 reads the upper vertex; all other dice read the upper face normal. */
export function readDieResult(
  definition: DieDefinition,
  rotation: { x: number; y: number; z: number; w: number }
): PhysicalDieResult {
  const quaternion = new Quaternion(rotation.x, rotation.y, rotation.z, rotation.w).normalize();
  const candidates = definition.sides === 4
    ? definition.vertices.map((vertex, index) => ({ direction: vertex, value: index + 1 }))
    : definition.faces.map((face) => ({ direction: face.normal, value: face.value }));
  const scratch = new Vector3();
  const ranked = candidates.map((candidate) => ({
    value: candidate.value,
    alignment: scratch.copy(candidate.direction).normalize().applyQuaternion(quaternion).y,
  })).sort((a, b) => b.alignment - a.alignment);
  const top = ranked[0];
  const margin = top.alignment - ranked[1].alignment;
  return {
    ...top,
    margin,
    // A tilted die or a die balanced on an edge must be rolled again.
    readable: top.alignment > 0.96 && margin > 0.08,
  };
}
