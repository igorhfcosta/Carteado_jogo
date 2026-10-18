import type {
  GameState,
  PlayerCount,
  PlayerState,
  PlayerStats,
  CardModel,
  NumberCardModel,
  JokerCardModel,
  EffectTriggerCardModel,
  StoredEffectCardModel,
  StoredEffectType,
} from "./types";
import { gameConfig } from "../config/gameConfig";
import { publicAsset } from "../../utils/assets";

function createEmptyStats(): PlayerStats {
  return {
    cardsBought: 0,
    cardsDiscarded: 0,
    effectsUsed: 0,
    rerollsUsed: 0,
    blocksApplied: 0,
    turnsTaken: 0,
  };
}

function shuffleArray<T>(items: T[]): T[] {
  const array = [...items];

  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

/**
 * Baralho numérico:
 * - 2 cópias de cada número de 1 a 20 = 40 cartas
 * - 2 curingas
 * - 8 cartas "Compre uma carta de efeito" (+1E)
 *
 * Total: 50 cartas
 */
function createInitialNumericDeck(): CardModel[] {
  const cards: CardModel[] = [];
  let idCounter = 1;

  for (let copy = 0; copy < 2; copy += 1) {
    for (let value = 1; value <= 20; value += 1) {
      const card: NumberCardModel = {
        id: `n-${idCounter++}`,
        kind: "number",
        value,
        visualKey: String(value),
      };

      cards.push(card);
    }
  }

  for (let i = 0; i < 2; i += 1) {
    const joker: JokerCardModel = {
      id: `j-${idCounter++}`,
      kind: "joker",
      value: "C",
      visualKey: "C",
    };

    cards.push(joker);
  }

  for (let i = 0; i < 8; i += 1) {
    const effectTrigger: EffectTriggerCardModel = {
      id: `e-${idCounter++}`,
      kind: "effectTrigger",
      value: "+1E",
      visualKey: "+1E",
    };

    cards.push(effectTrigger);
  }

  return shuffleArray(cards);
}

/**
 * Baralho de efeitos:
 * - 2 Rolar novamente
 * - 2 Perder a vez
 * - 2 Bloquear oponente
 * - 2 Comprar carta numérica
 *
 * Total: 8 cartas
 */
function createInitialEffectDeck(): StoredEffectCardModel[] {
  const cards: StoredEffectCardModel[] = [];

  const effects: StoredEffectType[] = [
    "reroll",
    "loseTurn",
    "blockOpponent",
    "drawNumber",
  ];

  let idCounter = 1;

  effects.forEach((effect) => {
    for (let copy = 0; copy < 2; copy += 1) {
      cards.push({
        id: `ef-${idCounter++}`,
        kind: "storedEffect",
        effect,
        visualKey: effect,
      });
    }
  });

  return shuffleArray(cards);
}

function createInitialPlayers(
  humanHand: CardModel[],
  botHand: CardModel[]
): PlayerState[] {
  return [
    {
      id: "player-1",
      name: "Você",
      avatarPath: publicAsset("avatar/avatar1.png"),
      type: "human",
      seat: "bottom",
      hand: humanHand,
      skipTurns: 0,
      stats: createEmptyStats(),
    },
    {
      id: "bot-1",
      name: "Igor Bot",
      avatarPath: publicAsset("avatar/bot.png"),
      type: "bot",
      seat: "top",
      hand: botHand,
      skipTurns: 0,
      stats: createEmptyStats(),
    },
  ];
}

const BOT_PROFILES: Array<Pick<PlayerState, "id" | "name" | "avatarPath" | "seat">> = [
  {
    id: "bot-1",
    name: "Igor Bot",
    avatarPath: publicAsset("avatar/bot.png"),
    seat: "top",
  },
  {
    id: "bot-2",
    name: "Luna Bot",
    avatarPath: publicAsset("avatar/avatar3.png"),
    seat: "left",
  },
  {
    id: "bot-3",
    name: "Orion Bot",
    avatarPath: publicAsset("avatar/avatar4.png"),
    seat: "right",
  },
];

function getBotSeat(index: number, playerCount: PlayerCount): PlayerState["seat"] {
  if (index === 0) return "top";
  if (playerCount === 3) return "left";
  return index === 1 ? "left" : "right";
}

function getSafePlayerCount(playerCount?: PlayerCount): PlayerCount {
  if (playerCount === 3 || playerCount === 4) return playerCount;
  return 2;
}

function createInitialPlayersForCount(
  playerHands: CardModel[][],
  playerCount: PlayerCount
): PlayerState[] {
  const basePlayers = createInitialPlayers(playerHands[0] ?? [], playerHands[1] ?? []);
  const human = {
    ...basePlayers[0],
    hand: playerHands[0] ?? [],
  };

  const bots = BOT_PROFILES.slice(0, playerCount - 1).map((bot, index) => ({
    ...bot,
    type: "bot" as const,
    seat: getBotSeat(index, playerCount),
    hand: playerHands[index + 1] ?? [],
    skipTurns: 0,
    stats: createEmptyStats(),
  }));

  return [human, ...bots];
}

interface CreateInitialGameStateOptions {
  playerCount?: PlayerCount;
}

export function createInitialGameState(
  options: CreateInitialGameStateOptions = {}
): GameState {
  const numericDeck = createInitialNumericDeck();
  const effectDeck = createInitialEffectDeck();
  const handSize = gameConfig.startingHandSize;
  const playerCount = getSafePlayerCount(options.playerCount);

  const playerHands = Array.from({ length: playerCount }, (_, index) =>
    numericDeck.slice(index * handSize, (index + 1) * handSize)
  );
  const remainingNumericDeck = numericDeck.slice(handSize * playerCount);

  return {
    status: "idle",
    phase: "preDiscard",
    players: createInitialPlayersForCount(playerHands, playerCount),
    currentPlayerIndex: 0,
    turnNumber: 1,

    numericDeck: remainingNumericDeck,
    effectDeck,
    discardPile: [],

    selectedCardIds: [],
    selectedDice: [],
    currentRoll: null,

    winnerId: null,
    placements: [],
    endReason: null,

    language: "pt-BR",
    tableThemeId: "classic-purple",
    diceThemeId: "classic-ivory",

    sound: {
      enabled: true,
      musicVolume: 0.5,
      effectsVolume: 0.8,
    },

    ui: {
      menuOpen: false,
      showRules: false,
      showExitConfirm: false,
    },

    botDifficulty: "easy",

    log: [],
    debugLastAction: null,
  };
}

export const initialGameState: GameState = createInitialGameState();
