import type { ReactionController } from './ReactionController';
import { reactionMap, type ReactionEvent } from './reactionMap.ts';
import { DialogueSelector, type DialogueEvent } from './dialogues.ts';

export interface SocialPlayer {
  id: string; active: boolean; count: number; discarded: number; bought: number; skipped: number; effects: number;
  winner: boolean; place?: number | null; automatic?: boolean;
}
export interface SocialSnapshot { epoch: string; revision?: number; connected: boolean; dealing: boolean; finished: boolean; turn: number; players: readonly SocialPlayer[]; effect?: string }
export interface SocialSettings { automatic: boolean; bubbles: boolean; gap: number; bubbleChance: number; duration: number; observerChance: number }
export type SocialEvent = ReactionEvent | 'opponentDiscard' | 'opponentNear' | 'effect';
export interface SocialDiagnostic { last: string; source: string; suppressed: string; blockUntil: number; activeOwner: string }
export function eventChance(key: string) { let hash = 2166136261; for (const c of key) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619); hash ^= hash >>> 16; hash = Math.imul(hash, 0x85ebca6b); hash ^= hash >>> 13; return (hash >>> 0) / 4294967296; }
const dialogueForReaction: Partial<Record<ReactionEvent, DialogueEvent>> = { thinking: 'thinking', goodPlay: 'goodPlay', greatPlay: 'greatPlay', setback: 'unfavorable', victory: 'victory', defeat: 'defeat' };

