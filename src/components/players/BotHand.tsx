import { useState, type CSSProperties } from "react";
import type { LanguageCode, PlayerSeat } from "../../game/state/types";
import { translate } from "../../i18n";
import { publicAsset } from "../../utils/assets";

interface BotHandProps {
  playerId: string;
  count: number;
  name?: string;
  language: LanguageCode;
  avatarPath?: string;
  speechMessage?: string | null;
  position?: Exclude<PlayerSeat, "bottom">;
  isCurrent?: boolean;
}

/**
 * Mão do bot com badge acoplado
 */
export function BotHand({
  playerId,
  count,
  language,
  name = "Bot",
  avatarPath,
  speechMessage,
  position = "top",
  isCurrent = false,
}: BotHandProps) {
  const avatarLabel = name.trim().charAt(0).toUpperCase() || "B";
  const [avatarError, setAvatarError] = useState(false);
  const showImage = Boolean(avatarPath) && !avatarError;

  return (
    <div
      className={`bot-hand-wrapper bot-hand-wrapper--${position} ${
        isCurrent ? "bot-hand-wrapper--current" : ""
      }`}
      data-player-id={playerId}
      data-seat={position}
      style={{
        ...styles.wrapper,
        ...styles[`${position}Wrapper`],
      }}
    >
      <div
        className={`bot-hand-cards bot-hand-cards--${position}`}
        style={{
          ...styles.container,
          ...(position === "top" ? {} : styles.sideContainer),
        }}
      >
        {Array.from({ length: Math.min(count, position === "top" ? 7 : 5) }).map((_, index) => {
          const total = Math.min(count, position === "top" ? 7 : 5);
          const offset = index - (total - 1) / 2;
          const isSideHand = position !== "top";

          return (
            <div
              key={index}
              className="bot-card-back"
              style={{
                ...styles.cardBack,
                ...(isSideHand ? styles.sideCardBack : {}),
                marginLeft: position === "top" && index > 0 ? "-20px" : "0px",
                marginTop: "0px",
                top: isSideHand
                  ? `calc(50% + ${offset * 14}px - 40.5px)`
                  : undefined,
                left: isSideHand ? "50%" : undefined,
                transform:
                  position === "top"
                    ? `translateY(${Math.abs(offset) * 3}px) rotate(${offset * -3.4}deg)`
                    : `translateX(calc(-50% + ${
                        position === "left"
                          ? Math.abs(offset) * 3
                          : Math.abs(offset) * -3
                      }px)) rotate(${offset * (position === "left" ? -4 : 4)}deg)`,
                zIndex: total - index,
              }}
            />
          );
        })}
      </div>

      <div
        className="bot-badge"
        style={{
          ...styles.badge,
          ...(position === "top" ? styles.topBadge : styles.sideBadge),
          ...(isCurrent ? styles.badgeCurrent : {}),
        }}
      >
        {speechMessage && (
          <div style={styles.speechBubble}>
            <span style={styles.speechBubbleArrow} />
            {speechMessage}
          </div>
        )}
        <span style={{ ...styles.avatar, ...(position === "top" ? {} : styles.sideAvatar) }}>
          {showImage ? (
            <img
              src={avatarPath}
              alt={`Avatar de ${name}`}
              style={styles.avatarImage}
              onError={() => setAvatarError(true)}
            />
          ) : (
            avatarLabel
          )}
        </span>
        <div style={position === "top" ? undefined : styles.sideText}>
          <div style={{ ...styles.name, ...(position === "top" ? {} : styles.sideName) }}>{name}</div>
          <div style={{ ...styles.count, ...(position === "top" ? {} : styles.sideCount) }}>
            {translate(language, "ui.cards", { count })}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  wrapper: {
    position: "absolute",
    top: "18px",
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    zIndex: 24,
  },

  topWrapper: {
    flexDirection: "column-reverse",
  },

  leftWrapper: {
    top: "46%",
    left: "0.75%",
    transform: "translateY(-50%)",
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: "4px",
  },

  rightWrapper: {
    top: "46%",
    left: "auto",
    right: "0.75%",
    transform: "translateY(-50%)",
    flexDirection: "row",
    alignItems: "center",
    gap: "4px",
  },

  container: {
    display: "flex",
    alignItems: "flex-start",
    minWidth: "290px",
    justifyContent: "center",
  },

  sideContainer: {
    position: "relative",
    minWidth: "0",
    width: "58px",
    height: "124px",
    flexDirection: "column",
    alignItems: "center",
  },

  badge: {
    position: "relative",
    marginTop: "4px",
    background: "linear-gradient(180deg, rgba(26,6,66,.95), rgba(26,6,66,.9))",
    padding: "7px 12px",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.28)",
    boxShadow: "0 10px 24px rgba(0,0,0,.3)",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  sideBadge: {
    width: "66px",
    minHeight: "88px",
    padding: "6px",
    borderRadius: "13px",
    flexDirection: "column",
    justifyContent: "center",
    textAlign: "center",
    gap: "4px",
  },

  topBadge: {
    marginTop: 0,
    marginBottom: "2px",
  },

  leftSideBadge: {
  },

  rightSideBadge: {
  },

  badgeCurrent: {
    border: "1px solid rgba(168,85,247,.72)",
    boxShadow:
      "0 0 20px rgba(139,61,241,.36), 0 10px 24px rgba(0,0,0,.3)",
  },

  speechBubble: {
    position: "absolute",
    left: "50%",
    top: "calc(100% + 8px)",
    transform: "translateX(-50%)",
    minWidth: "190px",
    maxWidth: "270px",
    padding: "9px 13px",
    borderRadius: "5px 14px 14px 14px",
    border: "1px solid rgba(168,85,247,.3)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.98), rgba(18,0,47,.96))",
    color: "white",
    fontSize: "12px",
    fontWeight: 800,
    lineHeight: 1.25,
    textAlign: "center",
    boxShadow: "0 12px 28px rgba(0,0,0,.34), 0 0 18px rgba(95,34,200,.2)",
    pointerEvents: "none",
    animation: "badgeBubbleIn 180ms ease both",
    zIndex: 30,
  },

  speechBubbleArrow: {
    position: "absolute",
    left: "50%",
    top: "-7px",
    width: "14px",
    height: "14px",
    transform: "translateX(-50%) rotate(45deg)",
    borderLeft: "1px solid rgba(168,85,247,.3)",
    borderTop: "1px solid rgba(168,85,247,.3)",
    background: "rgba(26,6,66,.98)",
  },

  avatar: {
    width: "36px",
    height: "36px",
    borderRadius: "999px",
    border: "2px solid rgba(139,61,241,.76)",
    background: "rgba(26,6,66,.95)",
    display: "grid",
    placeItems: "center",
    fontSize: "18px",
    boxShadow: "0 6px 14px rgba(0,0,0,.25)",
    overflow: "hidden",
  },

  avatarImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },

  sideAvatar: {
    width: "28px",
    height: "28px",
    fontSize: "13px",
  },

  sideText: {
    display: "grid",
    gap: "2px",
    justifyItems: "center",
    minWidth: 0,
  },

  name: {
    fontWeight: 800,
    fontSize: "14px",
    lineHeight: 1,
  },

  sideName: {
    maxWidth: "54px",
    fontSize: "10px",
    lineHeight: 1.05,
    textAlign: "center",
    overflowWrap: "anywhere",
  },

  count: {
    marginTop: "3px",
    fontSize: "12px",
    opacity: 0.8,
  },

  sideCount: {
    marginTop: 0,
    fontSize: "9px",
    lineHeight: 1.1,
  },

cardBack: {
  width: "54px",
  height: "81px",
  borderRadius: "12px",
  overflow: "hidden",
  backgroundImage: `url(${publicAsset("cards/back.webp")})`,
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundRepeat: "no-repeat",
  border: "2px solid rgba(255,255,255,.6)",
  boxShadow: "0 10px 22px rgba(0,0,0,.28)",
  transformOrigin: "center top",
  position: "relative",
},

sideCardBack: {
  position: "absolute",
  width: "54px",
  height: "81px",
  transformOrigin: "center center",
},

};
