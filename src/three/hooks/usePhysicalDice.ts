import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DiceType, GameStatus, TurnPhase } from "../../game/state/types";
import type { GameTableProps } from "../../components/table/GameTable";
import type { DiceReleasePair } from "../firstPerson/diceRelease";
import { emitDiceCue } from "../firstPerson/diceAudio";

export type DiceVisualStage = "hidden" | "preparingRoll" | "spawning" | "rolling" | "settling" | "resolved" | "removing";
export type PhysicalDiceRequest = { id: number; dice: [DiceType, DiceType]; actorId: string; turn: number; firstPerson: boolean; release?: DiceReleasePair; officialResults?:[number,number]; startedAt?:number; clockOffset?:number };
type RollContext = { actorId: string; turn: number; firstPerson: boolean; phase: TurnPhase; status: GameStatus };

export function usePhysicalDice(register: GameTableProps["game"]["actions"]["setDiceRollDriver"], context: RollContext) {
  const [request, setRequest] = useState<PhysicalDiceRequest | null>(null);
  const [error, setError] = useState(false);
  const [stage, setStage] = useState<DiceVisualStage>("hidden");
  const [results, setResults] = useState<[number, number] | null>(null);
  const sequence = useRef(0);
  const released = useRef(-1), latest = useRef(context);
  const pending = useRef<{ id: number; resolve: (values: [number, number]) => void; reject: (error: Error) => void } | null>(null);
  useLayoutEffect(() => { latest.current = context; }, [context]);

  useEffect(() => {
    register?.((dice) => new Promise<[number, number]>((resolve, reject) => {
      if (pending.current) { reject(new Error("Roll already in progress")); return; }
      const id = ++sequence.current;
      pending.current = { id, resolve, reject };
      setError(false);
      setResults(null);
      setStage(latest.current.firstPerson ? "preparingRoll" : "spawning");
      setRequest({ id, dice, actorId: latest.current.actorId, turn: latest.current.turn, firstPerson: latest.current.firstPerson });
    }));
    return () => {
      register?.(null);
      pending.current?.reject(new Error("3D presentation unmounted"));
      pending.current = null;
    };
  }, [register]);

  const complete = useCallback((id: number, values: [number, number]) => {
    if (pending.current?.id !== id) return;
    const active = pending.current;
    pending.current = null;
    if (!active) return;
    setResults(values);
    setStage("resolved");
    emitDiceCue("dice_settle", id); active?.resolve(values);
  }, []);
  const fail = useCallback((id: number) => {
    if (pending.current?.id !== id) return;
    const active = pending.current;
    pending.current = null;
    setError(true);
    setStage("hidden");
    setRequest(null);
    active?.reject(new Error("Physical dice could not settle"));
  }, []);

  const progress = useCallback((id: number, next: "rolling" | "settling") => {
    if (pending.current?.id !== id) return;
    setStage((current) => current === "spawning" || current === "rolling" || current === "settling" ? next : current);
  }, []);

  const requestId = request?.id;
  const awaitingResult = stage === "preparingRoll" || stage === "spawning" || stage === "rolling" || stage === "settling";
  useEffect(() => {
    if (requestId === undefined || !awaitingResult) return;
    const timer = window.setTimeout(() => fail(requestId), 22000);
    return () => window.clearTimeout(timer);
  }, [requestId, awaitingResult, fail]);
  useEffect(() => {
    if (!request || !pending.current) return;
    if (context.status !== "playing" || context.phase !== "rolling" || context.actorId !== request.actorId || context.turn !== request.turn) {
      const id = request.id;
      queueMicrotask(() => fail(id));
    }
  }, [context.status, context.phase, context.actorId, context.turn, request, fail]);
  const release = useCallback((id: number, transforms: DiceReleasePair) => {
    if (pending.current?.id !== id || released.current === id) return;
    released.current = id;
    setRequest(current => current?.id === id ? { ...current, release: transforms } : current);
    setStage("spawning");
  }, []);
  const visible = request && context.status === 'playing' && context.actorId === request.actorId &&
    context.turn === request.turn && (context.phase === 'rolling' || context.phase === 'postRollDiscard' || context.phase === 'transition');
  return { request: visible ? request : null, complete, fail, release, error,
    stage: visible ? stage : 'hidden' as DiceVisualStage, results: visible ? results : null, progress };
}
