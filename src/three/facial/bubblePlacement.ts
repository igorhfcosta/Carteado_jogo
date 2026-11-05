export interface Rect { x: number; y: number; width: number; height: number }
export interface BubblePlacement extends Rect { slot: number; side: 'top' | 'bottom' | 'left' | 'right' }
export const overlaps = (a: Rect, b: Rect, gap = 12) => a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
/** Content dimensions and screen obstacles are inputs, independent from the camera. */
export function placeBubble(anchor: { x: number; y: number }, size: { width: number; height: number }, bounds: Rect,
  obstacles: readonly Rect[], previous?: BubblePlacement): BubblePlacement | null {
  const { width: w, height: h } = size, { x, y } = anchor;
  const offsets = [[18, -h - 24], [-w - 18, -h - 24], [-w / 2, -h - 35], [46, -h / 2], [-w - 46, -h / 2], [18, 16], [-w - 18, 16], [46, 84], [-w - 46, 84], [120, -h - 24], [-w - 120, -h - 24]];
  const candidates = offsets.map(([dx, dy], slot) => {
    const bx = Math.min(bounds.x + bounds.width - w - 10, Math.max(bounds.x + 10, x + dx));
    const by = Math.min(bounds.y + bounds.height - h - 10, Math.max(bounds.y + 10, y + dy));
    const side = y >= by + h ? 'bottom' : y <= by ? 'top' : x < bx ? 'left' : 'right';
    return { x: bx, y: by, width: w, height: h, slot, side } as BubblePlacement;
  });
  const valid = (r: BubblePlacement) => r.width + 20 <= bounds.width && r.height + 20 <= bounds.height && !obstacles.some(o => overlaps(r, o));
  // Keep the chosen side while it remains safe: head motion cannot flip it every frame.
  if (previous && valid(candidates[previous.slot])) return candidates[previous.slot];
  return candidates.find(valid) ?? null;
}
