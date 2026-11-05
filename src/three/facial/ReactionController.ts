import type { CharacterSnapshot } from '../players/characterAnimations.ts';
import type { FacialExpression } from './facialRegistry.ts';
import { FacialController } from './FacialController.ts';
import { BubbleController } from './BubbleController.ts';
import { reactionMap, reactionText, type ReactionEvent } from './reactionMap.ts';
import type { LanguageCode } from '../../game/state/types';

export interface ReactionStatus {
  automatic: boolean; event: ReactionEvent | null; source: 'estado' | 'jogo' | 'debug';
  until: number; priority: number; pending: boolean;
  lastEvent: ReactionEvent | null; origin: string;
}
/** A read-only cursor over confirmed public presentation snapshots. */
export class ReactionController {
  readonly facial: FacialController;
  readonly bubble = new BubbleController();
  private state: ReactionStatus = { automatic: true, event: null, source: 'estado', until: 0, priority: 0, pending: false, lastEvent: null, origin: 'estado' };
  private listeners = new Set<() => void>();
  private previous?: CharacterSnapshot;
  externalEvents = false;
  onBubble?: (text: string, now: number, duration: number, priority: number, select?: () => string) => void;
  private revision = -1;
  private retiredEpochs = new Set<string>();
  private serial = 0;
  private desired: FacialExpression = 'neutral';
  private now = 0;
  private disposed = false;
  constructor(facial: FacialController) { this.facial = facial; }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private emit(patch: Partial<ReactionStatus>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch }; this.listeners.forEach(listener => listener());
  }
  private apply(expression: FacialExpression, ready?: () => void) {
    const serial = ++this.serial; this.desired = expression;
    if (this.facial.select(expression, true)) { ready?.(); return; }
    void this.facial.loadTextures([expression]).then(() => {
      if (this.disposed || this.serial !== serial) return;
      if (this.facial.select(expression, true)) ready?.();
    });
  }
  private clearReaction() {
    this.serial++; this.bubble.clear();
    this.emit({ event: null, until: 0, priority: 0, pending: false, source: 'estado' });
  }
  private baseline() {
    const s = this.previous;
    const expression = s?.active && s.connected !== false && !s.dealing && !s.finished && !s.placed && !s.rolling ? 'thinking' : 'neutral';
    if (this.desired !== expression || this.facial.getSnapshot().selected !== expression) this.apply(expression);
  }
  play(event: ReactionEvent, now: number, source: 'jogo' | 'debug' = 'debug', options?: { duration?: number; priority?: number; bubble?: string | false; origin?: string; selectBubble?: (fallback: string, language?: LanguageCode) => string }) {
    if (this.disposed) return false;
    this.now = now; const definition = { ...reactionMap[event], ...options };
    if (now < this.state.until && this.state.priority > definition.priority) return false;
    this.bubble.clear();
    this.emit({ event, source, priority: definition.priority, until: now + definition.duration, pending: true, lastEvent: event, origin: options?.origin ?? (source === 'debug' ? 'debug' : 'própria ação') });
    this.apply(definition.expression, () => {
      if (this.now >= this.state.until || this.state.event !== event) return;
      this.emit({ pending: false });
      if (definition.bubble !== false) {
        const text = reactionText(definition.bubble, this.previous?.language), duration = this.state.until - this.now;
        const select = definition.selectBubble ? () => definition.selectBubble!(text, this.previous?.language) : undefined;
        if (this.onBubble && source === 'jogo') this.onBubble(text, this.now, duration, definition.priority, select);
        else this.bubble.show(text, this.now, duration, definition.priority, false, select);
      }
    });
    return true;
  }
  observe(next: CharacterSnapshot | undefined, now: number, publicHandCount?: number) {
    this.now = now;
    if (!next || this.disposed || next === this.previous) return;
    let previous = this.previous;
    const epoch = next.epoch ?? '', previousEpoch = previous?.epoch ?? '';
    if (previous && epoch !== previousEpoch && this.retiredEpochs.has(epoch)) return;
    if (previous && epoch === previousEpoch && next.revision !== undefined && next.revision < this.revision) return;
    const reset = previous && (epoch !== previousEpoch || previous.playerId !== next.playerId ||
      (next.dealing && !previous.dealing) || (next.turn ?? 0) < (previous.turn ?? 0) || next.discarded < previous.discarded || next.bought < previous.bought);
    if (reset) {
      if (epoch !== previousEpoch) { this.retiredEpochs.add(previousEpoch); if (this.retiredEpochs.size > 8) this.retiredEpochs.delete(this.retiredEpochs.values().next().value!); }
      previous = undefined; this.revision = -1; this.clearReaction();
    }
    this.previous = next; this.revision = Math.max(this.revision, next.revision ?? -1);
    if (!this.state.automatic) return; // Consume the cursor, never replay debug-time history.
    if (next.connected === false) { this.clearReaction(); this.apply('neutral'); return; }
    if (!previous || previous.connected === false) { this.baseline(); return; }
    if (this.externalEvents) { if (!this.state.event) this.baseline(); return; }
    const won = (s: CharacterSnapshot) => (s.winner || s.place === 1) && !s.automatic;
    let event: ReactionEvent | undefined;
    if (won(next) && !won(previous)) event = 'victory';
    else if (!won(next) && !previous.finished && next.finished) event = 'defeat';
    else if (!previous.placed && next.placed && !next.automatic && (next.place ?? 0) > 1) event = 'defeat';
    else if (!next.dealing && !next.finished && !next.placed) {
      if (next.discarded > previous.discarded) event = publicHandCount !== undefined && publicHandCount <= 2 ? 'greatPlay' : 'goodPlay';
      else if (next.bought > previous.bought || next.skipped > previous.skipped) event = 'setback';
      else if ((next.effectsUsed ?? 0) > (previous.effectsUsed ?? 0)) event = 'goodPlay';
      else if ((next.effectsTotal ?? 0) > (previous.effectsTotal ?? 0)) event = 'surprise';
      else if (next.active && !previous.active && !next.rolling) event = 'thinking';
    }
    if (event) this.play(event, now, 'jogo');
    else if (!this.state.event) this.baseline();
  }
  tick(now: number) {
    if (this.disposed) return;
    this.now = now; this.facial.tick(now); this.bubble.tick(now);
    if (this.state.event && now >= this.state.until) { this.clearReaction(); if (this.state.automatic) this.baseline(); else this.apply('neutral'); }
  }
  setAutomatic(automatic: boolean) {
    this.clearReaction(); this.emit({ automatic });
    if (automatic) this.baseline();
  }
  manualSelect(expression: FacialExpression) {
    this.setAutomatic(false); this.emit({ origin: 'manual' }); this.apply(expression);
  }
  simulate(event: ReactionEvent, now: number, selectBubble?: (fallback: string, language?: LanguageCode) => string) { this.setAutomatic(false); this.play(event, now, 'debug', { selectBubble }); }
  showBubble(text: string, now: number, duration: number, priority: number, select?: () => string, automatic = false) {
    // Manual bubble tests retain the selected expression and existing priority.
    this.serial++; this.desired = this.facial.getSnapshot().selected;
    this.emit({ automatic: false, event: null, until: 0, priority: 0, pending: false, source: 'debug' });
    return this.bubble.show(text, now, duration, priority, automatic, select);
  }
  restore() { this.setAutomatic(false); this.desired = 'neutral'; this.serial++; this.facial.restore(); }
  dispose() { if (this.disposed) return; this.disposed = true; this.serial++; this.listeners.clear(); this.bubble.dispose(); this.facial.dispose(); }
}