/** One coordinator per table, observing public counters only. Never dispatches game actions. */
export class SocialController {
  settings: SocialSettings = { automatic: true, bubbles: true, gap: 10, bubbleChance: .25, duration: 2.5, observerChance: .4 };
  diagnostic: SocialDiagnostic = { last: '', source: '', suppressed: '', blockUntil: 0, activeOwner: '' };
  readonly members = new Map<string, ReactionController>();
  private previous?: SocialSnapshot;
  private retired = new Set<string>();
  private seen = new Set<string>();
  private generation = 0;
  private active?: { id: string; until: number; priority: number };
  private lastCommon = -Infinity;
  private messages = new Map<string, number>();
  private history = new Map<string, { event: string; expression: string; turn: number; at: number }>();
  private involved = new Set<string>();
  private dialogues = new Map<string, DialogueSelector>();
  private random: (key: string) => number;
  constructor(random: (key: string) => number = eventChance) { this.random = random; }
  configure(patch: Partial<SocialSettings>) {
    this.settings = { ...this.settings, ...patch };
    this.settings.gap = Math.max(10, Math.min(60, this.settings.gap));
    this.settings.bubbleChance = Math.max(0, Math.min(1, this.settings.bubbleChance));
    this.settings.observerChance = Math.max(0, Math.min(1, this.settings.observerChance));
    this.settings.duration = Math.max(1, Math.min(6, this.settings.duration));
    if (patch.automatic !== undefined) this.members.forEach(c => c.setAutomatic(patch.automatic!));
    if (!this.settings.bubbles) this.members.forEach(c => c.bubble.clear());
  }
  register(id: string, controller: ReactionController, characterId?: string) {
    this.dialogues.set(id, new DialogueSelector(characterId));
    this.members.set(id, controller); controller.externalEvents = true; controller.bubble.ownerId = id;
    if (!this.settings.automatic) controller.setAutomatic(false);
    controller.bubble.gate = (text, now, duration, priority, automatic) => this.requestBubble(id, text, now, duration, priority, automatic);
    controller.onBubble = (text, now, duration, priority, select) => { controller.bubble.show(text, now, duration, priority, true, select); };
    return () => { if (this.members.get(id) === controller) { this.members.delete(id); this.dialogues.delete(id); } if (this.active?.id === id) this.active = undefined; controller.bubble.gate = undefined; controller.onBubble = undefined; };
  }
  dialogueOptions(id: string, event: DialogueEvent) { return this.dialogues.get(id)?.options(event) ?? []; }
  lastDialogue(id: string) { return this.dialogues.get(id)?.last ?? ''; }
  testDialogue(id: string, event: DialogueEvent, now: number, index?: number, automatic = false, duration = 2.5, priority = event === 'victory' || event === 'defeat' ? 3 : 2) {
    const c = this.members.get(id), picker = this.dialogues.get(id);
    if (!c || !picker || !picker.options(event).length) return false;
    return c.showBubble(`dialogue:${event}`, now, duration, priority, () => picker.select(event, '...', 'pt-BR', index), automatic);
  }
  private requestBubble(id: string, text: string, now: number, duration: number, priority: number, automatic: boolean) {
    const suppress = (reason: string) => { this.diagnostic.suppressed = reason; return false; };
    const special = priority === 3;
    if (automatic) {
      if (!this.settings.automatic) return suppress('Reações automáticas desligadas');
      if (duration < 1) return suppress('Recurso chegou tarde para um balão legível');
      if (!this.settings.bubbles) return suppress('Balões automáticos desligados');
      if (!special && now - this.lastCommon < this.settings.gap) return suppress('Intervalo global de balões');
      if (!special && now - (this.messages.get(id + text) ?? -Infinity) < 30) return suppress('Mensagem repetida');
    }
    if (this.active && this.active.until > now && this.members.get(this.active.id)?.bubble.getSnapshot().text) {
      if (priority < this.active.priority || (automatic && priority === this.active.priority)) return suppress('Balão de igual ou maior prioridade ativo');
      this.members.get(this.active.id)?.bubble.clear();
    }
    this.active = { id, until: now + duration, priority }; this.messages.set(id + text, now);
    if (automatic && !special) this.lastCommon = now;
    this.diagnostic = { ...this.diagnostic, activeOwner: id, suppressed: '', blockUntil: this.lastCommon + this.settings.gap };
    return true;
  }
  private react(id: string, event: ReactionEvent, key: string, now: number, priority: 1 | 2 | 3, message: string | false, turn: number, observer = false) {
    const c = this.members.get(id); if (!c || !c.getSnapshot().automatic || !this.settings.automatic) return;
    const expression = reactionMap[event].expression, last = this.history.get(id);
    if (priority < 3 && last && now - last.at < 12 && last.turn >= turn - 1 && (last.event === event || last.expression === expression)) {
      this.diagnostic.suppressed = 'Repetição de evento/expressão do personagem'; return;
    }
    const bubble = message !== false && (priority === 3 || (priority === 2 && this.random(key + ':bubble') < this.settings.bubbleChance)) ? message : false;
    const dialogueEvent = (observer ? event === 'thinking' ? 'opponentNear' : 'opponentGreat'
      : dialogueForReaction[event]);
    if (c.play(event, now, 'jogo', { duration: priority === 3 ? 3.5 : this.settings.duration, priority, bubble, origin: observer ? 'adversário' : 'própria ação',
      selectBubble: dialogueEvent ? (fallback, language) => this.dialogues.get(id)?.select(dialogueEvent, fallback, language) ?? fallback : undefined })) {
      this.history.set(id, { event, expression, turn, at: now });
      this.diagnostic.last = event; this.diagnostic.source = observer ? 'adversário' : 'própria ação';
      if (message && bubble === false) this.diagnostic.suppressed = 'Probabilidade de balão / nível discreto';
    }
  }
  private observeOpponent(actor: string, event: ReactionEvent, key: string, now: number, state: SocialSnapshot, message: string | false) {
    // ONE Bernoulli trial for the event; selection is a separate draw.
    if (this.random(key + ':observe') >= this.settings.observerChance) return;
    const eligible = state.players.filter(p => p.id !== actor && !this.involved.has(p.id) && !p.place && !p.winner && this.members.get(p.id)?.getSnapshot().automatic);
    if (!eligible.length) return;
    const chosen = eligible[Math.min(eligible.length - 1, Math.floor(this.random(key + ':who') * eligible.length))];
    this.react(chosen.id, event, key + ':' + chosen.id, now, 2, message, state.turn, true);
  }
  observe(next: SocialSnapshot, now: number) {
    const previous = this.previous;
    if (next === previous) return;
    if (previous && next.epoch !== previous.epoch && this.retired.has(next.epoch)) return;
    if (previous && next.epoch === previous.epoch && next.revision !== undefined && previous.revision !== undefined && next.revision < previous.revision) return;
    const reset = previous && (next.epoch !== previous.epoch || next.turn < previous.turn || (next.dealing && !previous.dealing) || next.players.some(p => p.discarded < (previous.players.find(q => q.id === p.id)?.discarded ?? 0)));
    if (reset) {
      if (next.epoch !== previous.epoch) { this.retired.add(previous.epoch); if (this.retired.size > 8) this.retired.delete(this.retired.values().next().value!); }
      this.generation++; this.seen.clear(); this.history.clear(); this.messages.clear(); this.lastCommon = -Infinity;
      this.dialogues.forEach(picker => picker.reset());
      this.members.forEach(c => { c.bubble.clear(); }); this.active = undefined;
    }
    this.previous = next;
    if (!previous || reset || !next.connected || !previous.connected || next.dealing || next.turn > previous.turn + 1) return;
    this.involved = new Set(next.players.filter(p => { const old = previous.players.find(q => q.id === p.id); return old && (p.discarded !== old.discarded || p.bought !== old.bought || p.skipped !== old.skipped || p.effects !== old.effects); }).map(p => p.id));
    const once = (key: string, run: () => void) => { if (this.seen.has(key)) return; this.seen.add(key); if (this.seen.size > 1024) this.seen.delete(this.seen.values().next().value!); run(); };
    for (const p of next.players) {
      const old = previous.players.find(q => q.id === p.id); if (!old) continue;
      const base = `${next.epoch}:${this.generation}:${p.id}:`;
      const won = (v: SocialPlayer) => (v.winner || v.place === 1) && !v.automatic;
      if (won(p) && !won(old)) once(base + 'win', () => {
        this.react(p.id, 'victory', base + 'win', now, 3, 'Ganhei!', next.turn);
        next.players.filter(q => q.id !== p.id && !q.place && !q.winner).forEach(q => this.react(q.id, 'setback', base + 'winner:' + q.id, now, 1, false, next.turn, true));
      });
      else if (!won(p) && ((!previous.finished && next.finished) || (!old.place && p.place && p.place > 1 && !p.automatic))) once(base + 'loss:' + p.place, () => this.react(p.id, 'defeat', base + 'loss', now, 3, false, next.turn));
      else if (!p.place && !next.finished) {
        const discarded = p.discarded - old.discarded;
        if (discarded > 0) once(base + 'discard:' + p.discarded, () => {
          const large = discarded >= 2;
          this.react(p.id, large ? 'greatPlay' : 'goodPlay', base + p.discarded, now, 2, large ? 'Aí sim!' : 'Boa!', next.turn);
          if (large) this.observeOpponent(p.id, 'surprise', base + p.discarded, now, next, 'Opa!');
        });
        if (p.count === 1 && old.count > 1) once(base + 'one:' + p.discarded, () => {
          if (!discarded) this.react(p.id, 'goodPlay', base + 'near', now, 1, false, next.turn);
          if (discarded < 2) this.observeOpponent(p.id, 'thinking', base + 'near:' + p.discarded, now, next, 'Ih...');
        });
        if (p.skipped > old.skipped) once(base + 'skip:' + p.skipped + ':' + next.turn, () => this.react(p.id, 'setback', base + 'skip:' + p.skipped + ':' + next.turn, now, 2, 'Ah, não!', next.turn));
        else if (p.bought > old.bought) once(base + 'buy:' + p.bought, () => this.react(p.id, next.effect === 'drawNumber' && p.effects > old.effects ? 'surprise' : 'setback', base + 'buy', now, 1, false, next.turn));
        if (p.effects > old.effects && p.bought === old.bought && p.skipped <= old.skipped && !discarded) once(base + 'effect:' + p.effects, () => {
          const helpful = next.effect === 'blockOpponent' || next.effect === 'loseTurn';
          this.react(p.id, helpful ? 'goodPlay' : 'thinking', base + 'effect', now, 1, false, next.turn);
        });
      }
    }
  }
  simulate(id: string, event: SocialEvent, now: number) {
    const c = this.members.get(id); if (!c) return;
    const reaction = event === 'opponentDiscard' || event === 'effect' ? 'surprise' : event === 'opponentNear' ? 'thinking' : event;
    const dialogue = event === 'opponentDiscard' ? 'opponentGreat' : event === 'opponentNear' ? 'opponentNear' : event === 'effect' ? 'effect' : dialogueForReaction[reaction];
    c.simulate(reaction, now, dialogue ? (fallback, language) => this.dialogues.get(id)?.select(dialogue, fallback, language) ?? fallback : undefined);
    this.diagnostic.last = event; this.diagnostic.source = 'debug (sem ação na partida)';
  }
}
