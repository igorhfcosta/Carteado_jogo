export type FacialExpression = 'neutral' | 'closed' | 'happy' | 'veryHappy' | 'thinking' | 'confused' | 'surprised' | 'frustrated' | 'sad';
export type EmotionalExpression = Exclude<FacialExpression, 'closed'>;
export const emotionalExpressions: readonly EmotionalExpression[] = ['neutral','happy','veryHappy','thinking','confused','surprised','frustrated','sad'];
export const igorBlinkMaskPath = 'textures/facial/igor/blink-layer-mask.png';
export const facialLabels: Record<FacialExpression, string> = {
  neutral: 'Neutro', closed: 'Olhos fechados', happy: 'Feliz',
  thinking: 'Pensativo', surprised: 'Surpreso', frustrated: 'Frustrado',
  veryHappy: 'Muito feliz', confused: 'Confuso', sad: 'Triste',
};
/** Paths are relative to the public base. Neutral always uses the actual GLB map. */
export const facialRegistry: Readonly<Record<string, Readonly<Partial<Record<FacialExpression, string>>>>> = {
  ...Object.fromEntries(['ana', 'rogerio'].map(id => [id, Object.fromEntries([...emotionalExpressions.filter(e => e !== 'neutral'), 'closed'].map(e => [e, `textures/facial/${id}/${e}.png`]))])),
  igor: {
    closed: 'textures/facial/igor/closed.png',
    happy: 'textures/facial/igor/happy-v2.png',
    thinking: 'textures/facial/igor/thinking.png',
    surprised: 'textures/facial/igor/surprised.png',
    frustrated: 'textures/facial/igor/frustrated.png',
    veryHappy: 'textures/facial/igor/very-happy.png',
    confused: 'textures/facial/igor/confused.png',
    sad: 'textures/facial/igor/sad.png',
  },
};
