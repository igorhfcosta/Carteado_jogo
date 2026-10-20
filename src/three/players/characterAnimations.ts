import type { GameState, PlayerState } from "../../game/state/types";
import type { DiceVisualStage } from "../hooks/usePhysicalDice";
import { getPlayerPositions, type ScenePosition } from "../utils/playerPositions.ts";
import { hasPlayableCard } from "../../game/rules/gameRules.ts";

export type AvatarAnimationState = "idle" | "attentive" | "passingTurn" | "finishedIdle" | "thinking" | "drawingCard" | "playingCard" | "rollingDice" | "happy" | "surprised" | "disappointed" | "winning";
export type CharacterLookTarget = "table" | "hand" | "dice" | "discard" | "deck" | "active";
export interface CharacterSnapshot {
  epoch?: string; revision?: number; connected?: boolean; turn?: number; bot?: boolean; language?: GameState["language"];
  playerId: string; active: boolean; winner: boolean; finished: boolean;
  placed?: boolean; place?: number | null; automatic?: boolean; dealing?: boolean;
  effectsUsed?: number; effectsTotal?: number; activeTarget?: ScenePosition;
  bought: number; discarded: number; skipped: number;
  rollId: number; resolved: boolean; rolling: boolean; playable: boolean; doubles: boolean;
}
export function characterSnapshot(state: GameState, player: PlayerState, stage: DiceVisualStage, rollId: number, sync?: {epoch?:string;revision?:number;connected?:boolean}): CharacterSnapshot {
  const placement = state.placements?.find(p => p.playerId === player.id && p.confirmed);
  const activeTarget = getPlayerPositions(state.players, state.players[0]?.id).find(s => s.player.id === state.players[state.currentPlayerIndex]?.id)?.position;
  return {
    ...sync, turn: state.turnNumber, bot: player.type === "bot", language: state.language,
    placed: !!placement, place: placement?.place, automatic: placement?.automatic,
    dealing: state.phase === "dealing", activeTarget,
    effectsUsed: player.stats.effectsUsed ?? 0,
    effectsTotal: state.players.reduce((sum, p) => sum + (p.stats.effectsUsed ?? 0), 0),
    playerId: player.id, active: state.players[state.currentPlayerIndex]?.id === player.id,
    winner: state.winnerId === player.id, finished: state.status === "finished",
    bought: player.stats.cardsBought, discarded: player.stats.cardsDiscarded, skipped: player.skipTurns,
    rollId, resolved: stage === "resolved" && state.currentRoll !== null,
    rolling: stage === "preparingRoll" || stage === "spawning" || stage === "rolling" || stage === "settling",
    playable: hasPlayableCard(player.hand, state.currentRoll?.sum),
    doubles: state.currentRoll !== null && state.currentRoll.results[0] === state.currentRoll.results[1],
  };
}
export interface CharacterPlayback {
  previous?: CharacterSnapshot;
  clip: AvatarAnimationState;
  started: number;
  until: number;
  retired?: boolean;
}
export function createCharacterPlayback(): CharacterPlayback { return { clip: "idle", started: 0, until: 0 }; }

/** Visual-only event cursor: never dispatches actions or changes dice results. */
export function advanceCharacterPlayback(memory: CharacterPlayback, next: CharacterSnapshot, now: number): AvatarAnimationState {
  let previous = memory.previous;
  if (previous?.playerId !== next.playerId || (next.dealing && !previous?.dealing)) {
    memory.clip = "idle"; memory.until = 0; memory.retired = false; previous = undefined;
  }
  const priority: Partial<Record<AvatarAnimationState, number>> = { winning: 5, playingCard: 4, drawingCard: 4, happy: 3, disappointed: 3, surprised: 3, passingTurn: 2, attentive: 1 };
  const play = (clip: AvatarAnimationState, seconds: number, force = false) => {
    if (!force && now < memory.until && (priority[memory.clip] ?? 0) > (priority[clip] ?? 0)) return;
    memory.clip = clip; memory.started = now; memory.until = now + seconds;
  };
  memory.previous = next;
  const done = next.placed || next.winner || next.finished;
  if (done || memory.retired) {
    if (!memory.retired) {
      memory.retired = true;
      if (previous) play(next.winner || next.place === 1 ? "winning" : next.placed && !next.automatic ? "happy" : "disappointed", next.winner || next.place === 1 ? 1.45 : 0.95, true);
      else memory.until = 0; // Reconnects do not replay an old placement.
    }
    return now < memory.until ? memory.clip : "finishedIdle";
  }
  if (next.dealing) return "idle";
  if (previous) {
    if (!previous.active && next.active) play("attentive", 0.48);
    if (previous.active && !next.active) play("passingTurn", 0.7);
    if (next.resolved && (!previous.resolved || next.rollId !== previous.rollId)) {
      if (next.active) play(next.playable ? "happy" : "disappointed", 1.2);
      else if (next.doubles) play("surprised", 0.8);
    }
    if ((next.effectsUsed ?? 0) > (previous.effectsUsed ?? 0)) play("happy", 1.0);
    else if ((next.effectsTotal ?? 0) > (previous.effectsTotal ?? 0)) play("surprised", 0.8);
    if (next.skipped > previous.skipped) play("disappointed", 1.1);
    if (next.bought > previous.bought) play("drawingCard", 0.85);
    if (next.discarded > previous.discarded) play("playingCard", 0.95);
  }
  // Card gestures retain ownership/priority even if a dice stage changes.
  if (now < memory.until && (memory.clip === "playingCard" || memory.clip === "drawingCard")) return memory.clip;
  if (next.rolling) return "rollingDice";
  if (now < memory.until) return memory.clip;
  return next.active ? "thinking" : "idle";
}

export const characterPoses: Record<AvatarAnimationState, { head: number; tilt: number; lean: number; arm: number; open: number; mouth: number; look: CharacterLookTarget }> = {
  attentive: { head: 0.02, tilt: -0.025, lean: 0.015, arm: -0.04, open: 0.02, mouth: 1, look: "table" },
  passingTurn: { head: 0.14, tilt: 0.035, lean: -0.012, arm: 0.025, open: 0, mouth: 0.85, look: "active" },
  finishedIdle: { head: 0.06, tilt: 0, lean: -0.01, arm: 0, open: 0, mouth: 1, look: "table" },
  idle: { head: 0.05, tilt: 0, lean: 0, arm: 0, open: 0, mouth: 1, look: "active" },
  thinking: { head: 0.2, tilt: 0.065, lean: 0.025, arm: -0.02, open: 0, mouth: 0.8, look: "hand" },
  rollingDice: { head: 0.09, tilt: 0, lean: 0.04, arm: -0.04, open: 0, mouth: 0.9, look: "dice" },
  drawingCard: { head: 0.12, tilt: -0.035, lean: 0.035, arm: -0.14, open: 0.018, mouth: 1, look: "deck" },
  playingCard: { head: 0.1, tilt: 0.025, lean: 0.045, arm: -0.17, open: 0.025, mouth: 1.2, look: "discard" },
  happy: { head: -0.035, tilt: -0.04, lean: -0.015, arm: -0.07, open: 0.025, mouth: 1.5, look: "dice" },
  surprised: { head: -0.09, tilt: 0, lean: -0.045, arm: -0.08, open: 0.025, mouth: 2.2, look: "dice" },
  disappointed: { head: 0.24, tilt: 0.025, lean: 0.035, arm: 0.035, open: 0, mouth: 0.5, look: "hand" },
  winning: { head: -0.065, tilt: -0.04, lean: -0.035, arm: -0.2, open: 0.04, mouth: 1.7, look: "table" },
};
