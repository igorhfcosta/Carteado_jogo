import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameState, PlayerState } from '../../game/state/types';
import { translate } from '../../i18n';
import { resultModel } from './resultModel';
import './results.css';

const copy = {
  'pt-BR': {title:'Resultado da partida',win:'Você venceu!',place:'Você ficou em {n}º lugar!',complete:'Partida concluída',podium:'Classificação',yours:'Sua partida',undefined:'Posição não definida',others:'Demais jogadores',partial:'3º e 4º lugares não foram disputados.',missing:'Não há colocação confirmada para este resultado.',menu:'Menu principal',online:'Sair da sala e voltar ao menu',error:'Não foi possível sair da sala. Tente novamente.',busy:'Aguarde…'},
  en: {title:'Match results',win:'You won!',place:'You finished in place {n}!',complete:'Match complete',podium:'Standings',yours:'Your match',undefined:'Position not determined',others:'Other players',partial:'Third and fourth places were not contested.',missing:'No placement has been confirmed for this result.',menu:'Main menu',online:'Leave room and return to menu',error:'Could not leave the room. Please try again.',busy:'Please wait…'},
  es: {title:'Resultado de la partida',win:'¡Ganaste!',place:'¡Terminaste en el puesto {n}!',complete:'Partida terminada',podium:'Clasificación',yours:'Tu partida',undefined:'Posición no definida',others:'Demás jugadores',partial:'El tercer y cuarto puesto no se disputaron.',missing:'No hay posiciones confirmadas para este resultado.',menu:'Menú principal',online:'Salir de la sala y volver al menú',error:'No se pudo salir de la sala. Inténtalo de nuevo.',busy:'Espera…'},
};

function Avatar({player}:{player:PlayerState}) {
  return <span className="results-avatar">{player.avatarPath ? <img src={player.avatarPath} alt="" onError={e=>{e.currentTarget.style.display='none';}}/> : null}<span aria-hidden="true">{player.name.slice(0,1)}</span></span>;
}

export function EndGameExperience({state,localPlayerId,online=false,onReplay,onMenu,children}:{state:GameState;localPlayerId?:string;online?:boolean;onReplay?:()=>void;onMenu:()=>void|Promise<void>;children:ReactNode}) {
  const finished=state.status==='finished';
  return <><div inert={finished} aria-hidden={finished || undefined}>{children}</div>
    {finished && <ResultsSequence state={state} localPlayerId={localPlayerId} online={online} onReplay={onReplay} onMenu={onMenu}/>}</>;
}

function ResultsSequence({state,localPlayerId,online,onReplay,onMenu}:Omit<Parameters<typeof EndGameExperience>[0],'children'>) {
  const [stage,setStage]=useState<'reacting'|'revealing-overlay'|'showing-results'>('reacting');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const dialog=useRef<HTMLElement>(null);
  const model=resultModel(state,localPlayerId);
  const text=copy[state.language];
  const t=(key:string)=>translate(state.language,key);
  const initial=useRef({placements:state.placements,endReason:state.endReason,localPlayerId});
  useEffect(()=>{
    const winner=initial.current.placements?.find(p=>p.confirmed&&p.place===1&&!p.automatic);
    const fresh=winner?.finishedAt!==null&&winner?.finishedAt!==undefined&&Math.abs(Date.now()-winner.finishedAt)<2500;
    const sceneVisible=!!document.querySelector('.game3d-canvas canvas');
    const showCelebration=sceneVisible&&fresh&&winner?.playerId!==initial.current.localPlayerId&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reveal=window.setTimeout(()=>{
      setStage('revealing-overlay');
      window.dispatchEvent(new CustomEvent('carteado:winnerReveal',{detail:initial.current}));
    },showCelebration?3350:1100);
    const open=window.setTimeout(()=>{
      setStage('showing-results');
      window.dispatchEvent(new CustomEvent('carteado:resultsOpen',{detail:initial.current}));
    },showCelebration?3750:1500);
    return ()=>{clearTimeout(reveal);clearTimeout(open);};
  },[]);
  useEffect(()=>{
    if(stage!=='showing-results')return;
    const previous=document.activeElement as HTMLElement|null;
    dialog.current?.focus();
    return ()=>{if(previous?.isConnected)previous.focus();};
  },[stage]);
  const leave=async()=>{setBusy(true);setError('');try{await onMenu();}catch{setError(text.error);}finally{setBusy(false);}};
  return <div className={`results-layer results-${stage}`} data-results-stage={stage}>
    {stage==='showing-results' && <section className="results-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="results-title" aria-describedby="results-description" onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();}
      if(e.key==='Tab'){
        const buttons=Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]);
        const first=buttons[0],last=buttons.at(-1);
        if(!first){e.preventDefault();return;}
        if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
    }}>
      <header><p className="results-eyebrow">{text.title}</p><h1 id="results-title">{model.localPlace===1?text.win:model.localPlace?text.place.replace('{n}',String(model.localPlace)):text.complete}</h1>
        <p id="results-description">{state.endReason==='humanSecondPlaceEarlyEnd'?text.partial:model.ranked.length?text.podium:text.missing}</p></header>
      {model.podium.length>0 && <ol className={`results-podium results-count-${model.podium.length}`} aria-label={text.podium}>
        {model.podium.map(({player,place})=><li key={player.id} className={`results-place results-place-${place}`} data-rank={place}>
          <Avatar player={player}/><strong className="results-player-name">{player.name}</strong><div className="results-step"><span className="results-medal">{place}</span><span>{state.language==='en'?`Place ${place}`:`${place}º lugar`}</span></div>
        </li>)}
      </ol>}
      {model.ranked.filter(p=>p.place>3).map(({player,place})=><div className="results-extra" key={player.id} data-rank={place}><Avatar player={player}/><strong>{player.name}</strong><span>{state.language==='en'?`Place ${place}`:`${place}º lugar`}</span></div>)}
      {model.others.length>0 && <section className="results-unranked"><h2>{text.others}</h2>{model.others.map(player=><div className="results-extra" key={player.id}><Avatar player={player}/><strong>{player.name}</strong><span>{text.undefined}</span></div>)}</section>}
      {model.local && <section className="results-stats"><h2>{text.yours}</h2><dl>{(['cardsBought','cardsDiscarded','effectsUsed','turnsTaken'] as const).filter(key=>Number.isFinite(model.local!.stats[key])).map(key=><div key={key}><dt>{t(`result.${key}`)}</dt><dd>{model.local!.stats[key]}</dd></div>)}</dl></section>}
      {error && <p role="alert">{error}</p>}
      <footer>{!online&&onReplay&&<button className="results-primary" onClick={onReplay}>{t('result.playAgain')}</button>}<button className={online?'results-primary':''} disabled={busy} onClick={()=>void leave()}>{busy?text.busy:online?text.online:text.menu}</button></footer>
    </section>}
  </div>;
}
