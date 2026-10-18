import { useEffect, useRef, type ReactNode } from "react";
import { publicAsset } from "../../utils/assets";
import "./menu.css";
import "./menuVisual.css";

export function MenuShell({ view, title, onBack, children }: {view:string; title:string; onBack?:()=>void; children:ReactNode}) {
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[view]);
  return <main className="entry-menu" onKeyDown={event=>{
    if(event.key==="Escape" && onBack) {event.preventDefault(); onBack();}
  }}>
    {import.meta.env.VITE_MENU_BACKGROUND ? <div className="entry-library entry-library--image" aria-hidden="true" style={{backgroundImage:`url("${publicAsset(import.meta.env.VITE_MENU_BACKGROUND)}")`}}/> : <div className="entry-library" aria-hidden="true"><i/><i/><i/></div>}
    <section className={`entry-window ${view==="how-to-play"?"entry-window--wide":""}`} aria-labelledby="entry-title" data-menu-view={view}>
      {onBack && <button className="entry-back" onClick={onBack}>← Voltar</button>}
      <header className="entry-brand"><img src={publicAsset("logo/logo.png")} alt="Carteado da Probabilidade"/><span>CARTEADO <small>DA PROBABILIDADE</small></span><p className="entry-brand-motto">Estratégia <b>•</b> Cálculo <b>•</b> Probabilidade</p></header>
      <div className="entry-page" key={view}>
        <h1 ref={heading} tabIndex={-1} id="entry-title">{title}</h1>
        {children}
      </div>
    </section>
  </main>;
}
