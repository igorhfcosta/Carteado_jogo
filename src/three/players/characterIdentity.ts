/** One identity per reference sheet; views and expressions never create extra bots. */
export const characterIdentities = [
  { id: "bot-01", skin: "#a97550", shirt: "#24574f", accent: "#ceacef", hair: "#241d21", hairStyle: "crop", symbol: "spade", glasses: false, beard: false },
  { id: "bot-02", skin: "#bd8967", shirt: "#612c4c", accent: "#e8a1df", hair: "#492234", hairStyle: "bob", symbol: "heart", glasses: true, beard: false },
  { id: "bot-03", skin: "#b77951", shirt: "#176781", accent: "#86deea", hair: "#241c23", hairStyle: "swept", symbol: "diamond", glasses: false, beard: true },
] as const;

export function getCharacterIdentity(visualIndex: number) {
  return characterIdentities[((visualIndex - 1) % 3 + 3) % 3];
}
export type CharacterIdentity = typeof characterIdentities[number];
