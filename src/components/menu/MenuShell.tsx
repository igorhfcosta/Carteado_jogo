import { useEffect, useRef, type ReactNode } from "react";
import type { LanguageCode } from "../../game/state/types";
import { translate } from "../../i18n";
import { publicAsset } from "../../utils/assets";
import "./menu.css";
import "./menuVisual.css";

export function MenuShell({ view, title, language, busy = false, onBack, children }: {view:string; title:string; language:LanguageCode; busy?:boolean; onBack?:()=>void; children:ReactNode}) {
  const heading=useRef<HTMLHeadingElement>(null);
  const menu=useRef<HTMLElement>(null);
  const panel=useRef<HTMLElement>(null);
  const previous=useRef('');
  const t=(key:string)=>translate(language,key);
  useEffect(()=>{
    const viewport=window.visualViewport;
    const resize=()=>menu.current?.style.setProperty('--entry-visible-height',`${viewport?.height??window.innerHeight}px`);
    resize();viewport?.addEventListener('resize',resize,{passive:true});
    return ()=>viewport?.removeEventListener('resize',resize);
  },[]);
  useEffect(()=>{
    const target=panel.current?.querySelector<HTMLElement>(`[data-menu-target="${previous.current}"]`);
    (target??heading.current)?.focus({preventScroll:true});
    panel.current?.scrollIntoView({block:'start'});
    previous.current=view;
  },[view]);
  const home=view==='main';
  return <main ref={menu} className={`entry-menu ${home?'entry-menu--home':''}`} onKeyDown={event=>{
    if(event.key==='Escape'&&onBack&&!busy){event.preventDefault();onBack();}
  }}>
    <div className="entry-atmosphere" aria-hidden="true"/>
    {home&&<div className="entry-card-scene" aria-hidden="true">
      <div className="entry-table-arc"/>
      {['number7','number12','reroll'].map((card,i)=><img className={`entry-art-card entry-art-card--${i}`} key={card} src={publicAsset(`cards/fronts/${card}.webp`)} alt=""/>)}
      <img className="entry-art-die entry-art-die--one" src={publicAsset('dice/d8.png')} alt=""/>
      <img className="entry-art-die entry-art-die--two" src={publicAsset('dice/d6.png')} alt=""/>
    </div>}
    <section ref={panel} className={`entry-window ${view==='how-to-play'?'entry-window--wide':''}`} aria-labelledby="entry-title" data-menu-view={view}>
      <header className="entry-brand">
        <img src={publicAsset('logo/logo.webp')} alt="Carteado da Probabilidade" width="200" height="175"/>
        {!home&&<span>Carteado <small>da Probabilidade</small></span>}
      </header>
      {onBack&&<button disabled={busy} className="entry-back" onClick={onBack}><span aria-hidden="true">←</span> {t(view==='lobby'?'menu.leave':'menu.back')}</button>}
      <div className="entry-page" key={view}>
        <h1 ref={heading} tabIndex={-1} id="entry-title">{title}</h1>
        {children}
      </div>
      {home&&<p className="entry-signature">{t('menu.tagline')}</p>}
    </section>
  </main>;
}
