import {useEffect,useRef,useState} from 'react';

export function useDiscardHistory() {
  const [mode,setMode]=useState<'closed'|'hover'|'pinned'>('closed');
  const trigger=useRef<HTMLButtonElement>(null);
  const panel=useRef<HTMLDivElement>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const clear=()=>{clearTimeout(timer.current);};
  const close=()=>{clear();setMode('closed');};
  const enter=()=>{clear();setMode(previous=>previous==='pinned'?previous:'hover');};
  const leave=()=>{clear();timer.current=setTimeout(()=>setMode(previous=>previous==='hover'?'closed':previous),180);};
  const toggle=()=>{clear();setMode(previous=>previous==='pinned'?'closed':'pinned');};
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  useEffect(()=>{
    if(mode==='closed')return;
    const outside=(e:PointerEvent)=>{if(e.target instanceof Node && !trigger.current?.contains(e.target) && !panel.current?.contains(e.target))setMode('closed');};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMode('closed');trigger.current?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[mode]);
  return {mode,trigger,panel,enter,leave,toggle,close};
}

