// Extracted from the existing onlineGameService; rules and bot choices are reused, not duplicated.
import { gameConfig } from '../../src/game/config/gameConfig.ts';
import { createInitialGameState } from '../../src/game/state/initialState.ts';
import { getWinner } from '../../src/game/state/victory.ts';
import { awardPlacement, hasPlacement, seatTurnOrder } from '../../src/game/state/placements.ts';
import { hasPlayableCard, isPlayableCard } from '../../src/game/rules/gameRules.ts';
const LOG_LIMIT=50;
const serverTimestamp=()=>Date.now();
export function createRuntimeId(prefix) {
  const randomId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return `${prefix}-${randomId}`;
}

export function getPlayersArray(room) {
  return Object.values(room?.players ?? {});
}

export function getConnectedPlayers(room) {
  return getPlayersArray(room).filter(
    (player) => player.connected !== false || player.isBot
  );
}

export function addLog(room, messageKey, player, params = {}, level = "info") {
  const entry = {
    id: createRuntimeId("online-log"),
    turnNumber: room.turnNumber ?? 1,
    actorId: player?.id ?? "",
    messageKey,
    params: {
      player: player?.name ?? "",
      ...params,
    },
    level,
    timestamp: Date.now(),
  };

  return [entry, ...(room.log ?? [])].slice(0, LOG_LIMIT);
}

export function assertPlayingRoom(room) {
  if (room.status !== "playing") {
    throw new Error("A partida online nao esta em andamento.");
  }

  if (room.phase === "finished") {
    throw new Error("A partida online ja terminou.");
  }

  if (!room.currentPlayerId) {
    throw new Error("Jogador atual nao definido.");
  }
}

export function assertCurrentPlayer(room, uid) {
  assertPlayingRoom(room);

  if (room.currentPlayerId !== uid || hasPlacement(uid,room.placements)) {
    throw new Error("Nao e sua vez.");
  }

  const player = room.players?.[uid];
  if (!player) {
    throw new Error("Jogador nao encontrado na sala.");
  }

  if (player.isBot) {
    throw new Error("Aguarde a jogada do bot.");
  }

  if (room.resolvingBotId) {
    throw new Error("Aguarde a jogada do bot.");
  }

  return player;
}

export function assertPhase(room, phases) {
  const allowed = Array.isArray(phases) ? phases : [phases];
  if (!allowed.includes(room.phase)) {
    throw new Error("Acao indisponivel nesta fase do turno.");
  }
}

export function rollDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

export function getNextPlayerId(room, currentPlayerId = room.currentPlayerId) {
  const turnOrder = room.turnOrder ?? [];
  const currentIndex = turnOrder.indexOf(currentPlayerId);
  if (currentIndex < 0) return turnOrder[0] ?? null;

  let checked = 0;
  let nextIndex = (currentIndex + 1) % turnOrder.length;

  while (checked < turnOrder.length) {
    const nextId = turnOrder[nextIndex];
    const nextPlayer = room.players?.[nextId];
    if (nextPlayer && !hasPlacement(nextId,room.placements) && (nextPlayer.connected !== false || nextPlayer.isBot)) {
      return nextId;
    }
    nextIndex = (nextIndex + 1) % turnOrder.length;
    checked += 1;
  }

  return null;
}

export function resetPlayerForNextTurn(player) {
  return {
    ...player,
    hasDrawnThisTurn: false,
    hasDiscardedBeforeRoll: false,
    selectedCards: [],
    selectedDice: [],
  };
}

export function assertValidTurnOrder(room) {
  const turnOrder = room.turnOrder ?? [];

  if (!Array.isArray(turnOrder) || turnOrder.length < 2) {
    throw new Error("Ordem de turno invalida.");
  }
}

export function getRoomWinner(room, players = room.players) {
  return getWinner(
    (room.turnOrder ?? [])
      .map((playerId) => players?.[playerId])
      .filter((player) => player && Array.isArray(player.hand) && !hasPlacement(player.id,room.placements))
  );
}

export function finishIfAnyWinner(room, updates = {}) {
  if (room.status !== "playing" || updates.status === "finished") return updates;

  const nextPlayers = updates.players ?? room.players;
  const winner = getRoomWinner({...room,...updates}, nextPlayers);

  if (!winner) return updates;

  return finishRoomUpdates(
    {
      ...room,
      ...updates,
      players: nextPlayers,
      log: updates.log ?? room.log,
    },
    winner,
    updates
  );
}

