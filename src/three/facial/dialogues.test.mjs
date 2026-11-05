import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Mesh, MeshStandardMaterial, Texture } from 'three';
import { dialogues, dialogueEvents, DialogueSelector } from './dialogues.ts';
import { SocialController } from './SocialController.ts';
import { FacialController } from './FacialController.ts';
import { ReactionController } from './ReactionController.ts';
import { BubbleController } from './BubbleController.ts';
const player = (id, patch = {}) => ({ id, active: false, count: 7, discarded: 0, bought: 0, skipped: 0, effects: 0, winner: false, ...patch });
const snapshot = (patch = {}) => ({ epoch: 'dialogues', connected: true, dealing: false, finished: false, turn: 1, revision: 1, players: ['a', 'b', 'c'].map(id => player(id)), ...patch });
async function fixture(chance = () => 0) {
  const table = new SocialController(chance), members = [];
  for (const [index, character] of Object.keys(dialogues).entries()) {
    const facial = new FacialController(new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture() })), character, p => p, async () => new Texture());
    await facial.loadTextures(); const c = new ReactionController(facial); table.register(['a', 'b', 'c'][index], c, character); members.push(c);
  }
  return { table, members, dispose: () => members.forEach(c => c.dispose()) };
}

test('three short alternatives for all ten events, specific to each character, without clipped words', () => {
  const all = new Set();
  for (const catalogue of Object.values(dialogues)) for (const event of Object.keys(dialogueEvents)) {
    assert.equal(catalogue[event].length, 3);
    for (const phrase of catalogue[event]) {
      assert(phrase.length <= 21, phrase); assert(!all.has(phrase), phrase); all.add(phrase);
      assert(phrase.split(/\s+/).every(word => word.length <= 12));
    }
  }
  assert.equal(all.size, 90);
});

test('least-recent selection consumes every alternative first, never repeats consecutively and isolates instances', () => {
  for (const character of Object.keys(dialogues)) for (const event of Object.keys(dialogueEvents)) {
    const picker = new DialogueSelector(character), seen = [];
    for (let i = 0; i < 30; i++) { const text = picker.select(event, '...'); assert.notEqual(text, seen.at(-1)); seen.push(text); }
    assert.equal(new Set(seen.slice(0, 3)).size, 3);
    const another = new DialogueSelector(character); assert.equal(another.last, '');
    picker.reset(); assert.equal(picker.select(event, '...'), another.select(event, '...'));
  }
});

test('missing character or unsupported locale keeps the localized fallback without a phrase draw', () => {
  const picker = new DialogueSelector('missing');
  assert.equal(picker.select('victory', 'Ganhei!'), 'Ganhei!');
  assert.equal(new DialogueSelector('ana').select('victory', 'I won!', 'en'), 'I won!');
});

test('phrase selection runs only after local visibility, priority and global admission, with safe empty fallback', () => {
  const bubble = new BubbleController(); let draws = 0; const choose = () => (draws++, 'Frase curta');
  bubble.gate = () => false; assert.equal(bubble.show('Boa!', 0, 2, 2, true, choose), false); assert.equal(draws, 0);
  bubble.gate = () => true; bubble.setVisible(false); bubble.show('Boa!', 0, 2, 2, true, choose); assert.equal(draws, 0);
  bubble.setVisible(true); bubble.show('Ganhei!', 0, 3, 3); bubble.show('Boa!', 1, 2, 2, true, choose); assert.equal(draws, 0);
  bubble.tick(4); assert(bubble.show('Boa!', 4, 2, 2, true, choose)); assert.equal(draws, 1);
  assert.equal(bubble.getSnapshot().text, 'Frase curta');
  bubble.clear(); bubble.show('Boa!', 5, 2, 2, true, () => ''); assert.equal(bubble.getSnapshot().text, 'Boa!');
});

test('real public events select the correct personality; wording cannot bypass 10s/30s cooldowns', async () => {
  const f = await fixture(); f.table.observe(snapshot(), 0);
  f.table.observe(snapshot({ revision: 2, players: [player('a', { discarded: 1 }), player('b'), player('c')] }), 1);
  assert(dialogues.igor.goodPlay.includes(f.members[0].bubble.getSnapshot().text));
  f.table.observe(snapshot({ revision: 3, turn: 2, players: [player('a', { discarded: 1 }), player('b', { discarded: 1 }), player('c')] }), 2);
  assert.equal(f.table.lastDialogue('b'), ''); assert.equal(f.members[1].facial.getSnapshot().selected, 'happy');
  f.members.forEach(c => c.tick(40));
  f.table.observe(snapshot({ revision: 4, turn: 3, players: [player('a', { discarded: 1 }), player('b', { discarded: 2 }), player('c')] }), 40);
  assert(dialogues.ana.goodPlay.includes(f.members[1].bubble.getSnapshot().text));
  f.members.forEach(c => c.tick(55));
  f.table.observe(snapshot({ revision: 5, turn: 4, players: [player('a', { discarded: 1 }), player('b', { discarded: 3 }), player('c')] }), 55);
  assert.equal(f.members[1].bubble.getSnapshot().text, ''); // original semantic message still has its 30s cooldown
  assert.equal(f.members[1].facial.getSnapshot().selected, 'happy'); f.dispose();
});

