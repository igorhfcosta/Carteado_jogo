import type { GameState } from '../../game/state/types';

/** Presentation only: a missing or unconfirmed position never becomes a rank. */
export function resultModel(state: GameState, localPlayerId?: string) {
  const ranked = (state.placements ?? [])
    .filter(p => p.confirmed && p.place !== null)
    .flatMap(placement => {
      const player = state.players.find(p => p.id === placement.playerId);
      return player ? [{ player, place: placement.place! }] : [];
    }).sort((a,b) => a.place-b.place);
  const local = state.players.find(p => p.id === localPlayerId);
  return {
    ranked, podium: ranked.filter(p => p.place <= 3),
    others: state.players.filter(p => !ranked.some(r => r.player.id === p.id)),
    local, localPlace: ranked.find(p => p.player.id === localPlayerId)?.place,
  };
}
