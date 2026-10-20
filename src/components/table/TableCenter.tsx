import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import type {
  CardModel,
  DiceType,
  LanguageCode,
  StoredEffectType,
  TurnPhase,
} from "../../game/state/types";
import { translate } from "../../i18n";
import { publicAsset } from "../../utils/assets";

const DiceRoll3D = lazy(() =>
  import("./DiceRoll3D").then((module) => ({ default: module.DiceRoll3D }))
);

interface TableCenterProps {
  numericDeckCount: number;
  effectDeckCount: number;
  discardDeckCount: number;
  discardPile: CardModel[];
  language: LanguageCode;
  phase: TurnPhase;
  currentSum: number | null;
  selectedDice: DiceType[];
  currentRollResults?: [number, number] | null;
}

const CARD_BACK = publicAsset("cards/back.webp");

export function TableCenter({
  numericDeckCount,
  effectDeckCount,
  discardDeckCount,
  discardPile,
  language,
  phase,
  currentSum,
  selectedDice,
  currentRollResults,
}: TableCenterProps) {
  const t = (key: string) => translate(language, key);
  const isRolling = phase === "rolling" && selectedDice.length === 2;
  const [rollKey, setRollKey] = useState(0);
  const [impactFlash, setImpactFlash] = useState(false);

  useEffect(() => {
    if (!isRolling || selectedDice.length !== 2) return;
    setRollKey((current) => current + 1);
  }, [isRolling, selectedDice]);

  useEffect(() => {
    if (isRolling || !currentRollResults) return;

    const startId = window.setTimeout(() => setImpactFlash(true), 0);
    const stopId = window.setTimeout(() => setImpactFlash(false), 260);

    return () => {
      window.clearTimeout(startId);
      window.clearTimeout(stopId);
    };
  }, [isRolling, currentRollResults]);

  const showDice = isRolling || Boolean(currentRollResults);
  const showSum = Boolean(currentRollResults) && currentSum !== null;

  return (
    <div className="table-center-wrapper" style={styles.wrapper}>
      <style>{diceAnimationStyles}</style>
      <div className="table-center-inner" style={styles.innerRing}>
        {/* BARALHO NUMÉRICO */}
        <div className="table-decks-zone" style={styles.deckZone}>
          <div className="table-decks-group" style={styles.deckGroup}>
            <DeckStack
              label={t("ui.numericDeck")}
              count={numericDeckCount}
              deckKey="numeric"
              rotation={0}
            />
            <DeckStack
              label={t("ui.effectDeck")}
              count={effectDeckCount}
              deckKey="effects"
              rotation={0}
            />
          </div>
        </div>

        <div className="table-discard-zone" style={styles.discardZone}>
          <div className="table-discard-group" style={styles.discardGroup}>
            <DeckStack
              label={t("ui.discardDeck")}
              count={discardDeckCount}
              discardCards={discardPile.slice(0, 5)}
              language={language}
              variant="discard"
              deckKey="discard"
              rotation={-90}
            />
          </div>
        </div>

        {/* ÁREA CENTRAL */}
        <div className="center-play-area" style={styles.centerPlayArea}>
          {showSum && (
          <div className="roll-sum" style={styles.sumArea}>
            <span className="roll-sum-label" style={styles.sumLabel}>{t("ui.sum")}</span>
            <strong className="roll-sum-value" style={styles.sumValue}>{currentSum}</strong>
          </div>
          )}

          <div style={styles.diceArea}>
            {impactFlash && <div className="table-impact-flash" />}
            {showDice ? (
              <Suspense fallback={<div className="dice-physics-fallback" />}>
                <DiceRoll3D
                  dice={selectedDice}
                  results={currentRollResults ?? null}
                  rollKey={rollKey}
                  isRolling={isRolling}
                />
              </Suspense>
            ) : null}
          </div>
        </div>

      </div>
    </div>
  );
}

