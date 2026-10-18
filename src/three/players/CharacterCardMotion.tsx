import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { Vector3, type Object3D } from "three";
import type { GameState } from "../../game/state/types";
import type { GameTableProps } from "../../components/table/GameTable";
import { CardMotion } from "../cards/CardMotion";
import { getRigMotion, type CardGesture } from '../rig/rigMotion';

/** Resolve the visual recipient from committed card changes, including the opening
 * deal and an action that advances the turn. No game actions are dispatched. */
export function CharacterCardMotion({ state, animation }: {
  state: GameState; animation: GameTableProps["game"]["derived"]["drawAnimation"];
}) {
  const scene = useThree(s => s.scene);
  const clock = useThree(s => s.clock);
  const gesture=useRef<CardGesture|null>(null);
  const hidden=useRef<Object3D[]>([]);
  useLayoutEffect(()=>()=>{hidden.current.forEach(o=>{o.visible=true;});if(gesture.current)gesture.current.cancelled=true;},[]);
  const previous = useRef(state.players);
  const eventId = useRef<string | null>(null);
  const endpoint = useRef(new Vector3());
  const valid = useRef(false);
  useLayoutEffect(() => {
    if(!animation){hidden.current.forEach(o=>{o.visible=true;});hidden.current=[];}
    if (animation && animation.id !== eventId.current) {
      hidden.current.forEach(o=>{o.visible=true;});hidden.current=[];
      eventId.current = animation.id;
      const kind = animation.kind;
      const explicitActor = animation.kind !== 'effectReveal' ? animation.actorId : undefined;
      const owner = state.players.find(player=>player.id===explicitActor) ?? state.players.find(player => {
        if (player.id === state.players[0]?.id) return false;
        const old = previous.current.find(p => p.id === player.id);
        return old && (kind === "draw"
          ? player.hand.length > old.hand.length || player.stats.cardsBought > old.stats.cardsBought
          : player.stats.cardsDiscarded > old.stats.cardsDiscarded);
      }) ?? state.players[state.currentPlayerIndex];
      const avatar = scene.getObjectByName(`avatar-${owner?.id}`);
      const anchor = avatar?.getObjectByName("CardFanAnchor");
      valid.current = !!anchor;
      if (anchor) {
        // The outer edge of the fan, away from the chest. Freeze it for this event.
        anchor.updateWorldMatrix(true, false);
        endpoint.current.set(0, 0, 0.055).applyMatrix4(anchor.matrixWorld);
      }
      if(gesture.current)gesture.current.cancelled=true;
      gesture.current=null;
      const isBot=animation.kind==='draw'?animation.to==='bot':animation.from==='bot';
      if(owner&&isBot&&state.phase!=='dealing'&&animation.kind!=='effectReveal'){
        gesture.current=getRigMotion(scene,owner.id)?.start(animation.id,animation.kind,animation.from,clock.elapsedTime,.6)??null;
        if(gesture.current&&animation.kind==='draw'){
          const old=previous.current.find(p=>p.id===owner.id);
          const added=old?Math.max(0,Math.min(7,owner.hand.length)-Math.min(7,old.hand.length)):0;
          const cards=anchor?.getObjectByName('opponent-card-backs')?.children??[];
          // Reserve only newly visible backs until the single travelling card arrives.
          hidden.current=cards.slice(0,added);hidden.current.forEach(o=>{o.visible=false;});
          gesture.current.reveal=()=>{hidden.current.forEach(o=>{o.visible=true;});hidden.current=[];};
        }
      }
    }
    previous.current = state.players;
  }, [state.players, state.currentPlayerIndex, state.phase, animation, scene,clock]);
  if (!animation || animation.kind === "effectReveal") return null;
  return <CardMotion key={animation.id} kind={animation.kind} source={animation.from}
    target={animation.kind === "draw" ? animation.to : undefined} botEndpoint={endpoint} botEndpointValid={valid}
    gesture={gesture} duration={state.phase === "dealing" ? 0.17 : 0.6} />;
}
