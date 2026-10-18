import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Object3D } from 'three';
import { renderDiagnostics as debug, traceRender, useRenderLifecycle } from './renderDiagnostics';

function visible(object?: Object3D): boolean {
  if (!object) return false;
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

/** Outside asset boundaries: keeps observing even while a child suspends. */
export function RenderMonitor() {
  const { gl, invalidate } = useThree();
  const sample = useRef({ at: 0, frames: 0, baseVisible: false, ready: false });
  useRenderLifecycle('GameCanvas');
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      debug.contextLost = true;
      traceRender('webglcontextlost');
      console.warn('Carteado: contexto WebGL perdido; aguardando restauracao.', event);
    };
    const restored = () => {
      debug.contextLost = false;
      traceRender('webglcontextrestored');
      console.info('Carteado: contexto WebGL restaurado.');
      // Three rebuilds GPU resources itself. Keep the same Canvas/scene alive.
      invalidate();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, invalidate]);
  useEffect(() => {
    if (!debug.enabled) return;
    const visibility = () => traceRender('visibility', document.visibilityState);
    const resize = () => traceRender('resize', { width: innerWidth, height: innerHeight, dpr: devicePixelRatio });
    const focus = () => traceRender('focus', document.hasFocus());
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('resize', resize);
    window.addEventListener('focus', focus);
    window.addEventListener('blur', focus);
    const observer = typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes.includes('longtask')
      ? new PerformanceObserver(list => list.getEntries().forEach(entry => traceRender('longtask', entry.duration))) : null;
    observer?.observe({ entryTypes: ['longtask'] });
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('resize', resize);
      window.removeEventListener('focus', focus);
      window.removeEventListener('blur', focus);
      observer?.disconnect();
    };
  }, []);
  useFrame(({ scene, gl, size, viewport }, delta) => {
    if (!debug.enabled) return;
    debug.frames++;
    const now = performance.now();
    const table = scene.getObjectByName('game-table');
    const environment = scene.getObjectByName('game-library');
    const baseVisible = visible(table) && visible(environment);
    if (baseVisible) sample.current.ready = true;
    if (sample.current.ready && baseVisible !== sample.current.baseVisible) traceRender('base-visibility', { baseVisible, table: table?.uuid, environment: environment?.uuid });
    sample.current.baseVisible = baseVisible;
    if (delta > 0.25) traceRender('frame-gap', { ms: delta * 1000, visibility: document.visibilityState });
    debug.latest = { baseVisible, table: table?.uuid, environment: environment?.uuid,
      rendererFrames: gl.info.render.frame, calls: gl.info.render.calls,
      geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length,
      width: size.width, height: size.height, dpr: viewport.dpr };
    if (now - sample.current.at >= 1000) {
      traceRender('sample', { ...debug.latest, fps: (debug.frames - sample.current.frames) * 1000 / (now - sample.current.at) });
      sample.current.at = now;
      sample.current.frames = debug.frames;
    }
  });
  return null;
}
