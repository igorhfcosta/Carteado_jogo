import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SettingsDialogContext } from './SettingsDialogContext';
import './settings.css';

interface GameSettingsModalProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}
export function GameSettingsModal({title,closeLabel,onClose,children}:GameSettingsModalProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const titleId=useId();
  useEffect(()=>{
    const element=dialog.current!;
    const previousFocus=document.activeElement;
    const viewport=window.visualViewport;
    const resize=()=>element.style.setProperty('--settings-visible-height',`${viewport?.height??window.innerHeight}px`);
    resize();viewport?.addEventListener('resize',resize,{passive:true});
    element.showModal();
    element.querySelector<HTMLButtonElement>('.settings-close')?.focus();
    return ()=>{
      viewport?.removeEventListener('resize',resize);
      element.close();
      if(previousFocus instanceof HTMLElement&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
    };
  },[]);
  return createPortal(<dialog ref={dialog} className="hud-settings-dialog" aria-labelledby={titleId} aria-modal="true"
    onCancel={event=>{event.preventDefault();onClose();}}
    onPointerDown={event=>event.stopPropagation()} onPointerMove={event=>event.stopPropagation()}
    onKeyDown={event=>{
      event.stopPropagation();
      if(event.key!=='Tab')return;
      const controls=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]')).filter(element=>element.getClientRects().length>0);
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }}>
    <header className="settings-dialog-header">
      <h2 id={titleId}>{title}</h2>
      <button className="settings-close" type="button" aria-label={closeLabel} onClick={onClose}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
      </button>
    </header>
    <div className="settings-dialog-body"><SettingsDialogContext.Provider value={onClose}>{children}</SettingsDialogContext.Provider></div>
  </dialog>,document.body);
}
