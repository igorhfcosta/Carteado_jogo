/** Presentation only. Restore 1/0/1.4 below for the previous proportions. */
export const sceneProportions = {
  table: { outer: 0.96, trim: 0.98, felt: 0.99, base: 0.96 },
  avatarScale: 1.05,
  opponentInset: 0.15,
  pileSpacing: 1.25,
};

/** Keep the viewer and gameplay world anchors fixed; move only visible seats. */
export function insetOpponentSeat(position: [number, number, number]): [number, number, number] {
  const [x,y,z] = position;
  return Math.abs(x)>3 ? [x-Math.sign(x)*sceneProportions.opponentInset,y,z] :
    [x,y,z+sceneProportions.opponentInset];
}
