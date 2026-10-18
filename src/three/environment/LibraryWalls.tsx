import { useEffect, useMemo } from 'react';
import { BoxGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { libraryRoom as room } from './libraryRoom';
import { libraryComposition } from './libraryComposition';

type Box = { size: [number, number, number]; position: [number, number, number] };

/** Continuous U-shaped courses; side ends meet the back face without overlapping. */
function course(bottom: number, height: number, depth: number, inset = 0): Box[] {
  const sideStart = room.backZ + inset;
  const length = room.frontZ - sideStart;
  const y = room.floorY + bottom + height / 2;
  return [
    { size: [2 * (room.halfWidth + room.wallThickness), height, depth],
      position: [0, y, room.backZ - depth / 2 + inset] },
    ...([-1, 1] as const).map(side => ({
      size: [depth, height, length] as [number, number, number],
      position: [side * (room.halfWidth + depth / 2 - inset), y,
        (room.frontZ + sideStart) / 2] as [number, number, number],
    })),
  ];
}

function mergeBoxes(boxes: Box[]) {
  const pieces = boxes.map(({ size, position }) => {
    const geometry = new BoxGeometry(...size);
    geometry.translate(...position);
    return geometry;
  });
  const merged = mergeGeometries(pieces)!;
  pieces.forEach(piece => piece.dispose());
  return merged;
}

/** The window now belongs to the left wall, perpendicular to the back wall. */
function upperWallWithWindow(): Box[] {
  const window = libraryComposition.window;
  const start = window.z - window.width / 2;
  const end = window.z + window.width / 2;
  const bottom = room.floorY + room.panelHeight;
  const top = room.floorY + room.wallHeight;
  const section = (z0: number, z1: number, y0: number, y1: number): Box => ({
    size: [room.wallThickness, y1 - y0, z1 - z0],
    position: [-room.halfWidth - room.wallThickness / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  });
  const walls = course(room.panelHeight, room.wallHeight - room.panelHeight, room.wallThickness);
  return [
    walls[0], walls[2],
    section(room.backZ, start, bottom, top), section(end, room.frontZ, bottom, top),
    section(start, end, bottom, window.bottom),
    section(start, end, window.bottom + window.height, top),
  ];
}

export function LibraryWalls({ lowQuality }: { lowQuality: boolean }) {
  const geometry = useMemo(() => ({
    upper: mergeBoxes(upperWallWithWindow()),
    lower: mergeBoxes(course(0, room.panelHeight, room.wallThickness)),
    // Shallow profiles sit in front of the wall, behind the original shelf backs.
    trim: mergeBoxes([
      ...course(0, 0.18, 0.04, 0.04),
      ...course(0.18, 0.025, 0.05, 0.05),
      ...course(room.panelHeight - 0.055, 0.11, 0.04, 0.04),
      ...course(room.panelHeight + 0.055, 0.025, 0.055, 0.055),
      ...course(7.9, 0.24, 0.15, 0.15),
      ...course(7.75, 0.08, 0.1, 0.1),
    ]),
  }), []);
  useEffect(() => () => Object.values(geometry).forEach(item => item.dispose()), [geometry]);
  return (
    <group name="library-walls">
      <mesh name="library-upper-walls" geometry={geometry.upper}>
        {lowQuality ? <meshLambertMaterial color="#715642" /> :
          <meshStandardMaterial color="#715642" roughness={0.98} />}
      </mesh>
      <mesh name="library-lower-walls" geometry={geometry.lower}>
        {lowQuality ? <meshLambertMaterial color="#443022" /> :
          <meshStandardMaterial color="#443022" roughness={0.94} />}
      </mesh>
      <mesh name="library-chair-rail-and-baseboard" geometry={geometry.trim}>
        {lowQuality ? <meshLambertMaterial color="#3d2d23" /> :
          <meshStandardMaterial color="#3d2d23" roughness={0.82} />}
      </mesh>
    </group>
  );
}
