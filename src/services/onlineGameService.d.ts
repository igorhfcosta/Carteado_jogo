import type { DiceType } from "../game/state/types";

export function startOnlineGame(roomCode: string): Promise<unknown>;
export function drawCardOnline(roomCode: string): Promise<unknown>;
export function discardBeforeRollOnline(
  roomCode: string,
  cardId: string
): Promise<unknown>;
export function selectDiceOnline(
  roomCode: string,
  diceType: DiceType
): Promise<unknown>;
export function clearSelectedDiceOnline(roomCode: string): Promise<unknown>;
export function rollDiceOnline(roomCode: string): Promise<unknown>;
export function completeRollOnline(
  roomCode: string,
  rollId: string
): Promise<unknown>;
export function discardCardsForSumOnline(
  roomCode: string,
  cardIds: string[]
): Promise<unknown>;
export function passTurnOnline(roomCode: string): Promise<unknown>;
export function useEffectCardOnline(
  roomCode: string,
  effectCardId: string
): Promise<unknown>;
export function leaveRoom(roomCode: string): Promise<void>;
