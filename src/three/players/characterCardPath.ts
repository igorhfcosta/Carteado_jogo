import type { ScenePosition } from "../utils/playerPositions";

/** Short arc over the table. Bot cards shrink to the held-card size and stay
 * below the chin even at the peak; the endpoint belongs to the actual seat. */
export function botCardPath(t: number, start: ScenePosition, end: ScenePosition): ScenePosition {
  const ease = t * t * (3 - 2 * t);
  return [start[0] + (end[0] - start[0]) * ease,
    start[1] + (end[1] - start[1]) * ease + Math.sin(ease * Math.PI) * 0.12,
    start[2] + (end[2] - start[2]) * ease];
}
