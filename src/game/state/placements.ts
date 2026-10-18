import { getWinner } from "./victory.ts";

export type Placement = {playerId:string;place:number|null;confirmed:boolean;automatic:boolean;finishedAt:number|null};
export type EndReason = "normal" | "humanSecondPlaceEarlyEnd" | null;
type Participant = {id:string;hand?:unknown[];type?:string;isBot?:boolean};
export function hasPlacement(playerId:string, placements:readonly Placement[] = []) {
  return placements.some(p=>p.playerId===playerId && p.confirmed);
}
export function remainingPlayers<T extends Participant>(players:readonly T[], placements:readonly Placement[] = []) {
  return players.filter(player=>!hasPlacement(player.id,placements));
}
/** Award only the existing empty-hand condition. Never rank unplayed opponents. */
export function awardPlacement(players:readonly Participant[], placements:readonly Placement[], playerId:string, timestamp:number) {
  const player=players.find(p=>p.id===playerId);
  if(!player || hasPlacement(playerId,placements) || getWinner([player])!==player) return null;
  const confirmed=placements.filter(p=>p.confirmed);
  const next:Placement[]=[...confirmed,{playerId,place:confirmed.length+1,confirmed:true,automatic:false,finishedAt:timestamp}];
  const remaining=remainingPlayers(players,next);
  const isHuman=(p:Participant)=>p.type ? p.type==='human' : !p.isBot;
  const early=players.length===4 && next.length===2 && isHuman(player) && players.filter(isHuman).length===1;
  let endReason:EndReason=null;
  if(early) {
    endReason='humanSecondPlaceEarlyEnd';
    remaining.forEach(p=>next.push({playerId:p.id,place:null,confirmed:false,automatic:false,finishedAt:null}));
  } else if(remaining.length===1) {
    endReason='normal';
    next.push({playerId:remaining[0].id,place:players.length,confirmed:true,automatic:true,finishedAt:timestamp});
  } else if(remaining.length===0) endReason='normal';
  return {placements:next,endReason,winnerId:next[0].playerId};
}
export function nextActivePlayerId(order:readonly string[], currentId:string, placements:readonly Placement[] = []) {
  const start=order.indexOf(currentId);
  for(let offset=1;offset<=order.length;offset++) {
    const id=order[(start+offset)%order.length];
    if(!hasPlacement(id,placements))return id;
  }
  return null;
}
export function seatTurnOrder(players:readonly {id:string;seat:string}[]) {
  const seats=players.length>=4?['bottom','right','top','left']:players.length===3?['bottom','top','left']:['bottom','top'];
  const ids=seats.flatMap(seat=>players.filter(p=>p.seat===seat).map(p=>p.id));
  return [...ids,...players.filter(p=>!ids.includes(p.id)).map(p=>p.id)];
}
