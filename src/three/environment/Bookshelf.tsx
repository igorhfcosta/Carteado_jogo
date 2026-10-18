import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, InstancedMesh, Object3D, type Texture } from "three";
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ScenePosition } from "../utils/playerPositions";
import { libraryComposition } from './libraryComposition';

const shelf = libraryComposition.shelf;
const topY = shelf.firstShelfY + shelf.rows * shelf.pitch;
const caseTopY = topY + 0.08;

type Piece = { size: ScenePosition; position: ScenePosition };
function mergePieces(pieces: Piece[]) {
  const parts = pieces.map(piece => new BoxGeometry(...piece.size).translate(...piece.position));
  const geometry = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return geometry;
}

const colors = ["#60403b", "#354b43", "#364552", "#69513d", "#a08b68", "#393138", "#755d47"];

function makeBooks(sparse: boolean, seed: number) {
    let value = seed + 73;
    const random = () => { value = (value * 16807) % 2147483647; return value / 2147483647; };
    return Array.from({ length: shelf.rows }, (_, row) => {
      let x = -1.46;
      return Array.from({ length: sparse ? 9 : 14 }, () => {
        const width = 0.1 + random() * 0.1;
        const height = 0.38 + random() * 0.32;
        const book = { x: x + width / 2, y: shelf.firstShelfY + 0.08 + row * shelf.pitch + height / 2,
          z: 0.05 + random() * 0.08, width, height, depth: 0.36 + random() * 0.09, color: colors[Math.floor(random() * colors.length)] };
        x += width + (sparse ? 0.14 : 0.025);
        return book;
      });
    }).flat();
}

function InstancedBooks({ sparse, seed }: { sparse: boolean; seed: number }) {
  const ref = useRef<InstancedMesh>(null);
  const books = useMemo(() => makeBooks(sparse, seed), [sparse, seed]);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const object = new Object3D();
    books.forEach((book, index) => {
      object.position.set(book.x, book.y, book.z);
      object.scale.set(book.width, book.height, book.depth);
      object.updateMatrix();
      ref.current!.setMatrixAt(index, object.matrix);
      ref.current!.setColorAt(index, new Color(book.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [books]);
  return <instancedMesh ref={ref} args={[undefined, undefined, books.length]} name="library-books">
    <boxGeometry /><meshStandardMaterial color="#d0c5b8" roughness={0.92} />
  </instancedMesh>;
}

export function Bookshelf({ position, rotation = 0, sparse = false, seed = 1, wood }: {
  position: ScenePosition; rotation?: number; sparse?: boolean; seed?: number; wood?: Texture;
}) {
  const geometry = useMemo(() => {
    const height = caseTopY - shelf.bottomY;
    const center = (caseTopY + shelf.bottomY) / 2;
    return {
      back: mergePieces([{ size: [3.4, height, 0.12], position: [0, center, -0.28] }]),
      sides: mergePieces([-1.65, 1.65].map(x => ({ size: [0.13, height, 0.78], position: [x, center, 0.08] }))),
      shelves: mergePieces(Array.from({ length: shelf.rows + 1 }, (_, i) => ({
        size: [3.4, 0.115, 0.8], position: [0, shelf.firstShelfY + i * shelf.pitch, 0.08],
      }))),
      trim: mergePieces([
        { size: [3.46, 0.32, 0.86], position: [0, -2.06, 0.08] },
        // Continuous cornice overlaps the sides and last shelf: no floating board.
        { size: [3.55, 0.18, 0.92], position: [0, caseTopY + 0.03, 0.06] },
      ]),
    };
  }, []);
  useEffect(() => () => Object.values(geometry).forEach(item => item.dispose()), [geometry]);
  return <group position={position} rotation={[0, rotation, 0]} name="library-bookshelf">
    <mesh geometry={geometry.back}><meshStandardMaterial map={wood} color="#34241b" roughness={0.88} /></mesh>
    <mesh geometry={geometry.sides}><meshStandardMaterial map={wood} color="#64412b" roughness={0.72} /></mesh>
    <mesh geometry={geometry.shelves}><meshStandardMaterial map={wood} color="#6e4930" roughness={0.76} /></mesh>
    <mesh geometry={geometry.trim}><meshStandardMaterial map={wood} color="#53351f" roughness={0.8} /></mesh>
    <InstancedBooks sparse={sparse} seed={seed} />
  </group>;
}
