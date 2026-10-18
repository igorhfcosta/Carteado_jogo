/**
 * Seletores básicos.
 *
 * Eles evitam espalhar lógica de leitura do estado pelos componentes.
 */

import type { GameState, PlayerState } from "./types";
import { hasPlacement, remainingPlayers } from "./placements";

/** Jogador da vez. */
export function selectCurrentPlayer(state: GameState): PlayerState | undefined {
  return state.players[state.currentPlayerIndex];
}

/** Jogador humano principal da fase 1. */
export function selectHumanPlayer(state: GameState): PlayerState | undefined {
  return state.players.find((player) => player.type === "human");
}

/** Bots atuais. */
export function selectBots(state: GameState): PlayerState[] {
  return state.players.filter((player) => player.type === "bot");
}

/** Quantidade de cartas no baralho numérico. */
export function selectNumericDeckCount(state: GameState): number {
  return state.numericDeck.length;
}

/** Quantidade de cartas no baralho de efeitos. */
export function selectEffectDeckCount(state: GameState): number {
  return state.effectDeck.length;
}

/** Indica se o jogo terminou. */
export function selectIsGameFinished(state: GameState): boolean {
  return state.status === "finished";
}

export const selectRemainingPlayers=(state:GameState)=>remainingPlayers(state.players,state.placements);
export const selectFinishedPlayers=(state:GameState)=>state.players.filter(p=>hasPlacement(p.id,state.placements));
export const selectActivePlayers=(state:GameState)=>state.status==='playing'?selectRemainingPlayers(state):[];
