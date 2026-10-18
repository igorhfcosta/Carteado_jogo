/** Presentation only: world coordinates of seats, cards and physics stay fixed. */
export const previousCameraComposition = {
  target: [0, 0.15, -0.4] as [number, number, number],
  elevation: 0.25,
  minDistance: 11.2,
  desktopFov: 44,
  portraitFov: 52,
  // Safe frame leaves room for the existing side HUD and bottom hand.
  landscapeWidth: 0.92,
  portraitWidth: 0.88,
  safeHeight: 0.74,
  bounds: { x: [-6.1, 6.1], y: [0, 2.9], z: [-4.5, 1.8] },
  diceOffset: [-0.28, 0, 0.1] as [number, number, number],
  near: 0.1,
  far: 110,
};

/** Desktop seated trial; the previous profile remains available for reversal. */
export const cameraComposition = {
  ...previousCameraComposition,
  target: [0, 1.15, -0.4] as [number, number, number],
  elevation: 0.12,
  minDistance: 10.3,
  desktopFov: 44,
  landscapeWidth: 0.94,
};

/** Short landscape viewports need the table above the foreground hand. */
export const compactLandscapeCameraComposition = {
  ...cameraComposition,
  target: [0, 0.35, -0.4] as [number, number, number],
  elevation: 0.16,
  minDistance: 10.8,
  desktopFov: 47,
  portraitFov: 47,
  landscapeWidth: 0.92,
  portraitWidth: 0.92,
  safeHeight: 0.66,
};

export const cameraViewportBreakpoints = {
  compactLandscapeMaxHeight: 500,
  compactLandscapeMinWidth: 600,
  compactLandscapeMinAspect: 1.45,
} as const;

export type CameraViewportMode = "standard" | "compactLandscape";

export function getCameraViewportMode(width: number, height: number): CameraViewportMode {
  const safeHeight = Math.max(1, height);
  return safeHeight <= cameraViewportBreakpoints.compactLandscapeMaxHeight &&
    width >= cameraViewportBreakpoints.compactLandscapeMinWidth &&
    width / safeHeight >= cameraViewportBreakpoints.compactLandscapeMinAspect
    ? "compactLandscape"
    : "standard";
}

/** Fit all eight corners in camera space, including their different depths. */
export function getCameraComposition(aspect: number, profile = cameraComposition) {
  const blend = profile === previousCameraComposition ? 0 : profile === cameraComposition
    ? Math.max(0, Math.min(1, (aspect - 1.25) / 0.35))
    : 1;
  const previous = previousCameraComposition;
  const mix = (a: number, b: number) => a + (b - a) * blend;
  const c = { ...profile,
    target: previous.target.map((v, i) => mix(v, profile.target[i])) as [number, number, number],
    elevation: mix(previous.elevation, profile.elevation),
    minDistance: mix(previous.minDistance, profile.minDistance),
    desktopFov: mix(previous.desktopFov, profile.desktopFov),
    landscapeWidth: mix(previous.landscapeWidth, profile.landscapeWidth),
  };
  const ratio = Math.max(0.2, aspect);
  const portrait = Math.max(0, Math.min(1, (1.25 - ratio) / 0.5));
  const fov = c.desktopFov + (c.portraitFov - c.desktopFov) * portrait;
  const width = c.landscapeWidth + (c.portraitWidth - c.landscapeWidth) * portrait;
  const tangent = Math.tan(fov * Math.PI / 360);
  const norm = Math.hypot(1, c.elevation);
  const sin = c.elevation / norm, cos = 1 / norm;
  let distance = c.minDistance;
  // Side opponents are behind the table's front edge. Fitting a single box
  // creates empty front corners and unnecessarily pushes the viewer away.
  const volumes = [
    { ...c.bounds, z: [c.bounds.z[0], mix(c.bounds.z[1], -0.7)] },
    { x: [-4.3, 4.3], y: [0, 1.5], z: [-1.8, 1.95] },
  ];
  for (const volume of volumes) for (const x of volume.x) for (const y of volume.y) for (const z of volume.z) {
    const dy = y - c.target[1], dz = z - c.target[2];
    const depth = dy * sin + dz * cos;
    const vertical = dy * cos - dz * sin;
    distance = Math.max(distance,
      depth + Math.abs(x) / (tangent * ratio * width),
      depth + Math.abs(vertical) / (tangent * c.safeHeight));
  }
  return { fov, target: c.target, position: [c.target[0], c.target[1] + distance * sin,
    c.target[2] + distance * cos] as [number, number, number] };
}

export function getResponsiveCameraComposition(width: number, height: number) {
  const mode = getCameraViewportMode(width, height);
  const aspect = width / Math.max(1, height);
  const profile = mode === "compactLandscape" ? compactLandscapeCameraComposition : cameraComposition;
  return { ...getCameraComposition(aspect, profile), mode };
}




