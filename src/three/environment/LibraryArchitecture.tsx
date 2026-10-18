import { useEffect, useMemo } from 'react';
import { BoxGeometry, DoubleSide, PlaneGeometry, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ScenePosition } from '../utils/playerPositions';
import { libraryComposition as layout } from './libraryComposition';
import { libraryRoom as room } from './libraryRoom';
import { LibraryLamp } from './LibraryLamp';

type Piece = { size: ScenePosition; position: ScenePosition };
type Finish = { color: string; pieces: Piece[]; metalness?: number };
const box = (size: ScenePosition, position: ScenePosition): Piece => ({ size, position });
const windowSpec = layout.window;
const door = layout.door;
const cabinet = layout.sideboard;

// Group static joinery by finish, rather than drawing each small board separately.
function Joinery({ name, position, finishes, wood }: { name: string; position: ScenePosition; finishes: Finish[]; wood?: Texture }) {
  const geometry = useMemo(() => finishes.map(finish => {
    const pieces = finish.pieces.map(piece => new BoxGeometry(...piece.size).translate(...piece.position));
    const merged = mergeGeometries(pieces)!;
    pieces.forEach(piece => piece.dispose());
    return merged;
  }), [finishes]);
  useEffect(() => () => geometry.forEach(item => item.dispose()), [geometry]);
  return <group name={name} position={position}>{finishes.map((finish, index) =>
    <mesh key={index} geometry={geometry[index]}>
      <meshStandardMaterial map={finish.metalness ? null : wood} color={finish.color} roughness={finish.metalness ? 0.55 : 0.85} metalness={finish.metalness ?? 0} />
    </mesh>)}</group>;
}

const windowFinishes: Finish[] = [
  { color: '#66462e', pieces: [
    ...[-1, 1].map(side => box([0.18, windowSpec.height + 0.32, 0.3], [side * (windowSpec.width / 2 + 0.04), 0, 0])),
    ...[-1, 1].map(side => box([windowSpec.width + 0.26, 0.18, 0.3], [0, side * (windowSpec.height / 2 + 0.04), 0])),
    box([windowSpec.width + 0.55, 0.15, 0.55], [0, -windowSpec.height / 2 - 0.12, 0.1]),
    box([0.075, windowSpec.height, 0.16], [0, 0, -0.03]),
    box([windowSpec.width, 0.075, 0.16], [0, 0.05, -0.03]),
  ] },
  { color: '#9a7850', metalness: 0.35, pieces: [box([windowSpec.width + 1.0, 0.07, 0.1], [0, windowSpec.height / 2 + 0.25, 0.17])] },
];
const doorFinishes: Finish[] = [
  { color: '#3b281e', pieces: [
    ...[-1, 1].map(side => box([0.2, door.height + 0.18, 0.34], [side * (door.width / 2 + 0.09), door.height / 2, 0])),
    box([door.width + 0.55, 0.22, 0.4], [0, door.height + 0.02, 0]),
    box([door.width + 0.4, 0.07, 0.55], [0, 0.035, 0.08]),
  ] },
  { color: '#68462f', pieces: [box([door.width, door.height, 0.13], [0, door.height / 2, -0.035])] },
  { color: '#805b3e', pieces: [
    ...[door.height * 0.225, door.height * 0.7].flatMap(y => [
      box([door.width - 0.38, door.height * 0.39, 0.075], [0, y, 0.055]),
      box([door.width - 0.57, door.height * 0.358, 0.08], [0, y, 0.09]),
    ]),
  ] },
  { color: '#b29760', metalness: 0.6, pieces: [
      box([0.11, 0.48, 0.08], [-door.width * 0.34, door.height * 0.43, 0.17]),
      box([0.33, 0.065, 0.13], [-door.width * 0.3, door.height * 0.437, 0.24]),
  ] },
];
const cabinetFinishes: Finish[] = [
  { color: '#493021', pieces: [
    box([cabinet.width, cabinet.height - 0.23, cabinet.depth], [0, cabinet.height / 2, 0]),
    ...[-1, 1].map(side => box([0.2, 0.27, cabinet.depth - 0.12], [side * (cabinet.width / 2 - 0.22), 0.135, 0])),
  ] },
  { color: '#6c4930', pieces: [
    box([cabinet.width + 0.2, 0.16, cabinet.depth + 0.18], [0, cabinet.height - 0.02, 0]),
    ...[-1, 0, 1].map(column => box([cabinet.width / 3 - 0.16, cabinet.height - 0.5, 0.08], [column * (cabinet.width / 3 - 0.08), cabinet.height / 2, cabinet.depth / 2 + 0.025])),
  ] },
  { color: '#a58654', metalness: 0.5, pieces: [-1, 0, 1].map(column =>
    box([0.22, 0.055, 0.09], [column * (cabinet.width / 3 - 0.08), cabinet.height * 0.69, cabinet.depth / 2 + 0.12])) },
];
const booksFinishes: Finish[] = [
  { color: '#564064', pieces: [box([0.8, 0.14, 0.5], [0, 0.09, 0])] },
  { color: '#53614b', pieces: [box([0.72, 0.12, 0.48], [0.04, 0.23, -0.02])] },
  { color: '#997b51', pieces: [box([0.78, 0.1, 0.51], [-0.02, 0.34, 0.015])] },
];

