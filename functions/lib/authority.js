// ../src/game/config/gameConfig.ts
var gameConfig = {
  maxPlayers: 4,
  startingHandSize: 7,
  defaultTurnTimeSeconds: 120,
  availableDice: [4, 6, 8, 10],
  /**
   * Se quiser tornar o jogo mais rápido depois,
   * pode diminuir esse tempo sem tocar na engine.
   */
  animation: {
    diceRollMs: 860,
    cardPlayMs: 260,
    turnTransitionMs: 240
  }
};

// ../src/utils/assets.ts
function publicAsset(path) {
  const baseUrl = "/carteado-da-probabilidade/";
  const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const normalizedPath = path.replace(/^\/+/, "");
  return `${normalizedBaseUrl}${normalizedPath}`;
}

// ../src/game/state/initialState.ts
function createEmptyStats() {
  return {
    cardsBought: 0,
    cardsDiscarded: 0,
    effectsUsed: 0,
    rerollsUsed: 0,
    blocksApplied: 0,
    turnsTaken: 0
  };
}
function shuffleArray(items) {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
function createInitialNumericDeck() {
  const cards = [];
  let idCounter = 1;
  for (let copy = 0; copy < 2; copy += 1) {
    for (let value = 1; value <= 20; value += 1) {
      const card = {
        id: `n-${idCounter++}`,
        kind: "number",
        value,
        visualKey: String(value)
      };
      cards.push(card);
    }
  }
  for (let i = 0; i < 2; i += 1) {
    const joker = {
      id: `j-${idCounter++}`,
      kind: "joker",
      value: "C",
      visualKey: "C"
    };
    cards.push(joker);
  }
  for (let i = 0; i < 8; i += 1) {
    const effectTrigger = {
      id: `e-${idCounter++}`,
      kind: "effectTrigger",
      value: "+1E",
      visualKey: "+1E"
    };
    cards.push(effectTrigger);
  }
  return shuffleArray(cards);
}
function createInitialEffectDeck() {
  const cards = [];
  const effects = [
    "reroll",
    "loseTurn",
    "blockOpponent",
    "drawNumber"
  ];
  let idCounter = 1;
  effects.forEach((effect) => {
    for (let copy = 0; copy < 2; copy += 1) {
      cards.push({
        id: `ef-${idCounter++}`,
        kind: "storedEffect",
        effect,
        visualKey: effect
      });
    }
  });
  return shuffleArray(cards);
}
function createInitialPlayers(humanHand, botHand) {
  return [
    {
      id: "player-1",
      name: "Voc\xEA",
      avatarPath: publicAsset("avatar/avatar1.png"),
      type: "human",
      seat: "bottom",
      hand: humanHand,
      skipTurns: 0,
      stats: createEmptyStats()
    },
    {
      id: "bot-1",
      name: "Igor Bot",
      avatarPath: publicAsset("avatar/bot.png"),
      type: "bot",
      seat: "top",
      hand: botHand,
      skipTurns: 0,
      stats: createEmptyStats()
    }
  ];
}
var BOT_PROFILES = [
  {
    id: "bot-1",
    name: "Igor Bot",
    avatarPath: publicAsset("avatar/bot.png"),
    seat: "top"
  },
  {
    id: "bot-2",
    name: "Luna Bot",
    avatarPath: publicAsset("avatar/avatar3.png"),
    seat: "left"
  },
  {
    id: "bot-3",
    name: "Orion Bot",
    avatarPath: publicAsset("avatar/avatar4.png"),
    seat: "right"
  }
];
function getBotSeat(index, playerCount) {
  if (index === 0) return "top";
  if (playerCount === 3) return "left";
  return index === 1 ? "left" : "right";
}
function getSafePlayerCount(playerCount) {
  if (playerCount === 3 || playerCount === 4) return playerCount;
  return 2;
}
function createInitialPlayersForCount(playerHands, playerCount) {
  const basePlayers = createInitialPlayers(playerHands[0] ?? [], playerHands[1] ?? []);
  const human = {
    ...basePlayers[0],
    hand: playerHands[0] ?? []
  };
  const bots = BOT_PROFILES.slice(0, playerCount - 1).map((bot, index) => ({
    ...bot,
    type: "bot",
    seat: getBotSeat(index, playerCount),
    hand: playerHands[index + 1] ?? [],
    skipTurns: 0,
    stats: createEmptyStats()
  }));
  return [human, ...bots];
}
function createInitialGameState(options = {}) {
  const numericDeck = createInitialNumericDeck();
  const effectDeck = createInitialEffectDeck();
  const handSize = gameConfig.startingHandSize;
  const playerCount = getSafePlayerCount(options.playerCount);
  const playerHands = Array.from(
    { length: playerCount },
    (_, index) => numericDeck.slice(index * handSize, (index + 1) * handSize)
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
      effectsVolume: 0.8
    },
    ui: {
      menuOpen: false,
      showRules: false,
      showExitConfirm: false
    },
    botDifficulty: "easy",
    log: [],
    debugLastAction: null
  };
}
var initialGameState = createInitialGameState();

