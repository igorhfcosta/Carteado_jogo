import { useMemo, useRef, useSyncExternalStore } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type Object3D } from 'three';
import type { BubbleController } from './BubbleController';
import { placeBubble, overlaps, type Rect, type BubblePlacement } from './bubblePlacement';
import './reaction-bubble.css';

const avoid = '.turn-hud,.hud-dice-panel,.hud-log-heading,.hud-log-body,.dice-card,.log-block,.game3d-topbar,.game3d-bottom-bar,.player-hand,.primary-action-area,.roll-area,.scene-player-label,.facial-debug-panel,.rig-debug-panel,.game-settings-trigger,.game-header,.game3d-notice,.game3d-effect-reveal';
/** Real viewport coordinates: no shrink-to-fit ancestry from Drei Html. */
export function ReactionBubble({ controller, head }: { controller: BubbleController; head: Object3D }) {
  const bubble = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const camera = useThree(s => s.camera), gl = useThree(s => s.gl);
  const element = useRef<HTMLDivElement>(null);
  const portal = useMemo(() => ({ current: document.body }), []);
  const cacheRef = useRef({ point: new Vector3(), next: 0, obstacles: [] as Rect[], placement: undefined as BubblePlacement | undefined });
  useFrame((_state, delta) => {
    const cache = cacheRef.current;
    const node = element.current; if (!node) return;
    if (gl.domElement.closest('[inert]')) { node.style.visibility = 'hidden'; controller.reportPosition('Partida coberta pela orientação de tela'); return; }
    const now = performance.now() / 1000;
    const canvas = gl.domElement.getBoundingClientRect();
    const bounds = { x: Math.max(0, canvas.left), y: Math.max(0, canvas.top),
      width: Math.min(innerWidth, canvas.right) - Math.max(0, canvas.left), height: Math.min(innerHeight, canvas.bottom) - Math.max(0, canvas.top) };
    head.localToWorld(cache.point.set(0, .16, .03)); cache.point.project(camera);
    let x = canvas.left + (cache.point.x + 1) * canvas.width / 2, y = canvas.top + (1 - cache.point.y) * canvas.height / 2;
    const test = controller.positionTest;
    if (test !== 'head') { x = test.includes('left') ? bounds.x + 12 : test.includes('right') ? bounds.x + bounds.width - 12 : bounds.x + bounds.width / 2; y = bounds.y + 12; }
    if (now >= cache.next) {
      cache.next = now + .12;
      cache.obstacles = [...document.querySelectorAll<HTMLElement>(avoid)].flatMap(e => {
        const r = e.getBoundingClientRect(), style = getComputedStyle(e);
        return r.width && r.height && style.visibility !== 'hidden' && style.display !== 'none' ? [{ x: r.left, y: r.top, width: r.width, height: r.height }] : [];
      });
    }
    const size = { width: node.offsetWidth, height: node.offsetHeight };
    const offscreen = test === 'head' && (x < bounds.x || y < bounds.y || x > bounds.x + bounds.width || y > bounds.y + bounds.height);
    const target = offscreen || cache.point.z < -1 || cache.point.z > 1 ? null : placeBubble({ x, y }, size, bounds, cache.obstacles, cache.placement);
    if (!target) { node.style.visibility = 'hidden'; controller.reportPosition('Sem posição segura: limites/HUD'); return; }
    controller.reportPosition(''); node.style.visibility = 'visible';
    const previous = cache.placement;
    if (previous && previous.slot === target.slot) {
      const weight = 1 - Math.exp(-delta * 14);
      const smooth = { ...target, x: previous.x + (target.x - previous.x) * weight, y: previous.y + (target.y - previous.y) * weight };
      if (!cache.obstacles.some(o => overlaps(smooth, o))) { target.x = smooth.x; target.y = smooth.y; }
    }
    cache.placement = target;
    node.style.transform = `translate3d(${target.x}px,${target.y}px,0)`;
    node.style.opacity = String(Math.min(1, Math.max(0, (bubble.until - now) / .18)));
    node.dataset.side = target.side;
    node.style.setProperty('--tail-x', `${Math.max(14, Math.min(size.width - 20, x - target.x))}px`);
    node.style.setProperty('--tail-y', `${Math.max(14, Math.min(size.height - 20, y - target.y))}px`);
  });
  if (!bubble.visible || !bubble.text) return null;
  return <Html portal={portal} calculatePosition={() => [0, 0]} zIndexRange={[13, 13]} style={{ position: 'fixed', width: '100vw', height: '100vh', pointerEvents: 'none' }}><div ref={element} className="reaction-bubble-position" data-owner={controller.ownerId}>
    <div key={bubble.sequence} className="igor-reaction-bubble" role="status" aria-live="polite"
      data-priority={bubble.priority} data-symbol={['...', '?', '!'].includes(bubble.text) || undefined}>{bubble.text}</div>
  </div></Html>;
}
