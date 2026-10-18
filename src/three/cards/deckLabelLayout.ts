import type { ScenePosition } from "../utils/playerPositions.ts";
import { getCameraViewportMode } from "../cameraComposition.ts";

export type DeckLabelKind = "numeric" | "effect" | "discard";

export const deckLabelLayout = {
  standard: { y: 0.46, z: -1.1, spread: 0.08 },
  compactLandscape: { y: 0.52, z: -1.35, spread: 0.3 },
} as const;

const horizontalDirection: Record<DeckLabelKind, number> = {
  numeric: -1,
  effect: 0,
  discard: 1,
};

/** Label-only offsets. Physical pile positions remain owned by tableLayout. */
export function getDeckLabelPosition(kind: DeckLabelKind, width: number, height: number): ScenePosition {
  const mode = getCameraViewportMode(width, height);
  const layout = deckLabelLayout[mode];
  return [horizontalDirection[kind] * layout.spread, layout.y, layout.z];
}