function Curtains() {
  const geometry = useMemo(() => {
    const pieces = [-1, 1].map(side => {
      const cloth = new PlaneGeometry(windowSpec.curtainWidth, windowSpec.curtainHeight, 24, 1);
      const positions = cloth.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        const y = positions.getY(i);
        positions.setXYZ(i, x * (y > 0 ? 0.88 : 1), y,
          Math.cos((x / windowSpec.curtainWidth + 0.5) * Math.PI * 10) * 0.075);
      }
      cloth.computeVertexNormals();
      cloth.translate(side * (windowSpec.width / 2 - 0.08), windowSpec.bottom + windowSpec.height + 0.25 - windowSpec.curtainHeight / 2, 0);
      return cloth;
    });
    const merged = mergeGeometries(pieces)!;
    pieces.forEach(piece => piece.dispose());
    return merged;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="library-curtains" position={[0, 0, 0.27]} geometry={geometry}>
    <meshStandardMaterial color={windowSpec.curtainColor} roughness={1} side={DoubleSide} />
  </mesh>;
}

/** Closed joinery and frosted glazing; no interactive door or exterior scene. */
export function LibraryArchitecture({ wood }: { wood: Texture }) {
  return <group name="library-architecture">
    <group position={[room.halfWidth - 0.18, layout.wallLamp.y, layout.wallLamp.z]} rotation={[0,-Math.PI/2,0]}><LibraryLamp position={[0,0,0]} /></group>
    <group name="library-window-bay" position={[-room.halfWidth + 0.13, 0, windowSpec.z]} rotation={[0, Math.PI / 2, 0]}>
    <Joinery name="library-window" wood={wood} position={[0, windowSpec.bottom + windowSpec.height / 2, 0]} finishes={windowFinishes} />
    <mesh name="library-window-glass" position={[0, windowSpec.bottom + windowSpec.height / 2, -0.23]}>
      <planeGeometry args={[windowSpec.width, windowSpec.height]} />
      <meshStandardMaterial color={windowSpec.glassColor} roughness={0.4} metalness={0.12} emissive={windowSpec.glassColor} emissiveIntensity={0.3} />
    </mesh>
    <Curtains /></group>
    <group name="library-door-bay" position={[room.halfWidth - 0.15, room.floorY, door.z]} rotation={[0, -Math.PI / 2, 0]}>
      <Joinery name="library-wood-door" wood={wood} position={[0,0,0]} finishes={doorFinishes} />
    </group>
    <Joinery name="library-sideboard" position={[cabinet.x, room.floorY, cabinet.z]} wood={wood} finishes={cabinetFinishes} />
    <Joinery name="library-sideboard-books" position={[0.35, room.floorY + cabinet.height + 0.08, cabinet.z]} finishes={booksFinishes} />
    <group name="library-table-lamp" position={[-1.65, room.floorY + cabinet.height + 0.08, cabinet.z]}>
      <mesh position={[0, 0.055, 0]}><cylinderGeometry args={[0.25, 0.29, 0.11, 16]} /><meshStandardMaterial color="#765936" metalness={0.45} roughness={0.6} /></mesh>
      <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.045, 0.065, 1.1, 10]} /><meshStandardMaterial color="#98784d" metalness={0.5} roughness={0.55} /></mesh>
      <mesh position={[0, 1.3, 0]}><cylinderGeometry args={[0.24, 0.45, 0.65, 18]} /><meshStandardMaterial color="#d4ad78" emissive="#b07a3c" emissiveIntensity={0.3} roughness={0.95} /></mesh>
    </group>
  </group>;
}