export function removeCardsFromHand(hand, cardIds) {
  const ids = new Set(cardIds);
  return hand.filter((card) => !ids.has(card.id));
}

export function getSelectedCards(hand, cardIds) {
  const ids = new Set(cardIds);
  return hand.filter((card) => ids.has(card.id));
}

export function drawCardUpdates(room, player) {
  assertPhase(room, "draw");

  if (player.hasDrawnThisTurn) {
    return { phase: "preDiscard" };
  }
  if ((room.numericDeck ?? []).length === 0) {
    return {
      phase: "preDiscard",
      log: addLog(room, "log.numericDeckEmpty", player, {}, "warning"),
    };
  }

  const [card, ...restDeck] = room.numericDeck;
  const players = {
    ...room.players,
    [player.id]: {
      ...player,
      hand: [...(player.hand ?? []), card],
      hasDrawnThisTurn: true,
      stats: {
        ...(player.stats ?? {}),
        cardsBought: (player.stats?.cardsBought ?? 0) + 1,
      },
    },
  };

  return {
    players,
    numericDeck: restDeck,
    phase: "preDiscard",
    log: addLog(room, "log.boughtCard", player),
  };
}

export function discardBeforeRollUpdates(room, player, cardId) {
  assertPhase(room, "preDiscard");

  const card = (player.hand ?? []).find((item) => item.id === cardId);
  if (!card) throw new Error("Carta nao encontrada.");

  if (card.kind === "storedEffect") {
    return applyStoredEffect(room, player, card);
  }

  if (card.kind === "effectTrigger") {
    return applyEffectTrigger(room, player, card, "chooseDice");
  }

  const updatedPlayer = {
    ...player,
    hand: removeCardsFromHand(player.hand ?? [], [cardId]),
    hasDiscardedBeforeRoll: true,
    selectedCards: [],
    stats: {
      ...(player.stats ?? {}),
      cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + 1,
    },
  };

  return {
    players: {
      ...room.players,
      [player.id]: updatedPlayer,
    },
    discardPile: [card, ...(room.discardPile ?? [])],
    phase: "chooseDice",
    log: addLog(room, "log.preDiscard", player),
  };
}

export function selectDiceUpdates(room, player, diceType) {
  assertPhase(room, "chooseDice");

  const die = Number(diceType);
  if (!gameConfig.availableDice.includes(die)) return null;

  const selected = [...(player.selectedDice ?? [])];
  const nextSelected = selected.includes(die)
    ? selected.filter((value) => value !== die)
    : selected.length >= 2
      ? selected
      : [...selected, die];

  return {
    selectedDice: nextSelected,
    players: {
      ...room.players,
      [player.id]: {
        ...player,
        selectedDice: nextSelected,
      },
    },
  };
}

export function rollDiceUpdates(room, player) {
  assertPhase(room, "chooseDice");

  const selectedDice = player.selectedDice ?? room.selectedDice ?? [];
  if (selectedDice.length !== 2) {
    throw new Error("Escolha 2 dados para rolar.");
  }

  const dice = [Number(selectedDice[0]), Number(selectedDice[1])];
  const results = [rollDie(dice[0]), rollDie(dice[1])];
  const sum = results[0] + results[1];

  return {
    phase: "rolling",
    currentRoll: {
      dice,
      results,
      sum,
      rolledBy: player.id,
      rollId: createRuntimeId("roll"),
      createdAt: Date.now(),
    },
    log: addLog(
      room,
      "log.rolled",
      player,
      {
        dieA: dice[0],
        dieB: dice[1],
        resultA: results[0],
        resultB: results[1],
        sum,
      },
      "important"
    ),
  };
}

export function completeRollUpdates(room, player, rollId) {
  assertPhase(room, "rolling");

  if (!room.currentRoll || room.currentRoll.rollId !== rollId) return null;

  return {
    phase: "postRollDiscard",
    log: hasPlayableCard(player.hand ?? [], room.currentRoll.sum)
      ? room.log ?? []
      : addLog(room, "log.noPlayableCards", player, {}, "warning"),
  };
}

