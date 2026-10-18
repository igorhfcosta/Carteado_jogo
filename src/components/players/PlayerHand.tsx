import { useId, useState } from "react";
import type { CSSProperties } from "react";
import type {
  CardModel,
  LanguageCode,
} from "../../game/state/types";
import { translate } from "../../i18n";
import {getCardFrontImage,getCardTitle} from './cardPresentation';
import {useHandOrder} from './useHandOrder';

interface PlayerHandProps {
  cards: CardModel[];
  language: LanguageCode;
  selectedCardIds: string[];
  onToggleCardSelection: (cardId: string) => void;
  disabled?: boolean;
  allowedCardIds?: string[];
}

export function PlayerHand({
  cards,
  language,
  selectedCardIds,
  onToggleCardSelection,
  disabled = false,
  allowedCardIds,
}: PlayerHandProps) {
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const {orderedCards,container:handRef,drag,suppressClick,start,move,finish,keyboardMove} = useHandOrder(cards);
  const hintId = useId();

  const t = (key: string) => translate(language, key);

  return (
    <div className={`player-hand${cards.length >= 15 ? " player-hand--dense" : ""}`}
      data-density={cards.length >= 15 ? "dense" : cards.length >= 11 ? "compact" : cards.length > 7 ? "medium" : "normal"}
      ref={handRef} style={styles.container}
      onPointerMove={move} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)}>
      <style>{handAnimationStyles}</style>
      {cards.length === 0 && <p>{t("ui.noCards")}</p>}

      <span id={hintId} className="hand-reorder-hint">{t("ui.reorderHandHint")}</span>
      {orderedCards.map((card, index) => {
        const total = cards.length;
        const offset = index - (total - 1) / 2;
        const maxAbs = total <= 1 ? 1 : (total - 1) / 2;
        const scale = Math.max(0.9, 1 - Math.abs(offset) * 0.012);
        const isSelected = selectedCardIds.includes(card.id);
        const isHovered = hoveredCardId === card.id;
        const isDragging = drag?.id === card.id;
        const isDropTarget = false;

        // Arco: centro mais alto (translateY mais negativo), bordas descem suavemente
        const arcBase = -24;
        const arcCurve =
          11 * (offset * offset) / (maxAbs * maxAbs);
        const arcY = arcBase + arcCurve;

        const liftAmount = isSelected
          ? arcY - 24
          : isHovered
          ? arcY - 15
          : arcY;

        const overlap =
          total >= 15 ? 44 : total >= 11 ? 38 : total > 7 ? 32 : 26;

        return (
          <button
            key={card.id}
            type="button"
            draggable={false}
            aria-disabled={disabled || (allowedCardIds !== undefined && !allowedCardIds.includes(card.id))}
            aria-describedby={hintId}
            data-dragging={isDragging}
            data-card-id={card.id}
            aria-label={getCardTitle(card, language)}
            aria-pressed={isSelected}
            className="player-hand-card"
            onClick={(event) => {
              if ((event.detail > 0 && suppressClick.current) || disabled || (allowedCardIds !== undefined && !allowedCardIds.includes(card.id))) return;
              onToggleCardSelection(card.id);
            }}
            onPointerDown={event => start(event, card.id)}
            onKeyDown={event => {
              if(event.altKey && (event.key==='ArrowLeft' || event.key==='ArrowRight')){
                event.preventDefault();keyboardMove(card.id,event.key==='ArrowLeft'?-1:1);
              }
            }}
            onMouseEnter={() => setHoveredCardId(card.id)}
            onMouseLeave={() =>
              setHoveredCardId((current) =>
                current === card.id ? null : current
              )
            }
            style={{
              ...getCardStyle(
                card,
                isSelected,
                isHovered,
                isDragging,
                isDropTarget
              ),
              touchAction: "none",
              translate: isDragging ? `${drag!.x}px ${drag!.y}px` : undefined,
              marginLeft: index === 0 ? "0px" : `-${overlap}px`,
              transform: `
                perspective(720px)
                translateY(${liftAmount}px)
                rotate(${offset * Math.min(4.5, 28 / Math.max(1, total - 1))}deg)
                rotateX(12deg)
                scale(${scale * (isHovered ? 1.045 : 1)})
              `,
              zIndex: isDragging
                ? 80
                : isDropTarget
                ? 70
                : isSelected
                ? 50
                : isHovered
                ? 40
                : index + 1,
            }}
            title={getCardTitle(card, language)}
          >
          </button>
        );
      })}
    </div>
  );
}

