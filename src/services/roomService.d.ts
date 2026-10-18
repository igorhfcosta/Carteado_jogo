import type {
  CardModel,
  DiceType,
  PlayerSeat,
  PlayerStats,
  TurnLogEntry,
} from "../game/state/types";

export type OnlineRoomPlayer = {
  id: string;
  name: string;
  avatar: string;
  connected: boolean;
  ready: boolean;
  presence?: 'online'|'reconnecting'|'offline';
  lastSeen?: number;
  handCount?: number;
  seat: PlayerSeat;
  hand?: CardModel[];
  selectedCards?: string[];
  selectedDice?: DiceType[];
  hasDrawnThisTurn?: boolean;
  hasDiscardedBeforeRoll?: boolean;
  skipTurns?: number;
  stats?: PlayerStats;
  isBot?: boolean;
  wasHuman?: boolean;
  replacedByBot?: boolean;
  departed?: boolean;
};

export type OnlineRoomPhase =
  | "draw"
  | "preDiscard"
  | "chooseDice"
  | "rolling"
  | "postRollDiscard"
  | "mustPass"
  | "chooseCardsToDiscard"
  | "rollResolved"
  | "afterRoll"
  | "discardAfterRoll"
  | "turnEnd"
  | "finished";

export type OnlineRoll = {
  dice: [DiceType, DiceType];
  results: [number, number];
  sum: number;
  rolledBy: string;
  rollId: string;
  createdAt: number;
};

export type OnlineRoom = {
  placements?: import("../game/state/placements").Placement[];
  endReason?: import("../game/state/placements").EndReason;
  name?: string;
  visibility?: "public" | "private";
  code: string;
  status: "waiting" | "starting" | "playing" | "finished" | "closed";
  version?: number;
  revision?: number;
  matchId?: string;
  turnStartedAt?: number;
  turnDuration?: number;
  numericDeckCount?: number;
  effectDeckCount?: number;
  lastEffect?: {id:string;actorId:string;targetId:string;card:CardModel;at:number};
  hostId: string;
  maxPlayers: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  closedAt?: unknown;
  finishedAt?: unknown;
  players: Record<string, OnlineRoomPlayer>;
  turnOrder: string[];
  currentPlayerId: string | null;
  phase?: OnlineRoomPhase;
  numericDeck?: CardModel[];
  effectDeck?: CardModel[];
  discardPile?: CardModel[];
  selectedDice?: DiceType[];
  currentRoll?: OnlineRoll | null;
  turnNumber?: number;
  resolvingBotId?: string | null;
  lastBotActionKey?: string | null;
  winnerId?: string | null;
  winnerName?: string | null;
  log: TurnLogEntry[];
};


export function createRoom(options: {
  roomName?: string;
  visibility?: "public" | "private";
  playerName: string;
  avatar: string;
  maxPlayers: number;
}): Promise<string>;

export function joinRoom(options: {
  code: string;
  playerName: string;
  avatar: string;
}): Promise<{ code: string }>;

export function addBotToRoom(code: string): Promise<void>;

export function subscribeToRoom(
  code: string,
  callback: (room: OnlineRoom | null) => void,
  onError?: (error: Error) => void
): () => void;


export function leaveRoom(code: string): Promise<void>;


export function getCurrentRoomUserId(): string | null;
export type PublicRoom={code:string;name:string;hostName:string;count:number;maxPlayers:number;status:'waiting';createdAt:number;version:number};
export function subscribeToPublicRooms(callback:(rooms:PublicRoom[])=>void,onError?:(error:Error)=>void):()=>void;
