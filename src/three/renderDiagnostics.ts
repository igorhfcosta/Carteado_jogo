import { useEffect } from 'react';

const enabled = import.meta.env.DEV && new URLSearchParams(window.location.search).get('debug3d') === '1';
type Entry = { at: number; event: string; detail?: unknown };
const events: Entry[] = [];
const mounted: Record<string, number> = {};
export const renderDiagnostics = {
  enabled, events, mounted,
  frames: 0, contextLost: false,
  latest: {} as Record<string, unknown>,
};
if (enabled) Object.assign(window, { __carteado3D: renderDiagnostics });

export function traceRender(event: string, detail?: unknown) {
  if (!enabled) return;
  events.push({ at: performance.now(), event, detail });
  if (events.length > 600) events.shift();
}

export function useRenderLifecycle(name: string) {
  useEffect(() => {
    if (!enabled) return;
    mounted[name] = (mounted[name] ?? 0) + 1;
    traceRender(`${name} mounted`);
    return () => {
      mounted[name]--;
      traceRender(`${name} unmounted`);
    };
  }, [name]);
}
