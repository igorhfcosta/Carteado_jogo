/**
 * Ações aceitas pelo reducer.
 *
 * A regra aqui é:
 * - cada ação descreve uma intenção
 * - o reducer decide como o estado muda
 */

import type {
  CardModel,
  DiceType,
  GameState,
  LanguageCode,
  RollResult,
  TurnLogEntry,
} from "./types";

/** Set de ações suportadas inicialmente. */
export type GameAction =
  | { type: "START_GAME" }
  | { type: "RESET_GAME"; payload?: Partial<GameState> }
  | { type: "SET_LANGUAGE"; payload: LanguageCode }
  | { type: "SET_TABLE_THEME"; payload: string }
  | { type: "SET_DICE_THEME"; payload: string }
  | { type: "TOGGLE_SOUND" }
  | { type: "SET_MUSIC_VOLUME"; payload: number }
  | { type: "SET_EFFECTS_VOLUME"; payload: number }
  | { type: "TOGGLE_MENU" }
  | { type: "OPEN_RULES" }
  | { type: "CLOSE_RULES" }
  | { type: "OPEN_EXIT_CONFIRM" }
  | { type: "CLOSE_EXIT_CONFIRM" }
  | { type: "ADVANCE_PHASE"; payload: GameState["phase"] }
  | { type: "SET_CURRENT_PLAYER_INDEX"; payload: number }
  | { type: "SET_SELECTED_CARD_IDS"; payload: string[] }
  | { type: "SET_SELECTED_DICE"; payload: DiceType[] }
  | { type: "SET_CURRENT_ROLL"; payload: RollResult | null }
  | { type: "SET_WINNER"; payload: string | null }
  | { type: "AWARD_PLACEMENT"; payload: {playerId:string;timestamp:number} }
  | { type: "SET_PLAYERS"; payload: GameState["players"] }
  | { type: "SET_NUMERIC_DECK"; payload: CardModel[] }
  | { type: "SET_EFFECT_DECK"; payload: CardModel[] }
  | { type: "SET_DISCARD_PILE"; payload: CardModel[] }
  | { type: "DRAW_NUMERIC_CARD"; payload: { playerIndex: number; card: CardModel } }
  | { type: "INCREMENT_TURN_NUMBER" }
  | { type: "ADD_LOG_ENTRY"; payload: TurnLogEntry }
  | { type: "CLEAR_LOG" }
  | { type: "SET_DEBUG_LAST_ACTION"; payload: string | null };
