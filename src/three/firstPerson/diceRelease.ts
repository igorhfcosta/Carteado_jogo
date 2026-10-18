import { Quaternion, Vector3 } from "three";
import type { DiceType } from "../../game/state/types";
import { createDieDefinition } from "../dice/diceGeometry.ts";
import { diceZoneBounds } from "../dice/diceZone.ts";

export type DiceReleaseTransform = {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
};
export type DiceReleasePair = [DiceReleaseTransform, DiceReleaseTransform];
/** Same world scale as the physical dice. The palm travels to this anchor. */
export const handReleaseAnchor = new Vector3((diceZoneBounds.minX + diceZoneBounds.maxX) / 2, 1.22, diceZoneBounds.maxZ - 0.8);
export const handReleaseDirection = new Vector3(0, 0.22, -1).normalize();
export const handReleaseVelocity = 0.95;
export function getGripOffset(sides: DiceType, index: number) {
  return new Vector3(index === 0 ? -0.40 : 0.40, sides === 4 ? 0.32 : 0.34, index === 0 ? -0.10 : 0.10);
}
export function getGripRotation(sides: DiceType) {
  const definition = createDieDefinition(sides);
  const normal = sides === 4 ? definition.vertices[0].clone().normalize() : definition.faces[0].normal;
  return new Quaternion().setFromUnitVectors(normal, new Vector3(0, 1, 0));
}
/** Canonical release used by the trajectory and headless physics regression tests. */
export function getHandDiceRelease(dice: [DiceType, DiceType]): DiceReleasePair {
  return dice.map((sides, index) => {
    const p = getGripOffset(sides, index).add(handReleaseAnchor);
    const q = getGripRotation(sides);
    return { position: { x: p.x, y: p.y, z: p.z }, rotation: { x: q.x, y: q.y, z: q.z, w: q.w } };
  }) as DiceReleasePair;
}
