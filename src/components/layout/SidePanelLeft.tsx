import { useState, type CSSProperties } from "react";
import type { DiceType, LanguageCode, TurnPhase } from "../../game/state/types";
import { gameConfig } from "../../game/config/gameConfig";
import { translate } from "../../i18n";
import { publicAsset } from "../../utils/assets";
import { GearIcon } from "../icons/GearIcon";
import { RulesModal } from "../rules/RulesModal";
import { useId } from 'react';
import { HudPanelIcon } from '../hud/HudPanelIcon';

interface SidePanelLeftProps {
  compactHud?: boolean;
  panelOpen?: boolean;
  onTogglePanel?: () => void;
  selectedDice: DiceType[];
  currentPlayerName: string;
  currentPlayerAvatarPath?: string;
  turnTimeRemaining: number;
  language: LanguageCode;
  soundEnabled?: boolean;
  onOpenSettings: () => void;
  onToggleDiceSelection: (die: DiceType) => void;
  onRollDice: () => void;
  canRoll: boolean;
  phase: TurnPhase;
  isHumanTurn: boolean;
  hasRolled: boolean;
  guidanceMessage: string;
}

export function SidePanelLeft({
  compactHud = false,
  panelOpen = true,
  onTogglePanel,
  selectedDice,
  currentPlayerName,
  currentPlayerAvatarPath,
  turnTimeRemaining,
  language,
  onOpenSettings,
  onToggleDiceSelection,
  onRollDice,
  canRoll,
  phase,
  isHumanTurn,
  hasRolled,
  guidanceMessage,
}: SidePanelLeftProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [isTipsOpen, setIsTipsOpen] = useState(true);
  const availableDice = gameConfig.availableDice;
  const diceLocked = phase !== "chooseDice" || !isHumanTurn;
  const showCompactDice = !compactHud && selectedDice.length === 2 && hasRolled;
  const panelId = useId();
  const t = (key: string) => translate(language, key);
  const currentPlayerInitial = currentPlayerName.trim().charAt(0).toUpperCase() || "J";
  const timerMinutes = Math.floor(turnTimeRemaining / 60);
  const timerSeconds = String(turnTimeRemaining % 60).padStart(2, "0");
  const timerText = `${timerMinutes}:${timerSeconds}`;

  return (
    <>
      <style>{orientationPanelStyles}</style>
      <aside className={`side-panel-left${compactHud ? " hud-compact" : ""}`} style={styles.panel}>
      <div className="side-left-top-row" style={styles.topRow}>
        <button
          type="button"
          aria-label={t("ui.settings")}
          style={styles.configButton}
          onClick={onOpenSettings}
        >
          <GearIcon size={24} />
        </button>

        {!compactHud && <div style={styles.turnCard}>
          <div style={styles.turnHeader}>
            <span style={styles.smallLabel}>{t("ui.currentTurn")}</span>
            <span style={styles.turnTimer}>{timerText}</span>
          </div>

          <div style={styles.playerLine}>
            <span style={styles.playerAvatar}>
              {currentPlayerAvatarPath ? (
                <img
                  src={currentPlayerAvatarPath}
                  alt={currentPlayerName}
                  style={styles.playerAvatarImage}
                />
              ) : (
                currentPlayerInitial
              )}
            </span>
            <strong style={styles.playerName}>{currentPlayerName}</strong>
          </div>
        </div>}
      </div>

      <div className={`dice-card-slot${compactHud ? ' hud-dice-panel' : ''}`} data-open={panelOpen} style={styles.diceCardSlot}>
        {compactHud && <button type="button" className="hud-panel-tab hud-dice-toggle" aria-label={t('ui.chooseDice')}
          aria-expanded={panelOpen} aria-controls={panelId} onClick={onTogglePanel}>
          <HudPanelIcon kind="dice" /><span className="hud-panel-title">{t('ui.chooseDiceTitle')}</span>
          <span className="hud-panel-chevron"><HudPanelIcon kind="chevron" /></span>
        </button>}
        <div id={panelId} className={compactHud ? 'hud-panel-body' : undefined} style={compactHud ? undefined : {display:'contents'}} aria-hidden={compactHud ? !panelOpen : undefined} inert={compactHud && !panelOpen}>
        <div className={compactHud ? 'hud-panel-scroll' : undefined} style={compactHud ? undefined : {display:'contents'}}>
        <div
          className="dice-card"
          style={{
            ...styles.diceCard,
            ...(diceLocked ? styles.diceCardInactive : {}),
            ...(showCompactDice ? styles.diceCardCompact : {}),
          }}
        >
          <span style={styles.diceTitle}>
            {showCompactDice ? t("ui.selectedDice") : t("ui.chooseDice")}
          </span>

          <div
            className={showCompactDice ? "selected-dice-row" : "dice-grid"}
            style={showCompactDice ? styles.selectedDiceRow : styles.diceGrid}
          >
            {(showCompactDice ? selectedDice : availableDice).map((die) => {
              const isSelected = selectedDice.includes(die);

              return (
                <button
                  key={die}
                  type="button"
                  aria-label={`D${die}`}
                  aria-pressed={isSelected}
                  onClick={() => onToggleDiceSelection(die)}
                  disabled={diceLocked || showCompactDice}
                  style={{
                    ...styles.diceButton,
                    ...(showCompactDice ? styles.compactDiceButton : {}),
                    ...(isSelected ? styles.diceButtonSelected : {}),
                    ...(diceLocked ? styles.diceButtonDisabled : {}),
                  }}
                >
                  <img
                    src={publicAsset(`dice/d${die}.png`)}
                    alt={`D${die}`}
                    style={styles.diceImage}
                  />
                  <span style={styles.diceLabel}>D{die}</span>
                </button>
              );
            })}
          </div>
        </div>
        {compactHud && <button type="button" className="hud-rules-button" style={styles.rulesButton} onClick={() => setRulesOpen(true)}>{t('ui.viewRules')}</button>}
        </div></div>
      </div>

      {compactHud ? null : <div
        className={`tips-panel ${
          isTipsOpen ? "is-open" : "is-collapsed"
        }`}
        style={styles.guidancePanel}
      >
        <div style={styles.guidanceHeader}>
          <h3 style={styles.guidanceTitle}>{t("ui.guidance")}</h3>
          <button
            type="button"
            className="tips-toggle"
            style={styles.orientationToggle}
            aria-pressed={isTipsOpen}
            aria-label={isTipsOpen ? t("ui.collapseTips") : t("ui.expandTips")}
            onClick={() => setIsTipsOpen((current) => !current)}
          >
            <span className="tips-toggle-track" style={styles.toggleTrack}>
              <span className="tips-toggle-thumb" style={styles.toggleThumb} />
            </span>
          </button>
        </div>

        <div className="tips-panel-content" style={styles.guidanceContent}>
          <p style={styles.guidanceText}>{guidanceMessage || t("guidance.default")}</p>
        </div>

        <button
          type="button"
          className="tips-rules-button"
          style={styles.rulesButton}
          onClick={() => setRulesOpen(true)}
        >
          {t("ui.viewRules")}
        </button>
      </div>}

      <div className="roll-area" style={styles.bottomArea}>
        <button
          type="button"
          style={{
            ...styles.rollButton,
            ...(canRoll ? {} : styles.rollButtonDisabled),
          }}
          onClick={onRollDice}
          disabled={!canRoll}
        >
          {t("ui.rollDice")}
        </button>
      </div>
      </aside>
      {rulesOpen && (
        <RulesModal language={language} onClose={() => setRulesOpen(false)} />
      )}
    </>
  );
}

