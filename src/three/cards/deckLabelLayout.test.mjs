import test from 'node:test';
import assert from 'node:assert/strict';
import {deckLabelLayout,getDeckLabelPosition} from './deckLabelLayout.ts';

test('deck labels use responsive 3D anchors without changing pile layout',()=>{
  const desktop=['numeric','effect','discard'].map(kind=>getDeckLabelPosition(kind,1366,768));
  const compact=['numeric','effect','discard'].map(kind=>getDeckLabelPosition(kind,800,360));
  assert.deepEqual(desktop.map(position=>position[0]),[-deckLabelLayout.standard.spread,0,deckLabelLayout.standard.spread]);
  assert.deepEqual(compact.map(position=>position[0]),[-deckLabelLayout.compactLandscape.spread,0,deckLabelLayout.compactLandscape.spread]);
  assert(compact.every(position=>position[1]>deckLabelLayout.standard.y));
  assert(compact.every(position=>position[2]<deckLabelLayout.standard.z));
});
