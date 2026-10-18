import {useId, useLayoutEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import type {CardModel,LanguageCode} from '../../game/state/types';
import {translate} from '../../i18n';
import {getCardFrontImage,getCardTitle} from '../players/cardPresentation';
import './discardHistory.css';
import type {useDiscardHistory} from './useDiscardHistory';

export function DiscardHistory({cards,language,label,history}:{cards:CardModel[];language:LanguageCode;label:string;history:ReturnType<typeof useDiscardHistory>}) {
  const {mode,trigger:triggerRef,panel:panelRef,enter,leave,toggle,close}=history;
  const id=useId();
  const [position,setPosition]=useState({left:8,top:8});
  const open=mode!=='closed';
  useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{
      const anchor=triggerRef.current?.getBoundingClientRect();
      const popup=panelRef.current?.getBoundingClientRect();
      if(!anchor||!popup)return;
      // The surface immediately below the pile avoids opponent faces above it.
      let left=Math.max(8,Math.min(innerWidth-popup.width-8,anchor.x+anchor.width/2-popup.width/2));
      const preferred=anchor.bottom+12;
      const hand=document.querySelector('.game3d-hand-zone')?.getBoundingClientRect();
      const bottom=Math.min(innerHeight-64,hand && hand.top>preferred?hand.top-8:innerHeight-64);
      let top=preferred+popup.height<=bottom?preferred:Math.max(8,anchor.top-popup.height-12);
      if(innerWidth<=600){
        const turn=document.querySelector('.turn-hud')?.getBoundingClientRect();
        const log=document.querySelector('.game3d-right .hud-log-heading')?.getBoundingClientRect();
        // Portrait has usable wall space above the seated opponents.
        top=Math.max((turn?.bottom??110)+12,(log?.bottom??110)+12);
        if(hand && top+popup.height>hand.top)top=Math.max((turn?.bottom??0)+8,hand.top-popup.height-8);
        if(document.querySelector('[data-log-mode]:not([data-log-mode="closed"])'))left=8;
      }
      setPosition({left,top:Math.max(8,Math.min(innerHeight-popup.height-8,top))});
    };
    place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
  },[open,cards.length,language,triggerRef,panelRef]);
  const recent=cards.slice(0,3);
  const t=(key:string)=>translate(language,key);
  return <>
    <button ref={triggerRef} type="button" className="scene-zone-label scene-deck-label discard-preview-trigger" data-deck-kind="discard" aria-label={t('ui.discardHistory')} aria-expanded={open} aria-controls={id}
      onPointerEnter={e=>{if(e.pointerType==='mouse')enter();}} onPointerLeave={leave}
      onClick={e=>{e.stopPropagation();toggle();}}>
      {label} <b>{cards.length}</b>
    </button>
    {open && createPortal(<div ref={panelRef} id={id} className="discard-preview" role="dialog" aria-modal="false" aria-label={t('ui.discardHistory')} style={position}
      onClick={event=>event.stopPropagation()} onPointerEnter={enter} onPointerLeave={leave}>
      <div className="discard-preview-heading"><strong>{t('ui.discardHistory')}</strong><button type="button" aria-label={t('ui.close')} onClick={()=>{close();triggerRef.current?.focus();}}>×</button></div>
      {recent.length===0?<p>{t('ui.noDiscardHistory')}</p>:<ol>{recent.map(card=><li key={card.id}><img src={getCardFrontImage(card)} alt={getCardTitle(card,language)} title={getCardTitle(card,language)} draggable={false}/></li>)}</ol>}
    </div>,document.body)}
  </>;
}
