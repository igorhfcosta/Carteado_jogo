import type { GameState } from '../game/state/types';
import { getPlayableCards } from '../game/rules/gameRules';

export type TutorialStepId = 'hand' | 'decks' | 'objective' | 'discard' | 'dice' | 'roll' |
  'result' | 'play' | 'effect' | 'useEffect' | 'pass' | 'bot' | 'complete';
export interface TutorialPresentationOptions { tutorialMode?: boolean; allowedCardIds?: string[] }
export interface TutorialState {
  active: boolean;
  guided: boolean;
  stepId: TutorialStepId;
  completedSteps: TutorialStepId[];
}
export const initialTutorialState: TutorialState = { active: true, guided: true, stepId: 'hand', completedSteps: [] };
export const explanatorySteps: TutorialStepId[] = ['hand', 'decks', 'objective', 'result', 'complete'];
const nextExplanation: Partial<Record<TutorialStepId, TutorialStepId>> = {
  hand: 'decks', decks: 'objective', objective: 'discard', result: 'play',
};
function advance(state: TutorialState, stepId: TutorialStepId): TutorialState {
  return { ...state, stepId, completedSteps: [...new Set([...state.completedSteps, state.stepId])] };
}

/** Observes committed phases and logs. Never dispatches game actions or resolves rules. */
export function observeTutorial(tutorial: TutorialState, game: GameState): TutorialState {
  if (!tutorial.guided || game.status !== 'playing' || game.phase === 'dealing') return tutorial;
  const human = game.players[0];
  const logged = (key: string) => game.log.some(entry => entry.actorId === human.id && entry.messageKey === key);
  const step = tutorial.stepId;
  if (step === 'discard' && logged('log.preDiscard')) return advance(tutorial, 'dice');
  if (step === 'dice' && game.selectedDice.length === 2) return advance(tutorial, 'roll');
  if (step === 'roll' && game.phase === 'chooseDice' && game.selectedDice.length !== 2) return { ...tutorial, stepId: 'dice' };
  if (step === 'roll' && game.phase === 'postRollDiscard' && game.currentRoll) return advance(tutorial, 'result');
  if (step === 'play' && logged('log.discardedBySum')) return advance(tutorial, 'effect');
  // No valid card is a real, supported outcome. Effects and passing remain available.
  if (step === 'play' && game.phase === 'postRollDiscard' && !getPlayableCards(human.hand, game.currentRoll?.sum).length)
    return advance(tutorial, 'effect');
  if (step === 'effect' && logged('log.receivedEffect')) return advance(tutorial, 'useEffect');
  if (step === 'effect' && !human.hand.some(card => card.kind === 'effectTrigger') && game.phase !== 'transition')
    return advance(tutorial, 'useEffect');
  if (step === 'useEffect' && logged('log.drewWithEffect')) return advance(tutorial, 'pass');
  if (step === 'useEffect' && !human.hand.some(card => card.kind === 'storedEffect') && game.phase !== 'transition')
    return advance(tutorial, 'pass');
  if (step === 'pass' && logged('log.passedTurn')) return advance(tutorial, 'bot');
  if (step === 'bot' && game.players[game.currentPlayerIndex]?.id === human.id &&
    game.log.some(entry => entry.actorId !== human.id && entry.messageKey === 'log.passedTurn'))
    return advance(tutorial, 'complete');
  return tutorial;
}

export type TutorialEvent = { type: 'observe'; game: GameState } | { type: 'continue' } | { type: 'skip' } | { type: 'reset' };
export function tutorialReducer(state: TutorialState, event: TutorialEvent): TutorialState {
  if (event.type === 'reset') return initialTutorialState;
  if (event.type === 'observe') return observeTutorial(state, event.game);
  if (event.type === 'skip' || (event.type === 'continue' && state.stepId === 'complete'))
    return { ...state, guided: false, completedSteps: event.type === 'skip' ? state.completedSteps : [...state.completedSteps, 'complete'] };
  const next = nextExplanation[state.stepId];
  return next ? advance(state, next) : state;
}

/** Teaching restrictions only narrow the normal engine's permissions. */
export function tutorialPermissions(tutorial: TutorialState, game: GameState) {
  if (!tutorial.guided) return { cardIds: undefined, dice: true, roll: true, primary: true };
  const hand = game.players[0].hand;
  const step = tutorial.stepId;
  const cards = step === 'discard' ? hand.filter(card => card.kind === 'number') :
    step === 'play' ? getPlayableCards(hand, game.currentRoll?.sum) :
    step === 'effect' ? hand.filter(card => card.kind === 'effectTrigger') :
    step === 'useEffect' ? hand.filter(card => card.kind === 'storedEffect' && card.effect === 'drawNumber') : [];
  return {
    cardIds: cards.map(card => card.id),
    dice: step === 'dice' || step === 'roll',
    roll: step === 'roll',
    primary: step === 'pass' || (cards.length > 0 && game.selectedCardIds.length > 0 &&
      game.selectedCardIds.every(id => cards.some(card => card.id === id))),
  };
}
