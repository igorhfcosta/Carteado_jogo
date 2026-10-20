import { restoreUserPreferences, userPreferences, subscribeUserPreferences } from "../components/hud/userPreferences";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { gameReducer } from "../game/state/gameReducer";
import { createInitialGameState, initialGameState } from "../game/state/initialState";
import { gameConfig } from "../game/config/gameConfig";
import { isValidDiceRoll, type DiceRollDriver } from "../game/presentation/diceRollDriver";
import { getWinner } from "../game/state/victory";
import { hasPlacement, remainingPlayers, nextActivePlayerId, seatTurnOrder } from "../game/state/placements";
import {
  canDiscardCardsForSum,
  getPlayableCards,
  isPlayableCard,
} from "../game/rules/gameRules";
import { canPlayerPassTurn } from "../game/rules/turnValidation";
import { translate } from "../i18n";
import { publicAsset } from "../utils/assets";
import type {
  CardModel,
  BotDifficulty,
  DiceType,
  LanguageCode,
  PlayerCount,
  StoredEffectCardModel,
  StoredEffectType,
  TurnPhase,
  TurnLogEntry,
  GameState,
} from "../game/state/types";

type DrawAnimation = {
  id: string;
  kind: "draw";
  from: "numericDeck" | "effectDeck";
  to: "human" | "bot";
} | {
  id: string;
  kind: "discard";
  from: "human" | "bot";
} | {
  id: string;
  kind: "effectReveal";
  from: "human" | "bot";
  cardImage: string;
  messageKey: string;
  params?: Record<string, string | number>;
} | null;

type FloatingNotice = {
  id: string;
  messageKey: string;
  params?: Record<string, string | number>;
  tone: "turn" | "effect";
} | null;

type EffectTriggerResult = {
  players: ReturnType<typeof createInitialGameState>["players"];
  logs: TurnLogEntry[];
  drawnEffectCard?: StoredEffectCardModel;
};

type StartGameProfile = {
  name: string;
  avatarPath: string;
  botDifficulty: BotDifficulty;
  playerCount: PlayerCount;
};

function createRuntimeId(prefix: string) {
  const randomId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return `${prefix}-${randomId}`;
}

function getCurrentPlayerCount(players: ReturnType<typeof createInitialGameState>["players"]): PlayerCount {
  if (players.length === 3 || players.length === 4) return players.length;
  return 2;
}

function getTimestamp() {
  return Date.now();
}

function getRandomItem<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)];
}

function getNumberCardValue(card: CardModel) {
  return card.kind === "number" ? card.value : null;
}

function getDiceSumWays(dieA: DiceType, dieB: DiceType, target: number) {
  let ways = 0;

  for (let valueA = 1; valueA <= dieA; valueA += 1) {
    for (let valueB = 1; valueB <= dieB; valueB += 1) {
      if (valueA + valueB === target) ways += 1;
    }
  }

  return ways;
}

function getDicePairScore(
  dice: [DiceType, DiceType],
  hand: CardModel[],
  difficulty: BotDifficulty
) {
  return hand.reduce((score, card) => {
    if (card.kind === "joker") return score + (difficulty === "impossible" ? 2 : 1);

    const value = getNumberCardValue(card);
    if (value === null) return score;

    const ways = getDiceSumWays(dice[0], dice[1], value);
    return score + ways * (difficulty === "impossible" ? 1.4 : 1);
  }, 0);
}

function getBestBotDicePair(
  hand: CardModel[],
  difficulty: BotDifficulty
): [DiceType, DiceType] {
  const dicePool = gameConfig.availableDice;
  const pairs: [DiceType, DiceType][] = [];

  dicePool.forEach((dieA, index) => {
    dicePool.slice(index + 1).forEach((dieB) => {
      pairs.push([dieA, dieB]);
    });
  });

  const rankedPairs = pairs
    .map((dice) => ({
      dice,
      score: getDicePairScore(dice, hand, difficulty),
    }))
    .sort((a, b) => b.score - a.score);

  if (difficulty === "hard") {
    return getRandomItem(rankedPairs.slice(0, Math.min(3, rankedPairs.length))).dice;
  }

  return rankedPairs[0]?.dice ?? [4, 6];
}

function getBotDecisionDelay(phase: TurnPhase, difficulty: BotDifficulty) {
  const baseDelay =
    phase === "chooseDice" ? 1500 : phase === "postRollDiscard" ? 1350 : 1200;
  const difficultyBonus =
    difficulty === "easy" ? 350 : difficulty === "hard" ? 650 : 900;
  const jitter = Math.floor(Math.random() * 520);

  return baseDelay + difficultyBonus + jitter;
}

function getBotPreRollDiscard(
  hand: CardModel[],
  difficulty: BotDifficulty
) {
  if (difficulty === "easy") return hand[0];

  const effectTrigger = hand.find((card) => card.kind === "effectTrigger");
  if (effectTrigger) return effectTrigger;

  const rankedCards = [...hand].sort((a, b) => {
    const getKeepScore = (card: CardModel) => {
      if (card.kind === "joker") return 100;
      if (card.kind === "storedEffect") return 90;
      if (card.kind === "effectTrigger") return 80;

      const value = card.value;
      const bestWays = gameConfig.availableDice.reduce((best, dieA, index) => {
        const pairBest = gameConfig.availableDice
          .slice(index + 1)
          .reduce(
            (innerBest, dieB) =>
              Math.max(innerBest, getDiceSumWays(dieA, dieB, value)),
            0
          );
        return Math.max(best, pairBest);
      }, 0);

      return bestWays;
    };

    return getKeepScore(a) - getKeepScore(b);
  });

  return rankedCards[0] ?? hand[0];
}

function rollDie(sides: DiceType) {
  return Math.floor(Math.random() * sides) + 1;
}

function getStoredEffectCardImage(effect: StoredEffectType) {
  if (effect === "reroll") return publicAsset("cards/fronts/reroll.webp");
  if (effect === "loseTurn") return publicAsset("cards/fronts/lose-turn.webp");
  if (effect === "blockOpponent") {
    return publicAsset("cards/fronts/block-opponent.webp");
  }
  if (effect === "drawNumber") return publicAsset("cards/fronts/draw-number.webp");
  return publicAsset("cards/fronts/effect-trigger.webp");
}

function createTurnLogEntry({
  actorId,
  level = "default",
  messageKey,
  params,
  turnNumber,
}: {
  actorId: string;
  level?: TurnLogEntry["level"];
  messageKey: string;
  params?: TurnLogEntry["params"];
  turnNumber: number;
}): TurnLogEntry {
  return {
    id: createRuntimeId("log"),
    turnNumber,
    actorId,
    messageKey,
    params,
    level,
    timestamp: getTimestamp(),
  };
}

