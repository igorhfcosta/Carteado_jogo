import { BackSide } from 'three';
import { libraryRoom as room } from './libraryRoom';

/** Last-resort enclosure outside the real floor/walls, with no lights or shadows. */
export function EnvironmentBackdrop() {
  const margin = 2;
  return <mesh name="environment-backdrop"
    position={[0, room.floorY + room.wallHeight / 2, (room.frontZ + room.backZ) / 2]}>
    <boxGeometry args={[
      2 * (room.halfWidth + margin),
      room.wallHeight + 2 * margin,
      room.frontZ - room.backZ + 2 * margin,
    ]} />
    <meshBasicMaterial color="#3b3027" side={BackSide} />
  </mesh>;
}
