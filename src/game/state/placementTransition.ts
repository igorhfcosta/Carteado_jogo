import type { GameState, TurnLogEntry } from "./types";
import { awardPlacement, hasPlacement, nextActivePlayerId, seatTurnOrder } from "./placements.ts";

export function placementTransition(state:GameState, playerId:string, timestamp:number):GameState {
  if(state.status!=='playing' || state.phase==='dealing')return state;
  const result=awardPlacement(state.players,state.placements??[],playerId,timestamp);
  if(!result)return state;
  const player=state.players.find(p=>p.id===playerId)!;
  const placement=result.placements.find(p=>p.playerId===playerId)!;
  const players=state.players.map(p=>p.id===playerId?{...p,stats:{...p.stats,turnsTaken:p.stats.turnsTaken+1}}:p);
  let currentPlayerIndex=state.currentPlayerIndex;
  const advanceTurn=hasPlacement(state.players[currentPlayerIndex].id,result.placements);
  const entries:TurnLogEntry[]=[];
  const log=(messageKey:string,actorId=playerId,params:Record<string,string|number>={})=>entries.unshift({id:`placement-${timestamp}-${entries.length}-${placement.place}`,turnNumber:state.turnNumber,actorId,messageKey,params,level:'important',timestamp});
  log('log.placed',playerId,{player:player.name,place:placement.place!});
  const automatic=result.placements.find(p=>p.automatic);
  if(result.endReason && automatic)log('log.placedAutomatically',automatic.playerId,{player:players.find(p=>p.id===automatic.playerId)!.name,place:automatic.place!});
  if(!result.endReason) {
    if(advanceTurn) {
    const order=seatTurnOrder(players);
    let next=nextActivePlayerId(order,state.players[state.currentPlayerIndex].id,result.placements);
    let checked=0;
    while(next && players.find(p=>p.id===next)!.skipTurns>0 && checked<players.length) {
      const index=players.findIndex(p=>p.id===next);
      players[index]={...players[index],skipTurns:players[index].skipTurns-1};
      log('log.skippedTurn',next,{player:players[index].name});
      next=nextActivePlayerId(order,next,result.placements); checked++;
    }
    if(next)currentPlayerIndex=players.findIndex(p=>p.id===next);
    }
    log('log.placementsContinue');
  } else log(result.endReason==='normal'?'log.placementsFinished':'log.humanSecondPlaceEnd');
  return {...state,...result,players,currentPlayerIndex,status:result.endReason?'finished':'playing',
    phase:result.endReason?'transition':advanceTurn?'preDiscard':state.phase,
    turnNumber:state.turnNumber+(!result.endReason&&advanceTurn?1:0),
    ...(result.endReason||advanceTurn?{selectedCardIds:[],selectedDice:[],currentRoll:null}:{}),
    log:[...entries,...state.log],debugLastAction:'AWARD_PLACEMENT'};
}
