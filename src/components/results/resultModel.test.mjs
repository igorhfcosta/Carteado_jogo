import test from 'node:test';
import assert from 'node:assert/strict';
import {resultModel} from './resultModel.ts';
const players=[{id:'human',name:'Você',stats:{cardsBought:8}},{id:'bot',name:'Bot'},{id:'other',name:'Other'}];
test('partial ranking never assigns positions to unconfirmed players or mutates the state',()=>{
 const state={players,placements:[{playerId:'human',place:2,confirmed:true},{playerId:'bot',place:1,confirmed:true},{playerId:'other',place:null,confirmed:false}]};
 const before=structuredClone(state),model=resultModel(state,'human');
 assert.deepEqual(model.podium.map(p=>p.player.id),['bot','human']);assert.equal(model.localPlace,2);
 assert.deepEqual(model.others.map(p=>p.id),['other']);assert.deepEqual(state,before);
});
test('legacy/interrupted result without placements stays unranked, even with winnerId',()=>{
 const model=resultModel({players,winnerId:'bot'},'human');
 assert.equal(model.podium.length,0);assert.equal(model.others.length,3);assert.equal(model.localPlace,undefined);
});
test('unknown player and unconfirmed numeric position cannot enter podium',()=>{
 const model=resultModel({players,placements:[{playerId:'missing',place:1,confirmed:true},{playerId:'other',place:3,confirmed:false}]});
 assert.equal(model.ranked.length,0);assert.equal(model.local,undefined);
});
