import { createInitialGameState } from "./initialState";
import type { GameAction } from "./actions";
import type { GameState } from "./types";
import { hasPlacement } from "./placements";
import { placementTransition } from "./placementTransition";

function clampVolume(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  if(state.status==='finished' && ['SET_PLAYERS','DRAW_NUMERIC_CARD','SET_CURRENT_PLAYER_INDEX','SET_SELECTED_CARD_IDS','SET_SELECTED_DICE','SET_CURRENT_ROLL','ADVANCE_PHASE','INCREMENT_TURN_NUMBER','SET_NUMERIC_DECK','SET_EFFECT_DECK','SET_DISCARD_PILE'].includes(action.type))return state;
  switch (action.type) {
    case "START_GAME":
      return {
        ...state,
        status: "playing",
        phase: "preDiscard",
        winnerId: null,
        placements: [],
        endReason: null,
        debugLastAction: action.type,
      };

    case "RESET_GAME":
      return {
        ...createInitialGameState(),
        ...action.payload,
        debugLastAction: action.type,
      };

    case "SET_LANGUAGE":
      return {
        ...state,
        language: action.payload,
        debugLastAction: action.type,
      };

    case "SET_TABLE_THEME":
      return {
        ...state,
        tableThemeId: action.payload,
        debugLastAction: action.type,
      };

    case "SET_DICE_THEME":
      return {
        ...state,
        diceThemeId: action.payload,
        debugLastAction: action.type,
      };

    case "TOGGLE_SOUND":
      return {
        ...state,
        sound: { ...state.sound, enabled: !state.sound.enabled },
        debugLastAction: action.type,
      };

    case "SET_MUSIC_VOLUME":
      return {
        ...state,
        sound: { ...state.sound, musicVolume: clampVolume(action.payload) },
        debugLastAction: action.type,
      };

    case "SET_EFFECTS_VOLUME":
      return {
        ...state,
        sound: { ...state.sound, effectsVolume: clampVolume(action.payload) },
        debugLastAction: action.type,
      };

    case "TOGGLE_MENU":
      return {
        ...state,
        ui: { ...state.ui, menuOpen: !state.ui.menuOpen },
        debugLastAction: action.type,
      };

    case "OPEN_RULES":
      return {
        ...state,
        ui: { ...state.ui, showRules: true },
        debugLastAction: action.type,
      };

    case "CLOSE_RULES":
      return {
        ...state,
        ui: { ...state.ui, showRules: false },
        debugLastAction: action.type,
      };

    case "OPEN_EXIT_CONFIRM":
      return {
        ...state,
        ui: { ...state.ui, showExitConfirm: true },
        debugLastAction: action.type,
      };

    case "CLOSE_EXIT_CONFIRM":
      return {
        ...state,
        ui: { ...state.ui, showExitConfirm: false },
        debugLastAction: action.type,
      };

    case "ADVANCE_PHASE":
      return { ...state, phase: action.payload, debugLastAction: action.type };

    case "SET_CURRENT_PLAYER_INDEX":
      if(!state.players[action.payload] || hasPlacement(state.players[action.payload].id,state.placements))return state;
      return {
        ...state,
        currentPlayerIndex: action.payload,
        debugLastAction: action.type,
      };

    case "SET_SELECTED_CARD_IDS":
      return {
        ...state,
        selectedCardIds: action.payload,
        debugLastAction: action.type,
      };

    case "SET_SELECTED_DICE":
      return {
        ...state,
        selectedDice: action.payload,
        debugLastAction: action.type,
      };

    case "SET_CURRENT_ROLL":
      return {
        ...state,
        currentRoll: action.payload,
        debugLastAction: action.type,
      };

    case "AWARD_PLACEMENT":
      return placementTransition(state,action.payload.playerId,action.payload.timestamp);
    case "SET_WINNER":
      return action.payload ? placementTransition(state,action.payload,Date.now()) : state;

    case "SET_PLAYERS":
      return { ...state, players: action.payload.map(player=>hasPlacement(player.id,state.placements)?state.players.find(p=>p.id===player.id)??player:player), debugLastAction: action.type };

    case "SET_NUMERIC_DECK":
      return {
        ...state,
        numericDeck: action.payload,
        debugLastAction: action.type,
      };

    case "SET_EFFECT_DECK":
      return {
        ...state,
        effectDeck: action.payload,
        debugLastAction: action.type,
      };

    case "SET_DISCARD_PILE":
      return { ...state, discardPile: action.payload, debugLastAction: action.type };

    /**
     * 🔥 NOVO: COMPRA DE CARTA
     */
    case "DRAW_NUMERIC_CARD": {
      const { playerIndex, card } = action.payload;

      const players = [...state.players];
      const player = players[playerIndex];
      if(!player || hasPlacement(player.id,state.placements))return state;

      players[playerIndex] = {
        ...player,
        hand: [...player.hand, card],
        stats: {
          ...player.stats,
          cardsBought: player.stats.cardsBought + 1,
        },
      };

      return {
        ...state,
        players,
        debugLastAction: action.type,
      };
    }

    case "INCREMENT_TURN_NUMBER":
      return {
        ...state,
        turnNumber: state.turnNumber + 1,
        debugLastAction: action.type,
      };

    case "ADD_LOG_ENTRY":
      return {
        ...state,
        log: [action.payload, ...state.log],
        debugLastAction: action.type,
      };

    case "CLEAR_LOG":
      return {
        ...state,
        log: [],
        debugLastAction: action.type,
      };

    case "SET_DEBUG_LAST_ACTION":
      return {
        ...state,
        debugLastAction: action.payload,
      };

    default:
      return state;
  }
}