export function discardCardsForSumUpdates(room, player, cardIds) {
  assertPhase(room, "postRollDiscard");

  const sum = room.currentRoll?.sum ?? null;
  const selectedCards = getSelectedCards(player.hand ?? [], cardIds);
  if (selectedCards.length === 0) throw new Error("Escolha uma carta.");

  if (selectedCards.length === 1 && selectedCards[0].kind === "storedEffect") {
    return applyStoredEffect(room, player, selectedCards[0]);
  }

  if (selectedCards.length === 1 && selectedCards[0].kind === "effectTrigger") {
    return applyEffectTrigger(room, player, selectedCards[0], "postRollDiscard");
  }

  if (!selectedCards.every((card) => isPlayableCard(card, sum))) {
    throw new Error("Selecao invalida para a soma atual.");
  }

  const remainingHand = removeCardsFromHand(player.hand ?? [], cardIds);
  const updatedPlayer = {
    ...player,
    hand: remainingHand,
    selectedCards: [],
    stats: {
      ...(player.stats ?? {}),
      cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + selectedCards.length,
    },
  };
  const players = {
    ...room.players,
    [player.id]: updatedPlayer,
  };
  const log = addLog(
    room,
    "log.discardedBySum",
    player,
    { count: selectedCards.length, sum: sum ?? "" },
    "success"
  );

  if (remainingHand.length === 0) {
    return finishRoomUpdates(room, updatedPlayer, {
      players,
      discardPile: [...selectedCards, ...(room.discardPile ?? [])],
      log,
    });
  }

  return {
    players,
    discardPile: [...selectedCards, ...(room.discardPile ?? [])],
    phase: "mustPass",
    log,
  };
}

export function canPlayerPassTurn(room) {
  return ["postRollDiscard", "mustPass"].includes(room.phase) && Boolean(room.currentRoll);
}

export function passTurnUpdates(room, player) {
  assertPlayingRoom(room);
  assertValidTurnOrder(room);

  const winner = getRoomWinner(room);
  if (winner) {
    return finishRoomUpdates(room, winner);
  }

  let players = {
    ...room.players,
    [player.id]: {
      ...resetPlayerForNextTurn(player),
      stats: {
        ...(player.stats ?? {}),
        turnsTaken: (player.stats?.turnsTaken ?? 0) + 1,
      },
    },
  };
  let nextPlayerId = getNextPlayerId({ ...room, players }, player.id);
  let checked = 0;
  let log = addLog(room, "log.passedTurn", player);

  while (
    nextPlayerId &&
    players[nextPlayerId]?.skipTurns > 0 &&
    checked < (room.turnOrder ?? []).length
  ) {
    const skipped = players[nextPlayerId];
    players = {
      ...players,
      [nextPlayerId]: {
        ...skipped,
        skipTurns: skipped.skipTurns - 1,
      },
    };
    log = addLog({ ...room, log }, "log.skippedTurn", skipped, {}, "warning");
    nextPlayerId = getNextPlayerId({ ...room, players }, nextPlayerId);
    checked += 1;
  }

  return {
    players,
    currentPlayerId: nextPlayerId,
    phase: "draw",
    currentRoll: null,
    selectedDice: [],
    selectedCards: [],
    pendingEffect: null,
    resolvingEffect: null,
    activeEffect: null,
    pendingAction: null,
    turnNumber: (room.turnNumber ?? 1) + 1,
    log: nextPlayerId
      ? addLog(
          { ...room, log },
          "log.nowTurn",
          players[nextPlayerId],
          {},
          "info"
        )
      : log,
  };
}

export function getCardDiscardScore(card) {
  if (card.kind === "storedEffect") return 90;
  if (card.kind === "joker") return 80;
  if (card.kind === "effectTrigger") return 10;
  return card.value ?? 0;
}

export function chooseBotPreDiscard(hand) {
  return [...hand].sort((first, second) => {
    return getCardDiscardScore(first) - getCardDiscardScore(second);
  })[0];
}

export function chooseBotDice(hand) {
  const values = hand
    .filter((card) => card.kind === "number")
    .map((card) => card.value);
  const target = values[0] ?? 7;
  const pairs = [];

  gameConfig.availableDice.forEach((dieA, index) => {
    gameConfig.availableDice.slice(index + 1).forEach((dieB) => {
      const midpoint = (dieA + dieB + 2) / 2;
      pairs.push({
        dice: [dieA, dieB],
        score: Math.abs(midpoint - target),
      });
    });
  });

  return pairs.sort((first, second) => first.score - second.score)[0]?.dice ?? [4, 6];
}

