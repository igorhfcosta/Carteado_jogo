import { useEffect, useState } from "react";
import type { GameState } from "../game/state/types";

/** Briefly retain the table for the last announcement, with gameplay already stopped. */
export function usePlacementFinalReady(state:GameState) {
  const timestamp=state.placements?.filter(p=>p.confirmed&&!p.automatic).at(-1)?.finishedAt;
  const key=state.status==='finished' && timestamp?`${timestamp}:${state.endReason}`:'';
  const [ready,setReady]=useState('');
  useEffect(()=>{
    if(!key)return;
    const timer=window.setTimeout(()=>setReady(key),Math.max(0,(timestamp??0)+2200-Date.now()));
    return ()=>clearTimeout(timer);
  },[key,timestamp]);
  return !key || ready===key;
}
