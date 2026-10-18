export type PlayerWithHand = {
  hand?: unknown[];
};

export function getWinner<T extends PlayerWithHand>(players: T[]): T | null {
  return players.find((player) => (player.hand?.length ?? 0) === 0) ?? null;
}

export function getWinnerFromRecord<T extends PlayerWithHand>(
  players: Record<string, T> | undefined
): T | null {
  return getWinner(Object.values(players ?? {}));
}
