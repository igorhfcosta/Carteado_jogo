/** World coordinates, shared by release, colliders, escape checks and spatial tests. */
export const diceZoneBounds = { minX: -3.65, maxX: -0.35, minZ: -1.55, maxZ: 1.75 } as const;
export const diceZoneWall = { thickness: 0.12, height: 3.4 } as const;
export const diceVisualTiming = { holdMs: 1500, removeMs: 200 } as const;

export function getDiceReleaseTransform(index: number) {
  const b = diceZoneBounds;
  return {
    position: { x: b.minX + 1 + index * 1.45, y: 1.15 + index * 0.15, z: b.maxZ - 0.65 },
  };
}

/** Randomness describes a throw only; existing orientation reading determines the faces. */
export function getDiceThrowImpulse(attempt = 0, random: () => number = Math.random) {
  const strength = attempt ? 0.8 : 1;
  return {
    impulse: { x: (random() - 0.5) * 0.075 * strength, y: (0.025 + random() * 0.025) * strength, z: -(0.11 + random() * 0.055) * strength },
    torque: { x: (random() - 0.5) * 0.085, y: (random() - 0.5) * 0.065, z: (random() - 0.5) * 0.085 },
  };
}

export function getDiceZoneColliders() {
  const b = diceZoneBounds;
  const t = diceZoneWall.thickness;
  const h = diceZoneWall.height / 2;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const hx = (b.maxX - b.minX) / 2;
  const hz = (b.maxZ - b.minZ) / 2;
  return [
    { position: [b.minX - t / 2, h, cz], halfExtents: [t / 2, h, hz + t] },
    { position: [b.maxX + t / 2, h, cz], halfExtents: [t / 2, h, hz + t] },
    { position: [cx, h, b.minZ - t / 2], halfExtents: [hx + t, h, t / 2] },
    { position: [cx, h, b.maxZ + t / 2], halfExtents: [hx + t, h, t / 2] },
  ] as { position: [number, number, number]; halfExtents: [number, number, number] }[];
}

export function isInsideDiceZone(position: { x: number; y: number; z: number }, tolerance = 0.03) {
  const b = diceZoneBounds;
  return position.y >= -0.1 && position.x >= b.minX - tolerance && position.x <= b.maxX + tolerance && position.z >= b.minZ - tolerance && position.z <= b.maxZ + tolerance;
}
