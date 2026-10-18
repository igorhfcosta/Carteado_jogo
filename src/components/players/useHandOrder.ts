import {useLayoutEffect, useRef, useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import type {CardModel} from '../../game/state/types';
import {moveHandCard, reconcileHandOrder} from './handOrder';

type Grab = {id:string;pointer:number;x:number;y:number;active:boolean;centers:number[];startIndex:number;order:string[];scroll:number};
export function useHandOrder(cards:CardModel[]) {
  const [order,setOrder]=useState<string[]>(()=>cards.map(c=>c.id));
  const ids=cards.map(c=>c.id);
  const reconciled=reconcileHandOrder(order,ids);
  if(reconciled.length!==order.length || reconciled.some((id,i)=>id!==order[i]))setOrder(reconciled);
  const byId=new Map(cards.map(c=>[c.id,c]));
  const orderedCards=reconciled.map(id=>byId.get(id)!);
  const container=useRef<HTMLDivElement>(null);
  const grab=useRef<Grab|null>(null);
  const suppressClick=useRef(false);
  const positions=useRef(new Map<string,number>());
  const animations=useRef(new Map<string,Animation>());
  const [drag,setDrag]=useState<{id:string;x:number;y:number}|null>(null);

  useLayoutEffect(()=>{
    const next=new Map<string,number>();
    container.current?.querySelectorAll<HTMLButtonElement>('[data-card-id]').forEach(node=>{
      const id=node.dataset.cardId!;
      const left=node.offsetLeft;
      const old=positions.current.get(id);
      next.set(id,left);
      if(old!==undefined && old!==left && id!==grab.current?.id && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        animations.current.get(id)?.cancel();
        const animation=node.animate([{translate:`${old-left}px 0`},{translate:'0 0'}],{duration:180,easing:'ease-out'});
        animations.current.set(id,animation);
        animation.onfinish=()=>{if(animations.current.get(id)===animation)animations.current.delete(id);};
      }
    });
    positions.current=next;
    animations.current.forEach((animation,id)=>{if(!next.has(id)){animation.cancel();animations.current.delete(id);}});
  });
  useLayoutEffect(()=>()=>{animations.current.forEach(a=>a.cancel());},[]);

  function start(event:ReactPointerEvent<HTMLButtonElement>,id:string) {
    if(!event.isPrimary || event.button!==0 || grab.current)return;
    suppressClick.current=false;
    const nodes=Array.from(container.current!.querySelectorAll<HTMLButtonElement>('[data-card-id]'));
    grab.current={id,pointer:event.pointerId,x:event.clientX,y:event.clientY,active:false,
      centers:nodes.map(n=>{const r=n.getBoundingClientRect();return r.x+r.width/2;}),
      startIndex:reconciled.indexOf(id),order:reconciled,scroll:container.current!.scrollLeft};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event:ReactPointerEvent<HTMLElement>) {
    const current=grab.current;
    if(!current || current.pointer!==event.pointerId)return;
    const dx=event.clientX-current.x,dy=event.clientY-current.y;
    if(!current.active && Math.hypot(dx,dy)<8)return;
    if(!current.active)container.current?.setPointerCapture(event.pointerId);
    current.active=true;
    suppressClick.current=true;
    event.preventDefault();
    const row=container.current!;
    if(row.scrollWidth>row.clientWidth){
      const bounds=row.getBoundingClientRect();
      if(event.clientX<bounds.left+28)row.scrollLeft-=12;
      else if(event.clientX>bounds.right-28)row.scrollLeft+=12;
    }
    const scrolled=row.scrollLeft-current.scroll;
    // Slots stay fixed while keyed cards move between them.
    let target=0;
    current.centers.forEach((x,i)=>{if(Math.abs(event.clientX-(x-scrolled))<Math.abs(event.clientX-(current.centers[target]-scrolled)))target=i;});
    setOrder(previous=>moveHandCard(reconcileHandOrder(previous,ids),current.id,Math.min(target,ids.length-1)));
    setDrag({id:current.id,x:dx+current.centers[current.startIndex]-current.centers[target]+scrolled,y:dy});
  }
  function finish(event:ReactPointerEvent<HTMLElement>,cancel=false) {
    const current=grab.current;
    if(!current || current.pointer!==event.pointerId)return;
    grab.current=null;
    if(cancel && current.active)setOrder(reconcileHandOrder(current.order,ids));
    setDrag(null);
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function keyboardMove(id:string,direction:number) {
    setOrder(previous=>moveHandCard(previous,id,previous.indexOf(id)+direction));
  }
  return {orderedCards,container,drag,suppressClick,start,move,finish,keyboardMove};
}
