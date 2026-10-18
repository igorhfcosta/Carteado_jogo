import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Card3D } from "./Card3D";
import type { ScenePosition } from "../utils/playerPositions";
import { getDeckLabelPosition, type DeckLabelKind } from "./deckLabelLayout";

export interface CardDeck3DProps {
  count: number;
  label: string;
  position?: ScenePosition;
  onClick?: () => void;
  enabled?: boolean;
  kind: Exclude<DeckLabelKind, "discard">;
}

export function CardDeck3D({ count, label, kind, position = [0, 0, 0], onClick, enabled = false }: CardDeck3DProps) {
  const layers = Math.min(8, Math.ceil(Math.max(0, count) / 4));
  const size = useThree((state) => state.size);
  const labelPosition = getDeckLabelPosition(kind, size.width, size.height);
  return (
    <group position={position} name={`deck-${label}`}>
      {Array.from({ length: layers }, (_, index) => (
        <Card3D key={index} faceDown position={[index % 2 * 0.008, 0.025 + index * 0.032, 0]}
          rotation={[-Math.PI / 2, 0, 0]} scale={0.9}
          onClick={enabled ? (event) => { event.stopPropagation(); onClick?.(); } : undefined} />
      ))}
      <Html center position={labelPosition} zIndexRange={[6, 0]} style={{ pointerEvents: "none" }}>
        <span className="scene-zone-label scene-deck-label" data-deck-kind={kind} data-tutorial-anchor="deck">
          {label} <b>{count}</b>
        </span>
      </Html>
    </group>
  );
}
