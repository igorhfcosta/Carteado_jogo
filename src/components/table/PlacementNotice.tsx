import { useEffect, useRef, useState } from "react";
import type { GameState } from "../../game/state/types";
import { translate } from "../../i18n";

/** Presentation reads awarded placements; it never decides order or game over. */
export function PlacementNotice({state}:{state:GameState}) {
  const latest=state.placements?.filter(p=>p.confirmed&&!p.automatic).at(-1);
  const [mountedAt]=useState(()=>Date.now());
  const key=latest?`${latest.playerId}:${latest.finishedAt}`:'';
  const [expired,setExpired]=useState('');
  const emitted=useRef(new Set<string>());
  const endEmitted=useRef('');
  useEffect(()=>{
    if(!latest || !key)return;
    const timer=window.setTimeout(()=>setExpired(key),Math.max(0,(latest.finishedAt??0)+2600-Date.now()));
    return ()=>clearTimeout(timer);
  },[key,latest]);
  useEffect(()=>{
    for(const placement of state.placements??[]) {
      const eventKey=`${placement.playerId}:${placement.finishedAt}`;
      if(!placement.confirmed || !placement.finishedAt || placement.finishedAt<mountedAt-3000 || emitted.current.has(eventKey))continue;
      emitted.current.add(eventKey);
      window.dispatchEvent(new CustomEvent('carteado:placementAwarded',{detail:placement}));
      if(!placement.automatic)window.dispatchEvent(new CustomEvent('carteado:playerFinished',{detail:placement}));
    }
    if(state.status==='finished' && key && endEmitted.current!==key) {
      endEmitted.current=key;
      window.dispatchEvent(new CustomEvent('carteado:gameFinished',{detail:{placements:state.placements,endReason:state.endReason}}));
    }
  },[state.placements,state.status,state.endReason,key,mountedAt]);
  if(!latest || expired===key || (latest.finishedAt??0)<mountedAt-3000 || state.status==='idle')return null;
  const player=state.players.find(p=>p.id===latest.playerId);
  return <div className="game3d-notice" style={{top:'12%',zIndex:30}} role="status" aria-live="polite" data-placement={latest.place}>
    {translate(state.language,'log.placed',{player:player?.name??'',place:latest.place??''})}
  </div>;
}
