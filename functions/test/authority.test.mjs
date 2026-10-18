import test from 'node:test';
import assert from 'node:assert/strict';
import {startGame} from '../lib/engine.js';
import {applyIntent,commitUpdates,advanceGame,projectRoom,publicListing,reconcilePresence,removePlayer} from '../lib/authority.js';
function lobby(n=4) {
  const players=Object.fromEntries(Array.from({length:n},(_,i)=>['p'+i,{id:'p'+i,name:'Jogador',seat:['bottom','top','left','right'][i],connected:true,isBot:false,lastSeen:Date.now()}]));
  return {code:'AB2D3F',name:'Teste',visibility:'public',status:'waiting',maxPlayers:4,hostId:'p0',players,log:[],createdAt:Date.now()};
}
for(const count of [2,3,4])test(`${count} jogadores: partida única termina com colocações válidas`,()=>{
  let room=lobby(count);room={...room,...startGame(room,'p0')};
  for(let action=0;action<1200 && room.status==='playing';action++) {
    const p=room.players[room.currentPlayerId];let type,args={};
    if(room.phase==='draw')type='drawCard';
    else if(room.phase==='preDiscard'){type='discardBeforeRoll';args={cardId:(p.hand.find(c=>c.kind!=='storedEffect'||c.effect!=='reroll')??p.hand[0]).id};}
    else if(room.phase==='chooseDice'){
      const dice=p.selectedDice??[];
      type=dice.length===2?'rollDice':'selectDice';args={die:dice.includes(6)?10:6};
    }
    else if(room.phase==='rolling'){room.currentRoll.createdAt=0;type='completeRoll';args={rollId:room.currentRoll.rollId};}
    else if(room.phase==='postRollDiscard'&&p.hand.some(c=>c.kind==='storedEffect'&&c.effect!=='loseTurn')){type='useEffectCard';args={cardId:p.hand.find(c=>c.kind==='storedEffect'&&c.effect!=='loseTurn').id};}
    else type='passTurn';
    room=commitUpdates(room,applyIntent(room,p.id,type,args));
  }
  assert.equal(room.status,'finished');assert.equal(room.placements.length,count);
  assert.equal(new Set(room.placements.map(p=>p.playerId)).size,count);
  assert.equal(room.endReason,'normal');
});
test('projeção não contém mãos, baralhos ou efeito recebido em segredo',()=>{
  const base=lobby(2),room={...base,...startGame(base,'p0')};
  room.log=[{id:'secret',actorId:'p0',messageKey:'log.receivedEffect',params:{effect:'reroll'}}];
  const view=projectRoom(room),serialized=JSON.stringify(view);
  for(const p of Object.values(room.players))for(const c of p.hand)assert.equal(serialized.includes(c.id),false);
  assert.equal(view.numericDeck,undefined);assert.equal(view.effectDeck,undefined);assert.equal(view.log.length,0);
  assert.equal(view.players.p0.handCount,room.players.p0.hand.length);
});
test('não permite jogar pelo oponente, carta inexistente ou finalizar arbitrariamente',()=>{
  const base=lobby(2);let room={...base,...startGame(base,'p0')};
  assert.throws(()=>applyIntent(room,'p1','drawCard'),/vez/);
  assert.throws(()=>applyIntent(room,'p0','SET_WINNER'),/inválida/);
  room=commitUpdates(room,applyIntent(room,'p0','drawCard'));
  assert.throws(()=>applyIntent(room,'p0','discardBeforeRoll',{cardId:'inexistente'}),/encontrada/);
});
test('rolagem única válida, conclusão aguarda animação e timeout é da autoridade',()=>{
  const base=lobby(2);let room={...base,...startGame(base,'p0'),phase:'chooseDice',turnStartedAt:Date.now()};
  assert.throws(()=>applyIntent(room,'p0','passTurn'),/Role os dados/);
  assert.notEqual(advanceGame(room,room.turnStartedAt+62000).currentPlayerId,'p0');
  for(const die of [6,10])room=commitUpdates(room,applyIntent(room,'p0','selectDice',{die}));
  room=commitUpdates(room,applyIntent(room,'p0','rollDice'));
  assert.equal(room.currentRoll.sum,room.currentRoll.results.reduce((a,b)=>a+b));
  assert.ok(room.currentRoll.results.every((v,i)=>v>=1&&v<=room.currentRoll.dice[i]));
  assert.throws(()=>applyIntent(room,'p0','rollDice'),/fase/);
  const id=room.currentRoll.rollId;
  assert.equal(advanceGame(room,room.currentRoll.createdAt+100).phase,'rolling');
  room=advanceGame(room,room.currentRoll.createdAt+3000);
  assert.equal(room.currentRoll.rollId,id);assert.equal(room.phase,'postRollDiscard');
  room=advanceGame(room,room.turnStartedAt+62000);assert.notEqual(room.currentPlayerId,'p0');
});
test('rerrolagem volta a exigir dados e bloqueia passagem voluntaria',()=>{
  const base=lobby(2);let room={...base,...startGame(base,'p0'),phase:'postRollDiscard'};
  const card={id:'reroll-test',kind:'storedEffect',effect:'reroll',visualKey:'reroll'};
  room.players.p0={...room.players.p0,hand:[...room.players.p0.hand,card]};
  room.currentRoll={rollId:'roll-test',dice:[4,6],results:[2,3],sum:5,rolledBy:'p0',createdAt:0};
  room=commitUpdates(room,applyIntent(room,'p0','useEffectCard',{cardId:card.id}));
  assert.equal(room.phase,'chooseDice');
  assert.equal(room.currentRoll,null);
  assert.throws(()=>applyIntent(room,'p0','passTurn'),/Role os dados/);
});
test('intencoes repetidas nao conseguem passar dois turnos',()=>{
  const base=lobby(2);let room={...base,...startGame(base,'p0'),phase:'postRollDiscard'};
  room.currentRoll={rollId:'roll-double',dice:[4,6],results:[2,3],sum:5,rolledBy:'p0',createdAt:0};
  room=commitUpdates(room,applyIntent(room,'p0','passTurn'));
  assert.notEqual(room.currentPlayerId,'p0');
  assert.throws(()=>applyIntent(room,'p0','passTurn'),/vez/);
});
test('host sai: transfere; sem humanos: fecha; lista remove salas cheias/privadas/iniciadas',()=>{
  const room=lobby(2);assert.ok(publicListing(room));
  assert.equal(publicListing({...room,visibility:'private'}),null);
  assert.equal(publicListing({...room,maxPlayers:2}),null);
  assert.equal(publicListing({...room,status:'starting'}),null);
  const next=removePlayer(room,'p0');assert.equal(next.hostId,'p1');assert.equal(next.players.p0,undefined);
  assert.equal(removePlayer(next,'p1').status,'closed');
});

test('saída de convidado preserva o anfitrião atual',()=>{
  const room=lobby(4);room.hostId='p2';
  assert.equal(removePlayer(room,'p3').hostId,'p2');
});

test('sair da tela final preserva jogadores e classificação para os demais',()=>{
  const room=lobby(2);room.status='finished';room.placements=[{playerId:'p0',place:1},{playerId:'p1',place:2}];
  const next=removePlayer(room,'p0');
  assert.equal(next.status,'finished');assert.equal(next.players.p0.departed,true);
  assert.equal(next.players.p0.name,room.players.p0.name);
  assert.deepEqual(next.placements,room.placements);
  assert.equal(Object.keys(removePlayer(next,'p1').players).length,2);
});
test('oscilação reserva vaga; abandono definitivo preserva substituição existente por bot',()=>{
  const room=lobby(2),now=Date.now();room.status='playing';room.players.p0.lastSeen=now-35000;
  const reconnecting=reconcilePresence(room,now);assert.equal(reconnecting.players.p0.presence,'reconnecting');assert.equal(reconnecting.players.p0.isBot,false);
  const abandoned=reconcilePresence(room,now+60000);assert.equal(abandoned.players.p0.replacedByBot,true);assert.equal(abandoned.hostId,'p1');
});
