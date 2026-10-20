import type { ScenePosition } from "./playerPositions";
import { sceneProportions } from '../sceneProportions.ts';

export const previousTableLayout: Record<"numericDeck" | "effectDeck" | "discard", ScenePosition> = {
  numericDeck: [1.0, 0.025, -0.85],
  effectDeck: [1.0, 0.025, 1.05],
  discard: [3.0, 0.018, 0.25],
};

/** Shared by piles and travelling cards. Keep the left dice zone clear. */
export const tableLayout: typeof previousTableLayout = {
  numericDeck: [sceneProportions.pileOrigin[0], 0.025, sceneProportions.pileOrigin[2]],
  effectDeck: [sceneProportions.pileOrigin[0]+sceneProportions.pileSpacing, 0.025, sceneProportions.pileOrigin[2]],
  discard: [sceneProportions.pileOrigin[0]+sceneProportions.pileSpacing*2, 0.018, sceneProportions.pileOrigin[2]],
};



