import { useEffect, useMemo } from 'react';
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three';

/** One small shared grain map; finish colors remain on the existing materials. */
export function useLibraryWood() {
  const texture = useMemo(() => {
    const width = 128, height = 256;
    const pixels = new Uint8Array(width * height * 4);
    let seed = 417;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      seed = (seed * 16807) % 2147483647;
      const curve = Math.sin(y / height * Math.PI * 2) * 2;
      const grain = Math.sin(x * 0.7 + curve) * 5 + Math.sin(x * 2.1 + curve) * 2;
      const tone = Math.round(231 + grain + seed % 7);
      const index = (y * width + x) * 4;
      pixels[index] = tone; pixels[index + 1] = tone - 2; pixels[index + 2] = tone - 5; pixels[index + 3] = 255;
    }
    const map = new DataTexture(pixels, width, height, RGBAFormat);
    map.name = 'library-wood-grain';
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter;
    map.generateMipmaps = true; map.needsUpdate = true;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

