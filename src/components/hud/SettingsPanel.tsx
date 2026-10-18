import { useContext, useEffect, useId, useRef, useState } from 'react';
import type { LanguageCode } from '../../game/state/types';
import { GraphicsSettings } from './GraphicsSettings';
import { SettingsDialogContext } from './SettingsDialogContext';
import './settings.css';

interface SettingsPanelProps {
  inMatch?: boolean;
  canManageMatch: boolean;
  isFullscreenMode: boolean;
  language: LanguageCode;
  soundVolume: number;
  onChangeLanguage: (language: LanguageCode) => void;
  onChangeSoundVolume: (volume: number) => void;
  onToggleFullscreen?: () => void | Promise<boolean>;
  onRequestRestart?: () => void;
  onRequestExit?: () => void;
  onRequestLeaveOnline?: () => void;
  t: (key: string, params?: Record<string, string | number | undefined>) => string;
}

export function SettingsPanel({canManageMatch,isFullscreenMode,language,soundVolume,onChangeLanguage,onChangeSoundVolume,onToggleFullscreen,onRequestRestart,onRequestExit,onRequestLeaveOnline,t}: SettingsPanelProps) {
  const close = useContext(SettingsDialogContext);
  const id = useId();
  const [busy,setBusy] = useState(false);
  const [failure,setFailure] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current=true;return () => {mounted.current=false;}; },[]);
  const supported = Boolean(onToggleFullscreen && typeof document.documentElement.requestFullscreen==='function' && document.fullscreenEnabled !== false);
  async function toggleFullscreen() {
    if (locked.current || !supported) return;
    locked.current=true;setBusy(true);setFailure(false);
    try {
      const before=Boolean(document.fullscreenElement);
      const result=await onToggleFullscreen?.();
      if (!mounted.current) return;
      if (result!==false && Boolean(document.fullscreenElement)!==before) close?.();
      else setFailure(true);
    } catch (error) {
      console.error('Fullscreen request failed',error);
      if (mounted.current) setFailure(true);
    } finally {
      locked.current=false;
      if (mounted.current) setBusy(false);
    }
  }
  return <div className="settings-panel">
    <div className="settings-grid">
      <section className="settings-group" aria-labelledby={`${id}-language`}>
        <h3 id={`${id}-language`}>{t('ui.language')}</h3>
        <div className="settings-languages" role="group" aria-labelledby={`${id}-language`}>
          {(['pt-BR','en','es'] as const).map((value,index) => <button type="button" key={value} lang={value} aria-pressed={language===value} onClick={()=>onChangeLanguage(value)}>{t(['ui.portuguese','ui.english','ui.spanish'][index])}</button>)}
        </div>
      </section>
      <section className="settings-group" aria-labelledby={`${id}-graphics`}>
        <GraphicsSettings language={language} id={`${id}-graphics`}/>
      </section>
      <section className="settings-group" aria-labelledby={`${id}-audio`}>
        <div className="settings-label-row"><h3 id={`${id}-audio`}><label htmlFor={`${id}-volume`}>{t('ui.sound')}</label></h3><output htmlFor={`${id}-volume`}>{Math.round(soundVolume*100)}%</output></div>
        <input id={`${id}-volume`} className="settings-volume" type="range" min={0} max={100} step={1} value={Math.round(soundVolume*100)} aria-valuetext={`${Math.round(soundVolume*100)}%`} onChange={event=>onChangeSoundVolume(Number(event.target.value)/100)}/>
      </section>
      <section className="settings-group" aria-labelledby={`${id}-display`}>
        <h3 id={`${id}-display`}>{t('settings.display')}</h3>
        <button className="settings-fullscreen" type="button" disabled={!supported || busy} aria-busy={busy} onClick={()=>void toggleFullscreen()}>{t(busy?'settings.requestingFullscreen':isFullscreenMode?'ui.exitFullscreen':'ui.enterFullscreen')}</button>
        {!supported && <p className="settings-note">{t('settings.fullscreenUnsupported')}</p>}
        {failure && <p className="settings-error" role="alert">{t('settings.fullscreenFailed')}</p>}
      </section>
    </div>
    {((canManageMatch&&(onRequestRestart||onRequestExit))||onRequestLeaveOnline) && <section className="settings-match" aria-labelledby={`${id}-match`}>
      <h3 id={`${id}-match`}>{t('settings.matchActions')}</h3>
      <div className="settings-match-actions">
        {canManageMatch&&onRequestRestart&&<button type="button" onClick={onRequestRestart}>{t('ui.restartGame')}</button>}
        {canManageMatch&&onRequestExit&&<button type="button" className="settings-danger" onClick={onRequestExit}>{t('ui.exitGame')}</button>}
        {onRequestLeaveOnline&&<button type="button" className="settings-danger" onClick={onRequestLeaveOnline}>{t('online.leaveMatch')}</button>}
      </div>
    </section>}
  </div>;
}
