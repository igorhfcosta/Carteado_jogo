import type { LanguageCode } from "../../game/state/types";
import { translate } from "../../i18n";
import { createPortal } from "react-dom";

export function RotateDeviceOverlay({ language }: { language: LanguageCode }) {
  return createPortal(<section className="rotate-device-overlay" role="dialog" aria-modal="true" aria-labelledby="rotate-device-title" aria-describedby="rotate-device-description">
    <div className="rotate-device-card">
      <div className="rotate-device-icon" aria-hidden="true">
        <span />
        <svg viewBox="0 0 64 64"><path d="M12 26A22 22 0 0 1 47 12"/><path d="m43 5 7 7-8 6"/></svg>
      </div>
      <h1 id="rotate-device-title">{translate(language, "ui.rotatePhoneTitle")}</h1>
      <p id="rotate-device-description">{translate(language, "ui.rotatePhoneDescription")}</p>
    </div>
  </section>, document.body);
}
