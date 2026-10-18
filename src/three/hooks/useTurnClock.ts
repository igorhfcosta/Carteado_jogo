import { useEffect, useRef, useState } from "react";
import { hasPlacement } from "../../game/state/placements";
import type { GameTableProps } from "../../components/table/GameTable";

export function useTurnClock({ state, actions, online, mode }: GameTableProps["game"], enabled = true) {
  const [clock, setClock] = useState<{ key: string; deadline: number; remaining: number } | null>(null);
  const key = `${state.turnNumber}:${state.players[state.currentPlayerIndex]?.id}`;
  const expired = useRef<string | null>(null);
  const started = enabled && state.status === "playing" && state.phase !== "dealing" && !hasPlacement(state.players[state.currentPlayerIndex]?.id,state.placements);
  useEffect(() => {
    if (!started) return;
    const deadline = mode==='online' ? (online?.turnStartedAt??Date.now())+(online?.turnDuration??60000)-(online?.clockOffset??0) : Date.now() + 60_000;
    const timer = window.setInterval(() => {
      setClock({ key, deadline, remaining: Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) });
    }, 250);
    return () => window.clearInterval(timer);
  }, [key, started, mode, online?.turnStartedAt, online?.turnDuration, online?.clockOffset]);
  const remaining = clock?.key === key ? clock.remaining : 60;
  useEffect(() => {
    if (mode==='online' || remaining > 0 || expired.current === key || !started) return;
    if (state.players[state.currentPlayerIndex]?.type !== "human") return;
    if (!["preDiscard", "chooseDice", "postRollDiscard"].includes(state.phase)) return;
    expired.current = key;
    actions.expireTurn();
  }, [remaining, key, started, state, actions, mode]);
  return remaining;
}
