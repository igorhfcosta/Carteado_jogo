import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Quaternion, Vector3 } from "three";
import { botCardPath } from "../players/characterCardPath";
import { Card3D } from "./Card3D";
import { tableLayout } from "../utils/tableLayout";
import type { CardGesture } from '../rig/rigMotion';

export function CardMotion({ kind, source, target = "human", botEndpoint, botEndpointValid, gesture, duration = 0.6 }: { kind: "draw" | "discard"; source: "numericDeck" | "effectDeck" | "human" | "bot"; target?: "human" | "bot"; botEndpoint?: RefObject<Vector3>; botEndpointValid?: RefObject<boolean>; gesture?:RefObject<CardGesture|null>; duration?: number }) {
  const ref = useRef<Group>(null);
  const elapsed = useRef(0);
  const rotation=useRef(new Quaternion());
  const flatInverse=useRef(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2));
  const flat=useRef(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2));
  const point=useRef(new Vector3());
  useFrame(({clock}, delta) => {
    if (!ref.current) return;
    elapsed.current += Math.min(delta, 0.05);
    const t = Math.min(1, elapsed.current / duration);
    const ease = t * t * (3 - 2 * t);
    const lift = Math.sin(ease * Math.PI);
    const deck = source === "effectDeck" ? tableLayout.effectDeck : tableLayout.numericDeck;
    const event=gesture?.current;
    if(event?.ready&&!event.cancelled){
      const u=Math.max(0,Math.min(1,(clock.elapsedTime-event.started)/event.duration));
      const travel=(a:Vector3,b:Vector3,f:number,arc:number)=>{
        const e=f*f*(3-2*f);ref.current!.position.lerpVectors(a,b,e);ref.current!.position.y+=Math.sin(e*Math.PI)*arc;
      };
      let handWeight=1;
      let heldScale=event.handScale;
      if(kind==='draw'){
        if(u<.34){travel(point.current.set(deck[0],.3,deck[2]),event.hand,u/.34,.12);handWeight=u/.34;}
        else if(u<.78)ref.current.position.copy(event.hand);
        else {const f=(u-.78)/.22;travel(event.hand,event.fan,f,.025);heldScale+=(event.fanScale-heldScale)*f;}
      }else{
        if(u<.18){travel(event.fan,event.hand,u/.18,.025);heldScale=event.fanScale+(heldScale-event.fanScale)*u/.18;}
        else if(u<.64)ref.current.position.copy(event.hand);
        else{travel(event.hand,point.current.set(tableLayout.discard[0],.3,tableLayout.discard[2]),(u-.64)/.36,.12);handWeight=1-(u-.64)/.36;}
      }
      rotation.current.slerpQuaternions(flat.current,event.handRotation,handWeight);
      if(kind==='draw'&&u>=.78)rotation.current.slerpQuaternions(event.handRotation,event.fanRotation,(u-.78)/.22);
      if(kind==='discard'&&u<.18)rotation.current.slerpQuaternions(event.fanRotation,event.handRotation,u/.18);
      ref.current.quaternion.copy(rotation.current).multiply(flatInverse.current);
      ref.current.scale.setScalar((heldScale*handWeight+.78*(1-handWeight))/.78);
      ref.current.visible=u<1;
      return;
    }
    if (source === "bot" || target === "bot") {
      if (!botEndpointValid?.current || !botEndpoint) { ref.current.visible = false; return; }
      const hand = botEndpoint.current.toArray() as [number, number, number];
      const deckStart: [number, number, number] = [deck[0], 0.3, deck[2]];
      const end: [number, number, number] = [tableLayout.discard[0], 0.3, tableLayout.discard[2]];
      ref.current.position.set(...botCardPath(t, kind === "draw" ? deckStart : hand, kind === "draw" ? hand : end));
      const scale = kind === "draw" ? 0.78 + (0.31 - 0.78) * ease : 0.31 + (0.78 - 0.31) * ease;
      ref.current.scale.setScalar(scale / 0.78);
      ref.current.rotation.set(lift * 0.06, ease * 0.15, lift * 0.035);
      ref.current.visible = t < 1;
      return;
    }
    const start = kind === "draw" ? [deck[0], 0.3, deck[2]] : [0, 0.8, 3.2];
    const end = kind === "draw" ? [0, 1.1, 3.5] : tableLayout.discard;
    ref.current.position.set(
      start[0] + (end[0] - start[0]) * ease,
      start[1] + (end[1] - start[1]) * ease + lift * 0.38,
      start[2] + (end[2] - start[2]) * ease,
    );
    ref.current.rotation.set(lift * 0.08, ease * 0.15, lift * -0.04);
    ref.current.visible = t < 1;
  });
  return <group ref={ref} name="card-motion" visible={false}><Card3D faceDown scale={0.78} /></group>;
}
