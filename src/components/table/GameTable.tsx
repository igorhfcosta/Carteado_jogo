import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { PlayerHand } from "../players/PlayerHand";
import { BotHand } from "../players/BotHand";
import { PlayerBadge } from "../players/PlayerBadge";
import { FloatingSiteMenu } from "../navigation/FloatingSiteMenu";
import { SidePanelLeft } from "../layout/SidePanelLeft";
import { SidePanelRight } from "../layout/SidePanelRight";
import { TableCenter } from "./TableCenter";
import { translate } from "../../i18n";
import { publicAsset } from "../../utils/assets";
import type {
  CardModel,
  DiceType,
  GameState,
  LanguageCode,
  PlayerState,
  PlayerType,
  TurnLogEntry,
  TurnPhase,
} from "../../game/state/types";

const TURN_DURATION_SECONDS = 60;

function canExpireTurnDuringPhase(phase: TurnPhase) {
  return phase === "preDiscard" || phase === "chooseDice" || phase === "postRollDiscard";
}

export type GameTableProps = {
  game: {
    state: GameState;
    derived: {
      currentSum: number | null;
      humanPlayer: PlayerState | undefined;
      currentPlayer: PlayerState | undefined;
      selectedCards: CardModel[];
      isSelectionPlayable: boolean;
      hasPlayableCardsForCurrentSum: boolean;
      primaryActionLabel: string;
      primaryActionDisabled: boolean;
      canRoll: boolean;
      drawAnimation:
        | {
            id: string;
            kind: "draw";
            actorId?: string;
            from: "numericDeck" | "effectDeck";
            to: "human" | "bot";
          }
        | {
            id: string;
            kind: "discard";
            actorId?: string;
            from: "human" | "bot";
          }
        | {
            id: string;
            kind: "effectReveal";
            from: "human" | "bot";
            cardImage: string;
            messageKey: string;
            params?: Record<string, string | number>;
          }
        | null;
      floatingNotice: {
        id: string;
        messageKey: string;
        params?: TurnLogEntry["params"];
        tone: "turn" | "effect";
      } | null;
    };
    actions: {
      passTurn: () => void;
      expireTurn: () => void;
      toggleDiceSelection: (die: DiceType) => void;
      rollSelectedDice: () => void;
      setDiceRollDriver?: (driver: ((dice: [DiceType, DiceType]) => Promise<[number, number]>) | null) => void;
      toggleCardSelection: (cardId: string) => void;
      reorderHumanHand: (fromIndex: number, toIndex: number) => void;
      handlePrimaryAction: () => void;
    };
    mode?: "local" | "online";
    online?: {epoch?:string;revision?:number;roll: {rollId:string;dice:[DiceType,DiceType];results:[number,number];rolledBy:string;createdAt:number}|null;turnStartedAt:number|null;turnDuration:number;clockOffset:number;connected:boolean};
  };
  isFullscreenMode: boolean;
  turnTimeRemaining?: number;
  onOpenSettings: () => void;
};

function getGuidanceMessage({
  canRoll,
  currentPlayerName,
  currentPlayerType,
  hasCurrentRoll,
  hasPlayableCardsForCurrentSum,
  language,
  phase,
  selectedDiceCount,
}: {
  canRoll: boolean;
  currentPlayerName: string;
  currentPlayerType: PlayerType;
  hasCurrentRoll: boolean;
  hasPlayableCardsForCurrentSum: boolean;
  language: LanguageCode;
  phase: TurnPhase;
  selectedDiceCount: number;
}) {
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(language, key, params);

  if (currentPlayerType === "bot") {
    return t("guidance.waitBot", { player: currentPlayerName });
  }
  if (phase === "dealing") return t("guidance.drawStart");
  if (phase === "transition") return "";
  if (phase === "rolling") return t("guidance.rolling");
  if (phase === "preDiscard") return t("guidance.preDiscard");
  if (phase === "chooseDice") {
    if (canRoll || selectedDiceCount >= 2) return t("guidance.rollDice");
    return t("guidance.chooseDice");
  }
  if (phase === "postRollDiscard" && hasCurrentRoll) {
    return hasPlayableCardsForCurrentSum
      ? t("guidance.discardBySum")
      : t("guidance.noPlayableCards");
  }

  return "";
}

function getBotTableTalkPhrase({
  botPhrases,
  currentPlayer,
  currentSum,
  hasPlayableCardsForCurrentSum,
  isOwnTurn,
  language,
  phase,
}: {
  botPhrases: string[];
  currentPlayer: PlayerState;
  currentSum: number | null;
  hasPlayableCardsForCurrentSum: boolean;
  isOwnTurn: boolean;
  language: LanguageCode;
  phase: TurnPhase;
}) {
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(language, key, params);

  if (phase === "dealing" || phase === "transition") return null;

  if (!isOwnTurn) {
    if (phase === "preDiscard") {
      return t("tableTalk.botWatchingDiscard", { player: currentPlayer.name });
    }
    if (phase === "chooseDice") {
      return t("tableTalk.botWatchingDice", { player: currentPlayer.name });
    }
    if (phase === "rolling") return t("tableTalk.botWatchingRoll");
    if (phase === "postRollDiscard") {
      if (currentSum !== null) {
        return t("tableTalk.botWatchingSum", { sum: currentSum });
      }
      return t("tableTalk.botWatchingPressure");
    }
  }

  if (phase === "preDiscard") return t("tableTalk.botTurnStart");
  if (phase === "chooseDice") return t("tableTalk.botCalculating");
  if (phase === "rolling") return t("tableTalk.botWatchingRoll");
  if (phase === "postRollDiscard") {
    if (currentSum !== null && hasPlayableCardsForCurrentSum) {
      return t("tableTalk.botDiscardingSum", { sum: currentSum });
    }
    if (currentSum !== null) return t("tableTalk.botNoPlay", { sum: currentSum });
    return t("tableTalk.botResult");
  }

  return botPhrases[Math.floor(Math.random() * botPhrases.length)] ?? null;
}

