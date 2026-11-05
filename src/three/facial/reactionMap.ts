import type { EmotionalExpression } from './facialRegistry.ts';
import type { LanguageCode } from '../../game/state/types';
export type ReactionEvent = 'thinking' | 'confusion' | 'goodPlay' | 'greatPlay' | 'surprise' | 'setback' | 'victory' | 'defeat';
export interface ReactionDefinition { expression: EmotionalExpression; bubble: string; duration: number; priority: number }
/** Presentation only. Timings are seconds; priorities are local to Igor. */
export const reactionMap: Readonly<Record<ReactionEvent, ReactionDefinition>> = {
  thinking: { expression: 'thinking', bubble: '...', duration: 2.5, priority: 1 },
  confusion: { expression: 'confused', bubble: '?', duration: 2.5, priority: 2 },
  goodPlay: { expression: 'happy', bubble: 'Boa!', duration: 2.5, priority: 2 },
  greatPlay: { expression: 'veryHappy', bubble: 'Aí sim!', duration: 2.5, priority: 2 },
  surprise: { expression: 'surprised', bubble: '!', duration: 2.5, priority: 2 },
  setback: { expression: 'frustrated', bubble: 'Ah, não!', duration: 2.5, priority: 2 },
  victory: { expression: 'veryHappy', bubble: 'Ganhei!', duration: 3, priority: 3 },
  defeat: { expression: 'sad', bubble: 'Poxa...', duration: 3, priority: 3 },
};
export const reactionEventLabels: Record<ReactionEvent, string> = {
  thinking: 'Pensando', confusion: 'Dúvida', goodPlay: 'Boa jogada', greatPlay: 'Ótima jogada',
  surprise: 'Surpresa', setback: 'Frustração', victory: 'Vitória', defeat: 'Derrota',
};
export const bubbleMessages = ['...', '?', '!', 'Boa!', 'Aí sim!', 'Ah, não!', 'Poxa...', 'Ganhei!', 'Opa!', 'Ih...'] as const;
const translated: Record<string, readonly [string, string]> = {
  'Ganhei!': ['I won!', '¡Gané!'], 'Opa!': ['Whoa!', '¡Vaya!'], 'Ih...': ['Uh-oh...', 'Uy...'],
  'Boa!': ['Nice!', '¡Bien!'], 'Aí sim!': ['Yes!', '¡Así sí!'],
  'Ah, não!': ['Oh no!', '¡Oh, no!'], 'Poxa...': ['Oh well...', 'Vaya...'],
};
export function reactionText(text: string, language?: LanguageCode) {
  return translated[text]?.[language === 'en' ? 0 : 1] && language !== 'pt-BR' && language !== undefined
    ? translated[text][language === 'en' ? 0 : 1] : text;
}
