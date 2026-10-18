import { useState, type CSSProperties } from "react";
import type { LanguageCode } from "../../game/state/types";
import { translate } from "../../i18n";

interface PlayerBadgeProps {
  name: string;
  count: number;
  position: "top" | "bottom";
  avatarPath?: string;
  language: LanguageCode;
  speechMessage?: string | null;
  phrases?: string[];
  phraseMenuOpen?: boolean;
  onTogglePhraseMenu?: () => void;
  onSelectPhrase?: (phrase: string) => void;
}

/**
 * Badge do jogador/bot.
 *
 * Agora:
 * - menor
 * - mais leve visualmente
 * - não compete com o centro da mesa
 */
export function PlayerBadge({
  name,
  count,
  avatarPath,
  language,
  speechMessage,
  phrases = [],
  phraseMenuOpen = false,
  onTogglePhraseMenu,
  onSelectPhrase,
}: PlayerBadgeProps) {
  const avatarLabel = name.trim().charAt(0).toUpperCase() || "P";
  const [avatarError, setAvatarError] = useState(false);
  const showImage = Boolean(avatarPath) && !avatarError;
  const isInteractive = Boolean(onTogglePhraseMenu);

  return (
    <div className="player-badge-wrapper" style={styles.wrapper}>
      {speechMessage && (
        <div className="player-speech-bubble" style={styles.speechBubble}>
          {speechMessage}
          <span style={styles.speechBubbleArrow} />
        </div>
      )}
      {phraseMenuOpen && phrases.length > 0 && (
        <div className="phrase-menu" style={styles.phraseMenu}>
          <span style={styles.phraseMenuArrow} />
          {phrases.map((phrase) => (
            <button
              key={phrase}
              type="button"
              style={styles.phraseButton}
              onClick={() => onSelectPhrase?.(phrase)}
            >
              {phrase}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="player-badge-button"
        style={{
          ...styles.container,
          ...(isInteractive ? styles.containerInteractive : {}),
        }}
        onClick={onTogglePhraseMenu}
        disabled={!isInteractive}
      >
      <span style={styles.avatar}>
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
      <div>
        <div style={styles.name}>{name}</div>
        <div style={styles.count}>
          {translate(language, "ui.cards", { count })}
        </div>
      </div>
      </button>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  wrapper: {
    position: "relative",
    display: "inline-flex",
    justifyContent: "center",
    zIndex: 80,
  },

  container: {
    background: "linear-gradient(180deg, rgba(43,11,99,.95), rgba(26,6,66,.92))",
    color: "white",
    padding: "8px 12px",
    borderRadius: "16px",
    border: "1px solid rgba(168,85,247,.24)",
    boxShadow:
      "0 10px 24px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.05)",
    minWidth: "130px",
    backdropFilter: "blur(8px)",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    textAlign: "left",
    cursor: "default",
  },

  containerInteractive: {
    cursor: "pointer",
    transition: "transform .16s ease, border-color .16s ease, box-shadow .16s ease",
  },

  speechBubble: {
    position: "absolute",
    left: "50%",
    bottom: "calc(100% + 10px)",
    transform: "translateX(-50%)",
    minWidth: "180px",
    maxWidth: "260px",
    padding: "9px 13px",
    borderRadius: "14px 14px 14px 5px",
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
    zIndex: 120,
  },

  speechBubbleArrow: {
    position: "absolute",
    left: "50%",
    bottom: "-7px",
    width: "14px",
    height: "14px",
    transform: "translateX(-50%) rotate(45deg)",
    borderRight: "1px solid rgba(168,85,247,.3)",
    borderBottom: "1px solid rgba(168,85,247,.3)",
    background: "rgba(18,0,47,.96)",
  },

  phraseMenu: {
    position: "absolute",
    left: "50%",
    bottom: "calc(100% + 14px)",
    transform: "translateX(-50%)",
    width: "250px",
    padding: "8px",
    borderRadius: "18px 18px 18px 6px",
    border: "1px solid rgba(168,85,247,.26)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.96), rgba(18,0,47,.94))",
    boxShadow:
      "0 18px 36px rgba(0,0,0,.42), 0 0 22px rgba(95,34,200,.22)",
    display: "grid",
    gap: "5px",
    zIndex: 130,
  },

  phraseMenuArrow: {
    position: "absolute",
    left: "50%",
    bottom: "-8px",
    width: "16px",
    height: "16px",
    transform: "translateX(-50%) rotate(45deg)",
    borderRight: "1px solid rgba(168,85,247,.26)",
    borderBottom: "1px solid rgba(168,85,247,.26)",
    background: "rgba(18,0,47,.94)",
    boxShadow: "8px 8px 14px rgba(0,0,0,.14)",
  },

  phraseButton: {
    minHeight: "30px",
    borderRadius: "10px",
    border: "1px solid rgba(168,85,247,.16)",
    background: "rgba(255,255,255,.055)",
    color: "white",
    fontSize: "11px",
    fontWeight: 800,
    cursor: "pointer",
    textAlign: "left",
    padding: "0 10px",
  },

  avatar: {
    width: "38px",
    height: "38px",
    borderRadius: "999px",
    border: "2px solid rgba(168,85,247,.84)",
    background: "rgba(26,6,66,.98)",
    display: "grid",
    placeItems: "center",
    fontSize: "18px",
    boxShadow: "0 6px 14px rgba(0,0,0,.26)",
    flexShrink: 0,
    overflow: "hidden",
  },

  avatarImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },

  name: {
    fontSize: "15px",
    fontWeight: 800,
    lineHeight: 1,
  },

  count: {
    marginTop: "4px",
    fontSize: "12px",
    color: "rgba(255,255,255,.74)",
  },
};