export function GameTable({
  game,
  isFullscreenMode,
  turnTimeRemaining: sharedTurnTimeRemaining,
  onOpenSettings,
}: GameTableProps) {
  const { state, actions, derived } = game;
  const [botSpeechById, setBotSpeechById] = useState<Record<string, string | null>>({});
  const [playerSpeech, setPlayerSpeech] = useState<string | null>(null);
  const [playerPhraseMenuOpen, setPlayerPhraseMenuOpen] = useState(false);
  const botSpeechTurnRef = useRef<Record<string, string>>({});
  const botSpeechTimeoutsRef = useRef<number[]>([]);
  const expiredTurnRef = useRef<string | null>(null);
  const tableRef = useRef<HTMLDivElement | null>(null);
  const [flightPath, setFlightPath] = useState<FlyingCardPath | null>(null);

  const humanPlayer = state.players[0];
  const botPlayers = state.players.filter((player) => player.type === "bot");
  const currentPlayer = state.players[state.currentPlayerIndex];
  const autoTalkBotPlayers = useMemo(
    () =>
      botPlayers.filter((player) =>
        game.mode === "online" ? player.replacedByBot === true : true
      ),
    [botPlayers, game.mode]
  );
  const botPhrases = useMemo(
    () => [
      translate(state.language, "tableTalk.botThinking"),
      translate(state.language, "tableTalk.botPlan"),
      translate(state.language, "tableTalk.botTaunt"),
      translate(state.language, "tableTalk.botClose"),
      translate(state.language, "tableTalk.botLucky"),
    ],
    [state.language]
  );
  const [turnTimeRemaining, setTurnTimeRemaining] = useState(TURN_DURATION_SECONDS);
  const shouldRunTurnTimer =
    sharedTurnTimeRemaining === undefined &&
    state.status === "playing" &&
    Boolean(currentPlayer) &&
    state.phase !== "dealing";

  useEffect(() => {
    expiredTurnRef.current = null;
    setTurnTimeRemaining(TURN_DURATION_SECONDS);

    if (!shouldRunTurnTimer) {
      return;
    }

    const timerId = window.setInterval(() => {
      setTurnTimeRemaining((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [currentPlayer?.id, shouldRunTurnTimer, state.turnNumber]);

  useEffect(() => {
    if (
      state.status !== "playing" ||
      sharedTurnTimeRemaining !== undefined ||
      turnTimeRemaining > 0 ||
      !currentPlayer ||
      currentPlayer.type !== "human" ||
      !canExpireTurnDuringPhase(state.phase)
    ) {
      return;
    }

    const expiredTurnKey = `${state.turnNumber}-${currentPlayer.id}`;
    if (expiredTurnRef.current === expiredTurnKey) return;

    expiredTurnRef.current = expiredTurnKey;
    actions.expireTurn();
  }, [
    actions,
    currentPlayer,
    state.phase,
    state.status,
    state.turnNumber,
    turnTimeRemaining,
    sharedTurnTimeRemaining,
  ]);

  const playerPhrases = useMemo(
    () => [
      translate(state.language, "tableTalk.playerThinking"),
      translate(state.language, "tableTalk.playerUnexpected"),
      translate(state.language, "tableTalk.playerNowWatch"),
      translate(state.language, "tableTalk.playerLucky"),
      translate(state.language, "tableTalk.playerPressure"),
    ],
    [state.language]
  );

  useEffect(() => {
    return () => {
      botSpeechTimeoutsRef.current.forEach((timeoutId) => {
        window.clearTimeout(timeoutId);
      });
      botSpeechTimeoutsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (state.status !== "playing" || !currentPlayer) {
      const clearTimeoutId = window.setTimeout(() => setBotSpeechById({}), 0);
      return () => window.clearTimeout(clearTimeoutId);
    }

    const currentAutoBot =
      currentPlayer.type === "bot"
        ? autoTalkBotPlayers.find((player) => player.id === currentPlayer.id)
        : undefined;
    const watchingBot =
      currentPlayer.type === "human"
        ? autoTalkBotPlayers.find((player) => player.id !== currentPlayer.id)
        : undefined;
    const speaker = currentAutoBot ?? watchingBot;

    if (!speaker) return;

    const speechTurnKey = `${state.turnNumber}-${currentPlayer.id}`;
    if (botSpeechTurnRef.current[speaker.id] === speechTurnKey) return;

    const phrase = getBotTableTalkPhrase({
      botPhrases,
      currentPlayer,
      currentSum: derived.currentSum,
      hasPlayableCardsForCurrentSum: derived.hasPlayableCardsForCurrentSum,
      isOwnTurn: speaker.id === currentPlayer.id,
      language: state.language,
      phase: state.phase,
    });

    if (!phrase) return;

    botSpeechTurnRef.current[speaker.id] = speechTurnKey;

    const showDelay = speaker.id === currentPlayer.id ? 520 : 900;
    const showTimeoutId = window.setTimeout(() => {
      setBotSpeechById((current) => ({
        ...current,
        [speaker.id]: phrase,
      }));
    }, showDelay);
    const hideTimeoutId = window.setTimeout(() => {
      setBotSpeechById((current) => ({
        ...current,
        [speaker.id]: null,
      }));
    }, showDelay + 3000);

    botSpeechTimeoutsRef.current.push(showTimeoutId, hideTimeoutId);

    return () => {
      window.clearTimeout(showTimeoutId);
      window.clearTimeout(hideTimeoutId);
    };
  }, [
    autoTalkBotPlayers,
    botPhrases,
    currentPlayer,
    derived.currentSum,
    derived.hasPlayableCardsForCurrentSum,
    state.language,
    state.phase,
    state.status,
    state.turnNumber,
  ]);

  const handleSelectPlayerPhrase = (phrase: string) => {
    setPlayerPhraseMenuOpen(false);
    setPlayerSpeech(phrase);
    window.setTimeout(() => setPlayerSpeech(null), 2800);
  };
  const guidanceMessage = getGuidanceMessage({
    canRoll: derived.canRoll,
    currentPlayerName: currentPlayer?.name ?? "",
    currentPlayerType: currentPlayer?.type ?? "human",
    hasPlayableCardsForCurrentSum: derived.hasPlayableCardsForCurrentSum,
    language: state.language,
    phase: state.phase,
    selectedDiceCount: state.selectedDice.length,
    hasCurrentRoll: Boolean(state.currentRoll),
  });

  useLayoutEffect(() => {
    if (!derived.drawAnimation || !tableRef.current) {
      setFlightPath(null);
      return;
    }

    const nextPath = getFlyingCardPath(
      tableRef.current,
      derived.drawAnimation,
      currentPlayer
    );
    setFlightPath(nextPath);
  }, [currentPlayer?.id, derived.drawAnimation]);

  return (
    <div
      className={`game-container ${
        isFullscreenMode ? "game-container--fullscreen" : ""
      }`}
      style={styles.container}
    >
      <style>{animationStyles}</style>
      {!isFullscreenMode && <FloatingSiteMenu />}

      <div className="game-stage" style={styles.stage}>
        <div style={styles.backgroundGlowOne} />
        <div style={styles.backgroundGlowTwo} />

        <div className="left-floating-panel" style={styles.leftFloatingPanel}>
          <SidePanelLeft
            selectedDice={state.selectedDice}
            currentPlayerName={currentPlayer?.name ?? "—"}
            currentPlayerAvatarPath={currentPlayer?.avatarPath}
            turnTimeRemaining={sharedTurnTimeRemaining ?? turnTimeRemaining}
            language={state.language}
            soundEnabled={state.sound.enabled}
            onOpenSettings={onOpenSettings}
            onToggleDiceSelection={actions.toggleDiceSelection}
            onRollDice={actions.rollSelectedDice}
            canRoll={derived.canRoll}
            phase={state.phase}
            isHumanTurn={currentPlayer?.type === "human"}
            hasRolled={state.phase === "rolling" || Boolean(state.currentRoll)}
            guidanceMessage={guidanceMessage}
          />
        </div>

        <main className="middle-area" style={styles.middleArea}>
          <div className="table-shell" style={styles.tableShell}>
            <div className="game-table" style={styles.table} ref={tableRef}>
              <div style={styles.tableRimInner} />
              <div style={styles.tableLight} />
              <div style={styles.tableVignette} />

              {botPlayers.map((bot) => (
                <BotHand
                  key={bot.id}
                  playerId={bot.id}
                  count={bot.hand.length}
                  language={state.language}
                  name={bot.name}
                  avatarPath={bot.avatarPath}
                  position={
                    bot.seat === "left" || bot.seat === "right" ? bot.seat : "top"
                  }
                  isCurrent={currentPlayer?.id === bot.id}
                  speechMessage={botSpeechById[bot.id] ?? null}
                />
              ))}

              <TableCenter
                numericDeckCount={state.numericDeck.length}
                effectDeckCount={state.effectDeck.length}
                discardDeckCount={state.discardPile.length}
                discardPile={state.discardPile}
                language={state.language}
                phase={state.phase}
                currentSum={derived.currentSum}
                selectedDice={state.selectedDice}
                currentRollResults={state.currentRoll?.results ?? null}
              />

              {derived.drawAnimation && (
                <FlyingCard
                  key={derived.drawAnimation.id}
                  kind={derived.drawAnimation.kind}
                  from={derived.drawAnimation.from}
                  path={flightPath}
                  to={
                    derived.drawAnimation.kind === "draw"
                      ? derived.drawAnimation.to
                      : undefined
                  }
                  cardImage={
                    derived.drawAnimation.kind === "effectReveal"
                      ? derived.drawAnimation.cardImage
                      : undefined
                  }
                  message={
                    derived.drawAnimation.kind === "effectReveal"
                      ? translate(
                          state.language,
                          derived.drawAnimation.messageKey,
                          derived.drawAnimation.params
                        )
                      : undefined
                  }
                />
              )}

              {derived.floatingNotice && (
                <FloatingNotice
                  key={derived.floatingNotice.id}
                  message={translate(
                    state.language,
                    derived.floatingNotice.messageKey,
                    derived.floatingNotice.params
                  )}
                  tone={derived.floatingNotice.tone}
                />
              )}

              <div className="player-badge-anchor" style={styles.playerBadge}>
                <PlayerBadge
                  name={humanPlayer.name}
                  count={humanPlayer.hand.length}
                  position="bottom"
                  avatarPath={humanPlayer.avatarPath}
                  language={state.language}
                  speechMessage={playerSpeech}
                  phrases={playerPhrases}
                  phraseMenuOpen={playerPhraseMenuOpen}
                  onTogglePhraseMenu={() =>
                    setPlayerPhraseMenuOpen((current) => !current)
                  }
                  onSelectPhrase={handleSelectPlayerPhrase}
                />
              </div>

              <PlayerHand
                cards={humanPlayer.hand}
                language={state.language}
                selectedCardIds={state.selectedCardIds}
                onToggleCardSelection={actions.toggleCardSelection}
               
              />
            </div>
          </div>
        </main>

        <div className="right-floating-panel" style={styles.rightFloatingPanel}>
          <SidePanelRight
            log={state.log}
            language={state.language}
            guidanceMessage={guidanceMessage}
            primaryActionLabel={derived.primaryActionLabel}
            primaryActionDisabled={derived.primaryActionDisabled}
            onPrimaryAction={actions.handlePrimaryAction}
          />
        </div>
      </div>
    </div>
  );
}

interface FlyingCardProps {
  from: "numericDeck" | "effectDeck" | "human" | "bot";
  to?: "human" | "bot";
  kind: "draw" | "discard" | "effectReveal";
  cardImage?: string;
  message?: string;
  path?: FlyingCardPath | null;
}

type FlyingCardPath = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
};

type DrawAnimation = GameTableProps["game"]["derived"]["drawAnimation"];

function getRectCenterRelativeToTable(table: HTMLElement, element: Element | null) {
  const tableRect = table.getBoundingClientRect();
  const rect = element?.getBoundingClientRect();

  if (!rect) {
    return {
      x: tableRect.width / 2,
      y: tableRect.height / 2,
    };
  }

  return {
    x: rect.left - tableRect.left + rect.width / 2,
    y: rect.top - tableRect.top + rect.height / 2,
  };
}

function getPlayerTargetSelector(player?: PlayerState) {
  if (!player) return ".player-hand";
  if (player.type === "human") return ".player-hand";
  return `.bot-hand-wrapper[data-player-id="${CSS.escape(player.id)}"]`;
}

function getFlyingCardPath(
  table: HTMLElement,
  animation: NonNullable<DrawAnimation>,
  currentPlayer?: PlayerState
): FlyingCardPath {
  if (animation.kind === "effectReveal") {
    const center = getRectCenterRelativeToTable(table, table.querySelector(".center-play-area"));
    const sourceSelector =
      animation.from === "human"
        ? ".player-hand"
        : `.bot-hand-wrapper[data-player-id="${CSS.escape(currentPlayer?.id ?? "")}"]`;
    const source = getRectCenterRelativeToTable(table, table.querySelector(sourceSelector));
    return {
      startX: source.x,
      startY: source.y,
      endX: center.x,
      endY: center.y,
    };
  }

  if (animation.kind === "discard") {
    const sourceSelector =
      animation.from === "human"
        ? ".player-hand"
        : `.bot-hand-wrapper[data-player-id="${CSS.escape(currentPlayer?.id ?? "")}"]`;
    const source = getRectCenterRelativeToTable(table, table.querySelector(sourceSelector));
    const target = getRectCenterRelativeToTable(
      table,
      table.querySelector(".deck-frame--discard")
    );
    return {
      startX: source.x,
      startY: source.y,
      endX: target.x,
      endY: target.y,
    };
  }

  const source = getRectCenterRelativeToTable(
    table,
    table.querySelector(
      animation.from === "effectDeck" ? ".deck-frame--effects" : ".deck-frame--numeric"
    )
  );
  const target = getRectCenterRelativeToTable(
    table,
    table.querySelector(
      animation.to === "human"
        ? ".player-hand"
        : getPlayerTargetSelector(currentPlayer)
    )
  );

  return {
    startX: source.x,
    startY: source.y,
    endX: target.x,
    endY: target.y,
  };
}

function FlyingCard({ from, kind, to, cardImage, message, path }: FlyingCardProps) {
  const className =
    kind === "draw"
      ? `flying-card flying-card--measured flying-card--${from}-to-${to}`
      : kind === "discard"
      ? `flying-card flying-card--measured flying-card--${from}-to-discardDeck`
      : `flying-card flying-card--measured flying-card--${from}-effect-reveal`;

  return (
    <div
      className={className}
      style={{
        ...(cardImage ? { backgroundImage: `url("${cardImage}")` } : {}),
        ...(path
          ? ({
              "--flight-start-x": `${path.startX}px`,
              "--flight-start-y": `${path.startY}px`,
              "--flight-end-x": `${path.endX}px`,
              "--flight-end-y": `${path.endY}px`,
            } as CSSProperties)
          : {}),
      }}
    >
      {message && <span className="flying-card__message">{message}</span>}
    </div>
  );
}

interface FloatingNoticeProps {
  message: string;
  tone: "turn" | "effect";
}

function FloatingNotice({ message, tone }: FloatingNoticeProps) {
  return (
    <div
      aria-live="polite"
      style={{
        ...styles.floatingNotice,
        ...(tone === "effect" ? styles.floatingNoticeEffect : {}),
      }}
    >
      {message}
    </div>
  );
}

const animationStyles = `
  .flying-card {
    position: absolute;
    width: 72px;
    height: 108px;
    border-radius: 12px;
    background-image: url("${publicAsset("cards/back.webp")}");
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
    border: 2px solid rgba(255,255,255,.78);
    box-shadow: 0 18px 34px rgba(0,0,0,.42);
    z-index: 80;
    pointer-events: none;
    opacity: 0;
  }

  .flying-card__message {
    position: absolute;
    left: 50%;
    bottom: -48px;
    transform: translateX(-50%);
    min-width: 230px;
    padding: 9px 18px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,.24);
    background: linear-gradient(180deg, rgba(95,34,200,.96), rgba(43,11,99,.96));
    color: white;
    font-size: 15px;
    font-weight: 950;
    text-align: center;
    text-shadow: 0 2px 8px rgba(0,0,0,.32);
    box-shadow: 0 0 22px rgba(139,61,241,.54), 0 12px 24px rgba(0,0,0,.34);
    opacity: 0;
    animation: revealMessage 2500ms ease both;
  }

  .flying-card--numericDeck-to-human {
    animation: flyNumericToHuman 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--numericDeck-to-bot {
    animation: flyNumericToBot 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--effectDeck-to-human {
    animation: flyEffectToHuman 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--effectDeck-to-bot {
    animation: flyEffectToBot 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--human-to-discardDeck {
    animation: flyHumanToDiscard 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--bot-to-discardDeck {
    animation: flyBotToDiscard 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--human-effect-reveal {
    animation: revealEffectFromHuman 2500ms cubic-bezier(.2,.86,.2,1) forwards;
  }

  .flying-card--bot-effect-reveal {
    animation: revealEffectFromBot 2500ms cubic-bezier(.2,.86,.2,1) forwards;
  }

  .flying-card--measured {
    left: 0;
    top: 0;
    transform: translate(-50%, -50%);
  }

  .flying-card--measured:not([class*="effect-reveal"]) {
    animation: flyMeasuredCard 650ms cubic-bezier(.22,.8,.24,1) forwards;
  }

  .flying-card--measured[class*="effect-reveal"] {
    animation: revealMeasuredEffect 2500ms cubic-bezier(.2,.86,.2,1) forwards;
  }

  @keyframes flyMeasuredCard {
    0% {
      left: var(--flight-start-x, 50%);
      top: var(--flight-start-y, 50%);
      transform: translate(-50%, -50%) scale(.82) rotate(-6deg);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    68% {
      opacity: 1;
    }
    100% {
      left: var(--flight-end-x, 50%);
      top: var(--flight-end-y, 50%);
      transform: translate(-50%, -50%) scale(.92) rotate(12deg);
      opacity: 0;
    }
  }

  @keyframes revealMeasuredEffect {
    0% {
      left: var(--flight-start-x, 50%);
      top: var(--flight-start-y, 50%);
      transform: translate(-50%, -50%) scale(.78) rotate(8deg);
      opacity: 0;
      filter: brightness(.95);
      box-shadow: 0 18px 34px rgba(0,0,0,.42);
    }
    12% {
      opacity: 1;
    }
    34%, 72% {
      left: var(--flight-end-x, 50%);
      top: var(--flight-end-y, 50%);
      transform: translate(-50%, -50%) scale(1.72) rotate(0deg);
      opacity: 1;
      filter: brightness(1.14) saturate(1.14);
      box-shadow: 0 0 34px rgba(139,61,241,.78), 0 0 72px rgba(95,34,200,.46), 0 22px 42px rgba(0,0,0,.46);
    }
    100% {
      left: var(--flight-end-x, 50%);
      top: var(--flight-end-y, 50%);
      transform: translate(-50%, -50%) scale(.82) rotate(13deg);
      opacity: 0;
      filter: brightness(.92);
      box-shadow: 0 14px 26px rgba(0,0,0,.36);
    }
  }

  @keyframes flyNumericToHuman {
    0% {
      left: 31%;
      top: 39%;
      transform: translate(-50%, -50%) scale(.82) rotate(-6deg);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    68% {
      opacity: 1;
    }
    100% {
      left: 50%;
      top: 82%;
      transform: translate(-50%, -50%) scale(1.02) rotate(5deg);
      opacity: 0;
    }
  }

  @keyframes flyNumericToBot {
    0% {
      left: 31%;
      top: 39%;
      transform: translate(-50%, -50%) scale(.82) rotate(-6deg);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    68% {
      opacity: 1;
    }
    100% {
      left: 50%;
      top: 12%;
      transform: translate(-50%, -50%) scale(1.02) rotate(-4deg);
      opacity: 0;
    }
  }

  @keyframes flyEffectToHuman {
    0% {
      left: 31%;
      top: 60%;
      transform: translate(-50%, -50%) scale(.82) rotate(6deg);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    68% {
      opacity: 1;
    }
    100% {
      left: 50%;
      top: 82%;
      transform: translate(-50%, -50%) scale(1.02) rotate(5deg);
      opacity: 0;
    }
  }

  @keyframes flyEffectToBot {
    0% {
      left: 31%;
      top: 60%;
      transform: translate(-50%, -50%) scale(.82) rotate(6deg);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    68% {
      opacity: 1;
    }
    100% {
      left: 50%;
      top: 12%;
      transform: translate(-50%, -50%) scale(1.02) rotate(-4deg);
      opacity: 0;
    }
  }

  @keyframes flyHumanToDiscard {
    0% {
      left: 50%;
      top: 78%;
      transform: translate(-50%, -50%) scale(1) rotate(5deg);
      opacity: 0;
    }
    14% {
      opacity: 1;
    }
    72% {
      opacity: 1;
    }
    100% {
      left: 69%;
      top: 50%;
      transform: translate(-50%, -50%) scale(.82) rotate(12deg);
      opacity: 0;
    }
  }

  @keyframes flyBotToDiscard {
    0% {
      left: 50%;
      top: 16%;
      transform: translate(-50%, -50%) scale(1) rotate(-5deg);
      opacity: 0;
    }
    14% {
      opacity: 1;
    }
    72% {
      opacity: 1;
    }
    100% {
      left: 69%;
      top: 50%;
      transform: translate(-50%, -50%) scale(.82) rotate(12deg);
      opacity: 0;
    }
  }

  @keyframes revealEffectFromHuman {
    0% {
      left: 50%;
      top: 80%;
      transform: translate(-50%, -50%) scale(.78) rotate(8deg);
      opacity: 0;
      filter: brightness(.95);
      box-shadow: 0 18px 34px rgba(0,0,0,.42);
    }
    12% {
      opacity: 1;
    }
    34% {
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%) scale(1.72) rotate(0deg);
      opacity: 1;
      filter: brightness(1.14) saturate(1.14);
      box-shadow: 0 0 34px rgba(139,61,241,.78), 0 0 72px rgba(95,34,200,.46), 0 22px 42px rgba(0,0,0,.46);
    }
    72% {
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%) scale(1.72) rotate(0deg);
      opacity: 1;
      filter: brightness(1.14) saturate(1.14);
      box-shadow: 0 0 34px rgba(139,61,241,.78), 0 0 72px rgba(95,34,200,.46), 0 22px 42px rgba(0,0,0,.46);
    }
    100% {
      left: 69%;
      top: 50%;
      transform: translate(-50%, -50%) scale(.82) rotate(13deg);
      opacity: 0;
      filter: brightness(.92);
      box-shadow: 0 14px 26px rgba(0,0,0,.36);
    }
  }

  @keyframes revealEffectFromBot {
    0% {
      left: 50%;
      top: 14%;
      transform: translate(-50%, -50%) scale(.78) rotate(-8deg);
      opacity: 0;
      filter: brightness(.95);
      box-shadow: 0 18px 34px rgba(0,0,0,.42);
    }
    12% {
      opacity: 1;
    }
    34% {
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%) scale(1.72) rotate(0deg);
      opacity: 1;
      filter: brightness(1.14) saturate(1.14);
      box-shadow: 0 0 34px rgba(139,61,241,.78), 0 0 72px rgba(95,34,200,.46), 0 22px 42px rgba(0,0,0,.46);
    }
    72% {
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%) scale(1.72) rotate(0deg);
      opacity: 1;
      filter: brightness(1.14) saturate(1.14);
      box-shadow: 0 0 34px rgba(139,61,241,.78), 0 0 72px rgba(95,34,200,.46), 0 22px 42px rgba(0,0,0,.46);
    }
    100% {
      left: 69%;
      top: 50%;
      transform: translate(-50%, -50%) scale(.82) rotate(13deg);
      opacity: 0;
      filter: brightness(.92);
      box-shadow: 0 14px 26px rgba(0,0,0,.36);
    }
  }

  @keyframes revealMessage {
    0%, 22% {
      opacity: 0;
      transform: translateX(-50%) translateY(8px) scale(.96);
    }
    34%, 74% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1);
    }
    100% {
      opacity: 0;
      transform: translateX(-50%) translateY(6px) scale(.98);
    }
  }

  @keyframes noticeFloat {
    0% {
      opacity: 0;
      transform: translate(-50%, -12px) scale(.94);
    }
    12% {
      opacity: 1;
      transform: translate(-50%, 0) scale(1);
    }
    78% {
      opacity: 1;
      transform: translate(-50%, 0) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate(-50%, -8px) scale(.98);
    }
  }

  @keyframes badgeBubbleIn {
    0% {
      opacity: 0;
      transform: translateX(-50%) translateY(6px) scale(.96);
    }
    100% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1);
    }
  }

  .game-container--fullscreen .right-floating-panel {
    top: 16px !important;
    height: calc(100% - 32px) !important;
  }

  .game-container--fullscreen .middle-area {
    padding-right: 260px !important;
  }

  .game-container--fullscreen .floating-site-menu {
    display: none !important;
  }

  @media (max-width: 860px) {
    .game-container {
      height: auto !important;
      min-height: 100dvh !important;
      overflow-x: hidden !important;
      overflow-y: auto !important;
    }

    .game-stage {
      height: auto !important;
      min-height: 100dvh !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 6px !important;
      padding: 6px !important;
      overflow: visible !important;
      box-sizing: border-box !important;
    }

    .left-floating-panel,
    .right-floating-panel {
      position: relative !important;
      top: auto !important;
      left: auto !important;
      right: auto !important;
      width: 100% !important;
      height: auto !important;
      z-index: 30 !important;
    }

    .left-floating-panel {
      order: 1;
    }

    .middle-area {
      order: 2;
      width: 100% !important;
      height: clamp(330px, calc(100dvh - 258px), 510px) !important;
      min-height: 330px !important;
      padding: 0 !important;
      display: block !important;
      overflow: visible !important;
    }

    .right-floating-panel {
      order: 3;
      padding-bottom: 10px;
    }

    .table-shell {
      width: 100% !important;
      max-width: 430px !important;
      height: 100% !important;
      max-height: none !important;
      margin: 0 auto !important;
      border-radius: 32px !important;
    }

    .game-table {
      border-radius: 32px !important;
      overflow: visible !important;
    }

    .side-panel-left {
      height: auto !important;
      grid-template-rows: auto auto auto auto !important;
      gap: 6px !important;
      padding: 0 !important;
    }

    .side-left-top-row {
      grid-template-columns: 44px 1fr !important;
      gap: 6px !important;
    }

    .side-left-top-row > button {
      width: 44px !important;
      height: 52px !important;
      border-radius: 12px !important;
    }

    .side-left-top-row > div {
      height: 58px !important;
      border-radius: 14px !important;
      padding: 7px 10px !important;
      justify-content: space-between !important;
      overflow: hidden !important;
    }

    .side-left-top-row strong {
      font-size: 14px !important;
      min-width: 0 !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      white-space: nowrap !important;
    }

    .side-left-top-row span {
      line-height: 1 !important;
    }

    .side-left-top-row > div > div:first-child {
      margin-bottom: 3px !important;
      align-items: center !important;
    }

    .side-left-top-row > div > div:first-child span:first-child {
      font-size: 9px !important;
    }

    .side-left-top-row > div > div:first-child span:last-child {
      height: 18px !important;
      min-width: 38px !important;
      padding: 0 7px !important;
      font-size: 11px !important;
    }

    .side-left-top-row > div > div:last-child {
      gap: 7px !important;
      min-width: 0 !important;
    }

    .side-left-top-row > div > div:last-child span:first-child {
      width: 26px !important;
      height: 26px !important;
    }

    .dice-card-slot {
      min-height: 0 !important;
    }

    .dice-card {
      max-height: none !important;
      padding: 7px 10px !important;
      border-radius: 14px !important;
    }

    .dice-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
      gap: 4px !important;
    }

    .dice-grid button,
    .selected-dice-row button {
      gap: 3px !important;
      min-height: 44px !important;
    }

    .dice-grid img,
    .selected-dice-row img {
      width: 30px !important;
      height: 30px !important;
    }

    .dice-grid span,
    .selected-dice-row span {
      font-size: 12px !important;
    }

    .dice-card > span {
      margin-bottom: 5px !important;
      font-size: 11px !important;
    }

    .side-panel-left > .tips-panel {
      display: none !important;
    }

    .roll-area {
      margin-top: 0 !important;
      min-height: auto !important;
    }

    .roll-area button {
      border-radius: 14px !important;
      min-height: 44px !important;
      padding: 9px 12px !important;
      font-size: 14px !important;
    }

    .roll-area p {
      display: none !important;
    }

    .tips-panel {
      min-height: 0 !important;
      padding: 10px 12px !important;
      border-radius: 14px !important;
      gap: 7px !important;
    }

    .tips-panel.is-open {
      min-height: 88px !important;
    }

    .tips-panel h3 {
      font-size: 10px !important;
    }

    .tips-panel p {
      font-size: 12px !important;
      line-height: 1.2 !important;
    }

    .tips-rules-button {
      height: 34px !important;
      border-radius: 11px !important;
      font-size: 12px !important;
    }

    .bot-hand-wrapper {
      top: 8px !important;
      gap: 5px !important;
      transform: translateX(-50%) scale(.82) !important;
      transform-origin: top center !important;
    }

    .bot-hand-wrapper--left {
      top: 37% !important;
      left: 3px !important;
      transform: translateY(-50%) scale(.72) !important;
      transform-origin: left center !important;
      gap: 4px !important;
    }

    .bot-hand-wrapper--right {
      top: 37% !important;
      right: 3px !important;
      transform: translateY(-50%) scale(.72) !important;
      transform-origin: right center !important;
      gap: 4px !important;
    }

    .bot-hand-cards {
      min-width: 0 !important;
      width: 100% !important;
    }

    .bot-hand-cards--left,
    .bot-hand-cards--right {
      width: 58px !important;
      height: 124px !important;
    }

    .bot-card-back {
      width: 46px !important;
      height: 69px !important;
      margin-left: -16px !important;
      border-radius: 9px !important;
    }

    .bot-hand-cards--left .bot-card-back,
    .bot-hand-cards--right .bot-card-back {
      width: 54px !important;
      height: 81px !important;
      margin-left: 0 !important;
      margin-top: 0 !important;
    }

    .bot-hand-cards--left .bot-card-back:first-child,
    .bot-hand-cards--right .bot-card-back:first-child {
      margin-top: 0 !important;
    }

    .bot-card-back:first-child {
      margin-left: 0 !important;
    }

    .bot-badge {
      padding: 6px 10px !important;
      border-radius: 14px !important;
    }

    .bot-hand-wrapper--left .bot-badge,
    .bot-hand-wrapper--right .bot-badge {
      width: 66px !important;
      min-height: 88px !important;
      max-width: 66px !important;
      padding: 5px !important;
      gap: 4px !important;
      transform: none !important;
    }

    .table-center-wrapper {
      width: calc(100% - 16px) !important;
      height: min(218px, 58%) !important;
      top: 48% !important;
    }

    .table-center-inner {
      border-radius: 28px !important;
    }

    .table-decks-zone {
      left: 28% !important;
      top: 50% !important;
      transform: translate(-50%, -50%) scale(.54) !important;
      transform-origin: center center !important;
    }

    .table-discard-zone {
      left: 76% !important;
      top: 51% !important;
      transform: translate(-50%, -50%) scale(.54) !important;
      transform-origin: center center !important;
    }

    .table-decks-group {
      gap: 6px !important;
    }

    .center-play-area {
      left: 62% !important;
      top: 50% !important;
      width: 40% !important;
    }

    .deck-label {
      height: 14px !important;
      padding: 0 6px !important;
      font-size: 7px !important;
      letter-spacing: .04em !important;
    }

    .deck-stack {
      width: 76px !important;
      height: 54px !important;
    }

    .deck-frame--discard .deck-stack {
      width: 56px !important;
      height: 78px !important;
    }

    .deck-card,
    .deck-stack-card-shadow-one,
    .deck-stack-card-shadow-two,
    .empty-deck-card {
      width: 44px !important;
      height: 66px !important;
      border-radius: 8px !important;
    }

    .deck-stack-card-shadow-one {
      top: 50% !important;
      left: 50% !important;
    }

    .deck-stack-card-shadow-two {
      top: 50% !important;
      left: 50% !important;
    }

    .deck-counter {
      min-width: 40px !important;
      padding: 3px 8px !important;
      bottom: 0 !important;
      font-size: 12px !important;
    }

    .center-play-area {
      gap: 8px !important;
      min-width: 0 !important;
      min-height: 150px !important;
    }

    .center-play-area span {
      max-width: 110px;
      text-align: center;
    }

    .table-die {
      width: 40px !important;
      height: 40px !important;
      border-radius: 12px !important;
      font-size: 16px !important;
    }

    .discard-history {
      left: 50% !important;
      right: auto !important;
      width: 176px !important;
      transform: translateX(-50%) translateY(8px) !important;
      padding: 8px !important;
    }

    .deck-frame[tabindex="0"]:hover > .discard-history,
    .deck-frame[tabindex="0"]:focus-visible > .discard-history {
      transform: translateX(-50%) translateY(0) !important;
    }

    .discard-history-card {
      width: 34px !important;
      height: 51px !important;
      margin-left: -8px !important;
    }

    .player-hand {
      width: 100% !important;
      min-width: 0 !important;
      bottom: 58px !important;
      padding: 0 6px 4px !important;
      box-sizing: border-box !important;
    }

    .player-hand-card {
      width: 54px !important;
      height: 81px !important;
      border-radius: 10px !important;
    }

    .player-badge-anchor {
      bottom: 7px !important;
    }

    .player-badge-button {
      min-width: 116px !important;
      padding: 6px 10px !important;
      border-radius: 14px !important;
    }

    .player-badge-button span:first-child {
      width: 32px !important;
      height: 32px !important;
    }

    .phrase-menu {
      width: min(260px, calc(100vw - 32px)) !important;
    }

    .player-speech-bubble {
      max-width: min(250px, calc(100vw - 32px)) !important;
    }

    .side-panel-right {
      height: auto !important;
      display: grid !important;
      grid-template-columns: 1fr !important;
      gap: 8px !important;
      padding: 0 !important;
    }

    .mobile-tips-panel {
      display: flex !important;
      order: 2 !important;
    }

    .mobile-log-toggle {
      display: flex !important;
      order: 3 !important;
    }

    .mobile-log-toggle strong {
      min-width: 30px !important;
      height: 24px !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      border-radius: 999px !important;
      background: rgba(168,85,247,.16) !important;
      color: #dac7ff !important;
      font-size: 12px !important;
    }

    .right-middle-area {
      order: 4 !important;
      display: none !important;
      min-height: 0 !important;
    }

    .right-middle-area--open {
      display: flex !important;
    }

    .log-block {
      max-height: none !important;
      min-height: 0 !important;
      padding: 12px 10px !important;
    }

    .log-list {
      max-height: 220px !important;
    }

    .primary-action-area {
      order: 1 !important;
      min-height: auto !important;
      position: relative !important;
      bottom: auto !important;
      z-index: 50 !important;
    }

    .primary-action-area button {
      min-height: 46px !important;
      padding: 10px 12px !important;
      font-size: 14px !important;
    }

    .floating-card,
    .flying-card {
      width: 54px !important;
      height: 81px !important;
      border-radius: 9px !important;
    }

    .flying-card__message {
      min-width: 150px !important;
      max-width: 210px !important;
      bottom: -34px !important;
      font-size: 10px !important;
      line-height: 1.15 !important;
      padding: 6px 10px !important;
    }

    [aria-live="polite"] {
      min-width: 190px !important;
      min-height: 44px !important;
      max-width: calc(100% - 28px) !important;
      padding: 0 16px !important;
      font-size: 14px !important;
      top: 24% !important;
    }

    .game-container--fullscreen .middle-area {
      height: clamp(350px, calc(100dvh - 230px), 540px) !important;
      padding: 0 !important;
    }

    .game-container--fullscreen .game-stage {
      padding: 4px !important;
      gap: 5px !important;
    }
  }

  @media (max-width: 390px) {
    .middle-area {
      height: clamp(310px, calc(100dvh - 248px), 460px) !important;
    }

    .player-hand-card {
      width: 48px !important;
      height: 72px !important;
    }

    .table-center-wrapper {
      height: min(196px, 56%) !important;
    }

    .deck-card,
    .deck-stack-card-shadow-one,
    .deck-stack-card-shadow-two,
    .empty-deck-card {
      width: 39px !important;
      height: 58px !important;
    }
  }
`;

const styles: Record<string, CSSProperties> = {
  container: {
    width: "100vw",
    height: "100vh",
    background:
      "radial-gradient(circle at 50% 42%, rgba(43,11,99,.62) 0%, rgba(26,6,66,.48) 34%, rgba(18,0,47,.92) 72%, #12002f 100%), linear-gradient(180deg, #12002f 0%, #12002f 100%)",
    color: "white",
    overflow: "hidden",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },

  stage: {
    position: "relative",
    width: "100%",
    height: "100%",
    overflow: "hidden",
    background:
      "radial-gradient(circle at 50% 42%, rgba(95,34,200,.22), transparent 42%), radial-gradient(circle at 14% 52%, rgba(95,34,200,.12), transparent 34%), radial-gradient(circle at 86% 52%, rgba(95,34,200,.12), transparent 34%), linear-gradient(180deg, rgba(18,0,47,.08) 0%, rgba(18,0,47,.26) 100%)",
  },

  backgroundGlowOne: {
    position: "absolute",
    width: "760px",
    height: "760px",
    left: "50%",
    top: "44%",
    transform: "translate(-50%, -50%)",
    borderRadius: "999px",
    background: "rgba(95,34,200,.24)",
    filter: "blur(150px)",
    pointerEvents: "none",
  },

  backgroundGlowTwo: {
    position: "absolute",
    width: "1280px",
    height: "520px",
    left: "50%",
    bottom: "-280px",
    transform: "translateX(-50%) rotate(-2deg)",
    borderRadius: "999px",
    background:
      "radial-gradient(ellipse at center, rgba(43,11,99,.16), rgba(26,6,66,.1) 42%, transparent 74%)",
    filter: "blur(64px)",
    pointerEvents: "none",
  },

  middleArea: {
    position: "relative",
    zIndex: 2,
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px 260px",
    background: "transparent",
  },

  tableShell: {
    position: "relative",
    width: "100%",
    height: "100%",
    maxWidth: "1060px",
    maxHeight: "650px",
    padding: 0,
    borderRadius: "50%",
    background: "transparent",
    boxShadow: "none",
    filter: "none",
  },

  table: {
    position: "relative",
    width: "100%",
    height: "100%",
    borderRadius: "50%",
    background:
      "radial-gradient(circle at 50% 46%, rgba(95,34,200,.98) 0%, rgba(43,11,99,.98) 54%, rgba(26,6,66,.99) 100%)",
    border: "2px solid rgba(168,85,247,.34)",
    boxShadow:
      "0 24px 58px rgba(0,0,0,.44), 0 0 82px rgba(95,34,200,.18), inset 0 0 90px rgba(255,255,255,.06), inset 0 -36px 70px rgba(0,0,0,.26), 0 0 0 1px rgba(255,255,255,.06)",
    overflow: "visible",
  },

  tableRimInner: {
    position: "absolute",
    inset: "18px",
    borderRadius: "50%",
    border: "1px solid rgba(255,255,255,.10)",
    boxShadow:
      "inset 0 0 0 2px rgba(26,6,66,.35), inset 0 18px 28px rgba(255,255,255,.03)",
    pointerEvents: "none",
    zIndex: 0,
  },

  tableLight: {
    position: "absolute",
    left: "50%",
    top: "47%",
    width: "720px",
    height: "380px",
    transform: "translate(-50%, -50%)",
    borderRadius: "999px",
    background:
      "radial-gradient(circle at center, rgba(168,85,247,.19), rgba(168,85,247,.03) 52%, transparent 78%)",
    pointerEvents: "none",
    zIndex: 1,
  },

  tableVignette: {
    position: "absolute",
    inset: 0,
    borderRadius: "50%",
    background:
      "linear-gradient(90deg, rgba(0,0,0,.28), transparent 20%, transparent 80%, rgba(0,0,0,.28))",
    pointerEvents: "none",
    zIndex: 1,
  },

  playerBadge: {
    position: "absolute",
    bottom: "18px",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 70,
  },

  leftFloatingPanel: {
    position: "absolute",
    top: "16px",
    left: "16px",
    width: "235px",
    height: "calc(100% - 32px)",
    zIndex: 20,
    pointerEvents: "auto",
  },

  rightFloatingPanel: {
    position: "absolute",
    top: "82px",
    right: "16px",
    width: "235px",
    height: "calc(100% - 98px)",
    zIndex: 20,
    pointerEvents: "auto",
  },

  floatingNotice: {
    position: "absolute",
    left: "50%",
    top: "20%",
    transform: "translateX(-50%)",
    zIndex: 90,
    minWidth: "230px",
    maxWidth: "min(520px, 78%)",
    minHeight: "50px",
    padding: "0 24px",
    borderRadius: "999px",
    border: "1px solid rgba(255,255,255,.22)",
    background:
      "linear-gradient(180deg, rgba(95,34,200,.96), rgba(43,11,99,.95))",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    fontSize: "17px",
    fontWeight: 900,
    letterSpacing: ".01em",
    boxShadow:
      "0 0 24px rgba(139,61,241,.62), 0 18px 34px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.18)",
    pointerEvents: "none",
    animation: "noticeFloat 2200ms ease both",
  },

  floatingNoticeEffect: {
    background:
      "linear-gradient(180deg, rgba(62,173,121,.96), rgba(35,105,82,.95))",
    boxShadow:
      "0 0 24px rgba(84,215,125,.45), 0 18px 34px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.18)",
  },
};
