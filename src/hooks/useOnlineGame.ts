import { hasPlacement } from "../game/state/placements";
import { useEffect, useMemo, useRef, useState } from "react";
import { initialGameState } from "../game/state/initialState";
import { auth } from "../firebase";
import { publicAsset } from '../utils/assets';
import { onlineSeatOrder } from '../services/onlineSeats';
import type {
  CardModel,
  DiceType,
  GameState,
  LanguageCode,
  PlayerSeat,
  PlayerState,
  SoundSettings,
  StoredEffectCardModel,
  TurnLogEntry,
  TurnPhase,
} from "../game/state/types";
import type { OnlineRoom, OnlineRoomPlayer } from "../services/roomService";
import {
  discardBeforeRollOnline,
  discardCardsForSumOnline,
  passTurnOnline,
  rollDiceOnline,
  selectDiceOnline,
  useEffectCardOnline as playEffectCardOnline,
} from "../services/onlineGameService";
import { translate } from "../i18n";
import {
  canDiscardCardsForSum,
  hasPlayableCard,
} from "../game/rules/gameRules";
import { canPlayerPassTurn } from "../game/rules/turnValidation";

type OnlineGameOptions = {
  room: OnlineRoom | null;
  roomCode: string;
  language: LanguageCode;
  sound: SoundSettings;
  connection?: string;
  clockOffset?: number;
};

type OnlineDrawAnimation = {
  id: string;
  actorId: string;
  kind: "draw";
  from: "numericDeck" | "effectDeck";
  to: "human" | "bot";
} | {
  id: string;
  actorId: string;
  kind: "discard";
  from: "human" | "bot";
} | {id:string;kind:'effectReveal';from:'human'|'bot';cardImage:string;messageKey:string;params?:Record<string,string|number>} | null;

const RELATIVE_SEATS: Record<number, PlayerSeat[]> = {
  2: ["bottom", "top"],
  3: ["bottom", "top", "left"],
  4: ["bottom", "top", "left", "right"],
};
const ONLINE_PASS_ALLOWED_PHASES = new Set([
  "postRollDiscard",
  "mustPass",
  "chooseCardsToDiscard",
  "rollResolved",
  "afterRoll",
  "discardAfterRoll",
  "turnEnd",
]);

function getLocalUid() {
  return auth.currentUser?.uid ?? null;
}

function getPlayersInTurnOrder(room: OnlineRoom) {
  const ids =
    room.turnOrder?.length > 0
      ? room.turnOrder
      : Object.values(room.players ?? {})
          .sort((first, second) => first.seat.localeCompare(second.seat))
          .map((player) => player.id);

  return ids
    .map((id) => room.players?.[id])
    .filter((player): player is OnlineRoomPlayer => Boolean(player));
}

function getRelativePlayers(room: OnlineRoom, localUid: string | null): PlayerState[] {
  const ordered = getPlayersInTurnOrder(room);
  const relative = onlineSeatOrder(ordered.map(player=>player.id),localUid).map(id=>room.players[id]);
  const seats = RELATIVE_SEATS[relative.length] ?? RELATIVE_SEATS[4];

  return relative.map((player, index) => ({
    id: player.id,
    name: player.name,
    avatarPath: player.avatar,
    type: player.id === localUid && !player.isBot ? "human" : "bot",
    seat: seats[index] ?? "top",
    hand: player.id===localUid ? (player.hand??[]) : Array.from({length:player.handCount??0},(_,i)=>({id:`hidden-${player.id}-${i}`,kind:'number' as const,value:0,visualKey:'back'})),
    skipTurns: player.skipTurns ?? 0,
    wasHuman: player.wasHuman,
    replacedByBot: player.replacedByBot,
    stats: player.stats ?? {
      cardsBought: 0,
      cardsDiscarded: 0,
      effectsUsed: 0,
      rerollsUsed: 0,
      blocksApplied: 0,
      turnsTaken: 0,
    },
  }));
}

function mapRoomPhase(room: OnlineRoom): TurnPhase {
  if (room.phase === "finished") return "transition";
  if (room.phase === "draw") return "preDiscard";
  if (
    room.phase === "mustPass" ||
    room.phase === "chooseCardsToDiscard" ||
    room.phase === "rollResolved" ||
    room.phase === "afterRoll" ||
    room.phase === "discardAfterRoll" ||
    room.phase === "turnEnd"
  ) {
    return "postRollDiscard";
  }
  return (room.phase as TurnPhase | undefined) ?? "preDiscard";
}

function mapRoomRoll(room: OnlineRoom): GameState["currentRoll"] {
  if (!room.currentRoll) return null;

  return {
    dice: room.currentRoll.dice as [DiceType, DiceType],
    results: room.currentRoll.results as [number, number],
    sum: room.currentRoll.sum,
  };
}

