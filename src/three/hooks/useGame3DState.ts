import type { GameTableProps } from "../../components/table/GameTable";
import { translate } from "../../i18n";
import { hasPlacement } from "../../game/state/placements";

// Presentation-only projection. Legality and effects remain in useGame/reducer.
export function useGame3DState(game: GameTableProps["game"]) {
  const { state, derived } = game;
  const localPlayer = derived.humanPlayer ?? state.players[0];
  const currentPlayer = derived.currentPlayer ?? state.players[state.currentPlayerIndex];
  const isLocalTurn = (game.mode!=='online' || game.online?.connected===true) && state.status==='playing' && !hasPlacement(localPlayer?.id,state.placements) && currentPlayer?.id === localPlayer?.id && currentPlayer?.type === "human";
  const canSelectCards = isLocalTurn && (state.phase === "preDiscard" || state.phase === "postRollDiscard");
  let guidanceKey = "guidance.default";
  if (!isLocalTurn) guidanceKey = "guidance.waitBot";
  else if (state.phase === "dealing") guidanceKey = "guidance.drawStart";
  else if (state.phase === "rolling") guidanceKey = "guidance.rolling";
  else if (state.phase === "preDiscard") guidanceKey = "guidance.preDiscard";
  else if (state.phase === "chooseDice") guidanceKey = derived.canRoll ? "guidance.rollDice" : "guidance.chooseDice";
  else if (state.phase === "postRollDiscard") guidanceKey = derived.hasPlayableCardsForCurrentSum ? "guidance.discardBySum" : "guidance.noPlayableCards";
  return {
    localPlayer, currentPlayer, isLocalTurn, canSelectCards,
    guidance: translate(state.language, guidanceKey, { player: currentPlayer?.name ?? "" }),
  };
}
