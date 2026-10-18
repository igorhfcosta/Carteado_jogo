import { Card3D } from "../cards/Card3D";
import type { ScenePosition } from "../utils/playerPositions";
import { cardFanTransform, type CardFanSettings } from '../rig/cardAnchors';

interface OpponentHandProps {
  count: number;
  position?: ScenePosition;
  fan?:CardFanSettings;
}

/** Receives only a count, so hidden card faces cannot leak into the scene. */
export function OpponentHand({ count, position = [0, 0.46, 0.74],fan }: OpponentHandProps) {
  const visibleCount = Math.min(7, Math.max(0, count));
  const spread = visibleCount <= 1 ? 0 : Math.min(fan?.spacing??0.09, (fan?.width??0.42) / (visibleCount - 1));
  return (
    <group position={position} name="CardFanAnchor"><group name="opponent-card-backs">
      {Array.from({ length: visibleCount }, (_, index) => {
        const offset = index - (visibleCount - 1) / 2;
        const held=fan?cardFanTransform(index,count,fan):null;
        return <Card3D key={index} faceDown scale={fan?.cardScale??0.31}
          position={held?.position??[offset * spread,-Math.abs(offset) * 0.009,index*.003]}
          rotation={held?.rotation??[-0.12,0,-offset*.095]} />;
      })}
    </group></group>
  );
}
