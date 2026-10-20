import { Component, type ReactNode } from "react";
import type { LanguageCode } from "../game/state/types";
import { sceneText } from "./text";
import {loadingText} from '../i18n/loading';

export class SceneErrorBoundary extends Component<{
  children: ReactNode; language: LanguageCode; onRetry: () => void; onCancel?:()=>void; onError?:(error:Error)=>void;
}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error("Carteado: falha na apresentação 3D", error);this.props.onError?.(error); }
  render() {
    const text = sceneText(this.props.language);
    const loading=loadingText(this.props.language);
    if (this.state.failed) return (
      <div className="scene-loading" role="alert">
        <p>{loading.failed}</p>
        <small>{text.compatibility}</small>
        <button type="button" onClick={this.props.onRetry}>{text.retry}</button>
        {this.props.onCancel&&<button type="button" onClick={this.props.onCancel}>{loading.cancel}</button>}
      </div>
    );
    return this.props.children;
  }
}
