import type { GameState, LanguageCode } from '../../game/state/types';

export const preferencesKey='carteado.preferences';
type Preferences={language?:LanguageCode;volume?:number};
type Listener=(source?:symbol)=>void;
type StorageAccess=Pick<Storage,'getItem'|'setItem'>;
export function createUserPreferences(storage:StorageAccess) {
  let cached:Preferences|undefined;
  const listeners=new Set<Listener>();
  function read():Preferences {
    if(cached)return cached;
    let value:Record<string,unknown>={};
    try{const parsed=JSON.parse(storage.getItem(preferencesKey)??'{}');if(parsed&&typeof parsed==='object')value=parsed;}catch{/* Keep preferences usable without storage. */}
    cached={};
    if(typeof value.language==='string'&&['pt-BR','en','es'].includes(value.language))cached.language=value.language as LanguageCode;
    if(typeof value.volume==='number'&&Number.isFinite(value.volume))cached.volume=Math.max(0,Math.min(1,value.volume));
    return cached;
  }
  return {
    read,
    write(change:Preferences,source?:symbol){
      cached={...read(),...change};
      try{storage.setItem(preferencesKey,JSON.stringify(cached));}catch{/* In-memory fallback. */}
      listeners.forEach(listener=>listener(source));
    },
    refresh(){cached=undefined;listeners.forEach(listener=>listener());},
    subscribe(listener:Listener){listeners.add(listener);return()=>{listeners.delete(listener);};},
  };
}
export const userPreferences=createUserPreferences({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
export function restoreUserPreferences(state:GameState):GameState {
  const saved=userPreferences.read();
  return {...state,...(saved.language?{language:saved.language}:{}),sound:{...state.sound,...(saved.volume!==undefined?{musicVolume:saved.volume,effectsVolume:saved.volume}:{})}};
}
export function subscribeUserPreferences(listener:Listener) {
  const unsubscribe=userPreferences.subscribe(listener);
  const storageChanged=(event:StorageEvent)=>{if(event.key===preferencesKey||event.key===null)userPreferences.refresh();};
  window.addEventListener('storage',storageChanged);
  return ()=>{unsubscribe();window.removeEventListener('storage',storageChanged);};
}
