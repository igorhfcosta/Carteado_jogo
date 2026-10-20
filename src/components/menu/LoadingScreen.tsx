import { useEffect, useState } from "react";
import { publicAsset } from "../../utils/assets";
import type {LanguageCode} from '../../game/state/types';
import {loadingText} from '../../i18n/loading';
import "./menu.css";
import "./loading.css";

const faces = [[5], [1,9], [1,5,9], [1,3,7,9], [1,3,5,7,9], [1,3,4,6,7,9]];

export function LoadingScreen({step,revealing=false,error,onRetry,onCancel,language='pt-BR'}:{step:number;revealing?:boolean;error?:string;onRetry?:()=>void;onCancel?:()=>void;language?:LanguageCode}) {
  const text=loadingText(language),{phases,tips}=text;
  const [tip, setTip] = useState(0);
  const completed = Math.min(4, Math.max(0, step));
  const status = completed === 4 ? text.ready : `${phases[completed]}…`;
  useEffect(() => {
    if (error || revealing) return;
    const timer = window.setInterval(() => setTip(value => (value + 1) % tips.length), 6000);
    return () => window.clearInterval(timer);
  }, [error, revealing,tips.length]);

  return <div className={`entry-loading ${revealing?'is-revealing':''} ${error?'has-error':''}`} data-loading-step={completed}>
    <div className="loading-library" aria-hidden="true"><i/><i/><i/></div>
    <div className="loading-table" aria-hidden="true"><i/><i/></div>
    <section className="loading-content" aria-labelledby="loading-title">
      <div className="loading-brand"><img src={publicAsset('logo/logo.webp')} alt=""/><span>CARTEADO <small>DA PROBABILIDADE</small></span></div>
      <span className="loading-eyebrow">{text.eyebrow}</span>
      <h1 id="loading-title">{text.title}</h1>
      <p className="loading-phase" role="status" aria-atomic="true"><span key={error || status}>{error ? text.interrupted : status}</span></p>
      <div className="loading-dice-scene" aria-hidden="true">
        <div className="loading-dice-shadow"/>
        <div className="loading-dice-bounce"><div className="loading-dice">
          {faces.map((pips, face) => <div className={`loading-dice-face loading-dice-face--${face}`} key={face}>
            {Array.from({length:9}, (_, index) => <i className={pips.includes(index+1)?'has-pip':''} key={index}/>)}</div>)}
        </div></div>
      </div>
      <div className="loading-progress-heading"><span>{text.progress}</span><span>{text.steps.replace('{count}',String(completed))}</span></div>
      <div className="loading-progress" role="progressbar" aria-label={text.progressLabel} aria-valuemin={0} aria-valuemax={4} aria-valuenow={completed} aria-valuetext={`${text.progressText.replace('{count}',String(completed))} ${error ? text.interrupted : status}`}>
        <div className="loading-progress-fill" style={{transform:`scaleX(${completed / 4})`}}/>
      </div>
      <ol className="loading-phases" aria-label={text.phasesLabel}>
        {phases.map((phase, index) => <li key={phase} className={index < completed?'is-complete':index === completed?'is-current':''} aria-current={index === completed?'step':undefined}>
          <span className="loading-phase-marker" aria-hidden="true">{index < completed?'✓':index+1}</span>
          <span>{phase}<small>{index < completed?text.complete:index === completed?(error?text.stopped:text.running):text.next}</small></span>
        </li>)}
      </ol>
      {error ? <div className="loading-error"><p role="alert">{text.failed}</p>{onRetry && <button onClick={onRetry}>{text.retry}</button>}</div> :
        <aside className="loading-tip" aria-label={text.tip}><span className="loading-tip-label">{text.tipLabel} <span>{tip+1} / {tips.length}</span></span><p key={tip}>{tips[tip]}</p></aside>}
      {onCancel && <button className="loading-cancel" onClick={onCancel}>{text.cancel}</button>}
    </section>
  </div>;
}