test('special victory retains priority and character selection; defeat remains silent and facial', async () => {
  const f = await fixture(); f.table.observe(snapshot(), 0);
  f.table.observe(snapshot({ revision: 2, players: [player('a', { discarded: 1 }), player('b'), player('c')] }), 1);
  f.table.observe(snapshot({ revision: 3, players: [player('a', { discarded: 1 }), player('b'), player('c', { winner: true, place: 1 })] }), 2);
  assert(dialogues.rogerio.victory.includes(f.members[2].bubble.getSnapshot().text)); assert.equal(f.members[0].bubble.getSnapshot().text, '');
  assert.equal(f.members[2].bubble.getSnapshot().priority, 3);
  f.table.observe(snapshot({ revision: 4, finished: true, players: [player('a', { discarded: 1, place: 2 }), player('b', { place: 3 }), player('c', { winner: true, place: 1 })] }), 3);
  assert.equal(f.members[0].facial.getSnapshot().selected, 'sad'); assert.equal(f.members[0].bubble.getSnapshot().text, ''); f.dispose();
});

test('25%/40% draws are unchanged and rejected events do not consume dialogue history', async () => {
  for (const value of [.2499, .25]) {
    const calls = [], f = await fixture(key => { calls.push(key); return key.endsWith(':bubble') ? value : key.endsWith(':observe') ? .4 : 0; });
    f.table.observe(snapshot(), 0); f.table.observe(snapshot({ revision: 2, players: [player('a', { discarded: 2 }), player('b'), player('c')] }), 1);
    assert.equal(calls.filter(k => k.endsWith(':bubble')).length, 1); assert.equal(calls.filter(k => k.endsWith(':observe')).length, 1);
    assert.equal(calls.filter(k => k.endsWith(':who')).length, 0);
    assert.equal(!!f.table.lastDialogue('a'), value < .25); assert.equal(f.members[0].facial.getSnapshot().selected, 'veryHappy'); f.dispose();
  }
});

test('debug lists and varies each event without touching a frozen game snapshot or the face', async () => {
  const f = await fixture(), state = snapshot(); state.players.forEach(Object.freeze); Object.freeze(state.players); Object.freeze(state);
  const saved = JSON.stringify(state); f.table.observe(state, 0);
  for (const [index, character] of Object.keys(dialogues).entries()) for (const event of Object.keys(dialogueEvents)) {
    const id = ['a', 'b', 'c'][index], c = f.members[index]; const face = c.facial.getSnapshot().selected;
    assert.deepEqual(f.table.dialogueOptions(id, event), dialogues[character][event]);
    f.members.forEach(c => c.bubble.clear()); assert(f.table.testDialogue(id, event, 1, 1));
    assert.equal(c.bubble.getSnapshot().text, dialogues[character][event][1]); assert.equal(c.facial.getSnapshot().selected, face);
    assert(f.table.testDialogue(id, event, 2)); assert.notEqual(c.bubble.getSnapshot().text, dialogues[character][event][1]);
  }
  assert.equal(JSON.stringify(state), saved); f.dispose();
});

test('existing simulated-event controls use character dialogue while preserving their facial mapping', async () => {
  const f = await fixture();
  for (const [index, character] of Object.keys(dialogues).entries()) for (const [event, category, face] of [['goodPlay', 'goodPlay', 'happy'], ['opponentDiscard', 'opponentGreat', 'surprised'], ['opponentNear', 'opponentNear', 'thinking'], ['effect', 'effect', 'surprised'], ['victory', 'victory', 'veryHappy'], ['defeat', 'defeat', 'sad']]) {
    f.members.forEach(c => c.bubble.clear()); f.table.simulate(['a', 'b', 'c'][index], event, 100);
    assert(dialogues[character][category].includes(f.members[index].bubble.getSnapshot().text));
    assert.equal(f.members[index].facial.getSnapshot().selected, face);
  }
  f.dispose();
});
