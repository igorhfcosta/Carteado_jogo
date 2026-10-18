import { useState, type CSSProperties } from "react";
import type { LanguageCode, TurnLogEntry } from "../../game/state/types";
import { translate } from "../../i18n";
import { RulesModal } from "../rules/RulesModal";
import { useId, useMemo, useRef } from 'react';
import { HudPanelIcon } from '../hud/HudPanelIcon';
import type { HudLogMode } from '../hud/useHudPanels';

interface SidePanelRightProps {
  hideTips?: boolean;
  compactHud?: boolean;
  logMode?: HudLogMode;
  onToggleLog?: () => void;
  onCloseLog?: () => void;
  log: TurnLogEntry[];
  language: LanguageCode;
  guidanceMessage: string;
  primaryActionLabel: string;
  primaryActionDisabled: boolean;
  onPrimaryAction: () => void;
}

export function SidePanelRight({
  hideTips = false,
  compactHud = false,
  logMode = 'preview',
  onToggleLog,
  onCloseLog,
  log,
  language,
  guidanceMessage,
  primaryActionLabel,
  primaryActionDisabled,
  onPrimaryAction,
}: SidePanelRightProps) {
  const [mobileLogOpen, setMobileLogOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [isTipsOpen, setIsTipsOpen] = useState(true);
  const groupedLog = useMemo(() => groupLogByTurn(compactHud && logMode!=='full' ? log.slice(0,2) : log), [log, compactHud, logMode]);
  const logId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const t = (key: string, params?: Record<string, string | number | undefined>) =>
    translate(language, key, params);

  return (
    <>
      <aside className={`side-panel-right${compactHud ? ' hud-compact' : ''}`} data-log-mode={compactHud ? logMode : undefined} style={styles.panel}>
        {!hideTips && <div
          className={`mobile-tips-panel tips-panel ${
            isTipsOpen ? "is-open" : "is-collapsed"
          }`}
          style={styles.mobileTipsPanel}
        >
          <div style={styles.tipsHeader}>
            <h3 style={styles.tipsTitle}>{t("ui.guidance")}</h3>
            <button
              type="button"
              className="tips-toggle"
              style={styles.tipsToggle}
              aria-pressed={isTipsOpen}
              aria-label={isTipsOpen ? t("ui.collapseTips") : t("ui.expandTips")}
              onClick={() => setIsTipsOpen((current) => !current)}
            >
              <span className="tips-toggle-track" style={styles.tipsToggleTrack}>
                <span className="tips-toggle-thumb" style={styles.tipsToggleThumb} />
              </span>
            </button>
          </div>

          <div className="tips-panel-content" style={styles.tipsContent}>
            <p style={styles.tipsMessage}>
              {guidanceMessage || t("guidance.default")}
            </p>
          </div>

          <button
            type="button"
            className="tips-rules-button"
            style={styles.tipsRulesButton}
            onClick={() => setRulesOpen(true)}
          >
            {t("ui.viewRules")}
          </button>
        </div>}

        {!compactHud && <button
          type="button"
          className="mobile-log-toggle"
          style={styles.mobileLogToggle}
          aria-expanded={mobileLogOpen}
          onClick={() => setMobileLogOpen((current) => !current)}
        >
          <span>{t("ui.log")}</span>
          <strong>{log.length}</strong>
        </button>}

        {compactHud && <div className="hud-log-heading">
          <button ref={toggle} type="button" className="hud-panel-tab hud-log-toggle" aria-label={t('ui.log')}
            aria-expanded={logMode==='full'} aria-controls={logId} onClick={onToggleLog}>
            <HudPanelIcon kind="log" /><span className="hud-panel-title">{t('ui.log')}</span>
            <span className="hud-log-count">{log.length}</span><span className="hud-panel-chevron"><HudPanelIcon kind="chevron" /></span>
          </button>
          {logMode!=='closed' && <button type="button" className="hud-panel-close" aria-label={t('ui.close')} onClick={()=>{onCloseLog?.();toggle.current?.focus();}}><HudPanelIcon kind="close" /></button>}
        </div>}

      <div
        id={logId}
        aria-hidden={compactHud ? logMode==='closed' : undefined}
        inert={compactHud && logMode==='closed'}
        className={`right-middle-area ${compactHud ? 'hud-log-body' : ''} ${
          mobileLogOpen ? "right-middle-area--open" : ""
        }`}
        style={styles.middleArea}
      >
        <div className="log-block" style={{ ...styles.block, ...styles.logBlock }}>
          {!compactHud && <div style={styles.logHeader}>
            <h3 style={styles.title}>{t("ui.log")}</h3>
            <span style={styles.logCounter}>{log.length}</span>
          </div>}

          <div className="log-list" style={styles.logList}>
            {groupedLog.length === 0 ? (
              <p style={styles.emptyText}>{t("ui.emptyLog")}</p>
            ) : (
              groupedLog.map((group) => (
                <div key={group.turnNumber} style={styles.turnGroup}>
                  <div style={styles.turnHeader}>
                    {t("ui.turn", { turn: group.turnNumber })}
                  </div>

                  <div style={styles.turnEvents}>
                    {group.entries.map((entry) => (
                      <div
                        key={entry.id}
                        data-log-entry={entry.id}
                        style={{
                          ...styles.logItem,
                          ...getLogItemStyle(entry.level),
                        }}
                      >
                        <span style={styles.logDot} />
                        <span>{t(entry.messageKey, entry.params)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="primary-action-area" style={styles.bottomArea}>
        <button
          type="button"
          style={{
            ...styles.secondaryAction,
            ...(primaryActionDisabled ? styles.secondaryActionDisabled : {}),
          }}
          onClick={onPrimaryAction}
          disabled={primaryActionDisabled}
        >
          {primaryActionLabel}
        </button>
      </div>
      </aside>
      {rulesOpen && (
        <RulesModal language={language} onClose={() => setRulesOpen(false)} />
      )}
    </>
  );
}

function groupLogByTurn(log: TurnLogEntry[]) {
  const groups = new Map<number, TurnLogEntry[]>();

  log.forEach((entry) => {
    const current = groups.get(entry.turnNumber) ?? [];
    groups.set(entry.turnNumber, [...current, entry]);
  });

  return Array.from(groups.entries())
    .sort(([turnA], [turnB]) => turnB - turnA)
    .map(([turnNumber, entries]) => ({
      turnNumber,
      entries: [...entries].sort((a, b) => b.timestamp - a.timestamp),
    }));
}

function getLogItemStyle(level: TurnLogEntry["level"]): CSSProperties {
  if (level === "success") {
    return {
      borderLeft: "3px solid #54d77d",
      background: "rgba(84, 215, 125, .08)",
    };
  }

  if (level === "warning") {
    return {
      borderLeft: "3px solid #ffd86b",
      background: "rgba(255, 216, 107, .08)",
    };
  }

  if (level === "danger") {
    return {
      borderLeft: "3px solid #ff6b6b",
      background: "rgba(255, 107, 107, .08)",
    };
  }

  if (level === "important") {
    return {
      borderLeft: "3px solid #a855f7",
      background: "rgba(168,85,247,.10)",
    };
  }

  if (level === "info") {
    return {
      borderLeft: "3px solid rgba(255,255,255,.24)",
      background: "rgba(255,255,255,.04)",
    };
  }

  return {
    borderLeft: "3px solid rgba(255,255,255,.14)",
    background: "rgba(255,255,255,.025)",
  };
}

const styles: Record<string, CSSProperties> = {
  panel: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    gap: "14px",
    padding: "2px 0",
  },

  middleArea: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  },

  mobileLogToggle: {
    display: "none",
    width: "100%",
    minHeight: "42px",
    borderRadius: "14px",
    border: "1px solid rgba(168,85,247,.22)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.92), rgba(26,6,66,.96))",
    color: "white",
    fontSize: "13px",
    fontWeight: 900,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 14px",
    boxShadow: "0 10px 22px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.06)",
  },

  mobileTipsPanel: {
    display: "none",
    minHeight: "0",
    padding: "10px 12px",
    borderRadius: "14px",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.82), rgba(18,0,47,.78))",
    border: "1px solid rgba(139,61,241,.32)",
    boxShadow:
      "0 12px 28px rgba(0,0,0,.28), inset 0 0 18px rgba(139,61,241,.08)",
    flexDirection: "column",
    gap: "8px",
    overflow: "hidden",
    transition:
      "padding .22s ease, min-height .22s ease, gap .22s ease, background .18s ease, border-color .18s ease",
  },

  tipsHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
  },

  tipsTitle: {
    margin: 0,
    fontSize: "10px",
    fontWeight: 750,
    color: "rgba(255,255,255,.68)",
    textTransform: "uppercase",
    letterSpacing: ".08em",
  },

  tipsToggle: {
    border: 0,
    background: "transparent",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    padding: 0,
    flexShrink: 0,
  },

  tipsToggleTrack: {
    position: "relative",
    width: "34px",
    height: "18px",
    borderRadius: "999px",
    background: "rgba(255,255,255,.14)",
    border: "1px solid rgba(139,61,241,.35)",
    transition: "background .18s ease, border-color .18s ease",
    display: "inline-block",
  },

  tipsToggleThumb: {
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

  tipsContent: {
    overflow: "hidden",
    maxHeight: "90px",
    opacity: 1,
    transform: "translateY(0)",
    transition:
      "max-height .24s ease, opacity .18s ease, transform .22s ease, margin .22s ease",
  },

  tipsMessage: {
    margin: 0,
    color: "rgba(255,255,255,.9)",
    fontSize: "12px",
    fontWeight: 550,
    lineHeight: 1.26,
    textAlign: "center",
    minHeight: "34px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textShadow: "0 1px 2px rgba(0,0,0,.34), 0 0 10px rgba(168,85,247,.14)",
  },

  tipsRulesButton: {
    width: "100%",
    minHeight: "34px",
    borderRadius: "11px",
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

  bottomArea: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-end",
    minHeight: "72px",
  },

  block: {
    background:
      "linear-gradient(180deg, rgba(26,6,66,0.94), rgba(18,0,47,0.92))",
    border: "1px solid rgba(168,85,247,.18)",
    borderRadius: "16px",
    padding: "14px 12px",
    boxShadow:
      "0 12px 32px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.04)",
    backdropFilter: "blur(8px)",
  },

  logBlock: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    flex: 1,
    minHeight: 0,
    paddingRight: "10px",
  },

  logHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "10px",
  },

  title: {
    margin: 0,
    fontSize: "13px",
    fontWeight: 800,
    color: "#a855f7",
    letterSpacing: ".02em",
  },

  logCounter: {
    minWidth: "28px",
    height: "24px",
    padding: "0 8px",
    borderRadius: "999px",
    background: "rgba(168,85,247,.14)",
    color: "#dac7ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: 800,
  },

  emptyText: {
    margin: 0,
    color: "rgba(255,255,255,.65)",
    fontSize: "14px",
  },

  logList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    paddingRight: "6px",
    scrollbarWidth: "thin",
    scrollbarColor: "rgba(168,85,247,.45) rgba(255,255,255,.06)",
  },

  logRulesArea: {
    position: "relative",
    paddingTop: "10px",
  },

  rulesButton: {
    width: "100%",
    height: "44px",
    borderRadius: "12px",
    border: "1px solid rgba(168,85,247,.22)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.92), rgba(26,6,66,.96))",
    color: "white",
    fontSize: "13px",
    fontWeight: 900,
    cursor: "pointer",
    boxShadow: "0 10px 22px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.06)",
  },

  rulesOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 120,
    display: "grid",
    placeItems: "center",
    padding: "20px",
    background: "rgba(18,0,47,.58)",
  },

  rulesModal: {
    width: "min(760px, 100%)",
    maxHeight: "min(680px, calc(100vh - 40px))",
    overflowY: "auto",
    borderRadius: "22px",
    border: "1px solid rgba(168,85,247,.26)",
    background:
      "linear-gradient(180deg, rgba(26,6,66,.98), rgba(18,0,47,.98))",
    boxShadow: "0 26px 70px rgba(0,0,0,.58), 0 0 42px rgba(95,34,200,.22)",
    padding: "20px",
  },

  rulesModalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "14px",
    marginBottom: "16px",
  },

  rulesEyebrow: {
    color: "#a855f7",
    fontSize: "11px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: ".08em",
  },

  rulesModalTitle: {
    margin: "4px 0 0",
    color: "white",
    fontSize: "30px",
    lineHeight: 1,
  },

  rulesClose: {
    height: "36px",
    padding: "0 12px",
    borderRadius: "10px",
    border: "1px solid rgba(168,85,247,.24)",
    background: "rgba(18,0,47,.82)",
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
  },

  rulesSteps: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "10px",
  },

  rulesStep: {
    display: "grid",
    gridTemplateColumns: "34px 1fr",
    gap: "10px",
    padding: "12px",
    borderRadius: "14px",
    border: "1px solid rgba(255,255,255,.08)",
    background: "rgba(255,255,255,.045)",
  },

  rulesStepNumber: {
    width: "30px",
    height: "30px",
    borderRadius: "999px",
    background: "linear-gradient(180deg, #8b3df1, #5f22c8)",
    display: "grid",
    placeItems: "center",
    color: "white",
    fontSize: "13px",
    fontWeight: 950,
    boxShadow: "0 8px 16px rgba(0,0,0,.28)",
  },

  rulesStepTitle: {
    margin: "0 0 5px",
    color: "white",
    fontSize: "14px",
    fontWeight: 900,
  },

  rulesStepText: {
    margin: 0,
    color: "rgba(255,255,255,.76)",
    fontSize: "12px",
    lineHeight: 1.42,
  },

  effectRulesGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    gap: "8px",
    marginTop: "14px",
  },

  effectRuleCard: {
    minHeight: "96px",
    borderRadius: "14px",
    border: "1px solid rgba(168,85,247,.16)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.28), rgba(255,255,255,.035))",
    padding: "10px",
  },

  effectRuleTitle: {
    display: "block",
    color: "#dac7ff",
    fontSize: "12px",
    lineHeight: 1.2,
    marginBottom: "6px",
  },

  effectRuleText: {
    display: "block",
    color: "rgba(255,255,255,.72)",
    fontSize: "11px",
    lineHeight: 1.35,
  },

  turnGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  turnHeader: {
    alignSelf: "flex-start",
    padding: "4px 10px",
    borderRadius: "999px",
    background: "rgba(168,85,247,.12)",
    border: "1px solid rgba(168,85,247,.16)",
    color: "#a855f7",
    fontSize: "11px",
    fontWeight: 800,
  },

  turnEvents: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },

  logItem: {
    display: "grid",
    gridTemplateColumns: "8px 1fr",
    gap: "8px",
    alignItems: "start",
    fontSize: "12px",
    lineHeight: 1.35,
    color: "rgba(255,255,255,.92)",
    padding: "8px 9px",
    borderRadius: "10px",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.03)",
  },

  logDot: {
    width: "6px",
    height: "6px",
    borderRadius: "999px",
    background: "rgba(255,255,255,.5)",
    marginTop: "6px",
  },

  secondaryAction: {
    width: "100%",
    minHeight: "54px",
    border: "1px solid rgba(168,85,247,.22)",
    borderRadius: "16px",
    padding: "14px 14px",
    background:
      "linear-gradient(180deg, rgba(95,34,200,1), rgba(43,11,99,.98))",
    color: "white",
    fontWeight: 900,
    fontSize: "17px",
    letterSpacing: ".01em",
    cursor: "pointer",
    boxShadow:
      "0 12px 28px rgba(0,0,0,.30), inset 0 1px 0 rgba(255,255,255,.08)",
    transition:
      "transform 0.18s ease, opacity 0.18s ease, box-shadow 0.18s ease",
  },

  secondaryActionDisabled: {
    opacity: 0.48,
    cursor: "not-allowed",
    transform: "scale(0.98)",
    background:
      "linear-gradient(180deg, rgba(43,11,99,.86), rgba(43,11,99,.94))",
    boxShadow: "0 8px 18px rgba(0,0,0,.22)",
  },
};
