import { lazy, Suspense, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { GameState } from '../../game/state/types';
import { socialTable } from './socialTable';
const Debug = import.meta.env.DEV ? lazy(() => import('./FacialExperiment')) : null;
export default function SocialReactions({ state, sync }: { state: GameState; sync?: { epoch?: string; revision?: number; connected?: boolean } }) {
  const scene = useThree(s => s.scene);
  const table = useMemo(() => socialTable(scene), [scene]);
  const snapshot = useMemo(() => {
    const exposed = state.discardPile[0];
    return { epoch: sync?.epoch ?? '', revision: sync?.revision, connected: sync?.connected !== false,
      turn: state.turnNumber, dealing: state.phase === 'dealing', finished: state.status === 'finished',
      effect: exposed?.kind === 'storedEffect' ? exposed.effect : undefined,
      players: state.players.map(p => {
        const placement = state.placements?.find(v => v.playerId === p.id && v.confirmed);
        return { id: p.id, active: state.players[state.currentPlayerIndex]?.id === p.id, count: p.hand.length,
          discarded: p.stats.cardsDiscarded, bought: p.stats.cardsBought, skipped: p.skipTurns, effects: p.stats.effectsUsed,
          winner: state.winnerId === p.id, place: placement?.place, automatic: placement?.automatic };
      }) };
  }, [state, sync]);
  useFrame(() => table.observe(snapshot, performance.now() / 1000));
  return Debug && new URLSearchParams(location.search).get('facialDebug') === '1'
    ? <Suspense fallback={null}><Debug table={table} /></Suspense> : null;
}
