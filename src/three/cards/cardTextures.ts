import { useTexture } from '@react-three/drei';
import { publicAsset } from '../../utils/assets';

export const CARD_BACK_TEXTURE = publicAsset('cards/back.webp');

/** Warm the same per-URL loader cache as CardFace, not just the HTML image cache. */
export function preloadCardTextures() {
  [CARD_BACK_TEXTURE,
    ...Array.from({ length: 20 }, (_, index) => publicAsset(`cards/fronts/number${index + 1}.webp`)),
    ...['joker', 'effect-trigger', 'reroll', 'lose-turn', 'block-opponent', 'draw-number']
      .map(name => publicAsset(`cards/fronts/${name}.webp`)),
  ].forEach(url => useTexture.preload(url));
}