interface DeckStackProps {
  label: string;
  count: number;
  variant?: "draw" | "discard";
  deckKey?: "numeric" | "effects" | "discard";
  rotation?: number;
  discardCards?: CardModel[];
  language?: LanguageCode;
}

function DeckStack({
  label,
  count,
  variant = "draw",
  deckKey = "numeric",
  rotation = -10,
  discardCards = [],
  language = "pt-BR",
}: DeckStackProps) {
  const isEmpty = count <= 0;
  const hasDiscardHistory = variant === "discard" && discardCards.length > 0;

  return (
    <div
      className={`deck-frame deck-frame--${deckKey} ${
        deckKey === "discard" ? "deck-frame--discard" : ""
      }`}
      style={{
        ...styles.deckFrame,
        ...(variant === "discard" ? styles.discardDeckFrame : {}),
      }}
      tabIndex={hasDiscardHistory ? 0 : undefined}
    >
      <span className="deck-label" style={styles.deckLabel}>{label}</span>
      <div
        className="deck-stack"
        style={{
          ...styles.deckStack,
          ...(variant === "discard" ? styles.discardDeckStack : {}),
          ...(isEmpty ? styles.deckStackEmpty : {}),
        }}
      >
        {!isEmpty && (
          <>
            <div
              className="deck-stack-card-shadow-two"
              style={{
                ...styles.stackCardBackTwo,
                transform: `translate(calc(-50% + 8px), calc(-50% + 8px)) rotate(${rotation + 90}deg)`,
              }}
            />
            <div
              className="deck-stack-card-shadow-one"
              style={{
                ...styles.stackCardBackOne,
                transform: `translate(calc(-50% + 4px), calc(-50% + 4px)) rotate(${rotation + 90}deg)`,
              }}
            />
            <div
              className="deck-card"
              style={{
                ...styles.deckCard,
                ...(variant === "discard" ? styles.discardDeckCard : {}),
                transform: `translate(-50%, -50%) rotate(${rotation + 90}deg)`,
              }}
            />
          </>
        )}
        {isEmpty && (
          <div
            className="empty-deck-card"
            style={{
              ...styles.emptyDeckCard,
              transform: `translate(-50%, -50%) rotate(${rotation + 90}deg)`,
            }}
          />
        )}
        <div
          className="deck-counter"
          style={{
            ...styles.deckCounter,
            ...(isEmpty ? styles.deckCounterEmpty : {}),
          }}
        >
          {count}
        </div>
      </div>
      {hasDiscardHistory && (
        <div className="discard-history" style={styles.discardHistory}>
          <span style={styles.discardHistoryTitle}>
            {translate(language, "ui.discardHistory")}
          </span>
          <div style={styles.discardHistoryCards}>
            {discardCards.map((card, index) => (
              <div
                className="discard-history-card"
                key={`${card.id}-${index}`}
                style={{
                  ...styles.discardHistoryCard,
                  backgroundImage: `url(${getCardFrontImage(card)})`,
                  transform: `rotate(${(index - 1) * 3}deg)`,
                }}
                title={getCardTitle(card, language)}
              />
            ))}
          </div>
          <span style={styles.discardHistoryHint}>
            {getCardTitle(discardCards[0], language)}
          </span>
        </div>
      )}
    </div>
  );
}

function getCardFrontImage(card: CardModel) {
  if (card.kind === "number") {
    return publicAsset(`cards/fronts/number${card.value}.webp`);
  }
  if (card.kind === "joker") return publicAsset("cards/fronts/joker.webp");
  if (card.kind === "effectTrigger") {
    return publicAsset("cards/fronts/effect-trigger.webp");
  }
  if (card.kind === "storedEffect") {
    if (card.effect === "reroll") return publicAsset("cards/fronts/reroll.webp");
    if (card.effect === "loseTurn") {
      return publicAsset("cards/fronts/lose-turn.webp");
    }
    if (card.effect === "blockOpponent") {
      return publicAsset("cards/fronts/block-opponent.webp");
    }
    if (card.effect === "drawNumber") {
      return publicAsset("cards/fronts/draw-number.webp");
    }
  }
  return CARD_BACK;
}

