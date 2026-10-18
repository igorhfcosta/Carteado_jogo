import { useEffect, useState } from 'react';
import type { GameTableProps } from '../../components/table/GameTable';
import type { DiceVisualStage, PhysicalDiceRequest } from './usePhysicalDice';
const noop = () => {};
export function useOnlineDice(game: GameTableProps['game']) {
  const online = game.online, roll = online?.roll;
  const [now, setNow] = useState(Date.now);
  const rollId = roll?.rollId;
  // Poll only during the existing online launch, never while reading the result.
  useEffect(() => {
    if (!rollId || game.state.phase !== 'rolling') return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [rollId, game.state.phase]);
  const age = roll ? Math.max(0, now + (online?.clockOffset ?? 0) - roll.createdAt) : Infinity;
  const local = roll?.rolledBy === game.derived.humanPlayer?.id;
  const visible = game.mode === 'online' && game.state.status === 'playing' && roll &&
    game.state.players[game.state.currentPlayerIndex]?.id === roll.rolledBy &&
    (game.state.phase === 'rolling' || game.state.phase === 'postRollDiscard' || game.state.phase === 'transition');
  const stage: DiceVisualStage = !visible ? 'hidden' : game.state.phase !== 'rolling' ? 'resolved'
    : age < 650 ? (local ? 'preparingRoll' : 'spawning') : age < 2500 ? 'rolling' : 'settling';
  const request: PhysicalDiceRequest | null = visible ? {
    id: roll.createdAt, dice: roll.dice, actorId: roll.rolledBy, turn: game.state.turnNumber,
    firstPerson: local, officialResults: roll.results, startedAt: roll.createdAt, clockOffset: online?.clockOffset,
  } : null;
  return { request, stage, error: false, complete: noop, fail: noop, release: noop, progress: noop };
}
