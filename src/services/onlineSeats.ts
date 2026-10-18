/** Present the shared clockwise order in the existing scene's bottom/top/left/right slots. */
export function onlineSeatOrder(ids: readonly string[], localId: string | null): string[] {
  const localIndex=Math.max(0,ids.indexOf(localId??''));
  const relative=[...ids.slice(localIndex),...ids.slice(0,localIndex)];
  return relative.length===4?[relative[0],relative[2],relative[3],relative[1]]:relative;
}
