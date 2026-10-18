import test from 'node:test';
import assert from 'node:assert/strict';
import {canPlayerPassTurn} from './turnValidation.ts';

const roll={dice:[4,6],results:[2,3],sum:5};

test('voluntary pass is blocked until the mandatory roll is resolved',()=>{
  assert.equal(canPlayerPassTurn({status:'playing',phase:'preDiscard',currentRoll:null}),false);
  assert.equal(canPlayerPassTurn({status:'playing',phase:'chooseDice',currentRoll:null}),false);
  assert.equal(canPlayerPassTurn({status:'playing',phase:'rolling',currentRoll:null}),false);
  assert.equal(canPlayerPassTurn({status:'playing',phase:'postRollDiscard',currentRoll:null}),false);
  assert.equal(canPlayerPassTurn({status:'playing',phase:'postRollDiscard',currentRoll:roll}),true);
});

test('reroll obligation blocks pass again after clearing the previous result',()=>{
  assert.equal(canPlayerPassTurn({status:'playing',phase:'chooseDice',currentRoll:null}),false);
  assert.equal(canPlayerPassTurn({status:'finished',phase:'postRollDiscard',currentRoll:roll}),false);
});
