import * as engine from './engine.js';
import { INTENTS } from './intents.js';
export const VERSION=2;
export const TURN_MS=60000;
export const RECONNECT_MS=90000;
export function applyIntent(room,uid,type,args={},now=Date.now()) {
  if(!INTENTS.includes(type))throw new Error('Ação inválida.');
  const player=engine.assertCurrentPlayer(room,uid);
  if(type==='drawCard')return engine.drawCardUpdates(room,player);
  if(type==='discardBeforeRoll')return engine.discardBeforeRollUpdates(room,player,String(args.cardId));
  if(type==='selectDice') {
    if(![4,6,8,10].includes(args.die))throw new Error('Escolha um dado válido.');
    return engine.selectDiceUpdates(room,player,args.die);
  }
  if(type==='clearSelectedDice') {
    engine.assertPhase(room,'chooseDice');
    return {selectedDice:[],players:{...room.players,[uid]:{...player,selectedDice:[]}}};
  }
  if(type==='rollDice')return engine.rollDiceUpdates(room,player);
  if(type==='completeRoll') {
    if(now-(room.currentRoll?.createdAt??now)<2800)return {};
    return engine.completeRollUpdates(room,player,args.rollId);
  }
  if(type==='discardCardsForSum') {
    if(!Array.isArray(args.cardIds)||args.cardIds.length>100||new Set(args.cardIds).size!==args.cardIds.length||args.cardIds.some(id=>!player.hand.some(c=>c.id===id)))throw new Error('Seleção de cartas inválida.');
    return engine.discardCardsForSumUpdates(room,player,args.cardIds);
  }
  if(type==='passTurn') {
    if(!engine.canPlayerPassTurn(room))throw new Error('Role os dados antes de passar o turno.');
    return engine.passTurnUpdates(room,player);
  }
  engine.assertPhase(room,['preDiscard','postRollDiscard']);
  const card=player.hand.find(c=>c.id===args.cardId && c.kind==='storedEffect');
  if(!card)throw new Error('Carta de efeito não encontrada.');
  return engine.applyStoredEffect(room,player,card);
}
export function commitUpdates(room,updates,now=Date.now()) {
  const finalized=engine.finishIfAnyWinner(room,updates??{});
  const next={...room,...finalized};
  if(next.currentPlayerId!==room.currentPlayerId || next.turnNumber!==room.turnNumber || (!room.turnStartedAt && next.status==='playing'))next.turnStartedAt=now;
  const played=next.discardPile?.filter(c=>!room.discardPile?.some(old=>old.id===c.id))??[];
  const effect=played.find(c=>c.kind==='storedEffect');
  if(effect)next.lastEffect={id:crypto.randomUUID(),actorId:room.currentPlayerId,card:effect,at:now,targetId:effect.effect==='blockOpponent'?engine.getNextPlayerId(room):room.currentPlayerId};
  return next;
}
// Advance automatic operations on the authority; no client decides dice or bots.
export function advanceGame(room,now=Date.now()) {
  if(room.status!=='playing')return room;
  const player=room.players[room.currentPlayerId];
  if(!player)return room;
  let updates=null;
  if(room.phase==='draw')updates=engine.drawCardUpdates(room,player);
  else if(room.phase==='rolling' && now-(room.currentRoll?.createdAt??now)>=2800)updates=engine.completeRollUpdates(room,player,room.currentRoll.rollId);
  else if(now-(room.turnStartedAt??now)>TURN_MS+1500 && room.phase!=='rolling')updates=engine.passTurnUpdates(room,player);
  else if(player.isBot && now-(room.lastBotStepAt??0)>=1500) {
    if(room.phase==='preDiscard') {
      const card=engine.chooseBotPreDiscard(player.hand);if(card)updates=engine.discardBeforeRollUpdates(room,player,card.id);
    } else if(room.phase==='chooseDice') {
      const selected=player.selectedDice??[];
      updates=selected.length===2?engine.rollDiceUpdates(room,player):engine.selectDiceUpdates(room,player,engine.chooseBotDice(player.hand).find(d=>!selected.includes(d))??[4,6,8,10].find(d=>!selected.includes(d)));
    } else if(room.phase==='postRollDiscard') {
      const cards=engine.chooseBotCardsForSum(player.hand,room.currentRoll?.sum);
      const effect=player.hand.find(c=>c.kind==='storedEffect'&&!['loseTurn','reroll'].includes(c.effect));
      updates=cards.length?engine.discardCardsForSumUpdates(room,player,cards.map(c=>c.id)):effect?engine.applyStoredEffect(room,player,effect):engine.passTurnUpdates(room,player);
    } else if(room.phase==='mustPass')updates=engine.passTurnUpdates(room,player);
  }
  return updates?{...commitUpdates(room,updates,now),lastBotStepAt:now}:room;
}
export function removePlayer(room,uid,now=Date.now()) {
  const player=room.players[uid];if(!player)return room;
  const players={...room.players};
  if(room.status==='finished')players[uid]={...player,connected:false,presence:'offline',departed:true};
  else if(['waiting','closed'].includes(room.status))delete players[uid];
  else players[uid]={...player,connected:false,presence:'offline',isBot:true,wasHuman:true,replacedByBot:true,name:player.name.endsWith(' (Bot)')?player.name:`${player.name} (Bot)`};
  const available=p=>p&&!p.isBot&&!p.departed&&now-(p.lastSeen??0)<RECONNECT_MS;
  const human=available(players[room.hostId])?players[room.hostId]:Object.values(players).find(available);
  return {...room,players,hostId:human?.id??room.hostId,status:human?room.status:room.status==='finished'?'finished':'closed',closedAt:human?null:now,log:engine.addLog(room,'log.playerLeftOnline',player,{},'warning')};
}
export function reconcilePresence(room,now=Date.now()) {
  let next={...room,players:{...room.players}};
  for(const player of Object.values(next.players)) {
    if(player.isBot||player.departed)continue;
    const age=now-(player.lastSeen??0);
    if(age>=RECONNECT_MS)next=removePlayer(next,player.id,now);
    else next.players[player.id]={...player,connected:age<30000,presence:age<30000?'online':'reconnecting'};
  }
  if(!next.players[next.hostId]?.connected) {
    const host=Object.values(next.players).find(p=>p.connected&&!p.isBot);if(host)next.hostId=host.id;
  }
  return next;
}
export function projectRoom(room) {
  const players=Object.fromEntries(Object.values(room.players).map(p=>{
    const {hand,selectedCards,...publicPlayer}=p;
    return [p.id,{...publicPlayer,handCount:hand?.length??0}];
  }));
  const keys=['code','name','visibility','status','hostId','maxPlayers','createdAt','updatedAt','closedAt','finishedAt','version','matchId','revision','turnOrder','currentPlayerId','phase','discardPile','selectedDice','currentRoll','turnNumber','winnerId','winnerName','placements','endReason','turnStartedAt','turnDuration','lastEffect'];
  const view=Object.fromEntries(keys.filter(key=>room[key]!==undefined).map(key=>[key,room[key]]));
  return {...view,players,numericDeckCount:room.numericDeck?.length??0,effectDeckCount:room.effectDeck?.length??0,log:(room.log??[]).filter(e=>e.messageKey!=='log.receivedEffect')};
}
export function publicListing(room) {
  const humans=Object.values(room.players).filter(p=>!p.isBot&&p.connected);
  const count=Object.keys(room.players).length;
  if(room.visibility!=='public'||room.status!=='waiting'||count>=room.maxPlayers||!humans.length)return null;
  return {code:room.code,name:room.name,hostName:room.players[room.hostId]?.name??'',count,maxPlayers:room.maxPlayers,status:'waiting',createdAt:room.createdAt,version:VERSION};
}
