import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceCharacterPlayback as advance, createCharacterPlayback, characterSnapshot } from './characterAnimations.ts';

const initial = { playerId: 'bot-01', active: true, winner: false, finished: false, bought: 0, discarded: 0, skipped: 0, rollId: 1, resolved: false, rolling: false, playable: false, doubles: false };
test('card gestures follow their owner across turn changes and expire without retriggering', () => {
  const cursor = createCharacterPlayback();
  assert.equal(advance(cursor, initial, 0), 'thinking');
  const discard = { ...initial, discarded: 2, active: false };
  assert.equal(advance(cursor, discard, 1), 'playingCard');
  assert.equal(advance(cursor, discard, 1.7), 'playingCard');
  assert.equal(advance(cursor, discard, 2.2), 'idle');
  assert.equal(advance(cursor, { ...discard, bought: 1 }, 3), 'drawingCard');
});
test('dice reactions wait for settlement, repeat on a new roll, and consider playable cards', () => {
  const cursor = createCharacterPlayback();
  advance(cursor, initial, 0);
  assert.equal(advance(cursor, { ...initial, rolling: true }, 1), 'rollingDice');
  const result = { ...initial, resolved: true, playable: true };
  assert.equal(advance(cursor, result, 2), 'happy');
  assert.equal(advance(cursor, result, 4), 'thinking');
  assert.equal(advance(cursor, { ...result, rollId: 2, playable: false }, 5), 'disappointed');
});
test('spectators follow dice and react to doubles; victory takes priority', () => {
  const cursor = createCharacterPlayback();
  const observer = { ...initial, active: false };
  advance(cursor, observer, 0);
  assert.equal(advance(cursor, { ...observer, rolling: true }, 1), 'rollingDice');
  assert.equal(advance(cursor, { ...observer, resolved: true, doubles: true }, 2), 'surprised');
  assert.equal(advance(cursor, { ...observer, discarded: 7, winner: true, finished: true }, 3), 'winning');
});
test('snapshot does not mutate game state and distinguishes joker, number and effect cards', () => {
  const player = { id: 'bot-01', stats: { cardsBought: 0, cardsDiscarded: 0 }, skipTurns: 0, hand: [{ kind: 'effectTrigger' }] };
  const state = { players: [player], currentPlayerIndex: 0, status: 'playing', currentRoll: { sum: 8, results: [4, 4] } };
  const before = JSON.stringify(state);
  assert.equal(characterSnapshot(state, player, 'settling', 1).resolved, false);
  assert.equal(characterSnapshot(state, player, 'resolved', 1).playable, false);
  assert.equal(JSON.stringify(state), before);
  for (const hand of [[{ kind: 'number', value: 8 }], [{ kind: 'joker' }]]) {
    assert.equal(characterSnapshot(state, { ...player, hand }, 'resolved', 1).playable, true);
  }
});

test('turn entry is attentive then thinking; passing relaxes once', () => {
  const c = createCharacterPlayback();
  advance(c, { ...initial, active: false }, 0);
  assert.equal(advance(c, initial, 1), 'attentive');
  assert.equal(advance(c, initial, 1.6), 'thinking');
  const next = { ...initial, active: false };
  assert.equal(advance(c, next, 2), 'passingTurn');
  assert.equal(advance(c, next, 2.8), 'idle');
});

test('all confirmed places settle into finishedIdle and ignore future turns and dice', () => {
  for (const [place, automatic, reaction] of [[1,false,'winning'],[2,false,'happy'],[3,false,'happy'],[4,true,'disappointed']]) {
    const c = createCharacterPlayback(); advance(c, initial, 0);
    const placed = { ...initial, placed: true, place, automatic, winner: place===1 };
    assert.equal(advance(c, placed, 1), reaction);
    assert.equal(advance(c, {...placed, rolling:true, active:true, discarded:7}, 2.6), 'finishedIdle');
    assert.equal(advance(c, {...placed, bought:3, effectsUsed:1, resolved:true}, 6), 'finishedIdle');
  }
});

test('finish without a placement reacts once; reconnect and new deal are quiet', () => {
  const c = createCharacterPlayback(); advance(c, initial, 0);
  assert.equal(advance(c, {...initial, finished:true}, 1), 'disappointed');
  assert.equal(advance(c, {...initial, finished:true}, 3), 'finishedIdle');
  assert.equal(advance(c, {...initial, dealing:true}, 4), 'idle');
  assert.equal(advance(c, initial, 5), 'thinking');
  const reconnect = createCharacterPlayback();
  assert.equal(advance(reconnect,{...initial,placed:true,place:1,winner:true},0),'finishedIdle');
});

test('effect reactions are event driven; card gestures beat reactions and dice', () => {
  const c = createCharacterPlayback(); advance(c, initial, 0);
  assert.equal(advance(c,{...initial,effectsUsed:1,effectsTotal:1},1),'happy');
  assert.equal(advance(c,{...initial,effectsUsed:1,effectsTotal:1},3),'thinking');
  assert.equal(advance(c,{...initial,effectsUsed:1,effectsTotal:2},4),'surprised');
  assert.equal(advance(c,{...initial,effectsUsed:1,effectsTotal:2,skipped:1},5),'disappointed');
  const play={...initial,discarded:1,active:false};
  assert.equal(advance(c,play,6),'playingCard');
  assert.equal(advance(c,{...play,rolling:true,effectsTotal:3},6.2),'playingCard');
  assert.equal(advance(c,{...play,rolling:true,effectsTotal:3},7.1),'rollingDice');
});

test('snapshot uses confirmed placements only, while preserving active target and effect counters', () => {
  const p={id:'bot',seat:'top',stats:{cardsBought:0,cardsDiscarded:0,effectsUsed:2},skipTurns:0,hand:[]};
  const human={...p,id:'human',seat:'bottom'};
  const state={players:[human,p],currentPlayerIndex:1,status:'playing',currentRoll:null,placements:[{playerId:'bot',place:2,confirmed:false,automatic:false}]};
  assert.equal(characterSnapshot(state,p,'hidden',0).placed,false);
  const placed=characterSnapshot({...state,placements:[{...state.placements[0],confirmed:true}]},p,'hidden',0);
  assert.equal(placed.placed,true);assert.equal(placed.place,2);assert.equal(placed.effectsTotal,4);
  assert.deepEqual(placed.activeTarget,[0,-0.08,-3.8]);
});
