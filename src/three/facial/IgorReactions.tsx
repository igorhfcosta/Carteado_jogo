import { useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Mesh, Object3D } from 'three';
import type { CharacterSnapshot } from '../players/characterAnimations';
import { publicAsset } from '../../utils/assets';
import { FacialController } from './FacialController';
import { ReactionController } from './ReactionController';
import { ReactionBubble } from './ReactionBubble';
import { socialTable } from './socialTable';
import { facialTexturePool } from './TexturePool';
import { facialPatchRects } from './facialPatchRects';
import { eventChance } from './SocialController';

export default function CharacterReactions({ mesh, source, head, playerId, snapshot, publicHandCount, characterId, name }:
  { mesh: Mesh; source: Object3D; head: Object3D; playerId: string; snapshot?: CharacterSnapshot; publicHandCount: number; characterId: string; name: string }) {
  const [controller, setController] = useState<ReactionController | null>(null);
  const scene = useThree(s => s.scene);
  useEffect(() => {
    const facial = new FacialController(mesh, characterId, publicAsset, undefined, { patchRect: facialPatchRects[characterId], pool: facialTexturePool });
    const reactions = new ReactionController(facial);
    facial.setCacheLimit(3);
    facial.blinkClock.variation = .12; facial.blinkClock.phase = eventChance(playerId + characterId) * Math.PI * 2;
    facial.configure(true, 4, performance.now() / 1000);
    // No Suspense dependency on facial images: scene entry keeps its own gates.
    void facial.loadTextures(['closed']);
    const detach = socialTable(scene).attach({ id: playerId, characterId, name, source, controller: reactions });
    const frame = requestAnimationFrame(() => setController(reactions));
    return () => { cancelAnimationFrame(frame); detach(); reactions.dispose(); };
  }, [mesh, characterId, playerId, name, source, scene]);
  useFrame(() => {
    const now = performance.now() / 1000;
    controller?.observe(snapshot, now, publicHandCount); controller?.tick(now);
  });
  return controller && <>
    <ReactionBubble controller={controller.bubble} head={head} />
  </>;
}