const orientationPanelStyles = `
  .tips-panel.is-open .tips-toggle-track {
    background: rgba(95,34,200,.65) !important;
    border-color: rgba(168,85,247,.65) !important;
  }

  .tips-panel.is-open .tips-toggle-thumb {
    left: 17px !important;
    background: #fff !important;
    box-shadow: 0 0 10px rgba(168,85,247,.55) !important;
  }

  .tips-panel.is-collapsed {
    min-height: 0 !important;
    padding-top: 12px !important;
    padding-bottom: 12px !important;
    gap: 8px !important;
  }

  .tips-panel.is-collapsed .tips-panel-content {
    max-height: 0 !important;
    opacity: 0 !important;
    transform: translateY(-6px) !important;
    margin-top: -8px !important;
    margin-bottom: -8px !important;
    pointer-events: none !important;
  }

  .tips-panel.is-collapsed .tips-rules-button {
    margin-top: 5px !important;
  }

  .tips-toggle:hover .tips-toggle-track {
    border-color: rgba(168,85,247,.58) !important;
  }

  .tips-toggle:focus-visible {
    outline: 2px solid rgba(168,85,247,.76) !important;
    outline-offset: 3px !important;
    border-radius: 999px !important;
  }

  .tips-rules-button:hover {
    transform: translateY(-1px) !important;
    background: linear-gradient(180deg, rgba(43,11,99,.62), rgba(43,11,99,.74)) !important;
    border-color: rgba(168,85,247,.7) !important;
  }

  .tips-rules-button:active {
    transform: translateY(0) scale(.99) !important;
  }

  @media (max-width: 768px) {
    .tips-panel {
      padding: 10px !important;
      border-radius: 16px !important;
      gap: 8px !important;
    }

    .tips-panel.is-open {
      min-height: 88px !important;
    }

    .tips-panel.is-collapsed {
      min-height: 0 !important;
    }

    .tips-panel .tips-panel-content p {
      font-size: 12px !important;
      line-height: 1.26 !important;
      min-height: 34px !important;
    }

    .tips-panel .tips-rules-button {
      min-height: 34px !important;
      font-size: 11px !important;
    }
  }
`;

