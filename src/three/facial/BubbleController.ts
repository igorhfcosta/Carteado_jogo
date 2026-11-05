export interface BubbleState { text: string; until: number; priority: number; visible: boolean; sequence: number }
/** One bubble per character. A stronger active reaction cannot be interrupted. */
export class BubbleController {
  ownerId = '';
  positionTest = 'head';
  positionReason = '';
  setPositionTest(value: string) { this.positionTest = value; }
  reportPosition(reason: string) { this.positionReason = reason; }
  gate?: (text: string, now: number, duration: number, priority: number, automatic: boolean) => boolean;
  private state: BubbleState = { text: '', until: 0, priority: 0, visible: true, sequence: 0 };
  private listeners = new Set<() => void>();
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private update(patch: Partial<BubbleState>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(listener => listener()); }
  show(text: string, now: number, duration = 2, priority = 2, automatic = false, select?: () => string) {
    duration = Number.isFinite(duration) ? Math.max(.3, Math.min(6, duration)) : 2;
    priority = Number.isFinite(priority) ? Math.max(1, Math.min(5, priority)) : 2;
    if (!this.state.visible || !text.trim() || (this.state.text && now < this.state.until && priority < this.state.priority)) return false;
    text = text.trim().slice(0, 48).split(/\s+/).map(word => word.length > 12 ? word.slice(0, 11) + '…' : word).join(' ');
    if (this.gate && !this.gate(text, now, duration, priority, automatic)) return false;
    // Keep admission keyed to the original message; wording cannot bypass its cooldown.
    if (select) text = (select().trim() || text).slice(0, 48).split(/\s+/).map(word => word.length > 12 ? word.slice(0, 11) + '…' : word).join(' ');
    this.update({ text, until: now + Math.max(.3, Math.min(6, duration)),
      priority: Math.max(1, Math.min(5, priority)), sequence: this.state.sequence + 1 }); return true;
  }
  clear() { if (this.state.text) this.update({ text: '', until: 0, priority: 0 }); }
  setVisible(visible: boolean) { this.update({ visible, ...(!visible ? { text: '', until: 0, priority: 0 } : {}) }); }
  tick(now: number) { if (this.state.text && now >= this.state.until) this.clear(); }
  dispose() { this.listeners.clear(); }
}
