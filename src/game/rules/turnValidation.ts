import type { GameState } from "../state/types.ts";

type TurnPassState = Pick<GameState, "status" | "phase" | "currentRoll">;

/** Voluntary turn completion requires the mandatory roll to be resolved. */
export function canPlayerPassTurn(state: TurnPassState) {
  return state.status === "playing" &&
    state.phase === "postRollDiscard" &&
    state.currentRoll !== null;
}