function mapRoomLog(room: OnlineRoom): TurnLogEntry[] {
  return ((room.log ?? []) as TurnLogEntry[]).map((entry) => ({
    id: entry.id,
    turnNumber: entry.turnNumber ?? 1,
    actorId: entry.actorId ?? "",
    messageKey: entry.messageKey,
    params: entry.params,
    level: entry.level ?? "info",
    timestamp: entry.timestamp ?? Date.now(),
  }));
}

function getEffectName(effect: string, language: LanguageCode) {
  return translate(language, `effects.${effect}`);
}

function createRuntimeId(prefix: string) {
  const randomId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return `${prefix}-${randomId}`;
}

function getPlayerHandCount(room: OnlineRoom | null, playerId: string) {
  return room?.players?.[playerId]?.handCount ?? room?.players?.[playerId]?.hand?.length ?? 0;
}

function findHandCountChange(
  previousRoom: OnlineRoom,
  nextRoom: OnlineRoom,
  direction: "increase" | "decrease"
) {
  const playerIds = nextRoom.turnOrder?.length
    ? nextRoom.turnOrder
    : Object.keys(nextRoom.players ?? {});

  return playerIds.find((playerId) => {
    const previousCount = getPlayerHandCount(previousRoom, playerId);
    const nextCount = getPlayerHandCount(nextRoom, playerId);
    return direction === "increase"
      ? nextCount > previousCount
      : nextCount < previousCount;
  });
}