export function useGame(options: {
  prepareInitialState?: (state: GameState) => GameState;
  initialSettings?: Pick<GameState, 'language' | 'sound'>;
} = {}) {
  const [state, dispatch] = useReducer(gameReducer, { ...initialGameState, ...options.initialSettings }, restoreUserPreferences);
  const autoDrawKeyRef = useRef<string | null>(null);
  const dealTimeoutIdsRef = useRef<number[]>([]);
  const noticeTimeoutRef = useRef<number | null>(null);
  const resolvingRollRef = useRef(false);
  const diceRollDriverRef = useRef<DiceRollDriver | null>(null);
  const rollGenerationRef = useRef(0);
  const passingTurnRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const latestStateRef = useRef(state);
  const preferencesSource=useRef(Symbol('game-preferences'));
  useEffect(()=>subscribeUserPreferences(source=>{
    if(source===preferencesSource.current)return;
    const saved=userPreferences.read(),current=latestStateRef.current;
    if(saved.language&&saved.language!==current.language)dispatch({type:'SET_LANGUAGE',payload:saved.language});
    if(saved.volume!==undefined&&saved.volume!==current.sound.effectsVolume){
      dispatch({type:'SET_MUSIC_VOLUME',payload:saved.volume});
      dispatch({type:'SET_EFFECTS_VOLUME',payload:saved.volume});
    }
  }),[]);
  const [drawAnimation, setDrawAnimation] = useState<DrawAnimation>(null);
  const [floatingNotice, setFloatingNotice] = useState<FloatingNotice>(null);

  useLayoutEffect(() => {
    latestStateRef.current = state;
    if (state.phase === "dealing" || state.status !== "playing") {
      passingTurnRef.current = null;
    }
  }, [state]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      rollGenerationRef.current += 1;
      resolvingRollRef.current = false;
      dealTimeoutIdsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
      if (noticeTimeoutRef.current !== null) window.clearTimeout(noticeTimeoutRef.current);
    };
  }, []);

  const setDiceRollDriver = useCallback((driver: DiceRollDriver | null) => {
    if (diceRollDriverRef.current === driver) return;
    diceRollDriverRef.current = driver;
    rollGenerationRef.current += 1;
    const wasRolling = resolvingRollRef.current;
    resolvingRollRef.current = false;

    // Switching presentations cancels an unfinished roll instead of inventing a face.
    const latest = latestStateRef.current;
    if (wasRolling && mountedRef.current && latest.status === "playing" && !hasPlacement(latest.players[latest.currentPlayerIndex]?.id,latest.placements)) {
      dispatch({ type: "SET_CURRENT_ROLL", payload: null });
      dispatch({ type: "ADVANCE_PHASE", payload: "chooseDice" });
    }
  }, []);

  const currentPlayer = state.players[state.currentPlayerIndex];
  const humanPlayer = state.players[0];
  const canAct=state.status==='playing' && !hasPlacement(currentPlayer.id,state.placements);
  function isCurrentActor(actorId=currentPlayer.id, turn=state.turnNumber) {
    const latest=latestStateRef.current;
    return mountedRef.current && latest.status==='playing' && latest.turnNumber===turn &&
      latest.players[latest.currentPlayerIndex]?.id===actorId && !hasPlacement(actorId,latest.placements);
  }
  const t = (
    key: string,
    params?: Record<string, string | number | undefined>
  ) => translate(state.language, key, params);

  function triggerDrawAnimation(
    from: "numericDeck" | "effectDeck",
    to: "human" | "bot"
  ) {
    const animationId = createRuntimeId("draw");

    setDrawAnimation({
      id: animationId,
      kind: "draw",
      from,
      to,
    });

    window.setTimeout(() => {
      setDrawAnimation((current) =>
        current?.id === animationId ? null : current
      );
    }, 650);
  }

  const getNextPlayerIndex = (players: typeof state.players = state.players, currentIndex = state.currentPlayerIndex) => {
    const next=nextActivePlayerId(seatTurnOrder(players),players[currentIndex].id,state.placements);
    return next ? players.findIndex(p=>p.id===next) : currentIndex;
  };

  function clearDealTimeouts() {
    rollGenerationRef.current += 1;
    dealTimeoutIdsRef.current.forEach((timeoutId) => {
      window.clearTimeout(timeoutId);
    });
    dealTimeoutIdsRef.current = [];
    resolvingRollRef.current = false;
  }

  function triggerDiscardAnimation(from: "human" | "bot") {
    const animationId = createRuntimeId("discard");

    setDrawAnimation({
      id: animationId,
      kind: "discard",
      from,
    });

    window.setTimeout(() => {
      setDrawAnimation((current) =>
        current?.id === animationId ? null : current
      );
    }, 650);
  }

  function triggerEffectRevealAnimation(
    from: "human" | "bot",
    cardImage: string,
    messageKey: string,
    params?: Record<string, string | number>
  ) {
    const animationId = createRuntimeId("effect-reveal");

    setDrawAnimation({
      id: animationId,
      kind: "effectReveal",
      from,
      cardImage,
      messageKey,
      params,
    });

    window.setTimeout(() => {
      setDrawAnimation((current) =>
        current?.id === animationId ? null : current
      );
    }, 2500);
  }

  function clearNoticeTimeout() {
    if (noticeTimeoutRef.current !== null) {
      window.clearTimeout(noticeTimeoutRef.current);
      noticeTimeoutRef.current = null;
    }
  }

  function triggerFloatingNotice(
    messageKey: string,
    tone: "turn" | "effect",
    params?: Record<string, string | number>
  ) {
    clearNoticeTimeout();

    const noticeId = createRuntimeId("notice");
    setFloatingNotice({
      id: noticeId,
      messageKey,
      params,
      tone,
    });

    noticeTimeoutRef.current = window.setTimeout(() => {
      setFloatingNotice((current) => (current?.id === noticeId ? null : current));
      noticeTimeoutRef.current = null;
    }, 2200);
  }

  function createLogEntry(
    messageKey: string,
    level: TurnLogEntry["level"] = "default",
    actorId: string = currentPlayer.id,
    params?: TurnLogEntry["params"]
  ): TurnLogEntry {
    return createTurnLogEntry({
      turnNumber: state.turnNumber,
      actorId,
      messageKey,
      level,
      params,
    });
  }

  function finishGameIfAnyWinner(players: typeof state.players): boolean {
    const latest=latestStateRef.current;
    const winner=getWinner(remainingPlayers(players,latest.placements));
    if(!winner || latest.status!=='playing' || latest.phase==='dealing')return false;
    clearDealTimeouts();
    dispatch({type:'SET_PLAYERS',payload:players});
    dispatch({type:'AWARD_PLACEMENT',payload:{playerId:winner.id,timestamp:Date.now()}});
    return true;
  }

  function getEffectName(effect: StoredEffectType) {
    return translate(state.language, `effects.${effect}`);
  }

  useEffect(() => {
    if (state.status !== "playing" || state.phase === "dealing") {
      return;
    }

    finishGameIfAnyWinner(state.players);
  // A checagem global protege contra qualquer caminho assíncrono que zere uma mão.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.players, state.status, state.phase, state.placements]);

  useEffect(() => {
    if (state.status === "playing" && state.turnNumber > 200) {
      console.warn("Turno muito alto sem vencedor. Verificar estado da partida.");
    }
  }, [state.status, state.turnNumber, state.placements]);

  function applyEffectTrigger(
    actorIndex: number,
    playersBase: typeof state.players
  ): EffectTriggerResult {
    if (state.effectDeck.length === 0) {
      return {
        players: playersBase,
        logs: [
          createLogEntry(
            "log.effectDeckEmpty",
            "warning",
            playersBase[actorIndex].id
          ),
        ],
      };
    }

    const players = [...playersBase];
    const actor = players[actorIndex];

    const [effectCard, ...restEffectDeck] =
      state.effectDeck as StoredEffectCardModel[];

    players[actorIndex] = {
      ...actor,
      hand: [...actor.hand, effectCard],
      stats: {
        ...actor.stats,
        effectsUsed: actor.stats.effectsUsed + 1,
      },
    };

    triggerDrawAnimation(
      "effectDeck",
      actor.type === "human" ? "human" : "bot"
    );

    dispatch({
      type: "SET_EFFECT_DECK",
      payload: restEffectDeck,
    });

    const logs: TurnLogEntry[] = [
      createLogEntry("log.usedEffectTrigger", "important", actor.id, {
        player: actor.name,
      }),
      createLogEntry(
        "log.receivedEffect",
        "success",
        actor.id,
        {
          player: actor.name,
          effect: getEffectName(effectCard.effect),
        }
      ),
    ];

    return { players, logs, drawnEffectCard: effectCard };
  }

  function playStoredEffectCard(effectCard: StoredEffectCardModel) {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (selectedCards.length !== 1) return;
    if (effectCard.effect === "loseTurn") return;

    if (effectCard.effect === "reroll" && !state.currentRoll) {
      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry(
          "log.effectNeedsRoll",
          "warning",
          currentPlayer.id,
          {
            player: currentPlayer.name,
            effect: getEffectName(effectCard.effect),
          }
        ),
      });
      return;
    }

    const actor = state.players[state.currentPlayerIndex];
    const effectName = getEffectName(effectCard.effect);
    const phaseBeforeReveal = state.phase;

    dispatch({ type: "SET_SELECTED_CARD_IDS", payload: [] });
    dispatch({ type: "ADVANCE_PHASE", payload: "transition" });
    triggerEffectRevealAnimation(
      actor.type === "human" ? "human" : "bot",
      getStoredEffectCardImage(effectCard.effect),
      "notice.effectUsed",
      {
        player: actor.name,
        effect: effectName,
      }
    );

    const timeoutId = window.setTimeout(() => {
      resolveStoredEffectCard(effectCard, phaseBeforeReveal);
    }, 2300);

    dealTimeoutIdsRef.current.push(timeoutId);
  }

  function resolveStoredEffectCard(
    effectCard: StoredEffectCardModel,
    phaseBeforeReveal: typeof state.phase
  ) {
    if(!isCurrentActor())return;
    const updatedPlayers = [...state.players];
    let updatedDeck = [...state.numericDeck];

    const actorIndex = state.currentPlayerIndex;
    const actor = updatedPlayers[actorIndex];
    const opponentIndex = getNextPlayerIndex(updatedPlayers, actorIndex);
    const opponent = updatedPlayers[opponentIndex];
    const effectName = getEffectName(effectCard.effect);

    updatedPlayers[actorIndex] = {
      ...actor,
      hand: actor.hand.filter((card) => card.id !== effectCard.id),
      stats: {
        ...actor.stats,
        effectsUsed: actor.stats.effectsUsed + 1,
      },
    };

    dispatch({
      type: "SET_DISCARD_PILE",
      payload: [effectCard, ...state.discardPile],
    });

    if (effectCard.effect === "drawNumber") {
      if (updatedDeck.length === 0) {
        dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
        dispatch({ type: "ADVANCE_PHASE", payload: phaseBeforeReveal });
        dispatch({
          type: "ADD_LOG_ENTRY",
          payload: createLogEntry(
            "log.effectDeckEmptyOnDraw",
            "warning",
            actor.id,
            {
              player: actor.name,
              effect: effectName,
            }
          ),
        });
        finishGameIfAnyWinner(updatedPlayers);
        return;
      }

      const [drawnCard, ...restDeck] = updatedDeck;
      updatedDeck = restDeck;

      triggerDrawAnimation(
        "numericDeck",
        actor.type === "human" ? "human" : "bot"
      );

      updatedPlayers[actorIndex] = {
        ...updatedPlayers[actorIndex],
        hand: [...updatedPlayers[actorIndex].hand, drawnCard],
        stats: {
          ...updatedPlayers[actorIndex].stats,
          cardsBought: updatedPlayers[actorIndex].stats.cardsBought + 1,
        },
      };

      dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
      dispatch({ type: "SET_NUMERIC_DECK", payload: updatedDeck });
      dispatch({ type: "ADVANCE_PHASE", payload: phaseBeforeReveal });

      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry(
          "log.drewWithEffect",
          "success",
          actor.id,
          {
            player: actor.name,
            effect: effectName,
          }
        ),
      });

      finishGameIfAnyWinner(updatedPlayers);
      return;
    }

    if (effectCard.effect === "blockOpponent") {
      updatedPlayers[opponentIndex] = {
        ...opponent,
        skipTurns: opponent.skipTurns + 1,
      };
      updatedPlayers[actorIndex] = {
        ...updatedPlayers[actorIndex],
        stats: {
          ...updatedPlayers[actorIndex].stats,
          blocksApplied: updatedPlayers[actorIndex].stats.blocksApplied + 1,
        },
      };

      dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
      dispatch({ type: "ADVANCE_PHASE", payload: phaseBeforeReveal });

      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry(
          "log.opponentWillSkip",
          "warning",
          actor.id,
          {
            player: actor.name,
            effect: effectName,
            opponent: opponent.name,
          }
        ),
      });

      finishGameIfAnyWinner(updatedPlayers);
      return;
    }

    if (effectCard.effect === "reroll") {
      updatedPlayers[actorIndex] = {
        ...updatedPlayers[actorIndex],
        stats: {
          ...updatedPlayers[actorIndex].stats,
          rerollsUsed: updatedPlayers[actorIndex].stats.rerollsUsed + 1,
        },
      };

      dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
      dispatch({ type: "SET_CURRENT_ROLL", payload: null });
      dispatch({ type: "SET_SELECTED_DICE", payload: [] });
      dispatch({ type: "ADVANCE_PHASE", payload: "chooseDice" });

      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry(
          "log.rerollEffect",
          "important",
          actor.id,
          {
            player: actor.name,
            effect: effectName,
          }
        ),
      });

      finishGameIfAnyWinner(updatedPlayers);
      return;
    }
  }

  function playBotStoredEffectCard(
    effectCard: StoredEffectCardModel,
    phaseAfterReveal: typeof state.phase
  ) {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "bot") return;
    if (effectCard.effect === "loseTurn") return;

    triggerEffectRevealAnimation(
      "bot",
      getStoredEffectCardImage(effectCard.effect),
      "notice.effectUsed",
      {
        player: currentPlayer.name,
        effect: getEffectName(effectCard.effect),
      }
    );

    dispatch({ type: "ADVANCE_PHASE", payload: "transition" });

    const timeoutId = window.setTimeout(() => {
      resolveStoredEffectCard(effectCard, phaseAfterReveal);
    }, 2300);

    dealTimeoutIdsRef.current.push(timeoutId);
  }

  function playEffectTriggerCard(effectTriggerCard: CardModel) {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (effectTriggerCard.kind !== "effectTrigger") return;

    const updatedPlayers = [...state.players];
    updatedPlayers[state.currentPlayerIndex] = {
      ...currentPlayer,
      hand: currentPlayer.hand.filter((card) => card.id !== effectTriggerCard.id),
      stats: {
        ...currentPlayer.stats,
        cardsDiscarded: currentPlayer.stats.cardsDiscarded + 1,
      },
    };

    const phaseAfterReveal = state.phase;

    dispatch({ type: "SET_SELECTED_CARD_IDS", payload: [] });
    dispatch({ type: "ADVANCE_PHASE", payload: "transition" });
    triggerEffectRevealAnimation(
      currentPlayer.type === "human" ? "human" : "bot",
      publicAsset("cards/fronts/effect-trigger.webp"),
      "notice.effectUsed",
      {
        player: currentPlayer.name,
        effect: t("ui.drawEffectCard"),
      }
    );

    const timeoutId = window.setTimeout(() => {
      resolveEffectTriggerCard(
        state.currentPlayerIndex,
        updatedPlayers,
        effectTriggerCard,
        state.discardPile,
        phaseAfterReveal
      );
    }, 2300);

    dealTimeoutIdsRef.current.push(timeoutId);
  }

  function resolveEffectTriggerCard(
    actorIndex: number,
    playersAfterTriggerRemoved: typeof state.players,
    effectTriggerCard: CardModel,
    discardPileBase: CardModel[],
    phaseAfterResolve: typeof state.phase
  ) {
    if(!isCurrentActor(playersAfterTriggerRemoved[actorIndex]?.id))return;
    const discardPileWithTrigger = [effectTriggerCard, ...discardPileBase];
    dispatch({
      type: "SET_DISCARD_PILE",
      payload: discardPileWithTrigger,
    });

    const result = applyEffectTrigger(actorIndex, playersAfterTriggerRemoved);
    const updatedPlayers = result.players;

    dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
    dispatch({ type: "SET_SELECTED_CARD_IDS", payload: [] });

    result.logs.forEach((log) => {
      dispatch({ type: "ADD_LOG_ENTRY", payload: log });
    });

    if (finishGameIfAnyWinner(updatedPlayers)) return;

    if (result.drawnEffectCard?.effect === "loseTurn") {
      dispatch({ type: "ADVANCE_PHASE", payload: "transition" });
      scheduleLoseTurnPenalty(
        actorIndex,
        updatedPlayers,
        result.drawnEffectCard,
        discardPileWithTrigger
      );
      return;
    }

    dispatch({ type: "ADVANCE_PHASE", payload: phaseAfterResolve });

    finishGameIfAnyWinner(updatedPlayers);
  }

  useEffect(() => {
    if (!canAct) return;
    if (state.phase !== "preDiscard") return;
    if (getWinner(remainingPlayers(state.players,state.placements))) return;
    if (state.numericDeck.length === 0) return;

    const playerIndex = state.currentPlayerIndex;
    const player = state.players[playerIndex];
    const autoDrawKey = `${state.turnNumber}-${player.id}`;

    if (autoDrawKeyRef.current === autoDrawKey) return;

    const [card, ...restDeck] = state.numericDeck;

    triggerDrawAnimation(
      "numericDeck",
      player.type === "human" ? "human" : "bot"
    );

    dispatch({
      type: "DRAW_NUMERIC_CARD",
      payload: { playerIndex, card },
    });

    dispatch({
      type: "SET_NUMERIC_DECK",
      payload: restDeck,
    });

    dispatch({
      type: "ADD_LOG_ENTRY",
      payload: createTurnLogEntry({
        actorId: player.id,
        level: "info",
        messageKey: "log.boughtCard",
        params: { player: player.name },
        turnNumber: state.turnNumber,
      }),
    });

    autoDrawKeyRef.current = autoDrawKey;
  }, [
    state.phase,
    state.turnNumber,
    state.currentPlayerIndex,
    state.players,
    state.numericDeck,
    state.placements,
    canAct,
  ]);

  const passTurn = (playersOverride?: typeof state.players, automatic = false) => {
    if (!canAct || !isCurrentActor()) return;
    const latest = latestStateRef.current;
    if (!automatic && playersOverride === undefined && !canPlayerPassTurn(latest)) return;
    const turnKey = `${latest.turnNumber}:${latest.players[latest.currentPlayerIndex]?.id}`;
    if (passingTurnRef.current === turnKey) return;
    passingTurnRef.current = turnKey;
    resolvingRollRef.current = false;

    if (finishGameIfAnyWinner(playersOverride ? [...playersOverride] : state.players)) {
      return;
    }

    let nextPlayerIndex = getNextPlayerIndex(
      playersOverride ? [...playersOverride] : state.players,
      state.currentPlayerIndex
    );
    const updatedPlayers = playersOverride
      ? [...playersOverride]
      : [...state.players];
    const turnActor = updatedPlayers[state.currentPlayerIndex];

    updatedPlayers[state.currentPlayerIndex] = {
      ...turnActor,
      stats: {
        ...turnActor.stats,
        turnsTaken: turnActor.stats.turnsTaken + 1,
      },
    };

    dispatch({
      type: "ADD_LOG_ENTRY",
      payload: createLogEntry("log.passedTurn", "info", currentPlayer.id, {
        player: currentPlayer.name,
      }),
    });

    let checkedPlayers = 0;
    while (
      updatedPlayers[nextPlayerIndex]?.skipTurns > 0 &&
      checkedPlayers < updatedPlayers.length
    ) {
      const nextPlayer = updatedPlayers[nextPlayerIndex];
      updatedPlayers[nextPlayerIndex] = {
        ...nextPlayer,
        skipTurns: nextPlayer.skipTurns - 1,
      };

      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry(
          "log.skippedTurn",
          "warning",
          nextPlayer.id,
          { player: nextPlayer.name }
        ),
      });

      nextPlayerIndex = getNextPlayerIndex(updatedPlayers, nextPlayerIndex);
      checkedPlayers += 1;
    }

    dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
    dispatch({ type: "SET_SELECTED_CARD_IDS", payload: [] });
    dispatch({ type: "SET_CURRENT_ROLL", payload: null });
    dispatch({ type: "SET_SELECTED_DICE", payload: [] });

    dispatch({
      type: "SET_CURRENT_PLAYER_INDEX",
      payload: nextPlayerIndex,
    });

    const activePlayer = updatedPlayers[nextPlayerIndex];
    triggerFloatingNotice(
      activePlayer.type === "human" ? "notice.yourTurn" : "notice.opponentTurn",
      "turn",
      { player: activePlayer.name }
    );

    dispatch({ type: "ADVANCE_PHASE", payload: "preDiscard" });
    dispatch({ type: "INCREMENT_TURN_NUMBER" });
  };

  function scheduleLoseTurnPenalty(
    actorIndex: number,
    playersWithEffectCard: typeof state.players,
    effectCard: StoredEffectCardModel,
    discardPileBase: CardModel[]
  ) {
    const actor = playersWithEffectCard[actorIndex];
    const timeoutId = window.setTimeout(() => {
      if(!isCurrentActor(actor.id))return;
      const noticeKey =
        actor.type === "human" ? "notice.youLostTurn" : "notice.playerLostTurn";

      triggerEffectRevealAnimation(
        actor.type === "human" ? "human" : "bot",
        getStoredEffectCardImage(effectCard.effect),
        noticeKey,
        { player: actor.name }
      );

      const discardTimeoutId = window.setTimeout(() => {
      if(!isCurrentActor(actor.id))return;
      const playersWithoutEffectCard = [...playersWithEffectCard];
      const currentActor = playersWithoutEffectCard[actorIndex];

      playersWithoutEffectCard[actorIndex] = {
        ...currentActor,
        hand: currentActor.hand.filter((card) => card.id !== effectCard.id),
        stats: {
          ...currentActor.stats,
          cardsDiscarded: currentActor.stats.cardsDiscarded + 1,
        },
      };

      dispatch({
        type: "SET_DISCARD_PILE",
        payload: [effectCard, ...discardPileBase],
      });

      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry("log.lostTurnEffect", "warning", actor.id, {
          player: actor.name,
          effect: getEffectName(effectCard.effect),
        }),
      });

      if (finishGameIfAnyWinner(playersWithoutEffectCard)) return;

      passTurn(playersWithoutEffectCard);
      }, 2300);

      dealTimeoutIdsRef.current.push(discardTimeoutId);
    }, 850);

    dealTimeoutIdsRef.current.push(timeoutId);
  }

  function resolveRollWithAnimation(
    dice: [DiceType, DiceType],
    actorName: string,
    actorId?: string
  ) {
    if (resolvingRollRef.current) return;
    resolvingRollRef.current = true;
    const generation = ++rollGenerationRef.current;
    const rollingActorId = actorId ?? currentPlayer.id;
    const rollingTurnNumber = state.turnNumber;

    dispatch({ type: "ADVANCE_PHASE", payload: "rolling" });

    const isCurrentRoll = () => {
      const latest = latestStateRef.current;
      return mountedRef.current &&
        generation === rollGenerationRef.current &&
        latest.status === "playing" && !hasPlacement(latest.players[latest.currentPlayerIndex]?.id,latest.placements) &&
        latest.turnNumber === rollingTurnNumber &&
        latest.players[latest.currentPlayerIndex]?.id === rollingActorId;
    };

    const completeRoll = (results: [number, number]) => {
      if (!isCurrentRoll()) return;
      resolvingRollRef.current = false;
      const sum = results[0] + results[1];

      dispatch({
        type: "SET_CURRENT_ROLL",
        payload: {
          dice,
          results,
          sum,
        },
      });

      dispatch({ type: "ADVANCE_PHASE", payload: "postRollDiscard" });

      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry(
          "log.rolled",
          "important",
          actorId,
          {
            player: actorName,
            dieA: dice[0],
            dieB: dice[1],
            resultA: results[0],
            resultB: results[1],
            sum,
          }
        ),
      });
    };

    const driver = diceRollDriverRef.current;
    if (driver) {
      // Both human and bot rolls await the same physical measurement contract.
      void Promise.resolve().then(() => driver(dice)).then((results) => {
        if (!isValidDiceRoll(dice, results)) throw new Error("Invalid measured dice faces");
        completeRoll(results);
      }).catch((error: unknown) => {
        if (!isCurrentRoll()) return;
        resolvingRollRef.current = false;
        dispatch({ type: "SET_CURRENT_ROLL", payload: null });
        dispatch({ type: "ADVANCE_PHASE", payload: "chooseDice" });
        if (import.meta.env.DEV) console.warn("Physical dice roll cancelled; choose dice to retry.", error);
      });
      return;
    }

    // The recoverable classic presentation retains its original random roll and timing.
    const results: [number, number] = [rollDie(dice[0]), rollDie(dice[1])];
    const rollTimeoutId = window.setTimeout(
      () => completeRoll(results),
      gameConfig.animation.diceRollMs
    );

    dealTimeoutIdsRef.current.push(rollTimeoutId);
  }

  useEffect(() => {
    if (state.status === "finished") return;
    if (!canAct || !isCurrentActor()) return;
    if (!currentPlayer) return;
    if (currentPlayer.type !== "bot") return;

    const timeoutId = window.setTimeout(() => {
      if (!canAct || !isCurrentActor()) return;

      if (state.phase === "preDiscard") {
        if (currentPlayer.hand.length === 0) {
          finishGameIfAnyWinner(state.players);
          return;
        }

        const cardToDiscard = getBotPreRollDiscard(
          currentPlayer.hand,
          state.botDifficulty
        );

        const updatedPlayers = [...state.players];
        updatedPlayers[state.currentPlayerIndex] = {
          ...currentPlayer,
          hand: currentPlayer.hand.filter(
            (card) => card.id !== cardToDiscard.id
          ),
          stats: {
            ...currentPlayer.stats,
            cardsDiscarded: currentPlayer.stats.cardsDiscarded + 1,
          },
        };

        const logs: TurnLogEntry[] = [];

        if (cardToDiscard.kind === "effectTrigger") {
          dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
          dispatch({ type: "ADVANCE_PHASE", payload: "transition" });
          triggerEffectRevealAnimation(
            currentPlayer.type === "human" ? "human" : "bot",
            publicAsset("cards/fronts/effect-trigger.webp"),
            "notice.effectUsed",
            {
              player: currentPlayer.name,
              effect: t("ui.drawEffectCard"),
            }
          );

          const revealTimeoutId = window.setTimeout(() => {
            resolveEffectTriggerCard(
              state.currentPlayerIndex,
              updatedPlayers,
              cardToDiscard,
              state.discardPile,
              "chooseDice"
            );
          }, 2300);

          dealTimeoutIdsRef.current.push(revealTimeoutId);
          return;
        } else {
          triggerDiscardAnimation(
            currentPlayer.type === "human" ? "human" : "bot"
          );
          dispatch({
            type: "SET_DISCARD_PILE",
            payload: [cardToDiscard, ...state.discardPile],
          });

          logs.push(
            createLogEntry(
              "log.preDiscard",
              "info",
              currentPlayer.id,
              { player: currentPlayer.name }
            )
          );
        }

        dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });

        logs.forEach((log) => {
          dispatch({ type: "ADD_LOG_ENTRY", payload: log });
        });

        if (finishGameIfAnyWinner(updatedPlayers)) return;

        dispatch({ type: "ADVANCE_PHASE", payload: "chooseDice" });
        return;
      }

      if (state.phase === "chooseDice") {
        const dicePool = gameConfig.availableDice;

        let dieA: DiceType;
        let dieB: DiceType;

        if (state.botDifficulty === "easy") {
          dieA = getRandomItem(dicePool);
          dieB = getRandomItem(dicePool);

          while (dieB === dieA) {
            dieB = getRandomItem(dicePool);
          }
        } else {
          [dieA, dieB] = getBestBotDicePair(
            currentPlayer.hand,
            state.botDifficulty
          );
        }

        dispatch({
          type: "SET_SELECTED_DICE",
          payload: [dieA, dieB],
        });

        resolveRollWithAnimation(
          [dieA, dieB],
          currentPlayer.name,
          currentPlayer.id
        );
        return;
      }

      if (state.phase === "postRollDiscard") {
        const sum = state.currentRoll?.sum;

        if (!sum) {
          passTurn();
          return;
        }

        const playableCards = getPlayableCards(currentPlayer.hand, sum);

        if (playableCards.length === 0) {
          const storedEffects = currentPlayer.hand.filter(
            (card): card is StoredEffectCardModel => card.kind === "storedEffect"
          );
          const shouldUseTacticalEffects = state.botDifficulty !== "easy";
          const rerollEffect = storedEffects.find(
            (card) => card.effect === "reroll"
          );
          const blockEffect = storedEffects.find(
            (card) => card.effect === "blockOpponent"
          );
          const humanPlayerHand = remainingPlayers(state.players,state.placements).filter(p=>p.id!==currentPlayer.id).reduce((min,p)=>Math.min(min,p.hand.length),Infinity);

          if (shouldUseTacticalEffects && rerollEffect) {
            playBotStoredEffectCard(rerollEffect, "postRollDiscard");
            return;
          }

          if (
            state.botDifficulty === "impossible" &&
            blockEffect &&
            humanPlayerHand <= 3
          ) {
            playBotStoredEffectCard(blockEffect, "postRollDiscard");
            return;
          }

          passTurn();
          return;
        }

        const updatedPlayers = [...state.players];
        const discardedCards = playableCards;
        updatedPlayers[state.currentPlayerIndex] = {
          ...currentPlayer,
          hand: currentPlayer.hand.filter(
            (card) => !playableCards.some((playable) => playable.id === card.id)
          ),
          stats: {
            ...currentPlayer.stats,
            cardsDiscarded:
              currentPlayer.stats.cardsDiscarded + playableCards.length,
          },
        };

        triggerDiscardAnimation(currentPlayer.type === "human" ? "human" : "bot");
        dispatch({
          type: "SET_DISCARD_PILE",
          payload: [...discardedCards, ...state.discardPile],
        });
        dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });

        dispatch({
          type: "ADD_LOG_ENTRY",
          payload: createLogEntry(
            "log.discardedBySum",
            "success",
            currentPlayer.id,
            {
              player: currentPlayer.name,
              count: playableCards.length,
              sum,
            }
          ),
        });

        if (finishGameIfAnyWinner(updatedPlayers)) return;

        passTurn(updatedPlayers);
      }
    }, getBotDecisionDelay(state.phase, state.botDifficulty));

    return () => window.clearTimeout(timeoutId);
  // O loop do bot reage a snapshots específicos do estado da partida.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.status,
    state.phase,
    state.currentPlayerIndex,
    state.players,
    state.currentRoll,
    state.effectDeck,
    state.botDifficulty,
  ]);

  function beginGameWithOpeningDeal(profile?: StartGameProfile) {
    clearDealTimeouts();
    clearNoticeTimeout();
    autoDrawKeyRef.current = null;
    setDrawAnimation(null);
    setFloatingNotice(null);

    const initialState = createInitialGameState({
      playerCount: profile?.playerCount ?? 2,
    });
    const nextState = options.prepareInitialState?.(initialState) ?? initialState;
    const playerHands = nextState.players.map((player) => player.hand);
    const dealQueue = Array.from(
      { length: Math.max(...playerHands.map((hand) => hand.length)) },
      (_, cardIndex) =>
        playerHands.map((hand, playerIndex) =>
          hand[cardIndex] ? { playerIndex, card: hand[cardIndex] } : null
        )
    )
      .flat()
      .filter((item): item is { playerIndex: number; card: CardModel } =>
        Boolean(item)
      );

    const fullNumericDeck = [
      ...dealQueue.map((item) => item.card),
      ...nextState.numericDeck,
    ];

    const cleanName = profile?.name.trim();
    const emptyPlayers = nextState.players.map((player, index) => {
      if (index !== 0) return { ...player, hand: [] };

      return {
        ...player,
        name: cleanName || humanPlayer.name,
        avatarPath: profile?.avatarPath || humanPlayer.avatarPath,
        hand: [],
      };
    });

    dispatch({
      type: "RESET_GAME",
      payload: {
        ...nextState,
        status: "playing",
        phase: "dealing",
        players: emptyPlayers,
        numericDeck: fullNumericDeck,
        language: state.language,
        sound: state.sound,
        botDifficulty: profile?.botDifficulty ?? state.botDifficulty,
      },
    });

    dealQueue.forEach((deal, index) => {
      const timeoutId = window.setTimeout(() => {
        triggerDrawAnimation(
          "numericDeck",
          deal.playerIndex === 0 ? "human" : "bot"
        );

        dispatch({
          type: "DRAW_NUMERIC_CARD",
          payload: { playerIndex: deal.playerIndex, card: deal.card },
        });

        dispatch({
          type: "SET_NUMERIC_DECK",
          payload: fullNumericDeck.slice(index + 1),
        });

        if (index === dealQueue.length - 1) {
          const phaseTimeoutId = window.setTimeout(() => {
            dispatch({ type: "ADVANCE_PHASE", payload: "preDiscard" });
            triggerFloatingNotice("notice.yourTurn", "turn", {
              player: emptyPlayers[0].name,
            });
            dealTimeoutIdsRef.current = [];
          }, 260);

          dealTimeoutIdsRef.current.push(phaseTimeoutId);
        }
      }, 180 * (index + 1));

      dealTimeoutIdsRef.current.push(timeoutId);
    });
  }

  const startGame = (profile?: StartGameProfile) => {
    beginGameWithOpeningDeal(profile);
  };

  const resetGame = () => {
    clearDealTimeouts();
    clearNoticeTimeout();
    autoDrawKeyRef.current = null;
    setDrawAnimation(null);
    setFloatingNotice(null);
    dispatch({
      type: "RESET_GAME",
      payload: {
        language: state.language,
        sound: state.sound,
      },
    });
  };

  const restartGame = () => {
    beginGameWithOpeningDeal({
      name: humanPlayer.name,
      avatarPath: humanPlayer.avatarPath || publicAsset("avatar/avatar1.png"),
      botDifficulty: state.botDifficulty,
      playerCount: getCurrentPlayerCount(state.players),
    });
  };

  const setLanguage = (language: LanguageCode) => {
    dispatch({ type: "SET_LANGUAGE", payload: language });
    userPreferences.write({language},preferencesSource.current);
  };

  const setSoundVolume = (volume: number) => {
    dispatch({ type: "SET_MUSIC_VOLUME", payload: volume });
    dispatch({ type: "SET_EFFECTS_VOLUME", payload: volume });
    userPreferences.write({volume:Math.max(0,Math.min(1,volume))},preferencesSource.current);
  };

  const toggleCardSelection = (cardId: string) => {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;

    const isSelected = state.selectedCardIds.includes(cardId);

    if (isSelected) {
      dispatch({
        type: "SET_SELECTED_CARD_IDS",
        payload: state.selectedCardIds.filter((id) => id !== cardId),
      });
      return;
    }

    dispatch({
      type: "SET_SELECTED_CARD_IDS",
      payload: [...state.selectedCardIds, cardId],
    });
  };

  const reorderHumanHand = (fromIndex: number, toIndex: number) => {
    if (!canAct || !isCurrentActor()) return;

    const humanIndex = state.players.findIndex((player) => player.type === "human");
    if (humanIndex < 0) return;

    const humanHand = state.players[humanIndex].hand;
    const isInvalidMove =
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= humanHand.length ||
      toIndex >= humanHand.length;

    if (isInvalidMove) return;

    const reorderedHand = [...humanHand];
    const [movedCard] = reorderedHand.splice(fromIndex, 1);
    reorderedHand.splice(toIndex, 0, movedCard);

    dispatch({
      type: "SET_PLAYERS",
      payload: state.players.map((player, index) =>
        index === humanIndex ? { ...player, hand: reorderedHand } : player
      ),
    });
  };

  const clearSelectedCards = () => {
    dispatch({
      type: "SET_SELECTED_CARD_IDS",
      payload: [],
    });
  };

  const toggleDiceSelection = (die: DiceType) => {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (state.phase !== "chooseDice") return;

    const isSelected = state.selectedDice.includes(die);

    if (isSelected) {
      dispatch({
        type: "SET_SELECTED_DICE",
        payload: state.selectedDice.filter((value) => value !== die),
      });
      return;
    }

    if (state.selectedDice.length >= 2) return;

    dispatch({
      type: "SET_SELECTED_DICE",
      payload: [...state.selectedDice, die],
    });
  };

  const rollSelectedDice = () => {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (state.phase !== "chooseDice") return;
    if (state.selectedDice.length !== 2) return;
    if (state.currentRoll) return;

    const [dieA, dieB] = state.selectedDice;

    resolveRollWithAnimation(
      [dieA, dieB],
      currentPlayer.name,
      currentPlayer.id
    );
  };

  const currentSum = state.currentRoll?.sum ?? null;

  const selectedCards = currentPlayer.hand.filter((card) =>
    state.selectedCardIds.includes(card.id)
  );

  const selectedSingleCard =
    selectedCards.length === 1 ? selectedCards[0] : null;

  const isSelectedEffectTrigger =
    selectedSingleCard?.kind === "effectTrigger";

  const isSelectionEffectTrigger =
    selectedCards.length === 1 && selectedCards[0].kind === "effectTrigger";

  const isSelectionStoredEffect =
    selectedCards.length === 1 && selectedCards[0].kind === "storedEffect";

  const selectedStoredEffect =
    selectedCards.length === 1 && selectedCards[0].kind === "storedEffect"
      ? selectedCards[0]
      : null;

  const canUseSelectedStoredEffect =
    !selectedStoredEffect ||
    (selectedStoredEffect.effect !== "loseTurn" &&
      (selectedStoredEffect.effect !== "reroll" || Boolean(state.currentRoll)));

  const isSelectionPlayable =
    isSelectionEffectTrigger ||
    canDiscardCardsForSum(selectedCards, currentSum);

  const hasPlayableCardsForCurrentSum =
    currentSum !== null &&
    currentPlayer.hand.some((card) => isPlayableCard(card, currentSum));

  const canRoll =
    state.status === "playing" &&
    canAct &&
    currentPlayer.type === "human" &&
    state.phase === "chooseDice" &&
    state.selectedDice.length === 2 &&
    state.currentRoll === null;

  const canPassTurn = canPlayerPassTurn(state);

  const primaryActionDisabled =
    state.status === "finished" ||
    !canAct ||
    currentPlayer.type !== "human" ||
    state.phase === "dealing" ||
    state.phase === "transition" ||
    state.phase === "chooseDice" ||
    state.phase === "rolling" ||
    !canUseSelectedStoredEffect ||
    (state.phase === "preDiscard" &&
      selectedCards.length !== 1 &&
      !isSelectionEffectTrigger &&
      !isSelectionStoredEffect) ||
    (state.phase === "postRollDiscard" &&
      selectedCards.length === 0 &&
      !canPassTurn) ||
    (state.phase === "postRollDiscard" &&
      selectedCards.length > 0 &&
      !isSelectionStoredEffect &&
      !isSelectionPlayable);

  const preDiscard = () => {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (state.phase !== "preDiscard") return;
    if (selectedCards.length !== 1) return;

    const selectedCardIdsSnapshot = [...state.selectedCardIds];
    const discardedCard = selectedCards[0];

    if (discardedCard.kind === "storedEffect") {
      playStoredEffectCard(discardedCard);
      return;
    }

    if (discardedCard.kind === "effectTrigger") {
      playEffectTriggerCard(discardedCard);
      return;
    }

    const updatedPlayers = [...state.players];
    updatedPlayers[state.currentPlayerIndex] = {
      ...currentPlayer,
      hand: currentPlayer.hand.filter(
        (card) => !selectedCardIdsSnapshot.includes(card.id)
      ),
      stats: {
        ...currentPlayer.stats,
        cardsDiscarded: currentPlayer.stats.cardsDiscarded + 1,
      },
    };

    triggerDiscardAnimation(currentPlayer.type === "human" ? "human" : "bot");
    dispatch({
      type: "SET_DISCARD_PILE",
      payload: [discardedCard, ...state.discardPile],
    });

    const logs: TurnLogEntry[] = [];

    logs.push(
      createLogEntry(
        "log.preDiscard",
        "info",
        currentPlayer.id,
        { player: currentPlayer.name }
      )
    );

    dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
    dispatch({ type: "SET_SELECTED_CARD_IDS", payload: [] });

    logs.forEach((log) => {
      dispatch({ type: "ADD_LOG_ENTRY", payload: log });
    });

    if (finishGameIfAnyWinner(updatedPlayers)) return;

    dispatch({ type: "ADVANCE_PHASE", payload: "chooseDice" });
  };

  const playSelectedCards = () => {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (state.phase !== "postRollDiscard") return;
    if (selectedCards.length === 0) return;

    if (selectedCards.length === 1 && selectedCards[0].kind === "storedEffect") {
      playStoredEffectCard(selectedCards[0]);
      return;
    }

    if (isSelectionEffectTrigger) {
      playEffectTriggerCard(selectedCards[0]);
      return;
    }

    if (!isSelectionPlayable) {
      dispatch({
        type: "ADD_LOG_ENTRY",
        payload: createLogEntry("log.invalidSelection", "warning"),
      });
      return;
    }

    const selectedCardIdsSnapshot = [...state.selectedCardIds];
    const discardedCards = [...selectedCards];

    const remainingHand = currentPlayer.hand.filter(
      (card) => !selectedCardIdsSnapshot.includes(card.id)
    );

    const updatedPlayers = [...state.players];
    updatedPlayers[state.currentPlayerIndex] = {
      ...currentPlayer,
      hand: remainingHand,
      stats: {
        ...currentPlayer.stats,
        cardsDiscarded:
          currentPlayer.stats.cardsDiscarded + selectedCards.length,
      },
    };

    triggerDiscardAnimation(currentPlayer.type === "human" ? "human" : "bot");
    dispatch({
      type: "SET_DISCARD_PILE",
      payload: [...discardedCards, ...state.discardPile],
    });
    dispatch({ type: "SET_PLAYERS", payload: updatedPlayers });
    dispatch({ type: "SET_SELECTED_CARD_IDS", payload: [] });

    dispatch({
      type: "ADD_LOG_ENTRY",
      payload: createLogEntry(
        "log.discardedBySum",
        "success",
        currentPlayer.id,
        {
          player: currentPlayer.name,
          count: selectedCards.length,
          sum: currentSum ?? "",
        }
      ),
    });

    if (finishGameIfAnyWinner(updatedPlayers)) return;

  };

  const handlePrimaryAction = () => {
    if (!canAct || !isCurrentActor()) return;
    if (currentPlayer.type !== "human") return;
    if (primaryActionDisabled) return;

    if (selectedCards.length === 1 && selectedCards[0].kind === "storedEffect") {
      playStoredEffectCard(selectedCards[0]);
      return;
    }

    if (selectedCards.length === 1 && selectedCards[0].kind === "effectTrigger") {
      playEffectTriggerCard(selectedCards[0]);
      return;
    }

    if (state.phase === "preDiscard") {
      preDiscard();
      return;
    }

    if (state.phase === "postRollDiscard") {
      if (selectedCards.length === 0) {
        passTurn();
        return;
      }

      playSelectedCards();
      return;
    }

  };

  const primaryActionLabel =
    state.phase === "dealing"
      ? t("actions.dealing")
      : state.phase === "transition"
      ? t("actions.resolving")
      : currentPlayer.type !== "human"
      ? t("actions.waitBot")
      : selectedStoredEffect?.effect === "reroll" && !state.currentRoll
      ? t("actions.rollBeforeReroll")
      : selectedCards.length === 1 && selectedCards[0].kind === "storedEffect"
      ? t("actions.useEffect", { effect: getEffectName(selectedCards[0].effect) })
      : isSelectionEffectTrigger
      ? t("actions.buyEffect")
      : state.phase === "preDiscard"
      ? selectedCards.length === 1
        ? isSelectedEffectTrigger
          ? t("actions.useEffectCard")
          : t("actions.discardOne")
        : t("actions.chooseOneCard")
      : state.phase === "postRollDiscard"
      ? selectedCards.length === 0
        ? t("actions.passTurn")
        : isSelectionEffectTrigger
        ? t("actions.buyEffect")
        : isSelectionPlayable
        ? t("actions.discardCards", { count: selectedCards.length })
        : t("actions.invalidSelection")
      : t("actions.passTurn");

  return {
    mode: "local" as const,
    state,
    dispatch,
    derived: {
      currentSum,
      humanPlayer,
      currentPlayer,
      selectedCards,
      isSelectionPlayable,
      hasPlayableCardsForCurrentSum,
      primaryActionLabel,
      primaryActionDisabled,
      canRoll,
      drawAnimation,
      floatingNotice,
    },
    actions: {
      startGame,
      resetGame,
      restartGame,
      setLanguage,
      setSoundVolume,
      toggleCardSelection,
      reorderHumanHand,
      clearSelectedCards,
      toggleDiceSelection,
      rollSelectedDice,
      setDiceRollDriver,
      preDiscard,
      playSelectedCards,
      passTurn: () => passTurn(),
      expireTurn: () => passTurn(undefined, true),
      handlePrimaryAction,
    },
  };
}