function getStoredEffectTitle(effect: StoredEffectType, language: LanguageCode) {
  return translate(language, `effects.${effect}`);
}

function getCardTitle(card: CardModel, language: LanguageCode) {
  if (card.kind === "number") {
    return translate(language, "ui.cardNumber", { value: card.value });
  }
  if (card.kind === "joker") return translate(language, "ui.joker");
  if (card.kind === "effectTrigger") return translate(language, "ui.drawEffectCard");
  if (card.kind === "storedEffect") {
    return getStoredEffectTitle(card.effect, language);
  }
  return translate(language, "ui.card");
}

const styles: Record<string, CSSProperties> = {
  wrapper: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    width: "760px",
    height: "300px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  innerRing: {
    position: "relative",
    width: "100%",
    height: "100%",
    borderRadius: "999px",
    border: "2px solid rgba(168,85,247,.14)",
    background:
      "radial-gradient(circle at center, rgba(95,34,200,.12), rgba(95,34,200,.03))",
  },

  deckBlock: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },

  deckZone: {
    position: "absolute",
    left: "35%",
    top: "47%",
    zIndex: 3,
    transform: "translate(-50%, -50%) scale(.82)",
    transformOrigin: "center center",
    pointerEvents: "auto",
  },

  deckGroup: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    zIndex: 3,
  },

  discardZone: {
    position: "absolute",
    left: "78%",
    top: "51%",
    zIndex: 3,
    transform: "translate(-50%, -50%) scale(.82)",
    transformOrigin: "center center",
    pointerEvents: "auto",
  },

  discardGroup: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },

  deckFrame: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "4px",
  },

  discardDeckFrame: {
    cursor: "pointer",
  },

  deckLabel: {
    height: "15px",
    padding: "0 7px",
    borderRadius: "999px",
    background: "rgba(18,0,47,.62)",
    border: "1px solid rgba(255,255,255,.08)",
    color: "rgba(255,255,255,.68)",
    fontSize: "8px",
    fontWeight: 800,
    letterSpacing: ".06em",
    textTransform: "uppercase",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    whiteSpace: "nowrap",
  },

  deckStack: {
    position: "relative",
    width: "110px",
    height: "80px",
  },

  discardDeckStack: {
    width: "82px",
    height: "120px",
  },

  deckStackEmpty: {
    opacity: 0.72,
  },

  deckCard: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: "64px",
    height: "96px",
    borderRadius: "9px",
    overflow: "hidden",
    backgroundImage: `url(${CARD_BACK})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    border: "2px solid rgba(255,255,255,.75)",
    boxShadow: "0 12px 24px rgba(0,0,0,.34)",
    zIndex: 3,
  },

  discardDeckCard: {
    filter: "saturate(.9) brightness(.92)",
  },

  emptyDeckCard: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: "64px",
    height: "96px",
    borderRadius: "9px",
    border: "2px dashed rgba(168,85,247,.28)",
    background:
      "linear-gradient(180deg, rgba(18,0,47,.48), rgba(18,0,47,.64))",
    boxShadow:
      "inset 0 0 20px rgba(0,0,0,.28), 0 10px 18px rgba(0,0,0,.22)",
    zIndex: 1,
  },

  stackCardBackOne: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: "64px",
    height: "96px",
    borderRadius: "9px",
    backgroundImage: `url(${CARD_BACK})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    border: "2px solid rgba(255,255,255,.38)",
    opacity: 0.72,
    zIndex: 2,
  },

  stackCardBackTwo: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: "64px",
    height: "96px",
    borderRadius: "9px",
    backgroundImage: `url(${CARD_BACK})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    border: "2px solid rgba(255,255,255,.22)",
    opacity: 0.42,
    zIndex: 1,
  },

  deckCounter: {
    position: "absolute",
    left: "50%",
    bottom: "-4px",
    transform: "translateX(-50%)",
    minWidth: "48px",
    padding: "4px 10px",
    borderRadius: "999px",
    background: "rgba(18,0,47,.9)",
    color: "white",
    fontSize: "13px",
    fontWeight: 800,
    textAlign: "center",
    boxShadow: "0 6px 14px rgba(0,0,0,.28)",
    zIndex: 4,
  },

  deckCounterEmpty: {
    background: "rgba(18,0,47,.82)",
    color: "rgba(255,255,255,.45)",
    border: "1px solid rgba(255,255,255,.08)",
  },

  discardHistory: {
    position: "absolute",
    right: "50%",
    bottom: "calc(100% + 12px)",
    transform: "translateX(50%) translateY(8px)",
    width: "214px",
    borderRadius: "14px",
    border: "1px solid rgba(168,85,247,.24)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.96), rgba(18,0,47,.96))",
    boxShadow:
      "0 18px 40px rgba(0,0,0,.46), 0 0 22px rgba(95,34,200,.2)",
    padding: "10px",
    opacity: 0,
    pointerEvents: "none",
    transition: "opacity .18s ease, transform .18s ease",
    zIndex: 140,
  },

  discardHistoryTitle: {
    display: "block",
    color: "rgba(255,255,255,.66)",
    fontSize: "9px",
    fontWeight: 900,
    letterSpacing: ".08em",
    textTransform: "uppercase",
    marginBottom: "8px",
  },

  discardHistoryCards: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    minHeight: "68px",
  },

  discardHistoryCard: {
    width: "42px",
    height: "63px",
    marginLeft: "-10px",
    borderRadius: "7px",
    backgroundSize: "cover",
    backgroundPosition: "center",
    border: "1px solid rgba(255,255,255,.72)",
    boxShadow: "0 8px 16px rgba(0,0,0,.36)",
  },

  discardHistoryHint: {
    display: "block",
    marginTop: "8px",
    color: "white",
    fontSize: "11px",
    fontWeight: 800,
    textAlign: "center",
  },

  centerPlayArea: {
    position: "absolute",
    left: "57%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    width: "310px",
    minHeight: "176px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
  },

  sumArea: {
    position: "absolute",
    left: "50%",
    top: "0",
    transform: "translateX(-50%)",
    textAlign: "center",
    marginTop: "2px",
    zIndex: 4,
  },

  sumLabel: {
    fontSize: "11px",
    opacity: 0.72,
    letterSpacing: "0.04em",
  },

  sumValue: {
    display: "block",
    fontSize: "42px",
    fontWeight: "bold",
    lineHeight: 1,
    marginTop: "4px",
    textShadow: "0 8px 20px rgba(0,0,0,.3)",
  },

  diceArea: {
    position: "absolute",
    left: "50%",
    top: "58%",
    transform: "translate(-50%, -50%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "122px",
    gap: "18px",
  },

  rollHint: {
    fontSize: "14px",
    letterSpacing: "0.02em",
    color: "rgba(255,255,255,.72)",
  },
};

const diceAnimationStyles = `
  .dice-physics-layer {
    position: relative;
    width: clamp(190px, 24vw, 258px);
    height: clamp(122px, 13vw, 156px);
    margin: -26px 0 -18px;
    z-index: 2;
    pointer-events: none;
    transform: translateY(-8px);
  }

  .dice-sprite-stage {
    overflow: visible;
    perspective: 820px;
    transform-style: preserve-3d;
  }

  .dice-physics-fallback {
    width: clamp(190px, 24vw, 258px);
    height: clamp(122px, 13vw, 156px);
  }

  .dice-physics-layer canvas {
    width: 100% !important;
    height: 100% !important;
    display: block;
  }

  .roll-sum {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: #fff;
    text-align: center;
    pointer-events: none;
  }

  .roll-sum-label {
    color: rgba(255,255,255,.72);
    font-weight: 800;
    letter-spacing: .02em;
  }

  .roll-sum-value {
    color: #fff;
    text-shadow:
      0 0 10px rgba(139,61,241,.35),
      0 2px 8px rgba(0,0,0,.35);
  }

  .dice-token {
    --die-size: clamp(62px, 6.2vw, 78px);
    --final-x: 0px;
    --final-y: 0px;
    --final-rotate-x: 0deg;
    --final-rotate-y: 0deg;
    --final-rotate-z: 0deg;
    position: absolute;
    left: 50%;
    top: 54%;
    width: var(--die-size);
    height: var(--die-size);
    margin-left: calc(var(--die-size) / -2);
    margin-top: calc(var(--die-size) / -2);
    transform: translate3d(var(--final-x), var(--final-y), 0) rotateX(var(--final-rotate-x)) rotateY(var(--final-rotate-y)) rotateZ(var(--final-rotate-z));
    transform-style: preserve-3d;
    will-change: transform, opacity;
  }

  .dice-token--left {
    --final-x: clamp(-62px, -6vw, -42px);
    --final-y: clamp(-4px, -.7vw, 1px);
    --final-rotate-x: 0deg;
    --final-rotate-y: -8deg;
    --final-rotate-z: -8deg;
  }

  .dice-token--right {
    --final-x: clamp(42px, 6vw, 64px);
    --final-y: clamp(1px, .8vw, 9px);
    --final-rotate-x: 0deg;
    --final-rotate-y: 9deg;
    --final-rotate-z: 7deg;
  }

  .dice-token--d4,
  .dice-token--d8,
  .dice-token--d10 {
    --die-size: clamp(64px, 6.5vw, 82px);
  }

  .dice-token--rolling.dice-token--left {
    animation: diceSpriteThrowLeft 650ms cubic-bezier(.18,.85,.28,1.08) both;
  }

  .dice-token--rolling.dice-token--right {
    animation: diceSpriteThrowRight 710ms cubic-bezier(.18,.85,.28,1.06) 70ms both;
  }

  .dice-token-shadow {
    position: absolute;
    left: 9%;
    right: 9%;
    bottom: -6%;
    height: 24%;
    border-radius: 999px;
    background: radial-gradient(circle at center, rgba(18,0,47,.66), rgba(18,0,47,.28) 56%, transparent 78%);
    filter: blur(6px);
    opacity: .78;
    transform: scaleX(1.05);
    transform-origin: center;
    will-change: transform, opacity;
  }

  .dice-token--rolling .dice-token-shadow {
    animation: diceSpriteShadow 650ms ease-out both;
  }

  .dice-token--rolling.dice-token--right .dice-token-shadow {
    animation-duration: 710ms;
    animation-delay: 70ms;
  }

  .dice-token-body {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    filter:
      drop-shadow(0 13px 13px rgba(18,0,47,.4))
      drop-shadow(0 0 9px rgba(95,34,200,.24));
  }

  .dice-token-image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    user-select: none;
  }

  .rolled-die-value {
    position: absolute;
    left: 50%;
    top: 14%;
    transform: translateX(-50%) rotate(-2deg);
    min-width: 36px;
    padding: 6px 12px 7px;
    border: none;
    border-radius: 16px;
    background: radial-gradient(
      ellipse at center,
      rgba(26,6,66,.72) 0%,
      rgba(43,11,99,.46) 38%,
      rgba(95,34,200,.18) 66%,
      rgba(95,34,200,0) 100%
    );
    color: #fff;
    font-size: clamp(18px, 2vw, 25px);
    font-weight: 900;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: none;
    text-shadow:
      0 0 7px rgba(255,255,255,.22),
      0 2px 4px rgba(18,0,47,.66),
      0 0 12px rgba(95,34,200,.42);
    pointer-events: none;
    z-index: 3;
    white-space: nowrap;
    opacity: 0;
    animation: dieValueFadeIn 140ms ease-out 40ms forwards;
  }

  .dice-token--d4 .rolled-die-value {
    top: 23%;
    transform: translateX(-50%) rotate(-1deg);
    font-size: clamp(17px, 1.8vw, 23px);
  }

  .dice-token--d6 .rolled-die-value {
    top: 17%;
    transform: translateX(-50%) rotate(-5deg);
  }

  .dice-token--d8 .rolled-die-value {
    top: 18%;
    transform: translateX(-50%) rotate(1deg);
  }

  .dice-token--d10 .rolled-die-value {
    top: 21%;
    transform: translateX(-50%) rotate(0deg);
    font-size: clamp(16px, 1.8vw, 23px);
    padding-inline: 11px;
  }

  .table-impact-flash {
    position: absolute;
    width: clamp(210px, 28vw, 310px);
    height: clamp(74px, 8vw, 96px);
    border-radius: 999px;
    background: radial-gradient(circle at center, rgba(168,85,247,.45), rgba(168,85,247,.14) 55%, transparent 80%);
    filter: blur(3px);
    animation: impactFlash 260ms ease-out forwards;
    pointer-events: none;
    z-index: 0;
  }

  div[tabindex="0"]:hover > div:last-child,
  div[tabindex="0"]:focus-visible > div:last-child {
    opacity: 1 !important;
    transform: translateX(50%) translateY(0) !important;
    pointer-events: auto !important;
  }

  @keyframes impactFlash {
    0% { opacity: .9; transform: scale(.84); }
    100% { opacity: 0; transform: scale(1.08); }
  }

  @keyframes diceSpriteThrowLeft {
    0% {
      opacity: 0;
      transform: translate3d(clamp(96px, 18vw, 136px), clamp(-158px, -22vw, -122px), 120px) rotateX(52deg) rotateY(34deg) rotateZ(168deg) scale(.82);
    }
    12% {
      opacity: 1;
    }
    56% {
      opacity: 1;
      transform: translate3d(calc(var(--final-x) + 12px), calc(var(--final-y) + 9px), 18px) rotateX(calc(var(--final-rotate-x) + 18deg)) rotateY(calc(var(--final-rotate-y) + 14deg)) rotateZ(calc(var(--final-rotate-z) + 36deg)) scale(1.04);
    }
    72% {
      transform: translate3d(calc(var(--final-x) - 4px), calc(var(--final-y) - 13px), 26px) rotateX(calc(var(--final-rotate-x) - 9deg)) rotateY(calc(var(--final-rotate-y) - 7deg)) rotateZ(calc(var(--final-rotate-z) - 14deg)) scale(.98);
    }
    86% {
      transform: translate3d(calc(var(--final-x) + 2px), calc(var(--final-y) + 4px), 0) rotateX(calc(var(--final-rotate-x) + 4deg)) rotateY(calc(var(--final-rotate-y) + 3deg)) rotateZ(calc(var(--final-rotate-z) + 5deg)) scale(1.01);
    }
    100% {
      opacity: 1;
      transform: translate3d(var(--final-x), var(--final-y), 0) rotateX(var(--final-rotate-x)) rotateY(var(--final-rotate-y)) rotateZ(var(--final-rotate-z)) scale(1);
    }
  }

  @keyframes diceSpriteThrowRight {
    0% {
      opacity: 0;
      transform: translate3d(clamp(112px, 19vw, 150px), clamp(-170px, -23vw, -132px), 126px) rotateX(-44deg) rotateY(42deg) rotateZ(138deg) scale(.82);
    }
    12% {
      opacity: 1;
    }
    56% {
      opacity: 1;
      transform: translate3d(calc(var(--final-x) + 14px), calc(var(--final-y) + 10px), 18px) rotateX(calc(var(--final-rotate-x) - 15deg)) rotateY(calc(var(--final-rotate-y) - 12deg)) rotateZ(calc(var(--final-rotate-z) + 28deg)) scale(1.04);
    }
    72% {
      transform: translate3d(calc(var(--final-x) - 3px), calc(var(--final-y) - 12px), 24px) rotateX(calc(var(--final-rotate-x) + 8deg)) rotateY(calc(var(--final-rotate-y) + 7deg)) rotateZ(calc(var(--final-rotate-z) - 11deg)) scale(.98);
    }
    86% {
      transform: translate3d(calc(var(--final-x) + 2px), calc(var(--final-y) + 4px), 0) rotateX(calc(var(--final-rotate-x) - 4deg)) rotateY(calc(var(--final-rotate-y) - 3deg)) rotateZ(calc(var(--final-rotate-z) + 4deg)) scale(1.01);
    }
    100% {
      opacity: 1;
      transform: translate3d(var(--final-x), var(--final-y), 0) rotateX(var(--final-rotate-x)) rotateY(var(--final-rotate-y)) rotateZ(var(--final-rotate-z)) scale(1);
    }
  }

  @keyframes diceSpriteShadow {
    0% {
      opacity: 0;
      transform: scale(.4);
    }
    52% {
      opacity: .28;
      transform: scale(.78);
    }
    72% {
      opacity: .86;
      transform: scale(1.16);
    }
    100% {
      opacity: .78;
      transform: scaleX(1.05);
    }
  }

  @keyframes dieValueFadeIn {
    0% {
      opacity: 0;
      scale: .94;
    }
    100% {
      opacity: 1;
      scale: 1;
    }
  }

  @media (max-width: 768px) {
    .dice-physics-layer {
      width: clamp(172px, 36vw, 226px);
      height: clamp(112px, 22vw, 142px);
      margin: -34px 0 -26px;
      transform: translateY(-18px);
    }

    .dice-physics-fallback {
      width: clamp(172px, 36vw, 226px);
      height: clamp(112px, 22vw, 142px);
    }

    .dice-token {
      --die-size: clamp(56px, 12vw, 72px);
      top: 51%;
    }

    .dice-token--d4,
    .dice-token--d8,
    .dice-token--d10 {
      --die-size: clamp(58px, 12.5vw, 74px);
    }

    .dice-token--left {
      --final-x: clamp(-54px, -9vw, -38px);
      --final-y: -7px;
    }

    .dice-token--right {
      --final-x: clamp(38px, 9vw, 54px);
      --final-y: -2px;
    }

    .rolled-die-value {
      min-width: 28px;
      padding: 4px 8px 5px;
      font-size: clamp(14px, 3vw, 18px);
    }

    .dice-token--d4 .rolled-die-value,
    .dice-token--d10 .rolled-die-value {
      font-size: clamp(13px, 2.8vw, 17px);
    }

    .roll-sum-value {
      font-size: clamp(1.8rem, 8vw, 2.45rem) !important;
    }

  }

  @media (max-width: 480px) {
    .dice-physics-layer {
      width: clamp(146px, 42vw, 184px);
      height: clamp(94px, 27vw, 118px);
      margin: -38px 0 -30px;
      transform: translateY(-24px);
    }

    .dice-physics-fallback {
      width: clamp(146px, 42vw, 184px);
      height: clamp(94px, 27vw, 118px);
    }

    .dice-token {
      --die-size: clamp(48px, 14vw, 64px);
      top: 50%;
    }

    .dice-token--d4,
    .dice-token--d8,
    .dice-token--d10 {
      --die-size: clamp(50px, 14.5vw, 66px);
    }

    .dice-token--left {
      --final-x: clamp(-46px, -11vw, -33px);
      --final-y: -8px;
    }

    .dice-token--right {
      --final-x: clamp(33px, 11vw, 46px);
      --final-y: -4px;
    }

    .rolled-die-value {
      min-width: 24px;
      padding: 3px 7px 4px;
      font-size: clamp(12px, 3.6vw, 15px);
      border-radius: 12px;
    }

    .dice-token--d4 .rolled-die-value {
      top: 24%;
      font-size: clamp(12px, 3.4vw, 14px);
    }

    .dice-token--d10 .rolled-die-value {
      top: 22%;
      font-size: clamp(12px, 3.4vw, 14px);
      padding-inline: 7px;
    }

  }
`;