// ../src/game/state/victory.ts
function getWinner(players) {
  return players.find((player) => (player.hand?.length ?? 0) === 0) ?? null;
}

// ../src/game/state/placements.ts
function hasPlacement(playerId, placements = []) {
  return placements.some((p) => p.playerId === playerId && p.confirmed);
}
function remainingPlayers(players, placements = []) {
  return players.filter((player) => !hasPlacement(player.id, placements));
}
function awardPlacement(players, placements, playerId, timestamp) {
  const player = players.find((p) => p.id === playerId);
  if (!player || hasPlacement(playerId, placements) || getWinner([player]) !== player) return null;
  const confirmed = placements.filter((p) => p.confirmed);
  const next = [...confirmed, { playerId, place: confirmed.length + 1, confirmed: true, automatic: false, finishedAt: timestamp }];
  const remaining = remainingPlayers(players, next);
  const isHuman = (p) => p.type ? p.type === "human" : !p.isBot;
  const early = players.length === 4 && next.length === 2 && isHuman(player) && players.filter(isHuman).length === 1;
  let endReason = null;
  if (early) {
    endReason = "humanSecondPlaceEarlyEnd";
    remaining.forEach((p) => next.push({ playerId: p.id, place: null, confirmed: false, automatic: false, finishedAt: null }));
  } else if (remaining.length === 1) {
    endReason = "normal";
    next.push({ playerId: remaining[0].id, place: players.length, confirmed: true, automatic: true, finishedAt: timestamp });
  } else if (remaining.length === 0) endReason = "normal";
  return { placements: next, endReason, winnerId: next[0].playerId };
}

// ../src/game/rules/gameRules.ts
function isPlayableCard(card, sum) {
  if (sum === null || sum === void 0) return false;
  if (card.kind === "number") return card.value === sum;
  if (card.kind === "joker") return true;
  return false;
}
function getPlayableCards(hand, sum) {
  return hand.filter((card) => isPlayableCard(card, sum));
}
function hasPlayableCard(hand, sum) {
  return getPlayableCards(hand, sum).length > 0;
}

