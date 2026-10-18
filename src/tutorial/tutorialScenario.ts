import type { GameState } from '../game/state/types';

/** Only redistributes existing cards, before the normal opening deal. No forced rolls. */
export function prepareTutorialScenario(state: GameState): GameState {
  const pool = [...state.players.flatMap(player => player.hand), ...state.numericDeck];
  const humanIds = ['n-20', 'n-6', 'n-8', 'n-10', 'n-12', 'j-41', 'e-43'];
  const botIds = ['n-1', 'n-3', 'n-5', 'n-7', 'n-9', 'n-11', 'n-13'];
  const dealt = new Set([...humanIds, ...botIds]);
  const hand = (ids: string[]) => ids.map(id => pool.find(card => card.id === id)!);
  return {
    ...state,
    players: state.players.map((player, index) => ({ ...player, hand: hand(index === 0 ? humanIds : botIds) })),
    numericDeck: pool.filter(card => !dealt.has(card.id)).sort((a, b) => a.id.localeCompare(b.id)),
    effectDeck: [...state.effectDeck].sort((a, b) =>
      Number(b.kind === 'storedEffect' && b.effect === 'drawNumber') -
      Number(a.kind === 'storedEffect' && a.effect === 'drawNumber') || a.id.localeCompare(b.id)),
    botDifficulty: 'easy',
  };
}
