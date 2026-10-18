/** Keep presentation order without mutating authoritative card arrays. */
export function reconcileHandOrder(order: string[], ids: string[]) {
  const present = new Set(ids);
  const kept = order.filter(id => present.has(id));
  const seen = new Set(kept);
  return [...kept, ...ids.filter(id => !seen.has(id))];
}

export function moveHandCard(order: string[], id: string, target: number) {
  const from = order.indexOf(id);
  if (from < 0 || target < 0 || target >= order.length || from === target) return order;
  const next = [...order];
  next.splice(from, 1);
  next.splice(target, 0, id);
  return next;
}