// src/engine.js
var LOG_LIMIT = 50;
var serverTimestamp = () => Date.now();
function createRuntimeId(prefix) {
  const randomId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${randomId}`;
}
function addLog(room, messageKey, player, params = {}, level = "info") {
  const entry = {
    id: createRuntimeId("online-log"),
    turnNumber: room.turnNumber ?? 1,
    actorId: player?.id ?? "",
    messageKey,
    params: {
      player: player?.name ?? "",
      ...params
    },
    level,
    timestamp: Date.now()
  };
  return [entry, ...room.log ?? []].slice(0, LOG_LIMIT);
}
function assertPlayingRoom(room) {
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
function assertCurrentPlayer(room, uid) {
  assertPlayingRoom(room);
  if (room.currentPlayerId !== uid || hasPlacement(uid, room.placements)) {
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
function assertPhase(room, phases) {
  const allowed = Array.isArray(phases) ? phases : [phases];
  if (!allowed.includes(room.phase)) {
    throw new Error("Acao indisponivel nesta fase do turno.");
  }
}
function rollDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}
function getNextPlayerId(room, currentPlayerId = room.currentPlayerId) {
  const turnOrder = room.turnOrder ?? [];
  const currentIndex = turnOrder.indexOf(currentPlayerId);
  if (currentIndex < 0) return turnOrder[0] ?? null;
  let checked = 0;
  let nextIndex = (currentIndex + 1) % turnOrder.length;
  while (checked < turnOrder.length) {
    const nextId = turnOrder[nextIndex];
    const nextPlayer = room.players?.[nextId];
    if (nextPlayer && !hasPlacement(nextId, room.placements) && (nextPlayer.connected !== false || nextPlayer.isBot)) {
      return nextId;
    }
    nextIndex = (nextIndex + 1) % turnOrder.length;
    checked += 1;
  }
  return null;
}
function resetPlayerForNextTurn(player) {
  return {
    ...player,
    hasDrawnThisTurn: false,
    hasDiscardedBeforeRoll: false,
    selectedCards: [],
    selectedDice: []
  };
}
function assertValidTurnOrder(room) {
  const turnOrder = room.turnOrder ?? [];
  if (!Array.isArray(turnOrder) || turnOrder.length < 2) {
    throw new Error("Ordem de turno invalida.");
  }
}
function getRoomWinner(room, players = room.players) {
  return getWinner(
    (room.turnOrder ?? []).map((playerId) => players?.[playerId]).filter((player) => player && Array.isArray(player.hand) && !hasPlacement(player.id, room.placements))
  );
}
function finishIfAnyWinner(room, updates = {}) {
  if (room.status !== "playing" || updates.status === "finished") return updates;
  const nextPlayers = updates.players ?? room.players;
  const winner = getRoomWinner({ ...room, ...updates }, nextPlayers);
  if (!winner) return updates;
  return finishRoomUpdates(
    {
      ...room,
      ...updates,
      players: nextPlayers,
      log: updates.log ?? room.log
    },
    winner,
    updates
  );
}
function removeCardsFromHand(hand, cardIds) {
  const ids = new Set(cardIds);
  return hand.filter((card) => !ids.has(card.id));
}
function getSelectedCards(hand, cardIds) {
  const ids = new Set(cardIds);
  return hand.filter((card) => ids.has(card.id));
}
function drawCardUpdates(room, player) {
  assertPhase(room, "draw");
  if (player.hasDrawnThisTurn) {
    return { phase: "preDiscard" };
  }
  if ((room.numericDeck ?? []).length === 0) {
    return {
      phase: "preDiscard",
      log: addLog(room, "log.numericDeckEmpty", player, {}, "warning")
    };
  }
  const [card, ...restDeck] = room.numericDeck;
  const players = {
    ...room.players,
    [player.id]: {
      ...player,
      hand: [...player.hand ?? [], card],
      hasDrawnThisTurn: true,
      stats: {
        ...player.stats ?? {},
        cardsBought: (player.stats?.cardsBought ?? 0) + 1
      }
    }
  };
  return {
    players,
    numericDeck: restDeck,
    phase: "preDiscard",
    log: addLog(room, "log.boughtCard", player)
  };
}
function discardBeforeRollUpdates(room, player, cardId) {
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
      ...player.stats ?? {},
      cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + 1
    }
  };
  return {
    players: {
      ...room.players,
      [player.id]: updatedPlayer
    },
    discardPile: [card, ...room.discardPile ?? []],
    phase: "chooseDice",
    log: addLog(room, "log.preDiscard", player)
  };
}
function selectDiceUpdates(room, player, diceType) {
  assertPhase(room, "chooseDice");
  const die = Number(diceType);
  if (!gameConfig.availableDice.includes(die)) return null;
  const selected = [...player.selectedDice ?? []];
  const nextSelected = selected.includes(die) ? selected.filter((value) => value !== die) : selected.length >= 2 ? selected : [...selected, die];
  return {
    selectedDice: nextSelected,
    players: {
      ...room.players,
      [player.id]: {
        ...player,
        selectedDice: nextSelected
      }
    }
  };
}
function rollDiceUpdates(room, player) {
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
      createdAt: Date.now()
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
        sum
      },
      "important"
    )
  };
}
function completeRollUpdates(room, player, rollId) {
  assertPhase(room, "rolling");
  if (!room.currentRoll || room.currentRoll.rollId !== rollId) return null;
  return {
    phase: "postRollDiscard",
    log: hasPlayableCard(player.hand ?? [], room.currentRoll.sum) ? room.log ?? [] : addLog(room, "log.noPlayableCards", player, {}, "warning")
  };
}
function discardCardsForSumUpdates(room, player, cardIds) {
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
      ...player.stats ?? {},
      cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + selectedCards.length
    }
  };
  const players = {
    ...room.players,
    [player.id]: updatedPlayer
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
      discardPile: [...selectedCards, ...room.discardPile ?? []],
      log
    });
  }
  return {
    players,
    discardPile: [...selectedCards, ...room.discardPile ?? []],
    phase: "mustPass",
    log
  };
}
function canPlayerPassTurn(room) {
  return ["postRollDiscard", "mustPass"].includes(room.phase) && Boolean(room.currentRoll);
}
function passTurnUpdates(room, player) {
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
        ...player.stats ?? {},
        turnsTaken: (player.stats?.turnsTaken ?? 0) + 1
      }
    }
  };
  let nextPlayerId = getNextPlayerId({ ...room, players }, player.id);
  let checked = 0;
  let log = addLog(room, "log.passedTurn", player);
  while (nextPlayerId && players[nextPlayerId]?.skipTurns > 0 && checked < (room.turnOrder ?? []).length) {
    const skipped = players[nextPlayerId];
    players = {
      ...players,
      [nextPlayerId]: {
        ...skipped,
        skipTurns: skipped.skipTurns - 1
      }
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
    log: nextPlayerId ? addLog(
      { ...room, log },
      "log.nowTurn",
      players[nextPlayerId],
      {},
      "info"
    ) : log
  };
}
function getCardDiscardScore(card) {
  if (card.kind === "storedEffect") return 90;
  if (card.kind === "joker") return 80;
  if (card.kind === "effectTrigger") return 10;
  return card.value ?? 0;
}
function chooseBotPreDiscard(hand) {
  return [...hand].sort((first, second) => {
    return getCardDiscardScore(first) - getCardDiscardScore(second);
  })[0];
}
function chooseBotDice(hand) {
  const values = hand.filter((card) => card.kind === "number").map((card) => card.value);
  const target = values[0] ?? 7;
  const pairs = [];
  gameConfig.availableDice.forEach((dieA, index) => {
    gameConfig.availableDice.slice(index + 1).forEach((dieB) => {
      const midpoint = (dieA + dieB + 2) / 2;
      pairs.push({
        dice: [dieA, dieB],
        score: Math.abs(midpoint - target)
      });
    });
  });
  return pairs.sort((first, second) => first.score - second.score)[0]?.dice ?? [4, 6];
}
function chooseBotCardsForSum(hand, sum) {
  const playable = hand.find((card) => isPlayableCard(card, sum));
  return playable ? [playable] : [];
}
function finishRoomUpdates(room, winner, extra = {}) {
  const base = { ...room, ...extra };
  const players = (base.turnOrder ?? []).map((id) => base.players[id]).filter(Boolean);
  const ranking = awardPlacement(players, base.placements ?? [], winner.id, Date.now());
  if (!ranking) return extra;
  const place = ranking.placements.find((p) => p.playerId === winner.id).place;
  let updates;
  if (ranking.endReason) {
    updates = {
      ...extra,
      ...ranking,
      status: "finished",
      phase: "finished",
      finishedAt: serverTimestamp(),
      players: { ...base.players, [winner.id]: { ...base.players[winner.id], stats: { ...base.players[winner.id].stats, turnsTaken: (base.players[winner.id].stats?.turnsTaken ?? 0) + 1 } } }
    };
  } else {
    updates = { ...extra, ...ranking, ...passTurnUpdates({ ...base, ...ranking }, base.players[winner.id]) };
  }
  let log = addLog({ ...base, log: updates.log ?? base.log }, "log.placed", winner, { place }, "important");
  const automatic = ranking.placements.find((p) => p.automatic);
  if (automatic) log = addLog({ ...base, log }, "log.placedAutomatically", base.players[automatic.playerId], { place: automatic.place }, "important");
  log = addLog({ ...base, log }, ranking.endReason === "humanSecondPlaceEarlyEnd" ? "log.humanSecondPlaceEnd" : ranking.endReason ? "log.placementsFinished" : "log.placementsContinue", winner, {}, "important");
  return { ...updates, resolvingBotId: null, winnerName: base.players[ranking.winnerId].name, currentRoll: null, selectedDice: [], log };
}
function applyEffectTrigger(room, player, triggerCard, nextPhase) {
  const effectDeck = room.effectDeck ?? [];
  const handWithoutTrigger = removeCardsFromHand(player.hand ?? [], [triggerCard.id]);
  let discardPile = [triggerCard, ...room.discardPile ?? []];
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
            ...player.stats ?? {},
            cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + 1
          }
        }
      },
      discardPile,
      log: addLog({ ...room, log }, "log.effectDeckEmpty", player, {}, "warning"),
      phase: nextPhase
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
      ...player.stats ?? {},
      cardsDiscarded: (player.stats?.cardsDiscarded ?? 0) + 1,
      effectsUsed: (player.stats?.effectsUsed ?? 0) + 1
    }
  };
  if (effectCard.effect === "loseTurn") {
    updatedPlayer = {
      ...updatedPlayer,
      hand: removeCardsFromHand(updatedPlayer.hand, [effectCard.id])
    };
    discardPile = [effectCard, ...discardPile];
    const players = {
      ...room.players,
      [player.id]: updatedPlayer
    };
    return {
      ...passTurnUpdates({ ...room, players, log }, updatedPlayer),
      effectDeck: restEffectDeck,
      discardPile
    };
  }
  return {
    players: {
      ...room.players,
      [player.id]: updatedPlayer
    },
    effectDeck: restEffectDeck,
    discardPile,
    phase: nextPhase,
    log
  };
}
function applyStoredEffect(room, player, effectCard) {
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
        ...player.stats ?? {},
        effectsUsed: (player.stats?.effectsUsed ?? 0) + 1
      }
    }
  };
  let numericDeck = room.numericDeck ?? [];
  let discardPile = [effectCard, ...room.discardPile ?? []];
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
          effect: effectCard.effect
        }, "warning")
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
          ...players[player.id].stats ?? {},
          cardsBought: (players[player.id].stats?.cardsBought ?? 0) + 1
        }
      }
    };
    log = addLog({ ...room, log }, "log.drewWithEffect", player, {
      effect: effectCard.effect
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
          skipTurns: (nextPlayer.skipTurns ?? 0) + 1
        },
        [player.id]: {
          ...players[player.id],
          stats: {
            ...players[player.id].stats ?? {},
            blocksApplied: (players[player.id].stats?.blocksApplied ?? 0) + 1
          }
        }
      };
      log = addLog({ ...room, log }, "log.opponentWillSkip", player, {
        effect: effectCard.effect,
        opponent: nextPlayer.name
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
          ...players[player.id].stats ?? {},
          rerollsUsed: (players[player.id].stats?.rerollsUsed ?? 0) + 1
        }
      }
    };
    return {
      players,
      numericDeck,
      discardPile,
      selectedDice: [],
      currentRoll: null,
      phase: "chooseDice",
      log: addLog({ ...room, log }, "log.rerollEffect", player, {
        effect: effectCard.effect
      }, "important")
    };
  }
  return {
    players,
    numericDeck,
    discardPile,
    log
  };
}

// src/intents.js
var INTENTS = ["drawCard", "discardBeforeRoll", "selectDice", "clearSelectedDice", "rollDice", "completeRoll", "discardCardsForSum", "passTurn", "useEffectCard"];

// src/authority.js
var VERSION = 2;
var TURN_MS = 6e4;
var RECONNECT_MS = 9e4;
function applyIntent(room, uid, type, args = {}, now = Date.now()) {
  if (!INTENTS.includes(type)) throw new Error("A\xE7\xE3o inv\xE1lida.");
  const player = assertCurrentPlayer(room, uid);
  if (type === "drawCard") return drawCardUpdates(room, player);
  if (type === "discardBeforeRoll") return discardBeforeRollUpdates(room, player, String(args.cardId));
  if (type === "selectDice") {
    if (![4, 6, 8, 10].includes(args.die)) throw new Error("Escolha um dado v\xE1lido.");
    return selectDiceUpdates(room, player, args.die);
  }
  if (type === "clearSelectedDice") {
    assertPhase(room, "chooseDice");
    return { selectedDice: [], players: { ...room.players, [uid]: { ...player, selectedDice: [] } } };
  }
  if (type === "rollDice") return rollDiceUpdates(room, player);
  if (type === "completeRoll") {
    if (now - (room.currentRoll?.createdAt ?? now) < 2800) return {};
    return completeRollUpdates(room, player, args.rollId);
  }
  if (type === "discardCardsForSum") {
    if (!Array.isArray(args.cardIds) || args.cardIds.length > 100 || new Set(args.cardIds).size !== args.cardIds.length || args.cardIds.some((id) => !player.hand.some((c) => c.id === id))) throw new Error("Sele\xE7\xE3o de cartas inv\xE1lida.");
    return discardCardsForSumUpdates(room, player, args.cardIds);
  }
  if (type === "passTurn") {
    if (!canPlayerPassTurn(room)) throw new Error("Role os dados antes de passar o turno.");
    return passTurnUpdates(room, player);
  }
  assertPhase(room, ["preDiscard", "postRollDiscard"]);
  const card = player.hand.find((c) => c.id === args.cardId && c.kind === "storedEffect");
  if (!card) throw new Error("Carta de efeito n\xE3o encontrada.");
  return applyStoredEffect(room, player, card);
}
function commitUpdates(room, updates, now = Date.now()) {
  const finalized = finishIfAnyWinner(room, updates ?? {});
  const next = { ...room, ...finalized };
  if (next.currentPlayerId !== room.currentPlayerId || next.turnNumber !== room.turnNumber || !room.turnStartedAt && next.status === "playing") next.turnStartedAt = now;
  const played = next.discardPile?.filter((c) => !room.discardPile?.some((old) => old.id === c.id)) ?? [];
  const effect = played.find((c) => c.kind === "storedEffect");
  if (effect) next.lastEffect = { id: crypto.randomUUID(), actorId: room.currentPlayerId, card: effect, at: now, targetId: effect.effect === "blockOpponent" ? getNextPlayerId(room) : room.currentPlayerId };
  return next;
}
function advanceGame(room, now = Date.now()) {
  if (room.status !== "playing") return room;
  const player = room.players[room.currentPlayerId];
  if (!player) return room;
  let updates = null;
  if (room.phase === "draw") updates = drawCardUpdates(room, player);
  else if (room.phase === "rolling" && now - (room.currentRoll?.createdAt ?? now) >= 2800) updates = completeRollUpdates(room, player, room.currentRoll.rollId);
  else if (now - (room.turnStartedAt ?? now) > TURN_MS + 1500 && room.phase !== "rolling") updates = passTurnUpdates(room, player);
  else if (player.isBot && now - (room.lastBotStepAt ?? 0) >= 1500) {
    if (room.phase === "preDiscard") {
      const card = chooseBotPreDiscard(player.hand);
      if (card) updates = discardBeforeRollUpdates(room, player, card.id);
    } else if (room.phase === "chooseDice") {
      const selected = player.selectedDice ?? [];
      updates = selected.length === 2 ? rollDiceUpdates(room, player) : selectDiceUpdates(room, player, chooseBotDice(player.hand).find((d) => !selected.includes(d)) ?? [4, 6, 8, 10].find((d) => !selected.includes(d)));
    } else if (room.phase === "postRollDiscard") {
      const cards = chooseBotCardsForSum(player.hand, room.currentRoll?.sum);
      const effect = player.hand.find((c) => c.kind === "storedEffect" && !["loseTurn", "reroll"].includes(c.effect));
      updates = cards.length ? discardCardsForSumUpdates(room, player, cards.map((c) => c.id)) : effect ? applyStoredEffect(room, player, effect) : passTurnUpdates(room, player);
    } else if (room.phase === "mustPass") updates = passTurnUpdates(room, player);
  }
  return updates ? { ...commitUpdates(room, updates, now), lastBotStepAt: now } : room;
}
function removePlayer(room, uid, now = Date.now()) {
  const player = room.players[uid];
  if (!player) return room;
  const players = { ...room.players };
  if (room.status === "finished") players[uid] = { ...player, connected: false, presence: "offline", departed: true };
  else if (["waiting", "closed"].includes(room.status)) delete players[uid];
  else players[uid] = { ...player, connected: false, presence: "offline", isBot: true, wasHuman: true, replacedByBot: true, name: player.name.endsWith(" (Bot)") ? player.name : `${player.name} (Bot)` };
  const available = (p) => p && !p.isBot && !p.departed && now - (p.lastSeen ?? 0) < RECONNECT_MS;
  const human = available(players[room.hostId]) ? players[room.hostId] : Object.values(players).find(available);
  return { ...room, players, hostId: human?.id ?? room.hostId, status: human ? room.status : room.status === "finished" ? "finished" : "closed", closedAt: human ? null : now, log: addLog(room, "log.playerLeftOnline", player, {}, "warning") };
}
function reconcilePresence(room, now = Date.now()) {
  let next = { ...room, players: { ...room.players } };
  for (const player of Object.values(next.players)) {
    if (player.isBot || player.departed) continue;
    const age = now - (player.lastSeen ?? 0);
    if (age >= RECONNECT_MS) next = removePlayer(next, player.id, now);
    else next.players[player.id] = { ...player, connected: age < 3e4, presence: age < 3e4 ? "online" : "reconnecting" };
  }
  if (!next.players[next.hostId]?.connected) {
    const host = Object.values(next.players).find((p) => p.connected && !p.isBot);
    if (host) next.hostId = host.id;
  }
  return next;
}
function projectRoom(room) {
  const players = Object.fromEntries(Object.values(room.players).map((p) => {
    const { hand, selectedCards, ...publicPlayer } = p;
    return [p.id, { ...publicPlayer, handCount: hand?.length ?? 0 }];
  }));
  const keys = ["code", "name", "visibility", "status", "hostId", "maxPlayers", "createdAt", "updatedAt", "closedAt", "finishedAt", "version", "matchId", "revision", "turnOrder", "currentPlayerId", "phase", "discardPile", "selectedDice", "currentRoll", "turnNumber", "winnerId", "winnerName", "placements", "endReason", "turnStartedAt", "turnDuration", "lastEffect"];
  const view = Object.fromEntries(keys.filter((key) => room[key] !== void 0).map((key) => [key, room[key]]));
  return { ...view, players, numericDeckCount: room.numericDeck?.length ?? 0, effectDeckCount: room.effectDeck?.length ?? 0, log: (room.log ?? []).filter((e) => e.messageKey !== "log.receivedEffect") };
}
function publicListing(room) {
  const humans = Object.values(room.players).filter((p) => !p.isBot && p.connected);
  const count = Object.keys(room.players).length;
  if (room.visibility !== "public" || room.status !== "waiting" || count >= room.maxPlayers || !humans.length) return null;
  return { code: room.code, name: room.name, hostName: room.players[room.hostId]?.name ?? "", count, maxPlayers: room.maxPlayers, status: "waiting", createdAt: room.createdAt, version: VERSION };
}
export {
  RECONNECT_MS,
  TURN_MS,
  VERSION,
  advanceGame,
  applyIntent,
  commitUpdates,
  projectRoom,
  publicListing,
  reconcilePresence,
  removePlayer
};