export function useOnlineGame({
  room,
  roomCode,
  language,
  sound,
  connection='online',
  clockOffset=0,
}: OnlineGameOptions) {
  const [actionError,setActionError]=useState('');
  const [pending,setPending]=useState(false);
  const pendingRef=useRef(false);
  const submit=(operation:()=>Promise<unknown>)=>{
    if(pendingRef.current)return;
    pendingRef.current=true;setPending(true);setActionError('');
    void operation().catch(error=>setActionError(error instanceof Error?error.message:'Não foi possível concluir a jogada.')).finally(()=>{pendingRef.current=false;setPending(false);});
  };
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [drawAnimation, setDrawAnimation] = useState<OnlineDrawAnimation>(null);
  const previousRoomRef = useRef<OnlineRoom | null>(null);
  const animationTimeoutRef = useRef<number | null>(null);
  const localUid = getLocalUid();

  useEffect(() => {
    if (!room && animationTimeoutRef.current !== null) {
      window.clearTimeout(animationTimeoutRef.current);
      animationTimeoutRef.current = null;
    }

    if (!room) {
      previousRoomRef.current = null;
      const timeoutId = window.setTimeout(() => setDrawAnimation(null), 0);
      animationTimeoutRef.current = timeoutId;
      return;
    }

    const previousRoom = previousRoomRef.current;
    previousRoomRef.current = room;

    if (!previousRoom || previousRoom.code !== room.code) return;

    const previousNumericDeckCount = previousRoom.numericDeckCount ?? 0;
    const nextNumericDeckCount = room.numericDeckCount ?? 0;
    const previousEffectDeckCount = previousRoom.effectDeckCount ?? 0;
    const nextEffectDeckCount = room.effectDeckCount ?? 0;
    const previousDiscardCount = previousRoom.discardPile?.length ?? 0;
    const nextDiscardCount = room.discardPile?.length ?? 0;

    let nextAnimation: OnlineDrawAnimation = null;

    if(room.lastEffect && room.lastEffect.id!==previousRoom.lastEffect?.id && room.lastEffect.card.kind==='storedEffect') {
      const effect=room.lastEffect.card.effect;
      const image={reroll:'reroll',loseTurn:'lose-turn',blockOpponent:'block-opponent',drawNumber:'draw-number'}[effect];
      nextAnimation={id:room.lastEffect.id,kind:'effectReveal',from:room.lastEffect.actorId===localUid?'human':'bot',cardImage:publicAsset(`cards/fronts/${image}.webp`),messageKey:effect==='blockOpponent'?'log.opponentWillSkip':'log.effectUsed',params:{player:room.players[room.lastEffect.actorId]?.name??'',opponent:room.players[room.lastEffect.targetId]?.name??'',effect:getEffectName(effect,language)}};
    } else if (nextDiscardCount > previousDiscardCount) {
      const actorId =
        findHandCountChange(previousRoom, room, "decrease") ??
        previousRoom.currentPlayerId ??
        room.currentPlayerId;

      nextAnimation = {
        id: createRuntimeId("online-discard"),
        actorId: actorId ?? '',
        kind: "discard",
        from: actorId === localUid ? "human" : "bot",
      };
    } else if (
      nextNumericDeckCount < previousNumericDeckCount ||
      nextEffectDeckCount < previousEffectDeckCount
    ) {
      const actorId =
        findHandCountChange(previousRoom, room, "increase") ??
        room.currentPlayerId;

      nextAnimation = {
        id: createRuntimeId("online-draw"),
        actorId: actorId ?? '',
        kind: "draw",
        from:
          nextEffectDeckCount < previousEffectDeckCount
            ? "effectDeck"
            : "numericDeck",
        to: actorId === localUid ? "human" : "bot",
      };
    }

    if (!nextAnimation) return;

    if(animationTimeoutRef.current!==null)window.clearTimeout(animationTimeoutRef.current);
    setDrawAnimation(nextAnimation);
    animationTimeoutRef.current = window.setTimeout(() => {
      setDrawAnimation((current) =>
        current?.id === nextAnimation.id ? null : current
      );
      animationTimeoutRef.current = null;
    }, nextAnimation.kind==='effectReveal'?2200:650);
  }, [language, localUid, room]);

  useEffect(()=>()=>{if(animationTimeoutRef.current!==null)window.clearTimeout(animationTimeoutRef.current);},[]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setSelectedCardIds([]), 0);
    return () => window.clearTimeout(timeoutId);
  }, [room?.currentPlayerId, room?.phase, room?.currentRoll?.rollId]);

  const state = useMemo<GameState>(() => {
    if (!room) {
      return {
        ...initialGameState,
        language,
        sound,
      };
    }

    const players = getRelativePlayers(room, localUid);
    const currentPlayerIndex = Math.max(
      0,
      players.findIndex((player) => player.id === room.currentPlayerId)
    );
    const currentRoll = mapRoomRoll(room);
    const currentRoomPlayer = room.players?.[room.currentPlayerId ?? ""];
    const selectedDice =
      currentRoll?.dice ??
      ((currentRoomPlayer?.selectedDice ?? room.selectedDice ?? []) as DiceType[]);

    return {
      ...initialGameState,
      status: room.status === "finished" ? "finished" : "playing",
      phase: mapRoomPhase(room),
      players,
      currentPlayerIndex,
      turnNumber: room.turnNumber ?? 1,
      numericDeck: Array.from({length:room.numericDeckCount??0},(_,i)=>({id:'deck-'+i,kind:'number' as const,value:0,visualKey:'back'})),
      effectDeck: Array.from({length:room.effectDeckCount??0},(_,i)=>({id:'effect-deck-'+i,kind:'number' as const,value:0,visualKey:'back'})),
      discardPile: (room.discardPile ?? []) as CardModel[],
      selectedCardIds,
      selectedDice,
      currentRoll,
      winnerId: room.winnerId ?? null,
      placements: room.placements ?? [],
      endReason: room.endReason ?? null,
      language,
      sound,
      log: mapRoomLog(room),
      botDifficulty: "easy",
      debugLastAction: "ONLINE_ROOM_SNAPSHOT",
    };
  }, [language, localUid, room, selectedCardIds, sound]);

  const currentPlayer = state.players[state.currentPlayerIndex];
  const humanPlayer = state.players[0];
  const currentSum = state.currentRoll?.sum ?? null;
  const selectedCards = currentPlayer?.hand.filter((card) =>
    selectedCardIds.includes(card.id)
  ) ?? [];
  const selectedSingleCard = selectedCards.length === 1 ? selectedCards[0] : null;
  const selectedStoredEffect =
    selectedSingleCard?.kind === "storedEffect"
      ? (selectedSingleCard as StoredEffectCardModel)
      : null;
  const isSelectionEffectTrigger =
    selectedCards.length === 1 && selectedCards[0].kind === "effectTrigger";
  const isSelectionStoredEffect = Boolean(selectedStoredEffect);
  const canUseSelectedStoredEffect =
    !selectedStoredEffect ||
    (selectedStoredEffect.effect !== "loseTurn" &&
      (selectedStoredEffect.effect !== "reroll" || Boolean(state.currentRoll)));
  const isSelectionPlayable =
    isSelectionEffectTrigger ||
    canDiscardCardsForSum(selectedCards, currentSum);
  const hasPlayableCardsForCurrentSum =
    currentSum !== null &&
    Boolean(currentPlayer && hasPlayableCard(currentPlayer.hand, currentSum));
  const isGameActive =
    room?.status === "playing" &&
    state.status === "playing" &&
    state.phase !== "transition" &&
    !hasPlacement(humanPlayer?.id,state.placements);
  const isLocalTurn = isGameActive && room?.currentPlayerId === localUid;
  const currentOnlinePlayer = room?.players?.[room.currentPlayerId ?? ""];
  const isBotTurn = currentOnlinePlayer?.isBot === true;
  const isResolvingBot = Boolean(room?.resolvingBotId);
  const canInteract =
    isGameActive && !pending && connection==='online' &&
    isLocalTurn &&
    !isBotTurn &&
    !isResolvingBot;
  const canRoll =
    canInteract &&
    state.phase === "chooseDice" &&
    state.selectedDice.length === 2 &&
    state.currentRoll === null;
  const canPassTurn =
    canInteract &&
    canPlayerPassTurn(state) &&
    Boolean(room?.phase && ONLINE_PASS_ALLOWED_PHASES.has(room.phase)) &&
    state.phase !== "rolling";
  const primaryActionDisabled =
    !canInteract ||
    state.phase === "dealing" ||
    state.phase === "transition" ||
    state.phase === "rolling" ||
    state.phase === "chooseDice" ||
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
  const t = (key: string, params?: Record<string, string | number | undefined>) =>
    translate(language, key, params);
  const primaryActionLabel =
    !canInteract
      ? t("actions.waitBot")
      : selectedStoredEffect?.effect === "reroll" && !state.currentRoll
        ? t("actions.rollBeforeReroll")
        : selectedCards.length === 1 && selectedCards[0].kind === "storedEffect"
          ? t("actions.useEffect", {
              effect: getEffectName(selectedCards[0].effect, language),
            })
          : isSelectionEffectTrigger
            ? t("actions.buyEffect")
            : state.phase === "preDiscard"
              ? selectedCards.length === 1
                ? t("actions.discardOne")
                : t("actions.chooseOneCard")
              : state.phase === "postRollDiscard"
                ? selectedCards.length === 0
                  ? t("actions.passTurn")
                  : isSelectionPlayable
                    ? t("actions.discardCards", { count: selectedCards.length })
                    : t("actions.invalidSelection")
                : t("actions.passTurn");

  const actions = {
    startGame: () => undefined,
    resetGame: () => undefined,
    restartGame: () => undefined,
    setLanguage: () => undefined,
    setSoundVolume: () => undefined,
    toggleCardSelection: (cardId: string) => {
      if (!canInteract) return;
      setSelectedCardIds((current) =>
        current.includes(cardId)
          ? current.filter((id) => id !== cardId)
          : [...current, cardId]
      );
    },
    reorderHumanHand: () => undefined,
    clearSelectedCards: () => setSelectedCardIds([]),
    toggleDiceSelection: (die: DiceType) => {
      if (!canInteract || state.phase !== "chooseDice") return;
      submit(()=>selectDiceOnline(roomCode, die));
    },
    rollSelectedDice: () => {
      if (!canRoll) return;
      submit(()=>rollDiceOnline(roomCode));
    },
    preDiscard: () => {
      if (!canInteract) return;
      if (!selectedSingleCard) return;
      submit(()=>discardBeforeRollOnline(roomCode, selectedSingleCard.id));
    },
    playSelectedCards: () => {
      if (!canInteract) return;
      if (selectedCardIds.length === 0) return;
      submit(()=>discardCardsForSumOnline(roomCode, selectedCardIds));
      setSelectedCardIds([]);
    },
    passTurn: () => {
      if (!canPassTurn) return;
      submit(()=>passTurnOnline(roomCode));
    },
    expireTurn: () => undefined,
    handlePrimaryAction: () => {
      if (primaryActionDisabled) return;

      if (selectedStoredEffect) {
        submit(()=>playEffectCardOnline(roomCode, selectedStoredEffect.id));
        return;
      }

      if (state.phase === "preDiscard" && selectedSingleCard) {
        submit(()=>discardBeforeRollOnline(roomCode, selectedSingleCard.id));
        return;
      }

      if (state.phase === "postRollDiscard") {
        if (selectedCardIds.length === 0) {
          if (!canPassTurn) return;
          submit(()=>passTurnOnline(roomCode));
          return;
        }

        submit(()=>discardCardsForSumOnline(roomCode, selectedCardIds));
        setSelectedCardIds([]);
      }
    },
  };

  return {
    mode: "online" as const,
    actionError,
    online: {epoch:room?.matchId??roomCode,revision:room?.revision,roll:room?.currentRoll??null,turnStartedAt:room?.turnStartedAt??null,turnDuration:room?.turnDuration??60000,clockOffset,connected:connection==='online'},
    state,
    dispatch: () => undefined,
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
      floatingNotice: null,
    },
    actions,
  };
}
