import { useEffect, useId, useRef, useState } from 'react';
import type { LanguageCode, PlayerState } from '../../game/state/types';
import { sceneText } from '../../three/text';
import { translate } from '../../i18n';
import './hud.css';

export function TurnStatusBar({player,remaining,isLocalTurn,guidance,language,turnKey,tutorialMode=false}:{player:PlayerState;remaining:number;isLocalTurn:boolean;guidance:string;language:LanguageCode;turnKey:string;tutorialMode?:boolean}) {
  const [pinned,setPinned]=useState(false);
  const [hovered,setHovered]=useState(false);
  const [focused,setFocused]=useState(false);
  const [dismissed,setDismissed]=useState(false);
  const id=useId();
  const container=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!(pinned||hovered||focused)||dismissed)return;
    const dismiss=(event:PointerEvent)=>{
      if(event.target instanceof Node && !container.current?.contains(event.target)){
        setPinned(false);setFocused(false);setHovered(false);setDismissed(true);
      }
    };
    const escape=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setPinned(false);setHovered(false);setDismissed(true);}
    };
    document.addEventListener('pointerdown',dismiss);
    document.addEventListener('keydown',escape);
    return()=>{
      document.removeEventListener('pointerdown',dismiss);
      document.removeEventListener('keydown',escape);
    };
  },[pinned,hovered,focused,dismissed]);
  const seconds=Math.max(0,Math.min(60,remaining));
  const level=tutorialMode?'normal':seconds<=5?'critical':seconds<=15?'warning':'normal';
  const open=!dismissed&&(pinned||hovered||focused);
  const alert=language==='pt-BR'?'Tempo acabando':language==='es'?'Se acaba el tiempo':'Time running out';
  return <div ref={container} className={`turn-hud turn-hud-${level}`} data-time-level={level} onPointerEnter={event=>{if(event.pointerType==='mouse'){setHovered(true);setDismissed(false);}}} onPointerLeave={event=>{if(event.pointerType==='mouse')setHovered(false);}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setFocused(false);setPinned(false);}}} onKeyDown={e=>{if(e.key==='Escape'){setPinned(false);setHovered(false);setDismissed(true);}}}>
    <button type="button" className="turn-hud-trigger" aria-expanded={open} aria-controls={id} aria-describedby={open?id:undefined} onFocus={()=>{setFocused(true);setDismissed(false);}} onClick={()=>{
      if(pinned){setPinned(false);setDismissed(true);}else{setPinned(true);setDismissed(false);}
    }}>
      <span className="turn-hud-player" key={turnKey}>
        <span className="turn-hud-avatar">{player.avatarPath?<img src={player.avatarPath} alt=""/>:player.name.slice(0,1)}</span>
        <span className="turn-hud-name" title={player.name}>{player.name}</span>
      </span>
      <span className="turn-hud-label">{isLocalTurn?sceneText(language).turn:translate(language,'ui.currentTurn')}</span>
      {tutorialMode ? <span className="turn-hud-label">Modo Tutorial</span> : <span className="turn-hud-time">{Math.floor(seconds/60)}:{String(Math.floor(seconds%60)).padStart(2,'0')}</span>}
      <span className="turn-hud-info" aria-hidden="true">ⓘ</span>
      {!tutorialMode && <span className="turn-hud-track" role="progressbar" aria-label={translate(language,'ui.currentTurn')} aria-valuemin={0} aria-valuemax={60} aria-valuenow={seconds} aria-valuetext={`${seconds} s`}>
        <span key={turnKey} style={{transform:`scaleX(${seconds/60})`,transitionDuration:seconds===0?'0s':undefined}}/>
      </span>}
    </button>
    {level==='critical'&&<span className="turn-hud-alert" role="status">{alert}</span>}
    <div id={id} className={`turn-hud-tip${open?' is-open':''}`} aria-hidden={!open}>
      <strong>{translate(language,'ui.guidance')}</strong><p>{guidance}</p>
    </div>
  </div>;
}