const styles: Record<string, CSSProperties> = {
  panel: {
    display: "grid",
    gridTemplateRows: "auto 250px auto minmax(72px, 1fr)",
    height: "100%",
    gap: "14px",
    padding: "2px 0",
  },

  topRow: {
    display: "grid",
    gridTemplateColumns: "64px 1fr",
    gap: "12px",
    alignItems: "center",
  },

  configButton: {
    width: "62px",
    height: "58px",
    borderRadius: "18px",
    border: "2px solid rgba(95,34,200,.88)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.92), rgba(26,6,66,.95) 66%, rgba(26,6,66,.98))",
    color: "white",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
    boxShadow:
      "0 0 17px rgba(95,34,200,.52), 0 12px 26px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.18), inset 0 -12px 24px rgba(0,0,0,.18)",
    textShadow: "0 2px 0 rgba(0,0,0,.2), 0 0 10px rgba(255,255,255,.22)",
  },

  turnCard: {
    height: "70px",
    borderRadius: "16px",
    padding: "10px 12px",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.96), rgba(18,0,47,.94))",
    border: "1px solid rgba(168,85,247,.2)",
    boxShadow:
      "0 12px 30px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.05)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
  },

  turnHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "6px",
  },

  smallLabel: {
    fontSize: "11px",
    fontWeight: 900,
    color: "#8b3df1",
    letterSpacing: ".04em",
  },

  turnTimer: {
    minWidth: "42px",
    height: "22px",
    borderRadius: "999px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 8px",
    color: "#dac7ff",
    fontSize: "12px",
    fontWeight: 950,
    background: "rgba(95,34,200,.28)",
    border: "1px solid rgba(168,85,247,.24)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.08)",
  },

  playerLine: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  playerAvatar: {
    width: "32px",
    height: "32px",
    borderRadius: "999px",
    display: "grid",
    placeItems: "center",
    flex: "0 0 auto",
    color: "white",
    fontSize: "14px",
    fontWeight: 950,
    overflow: "hidden",
    background:
      "radial-gradient(circle at 50% 38%, rgba(168,85,247,.46), rgba(26,6,66,.95))",
    border: "1px solid rgba(168,85,247,.42)",
    boxShadow: "0 0 14px rgba(95,34,200,.28)",
  },

  playerAvatarImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },

  playerName: {
    fontSize: "18px",
    color: "white",
    lineHeight: 1,
  },

  diceCardSlot: {
    minHeight: "250px",
    display: "flex",
    alignItems: "flex-start",
  },

  diceCard: {
    width: "100%",
    borderRadius: "16px",
    padding: "14px 14px",
    background: "rgba(18,0,47,.86)",
    border: "1px solid rgba(95,34,200,.5)",
    boxShadow:
      "0 16px 36px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.04)",
    transition:
      "max-height .24s ease, padding .24s ease, opacity .18s ease, filter .18s ease, transform .22s ease",
    maxHeight: "230px",
    overflow: "hidden",
  },

  diceCardInactive: {
    opacity: 0.5,
    filter: "grayscale(.2)",
  },

  diceCardCompact: {
    padding: "12px 12px",
    maxHeight: "126px",
    transform: "translateY(-2px)",
  },

  diceTitle: {
    display: "block",
    textAlign: "center",
    color: "white",
    fontSize: "12px",
    fontWeight: 800,
    marginBottom: "12px",
  },

  diceGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "12px 12px",
  },

  selectedDiceRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "18px",
  },

  diceButton: {
    border: "none",
    background: "transparent",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "0",
    transition: "transform .16s ease, filter .16s ease, opacity .16s ease",
  },

  compactDiceButton: {
    cursor: "default",
  },

  diceButtonSelected: {
    transform: "translateY(-3px) scale(1.06)",
    filter: "drop-shadow(0 0 10px rgba(168,85,247,.75))",
  },

  diceButtonDisabled: {
    opacity: 0.45,
    cursor: "not-allowed",
    filter: "grayscale(.25)",
  },

  diceImage: {
    width: "46px",
    height: "46px",
    objectFit: "contain",
    display: "block",
  },

  diceLabel: {
    fontSize: "16px",
    color: "white",
    fontWeight: 900,
    letterSpacing: ".02em",
    textShadow: "0 2px 8px rgba(0,0,0,.45)",
  },

  bottomArea: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    minHeight: "72px",
  },

  guidancePanel: {
    minHeight: "0",
    padding: "13px 14px",
    borderRadius: "18px",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.82), rgba(18,0,47,.78))",
    border: "1px solid rgba(139,61,241,.32)",
    boxShadow:
      "0 12px 28px rgba(0,0,0,.28), inset 0 0 18px rgba(139,61,241,.08)",
    display: "flex",
    flexDirection: "column",
    gap: "11px",
    overflow: "hidden",
    transition:
      "padding .22s ease, min-height .22s ease, gap .22s ease, background .18s ease, border-color .18s ease",
  },

  guidanceHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
  },

  guidanceTitle: {
    margin: 0,
    fontSize: "10px",
    fontWeight: 750,
    color: "rgba(255,255,255,.68)",
    textTransform: "uppercase",
    letterSpacing: ".08em",
    textAlign: "left",
  },

  orientationToggle: {
    border: 0,
    background: "transparent",
    color: "rgba(255,255,255,.74)",
    fontSize: "10px",
    fontWeight: 650,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: 0,
    flexShrink: 0,
  },

  toggleTrack: {
    position: "relative",
    width: "34px",
    height: "18px",
    borderRadius: "999px",
    background: "rgba(255,255,255,.14)",
    border: "1px solid rgba(139,61,241,.35)",
    transition: "background .18s ease, border-color .18s ease",
    display: "inline-block",
  },

  toggleThumb: {
    position: "absolute",
    top: "50%",
    left: "2px",
    width: "14px",
    height: "14px",
    borderRadius: "999px",
    background: "rgba(255,255,255,.82)",
    transform: "translateY(-50%)",
    transition: "left .18s ease, background .18s ease, box-shadow .18s ease",
  },

  guidanceContent: {
    overflow: "hidden",
    maxHeight: "90px",
    opacity: 1,
    transform: "translateY(0)",
    transition:
      "max-height .24s ease, opacity .18s ease, transform .22s ease, margin .22s ease",
  },

  guidanceText: {
    margin: 0,
    color: "rgba(255,255,255,.9)",
    fontSize: "13px",
    fontWeight: 550,
    lineHeight: 1.34,
    textAlign: "center",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "44px",
    textShadow: "0 1px 2px rgba(0,0,0,.34), 0 0 10px rgba(168,85,247,.14)",
  },

  rulesButton: {
    width: "100%",
    minHeight: "38px",
    borderRadius: "12px",
    border: "1px solid rgba(139,61,241,.42)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.56), rgba(26,6,66,.7))",
    color: "white",
    fontSize: "12px",
    fontWeight: 750,
    cursor: "pointer",
    boxShadow: "0 10px 22px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.06)",
    transition: "transform .16s ease, background .16s ease, border-color .16s ease",
  },

  rollButton: {
    width: "100%",
    minHeight: "54px",
    borderRadius: "16px",
    padding: "14px 14px",
    fontSize: "17px",
    fontWeight: 900,
    color: "white",
    border: "1px solid rgba(168,85,247,.22)",
    background:
      "linear-gradient(180deg, rgba(95,34,200,1), rgba(43,11,99,.98))",
    cursor: "pointer",
    boxShadow:
      "0 14px 32px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.12)",
    letterSpacing: ".01em",
  },

  rollButtonDisabled: {
    opacity: 0.48,
    cursor: "not-allowed",
    transform: "scale(0.98)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.86), rgba(43,11,99,.94))",
    boxShadow: "0 8px 18px rgba(0,0,0,.22)",
  },
};