export function chooseBotCardsForSum(hand, sum) {
  const playable = hand.find((card) => isPlayableCard(card, sum));
  return playable ? [playable] : [];
}

export function finishRoomUpdates(room, winner, extra = {}) {
  const base={...room,...extra};
  const players=(base.turnOrder??[]).map(id=>base.players[id]).filter(Boolean);
  const ranking=awardPlacement(players,base.placements??[],winner.id,Date.now());
  if(!ranking)return extra;
  const place=ranking.placements.find(p=>p.playerId===winner.id).place;
  let updates;
  if(ranking.endReason) {
    updates={...extra,...ranking,status:'finished',phase:'finished',finishedAt:serverTimestamp(),
      players:{...base.players,[winner.id]:{...base.players[winner.id],stats:{...base.players[winner.id].stats,turnsTaken:(base.players[winner.id].stats?.turnsTaken??0)+1}}}};
  } else {
    updates={...extra,...ranking,...passTurnUpdates({...base,...ranking},base.players[winner.id])};
  }
  let log=addLog({...base,log:updates.log??base.log},'log.placed',winner,{place},'important');
  const automatic=ranking.placements.find(p=>p.automatic);
  if(automatic)log=addLog({...base,log},'log.placedAutomatically',base.players[automatic.playerId],{place:automatic.place},'important');
  log=addLog({...base,log},ranking.endReason==='humanSecondPlaceEarlyEnd'?'log.humanSecondPlaceEnd':ranking.endReason?'log.placementsFinished':'log.placementsContinue',winner,{},'important');
  return {...updates,resolvingBotId:null,winnerName:base.players[ranking.winnerId].name,currentRoll:null,selectedDice:[],log};
}

export function applyEffectTrigger(room, player, triggerCard, nextPhase) {
  const effectDeck = room.effectDeck ?? [];
  const handWithoutTrigger = removeCardsFromHand(player.hand ?? [], [triggerCard.id]);
  let discardPile = [triggerCard, ...(room.discardPile ?? [])];
  let log = addLog(room, "log.usedEffectTrigger", player, {}, "important");

  if (effectDeck.length === 0) {
    return {
      players: {
        ...room.players,
        [player.id]: {
          ...player,
          hand: handWithoutTrigger,
          selectedCards: [],
          stats: {
            ...(player.stats ?? {}),
            cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + 1,
          },
        },
      },
      discardPile,
      log: addLog({ ...room, log }, "log.effectDeckEmpty", player, {}, "warning"),
      phase: nextPhase,
    };
  }

  const [effectCard, ...restEffectDeck] = effectDeck;
  log = addLog(
    { ...room, log },
    "log.receivedEffect",
    player,
    { effect: effectCard.effect },
    "success"
  );

  let updatedPlayer = {
    ...player,
    hand: [...handWithoutTrigger, effectCard],
    selectedCards: [],
    stats: {
      ...(player.stats ?? {}),
      cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + 1,
      effectsUsed: (player.stats?.effectsUsed ?? 0) + 1,
    },
  };

  if (effectCard.effect === "loseTurn") {
    updatedPlayer = {
      ...updatedPlayer,
      hand: removeCardsFromHand(updatedPlayer.hand, [effectCard.id]),
    };
    discardPile = [effectCard, ...discardPile];
    const players = {
      ...room.players,
      [player.id]: updatedPlayer,
    };
    return {
      ...passTurnUpdates({ ...room, players, log }, updatedPlayer),
      effectDeck: restEffectDeck,
      discardPile,
    };
  }

  return {
    players: {
      ...room.players,
      [player.id]: updatedPlayer,
    },
    effectDeck: restEffectDeck,
    discardPile,
    phase: nextPhase,
    log,
  };
}

