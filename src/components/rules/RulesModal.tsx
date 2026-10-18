import type { CSSProperties } from "react";
import type { LanguageCode } from "../../game/state/types";
import { translate } from "../../i18n";

interface RulesModalProps {
  language: LanguageCode;
  onClose: () => void;
}

const ruleKeys = ["objective", "start", "turn", "dice", "discard", "effects", "end"];
const effectKeys = [
  "drawEffect",
  "drawNumber",
  "reroll",
  "blockOpponent",
  "loseTurn",
];

export function RulesModal({ language, onClose }: RulesModalProps) {
  const t = (key: string) => translate(language, key);

  return (
    <div style={styles.rulesOverlay} onClick={onClose}>
      <style>{rulesResponsiveStyles}</style>
      <div
        className="rules-modal"
        style={styles.rulesModal}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="rules-modal-header" style={styles.rulesModalHeader}>
          <div>
            <span style={styles.rulesEyebrow}>{t("rules.guide")}</span>
            <h2 style={styles.rulesModalTitle}>{t("ui.howToPlay")}</h2>
          </div>
          <button type="button" style={styles.rulesClose} onClick={onClose}>
            {t("ui.close")}
          </button>
        </div>

        <div className="rules-steps" style={styles.rulesSteps}>
          {ruleKeys.map((ruleKey, index) => (
            <div key={ruleKey} style={styles.rulesStep}>
              <span style={styles.rulesStepNumber}>{index + 1}</span>
              <div>
                <h3 style={styles.rulesStepTitle}>
                  {t(`rules.${ruleKey}.title`)}
                </h3>
                <p style={styles.rulesStepText}>
                  {t(`rules.${ruleKey}.text`)}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="effect-rules-grid" style={styles.effectRulesGrid}>
          {effectKeys.map((effectKey) => (
            <div key={effectKey} style={styles.effectRuleCard}>
              <strong style={styles.effectRuleTitle}>
                {t(`rules.effects.${effectKey}.title`)}
              </strong>
              <span style={styles.effectRuleText}>
                {t(`rules.effects.${effectKey}.text`)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const rulesResponsiveStyles = `
  @media (max-width: 720px) {
    .rules-modal {
      width: 100% !important;
      max-height: calc(100dvh - 28px) !important;
      border-radius: 18px !important;
      padding: 14px !important;
    }

    .rules-modal-header {
      align-items: center !important;
      margin-bottom: 12px !important;
    }

    .rules-modal-header h2 {
      font-size: 24px !important;
    }

    .rules-modal-header button {
      height: 34px !important;
      padding: 0 10px !important;
      font-size: 12px !important;
    }

    .rules-steps {
      grid-template-columns: 1fr !important;
      gap: 8px !important;
    }

    .effect-rules-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 8px !important;
    }
  }

  @media (max-width: 380px) {
    .effect-rules-grid {
      grid-template-columns: 1fr !important;
    }
  }
`;

const styles: Record<string, CSSProperties> = {
  rulesOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 120,
    display: "grid",
    placeItems: "center",
    padding: "20px",
    background: "rgba(18,0,47,.58)",
    backdropFilter: "blur(7px)",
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
};
