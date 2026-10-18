/**
 * Tipos centrais do jogo.
 *
 * A ideia desta camada é representar a regra do jogo sem depender da interface.
 * Ou seja: React renderiza o estado, mas a regra vive aqui.
 */

// =========================
// Idioma / temas / UI
// =========================

/** Idiomas aceitos inicialmente. */
export type LanguageCode = "pt-BR" | "en" | "es";

/** Estado geral do jogo. */
export type GameStatus = "idle" | "starting" | "playing" | "finished";

/**
 * Fases do turno.
 *
 * preDiscard -> descarte obrigatório antes da rolagem
 * chooseDice -> escolha dos 2 dados
 * rolling -> animação / resolução da rolagem
 * postRollDiscard -> descarte conforme a soma obtida
 * transition -> troca de turno
 *
 * Mantemos algumas fases mais enxutas agora para acompanhar
 * a evolução gradual da mecânica.
 */
export type TurnPhase =
  | "dealing"
  | "preDiscard"
  | "chooseDice"
  | "rolling"
  | "postRollDiscard"
  | "transition";

/** Posições visuais possíveis na mesa. */
export type PlayerSeat = "bottom" | "top" | "left" | "right";

/** Tipo de jogador. */
export type PlayerType = "human" | "bot";

/** Quantidade de jogadores suportada na partida. */
export type PlayerCount = 2 | 3 | 4;

/** Tipos de dados aceitos pelo jogo. */
export type DiceType = 4 | 6 | 8 | 10;

/** Nível de decisão do bot. */
export type BotDifficulty = "easy" | "hard" | "impossible";

/**
 * Resultado de uma rolagem.
 * Mantemos os dados escolhidos, os valores sorteados e a soma final.
 */
export interface RollResult {
  dice: [DiceType, DiceType];
  results: [number, number];
  sum: number;
}

/** Evento de log exibido para o usuário. */
export interface TurnLogEntry {
  id: string;
  turnNumber: number;
  actorId: string;
  messageKey: string;
  params?: Record<string, string | number>;
  level: "default" | "info" | "success" | "warning" | "danger" | "important";
  timestamp: number;
}

// =========================
// Cartas
// =========================

/**
 * Tipo base de qualquer carta.
 * `visualKey` é útil para:
 * - CSS temático
 * - futura troca para imagem física
 * - i18n de rótulos
 */
export interface BaseCardModel {
  id: string;
  visualKey: string;
}

/** Carta numérica normal. */
export interface NumberCardModel extends BaseCardModel {
  kind: "number";
  value: number;
}

/** Curinga. */
export interface JokerCardModel extends BaseCardModel {
  kind: "joker";
  value: "C";
}

/**
 * Carta de disparo de efeito (+1E).
 * Ela não é o efeito em si. Ela manda comprar uma carta de efeito.
 */
export interface EffectTriggerCardModel extends BaseCardModel {
  kind: "effectTrigger";
  value: "+1E";
}

/** Efeitos armazenáveis na mão. */
export type StoredEffectType =
  | "reroll"
  | "loseTurn"
  | "blockOpponent"
  | "drawNumber";

/** Carta de efeito armazenada na mão do jogador. */
export interface StoredEffectCardModel extends BaseCardModel {
  kind: "storedEffect";
  effect: StoredEffectType;
}

/** União de todos os tipos de carta possíveis no jogo. */
export type CardModel =
  | NumberCardModel
  | JokerCardModel
  | EffectTriggerCardModel
  | StoredEffectCardModel;

// =========================
// Jogadores
// =========================

/** Estatísticas por jogador. */
export interface PlayerStats {
  cardsBought: number;
  cardsDiscarded: number;
  effectsUsed: number;
  rerollsUsed: number;
  blocksApplied: number;
  turnsTaken: number;
}

/** Estado de cada jogador. */
export interface PlayerState {
  id: string;
  name: string;
  /** Optional visual asset ID; absent IDs retain the default character. */
  characterId?: string;
  avatarPath?: string;
  type: PlayerType;
  seat: PlayerSeat;
  hand: CardModel[];
  skipTurns: number;
  stats: PlayerStats;
  wasHuman?: boolean;
  replacedByBot?: boolean;
}

/** Configuração de som da interface. */
export interface SoundSettings {
  enabled: boolean;
  musicVolume: number;
  effectsVolume: number;
}

/** Estado de UI separado do motor do jogo. */
export interface UIState {
  menuOpen: boolean;
  showRules: boolean;
  showExitConfirm: boolean;
}

/**
 * Estado completo do jogo.
 * Esse é o objeto central que o reducer manipula.
 */
export interface GameState {
  placements: import("./placements").Placement[];
  endReason: import("./placements").EndReason;
  status: GameStatus;
  phase: TurnPhase;
  players: PlayerState[];
  currentPlayerIndex: number;
  turnNumber: number;

  numericDeck: CardModel[];
  effectDeck: CardModel[];
  discardPile: CardModel[];

  selectedCardIds: string[];
  selectedDice: DiceType[];
  currentRoll: RollResult | null;

  winnerId: string | null;

  language: LanguageCode;
  tableThemeId: string;
  diceThemeId: string;

  sound: SoundSettings;
  ui: UIState;
  botDifficulty: BotDifficulty;

  log: TurnLogEntry[];

  /**
   * Texto técnico opcional para debug.
   * Ajuda muito durante desenvolvimento.
   */
  debugLastAction: string | null;
}
