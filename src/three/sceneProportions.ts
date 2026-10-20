/** Shared composition controls; local poses, camera and viewer anchors stay fixed. */
export const sceneProportions = {
  table: { outer: 0.864, trim: 0.882, felt: 0.891, base: 0.864 },
  avatarScale: 1.20,
  characterScale: { ana: 1, igor: 1, rogerio: 0.98 } as Record<string, number>,
  seatScale: 1.18,
  opponentInset: 0.50,
  seatAdjustments: {
    ana: { radial: 0, lateral: 0, height: 0 },
    igor: { radial: 0, lateral: 0, height: 0 },
    rogerio: { radial: 0, lateral: 0, height: 0 },
  } as Record<string, { radial: number; lateral: number; height: number }>,
  seats: { sideOutset: 0.17, sideDepth: -0.90, sideYaw: 0.137, height: 0, labelHeight: 2.40 },
  chair: { scale: 1, position: [0, 0, 0] as [number, number, number] },
  // Scale about the seated hip to preserve contact with the unchanged chair.
  seatedHip: [0, -0.38, 0.02] as [number, number, number],
  pileSpacing: 1.25,
  pileOrigin: [0.25, 0, -0.15] as [number, number, number],
  safety: { rimInset: 0.10, rimHalfWidth: 0.075, tabletopMargin: 0.04, collisionMargin: 0.08 },
};

/** Shared horizontal radii of the established oval felt; its surface stays at y=0. */
export const tableSurface = {
  radiusX: 5.3 * sceneProportions.table.felt,
  radiusZ: 3.5 * sceneProportions.table.felt,
  y: 0,
};

export function getAvatarScale(characterId: string) {
  return sceneProportions.avatarScale * (sceneProportions.characterScale[characterId] ?? 1);
}

export function getTableRimSegments() {
  const radiusX = tableSurface.radiusX - sceneProportions.safety.rimInset;
  const radiusZ = tableSurface.radiusZ - sceneProportions.safety.rimInset;
  return Array.from({ length: 48 }, (_, index) => {
    const a = index / 48 * Math.PI * 2, b = (index + 1) / 48 * Math.PI * 2;
    const x1 = Math.cos(a) * radiusX, z1 = Math.sin(a) * radiusZ;
    const x2 = Math.cos(b) * radiusX, z2 = Math.sin(b) * radiusZ;
    return { x: (x1 + x2) / 2, z: (z1 + z2) / 2,
      length: Math.hypot(x2 - x1, z2 - z1), angle: -Math.atan2(z2 - z1, x2 - x1) };
  });
}

/** Keep the viewer and gameplay world anchors fixed; move only visible seats. */
export function insetOpponentSeat(position: [number, number, number]): [number, number, number] {
  const [x,y,z] = position;
  return Math.abs(x)>3 ? [x-Math.sign(x)*sceneProportions.opponentInset,y,z] :
    [x,y,z+sceneProportions.opponentInset];
}
