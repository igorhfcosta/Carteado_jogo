import { Component, type ReactNode } from "react";
import type { LanguageCode } from "../game/state/types";
import { sceneText } from "./text";

export class SceneErrorBoundary extends Component<{
  children: ReactNode; language: LanguageCode; onRetry: () => void;
}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error("Carteado: falha na apresentação 3D", error); }
  render() {
    const text = sceneText(this.props.language);
    if (this.state.failed) return (
      <div className="scene-loading" role="alert">
        <p>{text.unavailable}</p>
        <small>{text.compatibility}</small>
        <button type="button" onClick={this.props.onRetry}>{text.retry}</button>
      </div>
    );
    return this.props.children;
  }
}
