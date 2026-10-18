import { Html, Line } from "@react-three/drei";
import type { CardModel } from "../../game/state/types";
import type { ScenePosition } from "../utils/playerPositions";
import { Card3D } from "./Card3D";
import type {LanguageCode} from '../../game/state/types';
import {DiscardHistory} from '../../components/table/DiscardHistory';
import {useDiscardHistory} from '../../components/table/useDiscardHistory';
import {getDeckLabelPosition} from './deckLabelLayout';
import {useThree} from '@react-three/fiber';

export interface DiscardPile3DProps {
  cards: CardModel[];
  label: string;
  language: LanguageCode;
  position?: ScenePosition;
  highlighted?: boolean;
}

const boundary: ScenePosition[] = [
  [-0.45, 0.015, -0.63], [0.45, 0.015, -0.63], [0.45, 0.015, 0.63],
  [-0.45, 0.015, 0.63], [-0.45, 0.015, -0.63],
];

export function DiscardPile3D({ cards, label, language, position = [2, 0, 0], highlighted = false }: DiscardPile3DProps) {
  const history=useDiscardHistory();
  const size=useThree(state=>state.size);
  const labelPosition=getDeckLabelPosition('discard',size.width,size.height);
  return (
    <group position={position} name="discard-pile"
      onPointerOver={event=>{if(event.nativeEvent.pointerType==='mouse')history.enter();}}
      onPointerOut={history.leave} onClick={event=>{event.stopPropagation();history.toggle();}}>
      <mesh position={[0,0.016,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[0.9,1.26]}/><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false}/>
      </mesh>
      <Line points={boundary} color={highlighted ? "#bc99d4" : "#665277"} lineWidth={highlighted ? 1.4 : 0.8}
        dashed dashSize={0.095} gapSize={0.065} />
      {cards.slice(0, 3).reverse().map((card, index) => (
        <Card3D key={card.id} card={card} position={[0, 0.03 + index * 0.026, 0]}
          rotation={[-Math.PI / 2, 0, (index - 1) * 0.055]} scale={0.91} />
      ))}
      <Html center position={labelPosition} zIndexRange={[6, 0]}>
        <DiscardHistory cards={cards} language={language} label={label} history={history}/>
      </Html>
    </group>
  );
}
