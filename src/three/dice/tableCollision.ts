import { ShapeUtils, Vector2 } from 'three';
import { sceneProportions, tableSurface } from '../sceneProportions.ts';
import { diceZoneBounds } from './diceZone.ts';

/** Keep the proven box contact under the dice. The surrounding ring completes
 * the oval without overlapping collision surfaces or an oversized hidden floor. */
export function getTableCollisionGeometry() {
  const margin = sceneProportions.safety.collisionMargin;
  const b = diceZoneBounds;
  const rectangle = [
    new Vector2(b.minX - margin, b.minZ - margin),
    new Vector2(b.maxX + margin, b.minZ - margin),
    new Vector2(b.maxX + margin, b.maxZ + margin),
    new Vector2(b.minX - margin, b.maxZ + margin),
  ];
  const oval = Array.from({ length: 96 }, (_, i) => {
    const angle = i / 96 * Math.PI * 2;
    return new Vector2(Math.cos(angle) * tableSurface.radiusX, Math.sin(angle) * tableSurface.radiusZ);
  });
  const faces = ShapeUtils.triangulateShape(oval, [rectangle]);
  const points = [...oval, ...rectangle];
  // X/Z winding reverses Y: explicitly orient the ring's faces upward.
  const indices = faces.flatMap(([a, b, c]) => {
    const cross = (points[b].x - points[a].x) * (points[c].y - points[a].y)
      - (points[b].y - points[a].y) * (points[c].x - points[a].x);
    return cross > 0 ? [a, c, b] : [a, b, c];
  });
  return {
    vertices: new Float32Array(points.flatMap(p => [p.x, tableSurface.y, p.y])),
    indices: new Uint32Array(indices),
    halfExtents: [(b.maxX - b.minX) / 2 + margin, 0.15, (b.maxZ - b.minZ) / 2 + margin] as [number, number, number],
    position: [(b.maxX + b.minX) / 2, tableSurface.y - 0.15, (b.maxZ + b.minZ) / 2] as [number, number, number],
  };
}