export function applyStoredEffect(room, player, effectCard) {
  if (effectCard.effect === "loseTurn") {
    throw new Error("Este efeito nao pode ser usado manualmente.");
  }

  if (effectCard.effect === "reroll" && !room.currentRoll) {
    throw new Error("Role os dados antes de usar este efeito.");
  }

  let players = {
    ...room.players,
    [player.id]: {
      ...player,
      hand: removeCardsFromHand(player.hand ?? [], [effectCard.id]),
      selectedCards: [],
      stats: {
        ...(player.stats ?? {}),
        effectsUsed: (player.stats?.effectsUsed ?? 0) + 1,
      },
    },
  };
  let numericDeck = room.numericDeck ?? [];
  let discardPile = [effectCard, ...(room.discardPile ?? [])];
  let log = addLog(
    room,
    "log.effectUsed",
    player,
    { effect: effectCard.effect },
    "important"
  );

  if (effectCard.effect === "drawNumber") {
    if (numericDeck.length === 0) {
      return {
        players,
        discardPile,
        log: addLog({ ...room, log }, "log.effectDeckEmptyOnDraw", player, {
          effect: effectCard.effect,
        }, "warning"),
      };
    }

    const [card, ...restDeck] = numericDeck;
    numericDeck = restDeck;
    players = {
      ...players,
      [player.id]: {
        ...players[player.id],
        hand: [...players[player.id].hand, card],
        stats: {
          ...(players[player.id].stats ?? {}),
          cardsBought: (players[player.id].stats?.cardsBought ?? 0) + 1,
        },
      },
    };
    log = addLog({ ...room, log }, "log.drewWithEffect", player, {
      effect: effectCard.effect,
    }, "success");
  }

  if (effectCard.effect === "blockOpponent") {
    const nextPlayerId = getNextPlayerId(room, player.id);
    const nextPlayer = players[nextPlayerId];

    if (nextPlayer) {
      players = {
        ...players,
        [nextPlayerId]: {
          ...nextPlayer,
          skipTurns: (nextPlayer.skipTurns ?? 0) + 1,
        },
        [player.id]: {
          ...players[player.id],
          stats: {
            ...(players[player.id].stats ?? {}),
            blocksApplied: (players[player.id].stats?.blocksApplied ?? 0) + 1,
          },
        },
      };
      log = addLog({ ...room, log }, "log.opponentWillSkip", player, {
        effect: effectCard.effect,
        opponent: nextPlayer.name,
      }, "warning");
    }
  }

  if (effectCard.effect === "reroll") {
    players = {
      ...players,
      [player.id]: {
        ...players[player.id],
        selectedDice: [],
        stats: {
          ...(players[player.id].stats ?? {}),
          rerollsUsed: (players[player.id].stats?.rerollsUsed ?? 0) + 1,
        },
      },
    };

    return {
      players,
      numericDeck,
      discardPile,
      selectedDice: [],
      currentRoll: null,
      phase: "chooseDice",
      log: addLog({ ...room, log }, "log.rerollEffect", player, {
        effect: effectCard.effect,
      }, "important"),
    };
  }

  return {
    players,
    numericDeck,
    discardPile,
    log,
  };
}

export function startGame(room, uid) { const user={uid};
    const connectedPlayers = getConnectedPlayers(room);
    if (connectedPlayers.length < 2) {
      throw new Error("Aguarde pelo menos 2 jogadores para iniciar.");
    }

    const turnOrder = seatTurnOrder(connectedPlayers);
    const initialState = createInitialGameState({
      playerCount: connectedPlayers.length,
    });
    const players = { ...(room.players ?? {}) };

    turnOrder.forEach((playerId, index) => {
      const player = players[playerId];
      players[playerId] = {
        ...player,
        hand: initialState.players[index]?.hand ?? [],
        selectedCards: [],
        selectedDice: [],
        hasDrawnThisTurn: false,
        hasDiscardedBeforeRoll: false,
        skipTurns: 0,
        stats: {
          cardsBought: 0,
          cardsDiscarded: 0,
          effectsUsed: 0,
          rerollsUsed: 0,
          blocksApplied: 0,
          turnsTaken: 0,
        },
        isBot: Boolean(player.isBot),
      };
    });

    return {
      status: "playing",
      phase: "draw",
      players,
      turnOrder,
      currentPlayerId: turnOrder[0] ?? null,
      numericDeck: initialState.numericDeck,
      effectDeck: initialState.effectDeck,
      discardPile: [],
      selectedDice: [],
      currentRoll: null,
      resolvingBotId: null,
      lastBotActionKey: null,
      turnNumber: 1,
      winnerId: null,
      placements: [],
      endReason: null,
      winnerName: null,
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      log: [
        {
          id: createRuntimeId("online-log"),
          turnNumber: 1,
          actorId: user.uid,
          messageKey: "log.onlineStarted",
          params: {},
          level: "important",
          timestamp: Date.now(),
        },
      ],
    };
}
