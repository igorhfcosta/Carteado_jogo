export type DiceAudioCue = "dice_pickup" | "dice_release" | "dice_hit_table" | "dice_settle";
/** Optional audio integration, without loading or playing audio assets. */
export function emitDiceCue(cue: DiceAudioCue, rollId: number) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("carteado:dice-cue", { detail: { cue, rollId } }));
}