function getCardStyle(
  card: CardModel,
  isSelected: boolean,
  isHovered: boolean,
  isDragging: boolean,
  isDropTarget: boolean
): CSSProperties {
  return {
    width: "86px",
    height: "129px",
    borderRadius: "14px",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
    fontSize: card.kind === "storedEffect" ? "22px" : "26px",
    border: isSelected
      ? "3px solid #ffd86b"
      : isDropTarget
      ? "3px solid #a855f7"
      : card.kind === "effectTrigger" || card.kind === "storedEffect"
      ? "2px solid #54c27b"
      : "2px solid rgba(255,255,255,.78)",
    transition:
      "transform 0.34s cubic-bezier(.2,.85,.25,1), translate 0.28s ease, opacity 0.18s ease, box-shadow 0.22s ease, border 0.18s ease, filter 0.18s ease, margin-left 0.28s ease",
    transformOrigin: "center bottom",
    position: "relative",
    backfaceVisibility: "hidden",
    cursor: isDragging ? "grabbing" : "grab",
    outline: "none",
    opacity: isDragging ? 0.46 : 1,
    animation: "handCardEnter 360ms cubic-bezier(.18,.86,.24,1.12)",
    boxShadow: isDropTarget
      ? "0 18px 34px rgba(0,0,0,.38), 0 0 0 5px rgba(168,85,247,.18), 0 0 26px rgba(139,61,241,.42)"
      : isSelected
      ? "0 16px 30px rgba(0,0,0,.34), 0 0 0 4px rgba(255,216,107,.16)"
      : isHovered
      ? "0 14px 26px rgba(0,0,0,.32)"
      : "0 10px 22px rgba(0,0,0,.28)",
    filter: isDropTarget
      ? "brightness(1.11) saturate(1.08)"
      : isSelected
      ? "brightness(1.06)"
      : isHovered
      ? "brightness(1.03)"
      : "none",
    backgroundImage: `url(${getCardFrontImage(card)})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  };
}

const handAnimationStyles = `
  .hand-reorder-hint { position:absolute; width:1px; height:1px; padding:0; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .game3d .player-hand .player-hand-card[data-dragging="true"] { transition:none!important; opacity:1!important; border-color:#d7b3ee!important; box-shadow:0 12px 24px #0006!important; animation:none; }
  @media(prefers-reduced-motion:reduce) { .player-hand .player-hand-card,.game3d.game3d-ui .player-hand .player-hand-card { transition:none!important; animation:none!important; } }
  @keyframes handCardEnter {
    0% {
      opacity: 0;
      translate: 0 -24px;
      filter: brightness(1.22) saturate(1.08);
    }

    72% {
      opacity: 1;
      translate: 0 5px;
    }

    100% {
      opacity: 1;
      translate: 0 0;
    }
  }

  .player-hand-card:active {
    cursor: grabbing;
  }
`;

const styles: Record<string, CSSProperties> = {
  container: {
    position: "absolute",
    bottom: "40px",
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "flex-end",
    perspective: "1000px",
    minWidth: "560px",
    justifyContent: "center",
    zIndex: 12,
    paddingBottom: "0",
  },

  cardText: {
    position: "relative",
    zIndex: 2,
    padding: "4px 8px",
    borderRadius: "10px",
    background: "rgba(255,255,255,.72)",
    color: "#2b0b63",
    textShadow: "0 1px 2px rgba(255,255,255,.6)",
    boxShadow: "0 4px 10px rgba(0,0,0,.14)",
  },
};
