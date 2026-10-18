import { useSyncExternalStore } from 'react';

const key='carteado.graphics-quality';
const listeners=new Set<()=>void>();
let preference: boolean|undefined;
function snapshot() {
  if(preference===undefined){
    let saved:string|null=null;
    try{saved=localStorage.getItem(key);}catch{/* Preference remains usable without storage. */}
    preference=saved==='low'?true:saved==='standard'?false:window.matchMedia('(max-width: 900px)').matches;
  }
  return preference;
}
function subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export function setGraphicsQuality(low:boolean){
  preference=low;
  try{localStorage.setItem(key,low?'low':'standard');}catch{/* In-memory fallback. */}
  listeners.forEach(listener=>listener());
}
export function useGraphicsQuality(){return useSyncExternalStore(subscribe,snapshot,()=>false);}
