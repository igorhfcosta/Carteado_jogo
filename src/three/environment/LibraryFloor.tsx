import { useEffect, useMemo } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { libraryRoom } from './libraryRoom';

/** One seamless tile: eight long boards with staggered end joints and quiet grain. */
function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(canvas.width, canvas.height);
  const shades = [0, 5, -3, 2, -5, 3, -1, 4];
  let seed = 817;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const board = Math.floor(x / 64);
      const localX = x % 64;
      const phase = y / canvas.height * Math.PI * 2;
      const grain = Math.sin(localX * 0.64 + Math.sin(phase * 2 + board) * 1.6) * 1.8
        + Math.sin(localX * 2.3 + Math.sin(phase) * 0.8);
      seed = (seed * 16807) % 2147483647;
      const noise = (seed % 100) / 100 - 0.5;
      const joint = (y + board * 137) % 512 < 2 || localX < 1;
      const bevel = localX === 1 ? 3 : 0;
      const variation = shades[board] + grain + noise * 2 + bevel;
      const index = (y * canvas.width + x) * 4;
      pixels.data[index] = joint ? 38 : 82 + variation;
      pixels.data[index + 1] = joint ? 32 : 68 + variation;
      pixels.data[index + 2] = joint ? 27 : 56 + variation;
      pixels.data[index + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set((libraryRoom.halfWidth * 2 + 0.56) / 3.2,
    (libraryRoom.frontZ - libraryRoom.backZ + 0.56) / 8);
  texture.anisotropy = 4;
  return texture;
}

export function LibraryFloor({ lowQuality }: { lowQuality: boolean }) {
  const wood = useMemo(() => createWoodTexture(), []);
  useEffect(() => () => wood.dispose(), [wood]);
  return (
    <mesh name="library-floor" rotation={[-Math.PI / 2, 0, 0]}
      position={[0, libraryRoom.floorY, (libraryRoom.frontZ + libraryRoom.backZ) / 2]}
      receiveShadow={!lowQuality}>
      <planeGeometry args={[libraryRoom.halfWidth * 2 + 0.56,
        libraryRoom.frontZ - libraryRoom.backZ + 0.56]} />
      {lowQuality ? <meshLambertMaterial map={wood} /> :
        <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.018}
          roughness={0.88} metalness={0} />}
    </mesh>
  );
}
