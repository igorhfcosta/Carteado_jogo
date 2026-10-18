import test from 'node:test';
import assert from 'node:assert/strict';
import {awardPlacement,hasPlacement,nextActivePlayerId,remainingPlayers,seatTurnOrder} from './placements.ts';
import {placementTransition} from './placementTransition.ts';

export function fixture(count){return {status:'playing',phase:'postRollDiscard',placements:[],endReason:null,winnerId:null,currentPlayerIndex:0,turnNumber:1,selectedDice:[4,6],currentRoll:{dice:[4,6],results:[2,3],sum:5},selectedCardIds:[],log:[],players:Array.from({length:count},(_,i)=>({id:`P${i+1}`,name:`Player ${i+1}`,type:i?'bot':'human',seat:['bottom','top','left','right'][i],hand:[{id:`c${i}`,kind:'number',value:5}],skipTurns:0,stats:{turnsTaken:0,cardsBought:0,cardsDiscarded:0,effectsUsed:0,rerollsUsed:0,blocksApplied:0}}))};}
const scenarios=[
 [2,[0],['P1','P2'],'normal'],[2,[1],['P2','P1'],'normal'],
 [3,[1,0],['P2','P1','P3'],'normal'],[3,[1,2],['P2','P3','P1'],'normal'],[3,[0,1],['P1','P2','P3'],'normal'],
 [4,[1,2,0],['P2','P3','P1','P4'],'normal'],[4,[1,0],['P2','P1'],'humanSecondPlaceEarlyEnd'],
 [4,[0,1,2],['P1','P2','P3','P4'],'normal'],[4,[1,2,3],['P2','P3','P4','P1'],'normal']
];
for(const [count,finishOrder,expected,endReason]of scenarios)test(`${count} players: finish ${finishOrder.map(i=>i+1)} -> ${endReason}`,()=>{
 let state=fixture(count);
 for(const [step,index]of finishOrder.entries()){
  state={...state,currentPlayerIndex:index,players:state.players.map((p,i)=>i===index?{...p,hand:[]}:p)};
  state=placementTransition(state,`P${index+1}`,1000+step);
  assert.equal(state.players.length,count);
  assert.equal(state.status,step===finishOrder.length-1?'finished':'playing');
  if(state.status==='playing')assert.equal(hasPlacement(state.players[state.currentPlayerIndex].id,state.placements),false);
 }
 assert.equal(state.endReason,endReason);
 assert.deepEqual(state.placements.filter(p=>p.confirmed).map(p=>p.playerId),expected);
 assert.deepEqual(state.placements.filter(p=>p.confirmed).map(p=>p.place),expected.map((_,i)=>i+1));
 assert.equal(state.winnerId,expected[0]);
 if(endReason==='humanSecondPlaceEarlyEnd'){
  assert.equal(state.placements.filter(p=>!p.confirmed&&p.place===null&&p.finishedAt===null).length,2);
  assert.equal(remainingPlayers(state.players,state.placements).length,2);
 }else assert.equal(state.placements.at(-1).automatic,true);
});
test('empty-hand rule reused, duplicate award is idempotent, dealing never finishes',()=>{
 const s=fixture(4);assert.equal(awardPlacement(s.players,[],'P1',1),null);
 s.players[0].hand=[];const once=placementTransition(s,'P1',1);
 assert.equal(placementTransition(once,'P1',2),once);assert.equal(once.players[0].stats.turnsTaken,1);
 assert.equal(placementTransition({...s,phase:'dealing'},'P1',1).placements.length,0);
});
test('original seat order skips finished P1/P2 over multiple laps, without index drift',()=>{
 const s=fixture(4);const placements=[{playerId:'P1',confirmed:true},{playerId:'P2',confirmed:true}];
 const order=seatTurnOrder(s.players);let current='P2';const visited=[];
 for(let i=0;i<8;i++){current=nextActivePlayerId(order,current,placements);visited.push(current);}
 assert.deepEqual(visited,['P3','P4','P3','P4','P3','P4','P3','P4']);
});
test('active skip-turn penalties still apply; finished player statistics stay unchanged in later awards',()=>{
 let s=fixture(4);s.players[0].hand=[];s.players[3].skipTurns=1;s=placementTransition(s,'P1',1);
 assert.equal(s.players[s.currentPlayerIndex].id,'P2');assert.equal(s.players[3].skipTurns,0);
 const frozen=structuredClone(s.players[0]);s.players[1].hand=[];s=placementTransition(s,'P2',2);
 assert.deepEqual(s.players[0],frozen);
});
test('multiple online humans must continue, not end for the second human finisher',()=>{
 const s=fixture(4);s.players[1].type='human';s.players[2].hand=[];
 const first=awardPlacement(s.players,[],'P3',1);s.players[0].hand=[];
 const second=awardPlacement(s.players,first.placements,'P1',2);
 assert.equal(second.endReason,null);assert.equal(second.placements.length,2);
});
