import { useTexture } from "@react-three/drei";
import { Suspense } from 'react';
import type { ThreeEvent } from "@react-three/fiber";
import { SRGBColorSpace } from "three";
import type { CardModel } from "../../game/state/types";
import { publicAsset } from "../../utils/assets";
import type { ScenePosition } from "../utils/playerPositions";

import { CARD_BACK_TEXTURE } from './cardTextures';

function getCardTexture(card?: CardModel): string {
  if (!card) return CARD_BACK_TEXTURE;
  if (card.kind === "number") return publicAsset(`cards/fronts/number${card.value}.webp`);
  if (card.kind === "joker") return publicAsset("cards/fronts/joker.webp");
  if (card.kind === "effectTrigger") return publicAsset("cards/fronts/effect-trigger.webp");
  const effects = {
    reroll: "reroll", loseTurn: "lose-turn",
    blockOpponent: "block-opponent", drawNumber: "draw-number",
  };
  return publicAsset(`cards/fronts/${effects[card.effect]}.webp`);
}

export interface Card3DProps {
  card?: CardModel;
  faceDown?: boolean;
  position?: ScenePosition;
  rotation?: ScenePosition;
  scale?: number;
  selected?: boolean;
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (event: ThreeEvent<PointerEvent>) => void;
}

/** Local XY card, face on +Z. Default orientation lays it face up on the table. */
export function Card3D({
  card, faceDown = false, position = [0, 0.025, 0],
  rotation = [-Math.PI / 2, 0, 0], scale = 1, selected = false,
  onClick, onPointerOver, onPointerOut,
}: Card3DProps) {
  return (
    <group position={position} rotation={rotation} scale={scale}
      onClick={onClick} onPointerOver={onPointerOver} onPointerOut={onPointerOut}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.79, 1.2, 0.025]} />
        <meshStandardMaterial color={selected ? "#f0ce7f" : "#ddd4e8"} roughness={0.7}
          emissive={selected ? "#b98235" : "#000000"} emissiveIntensity={0.28} />
      </mesh>
      {/* A first-use texture must never suspend the library, table or players. */}
      <Suspense fallback={null}>
        <CardFace url={faceDown ? CARD_BACK_TEXTURE : getCardTexture(card)} />
      </Suspense>
    </group>
  );
}

function CardFace({ url }: { url: string }) {
  const texture = useTexture(url, loaded => { loaded.colorSpace = SRGBColorSpace; });
  return <mesh position={[0, 0, 0.013]}>
    <planeGeometry args={[0.775, 1.185]} />
    <meshStandardMaterial map={texture} roughness={0.7} metalness={0.02} />
  </mesh>;
}
