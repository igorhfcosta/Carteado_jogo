import type { PlayerCount, PlayerState } from "../../game/state/types";

export type ScenePosition = [number, number, number];

interface SeatTransform {
  position: ScenePosition;
  rotation: number;
}

/** The first seat is always the viewer. All avatars face the table center. */
export const playerSeats: Record<PlayerCount, SeatTransform[]> = {
  2: [
    { position: [0, 0, 3.8], rotation: Math.PI },
    { position: [0, -0.08, -3.8], rotation: 0 },
  ],
  3: [
    { position: [0, 0, 3.8], rotation: Math.PI },
    { position: [0.65, -0.08, -3.8], rotation: -0.17 },
    { position: [-5.05, -0.08, -0.7], rotation: 1.43 },
  ],
  4: [
    { position: [0, 0, 3.8], rotation: Math.PI },
    { position: [0, -0.08, -3.8], rotation: 0 },
    { position: [-5.05, -0.08, -0.7], rotation: 1.43 },
    { position: [5.05, -0.08, -0.7], rotation: -1.43 },
  ],
};

export interface PositionedPlayer extends SeatTransform {
  player: PlayerState;
  isLocal: boolean;
  visualIndex: number;
}

/** Rotate presentation order only; never reorder the authoritative players array. */
export function getPlayerPositions(
  players: PlayerState[],
  localPlayerId?: string,
): PositionedPlayer[] {
  const localIndex = Math.max(0, players.findIndex((player) =>
    localPlayerId ? player.id === localPlayerId : player.seat === "bottom",
  ));
  const count: PlayerCount = players.length >= 4 ? 4 : players.length === 3 ? 3 : 2;
  return players.slice(0, 4).map((_, index) => {
    const playerIndex = (localIndex + index) % players.length;
    return {
      player: players[playerIndex],
      ...playerSeats[count][index],
      isLocal: index === 0,
      visualIndex: playerIndex,
    };
  });
}
