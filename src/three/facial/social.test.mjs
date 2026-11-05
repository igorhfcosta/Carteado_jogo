import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, BufferGeometry, MeshStandardMaterial, Texture } from 'three';
import { SocialController, eventChance } from './SocialController.ts';
import { FacialController } from './FacialController.ts';
import { ReactionController } from './ReactionController.ts';
import { TexturePool } from './TexturePool.ts';
import { placeBubble, overlaps } from './bubblePlacement.ts';
const player = (id, patch = {}) => ({ id, active: false, count: 7, discarded: 0, bought: 0, skipped: 0, effects: 0, winner: false, ...patch });
const snapshot = (patch = {}) => ({ epoch: 'a', revision: 1, turn: 1, connected: true, dealing: false, finished: false, players: ['a', 'b', 'c', 'd'].map(id => player(id)), ...patch });
async function fixture(random = () => 0) {
  const table = new SocialController(random), members = [];
  for (const id of ['a', 'b', 'c', 'd']) {
    const facial = new FacialController(new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture() })), 'igor', p => p, async () => new Texture());
    await facial.loadTextures(); const c = new ReactionController(facial); table.register(id, c); members.push(c);
  }
  return { table, members, dispose: () => members.forEach(c => c.dispose()) };
}

test('one 40% trial per public event selects at most one observer; 25% controls only the bubble', async () => {
  for (const [observe, bubbles, expected] of [[.3999, .2499, 1], [.4, .2499, 0], [.01, .25, 1]]) {
    let trials = 0; const f = await fixture(key => key.endsWith(':observe') ? (trials++, observe) : key.endsWith(':bubble') ? bubbles : .8);
    f.table.observe(snapshot(), 0);
    f.table.observe(snapshot({ revision: 2, players: [player('a', { discarded: 3, count: 4 }), player('b'), player('c'), player('d')] }), 1);
    assert.equal(trials, 1); assert.equal(f.members.filter((c, i) => i > 0 && c.getSnapshot().event).length, expected);
    assert.equal(f.members[0].facial.getSnapshot().selected, 'veryHappy');
    assert.equal(f.members.filter(c => c.bubble.getSnapshot().text).length, bubbles < .25 ? 1 : 0); f.dispose();
  }
});

test('global 10-second bubble gap, priority, repetition and blocked bubble never prevent facial emotion', async () => {
  const f = await fixture(); const [a, b] = f.members; f.table.observe(snapshot(), 0);
  assert(a.bubble.show('Boa!', 1, 2.5, 2, true));
  assert.equal(b.bubble.show('Opa!', 2, 2.5, 2, true), false);
  b.play('setback', 2, 'jogo', { priority: 2 }); assert.equal(b.facial.getSnapshot().selected, 'frustrated');
  assert.equal(b.bubble.getSnapshot().text, '');
  assert(b.bubble.show('Ganhei!', 2, 3, 3, true)); assert.equal(a.bubble.getSnapshot().text, '');
  assert.equal(a.bubble.show('Boa!', 3, 2.5, 2, true), false);
  b.tick(10); assert(a.bubble.show('Aí sim!', 11, 2, 2, true));
  a.tick(14); assert.equal(a.bubble.show('Boa!', 22, 2, 2, true), false); // same speaker/message <30s
  f.dispose();
});

test('public effects use actual consequences, confirmed ranking and no inference from dice or hidden cards', async () => {
  const f = await fixture(() => 1); f.table.observe(snapshot(), 0);
  f.table.observe(snapshot({ revision: 2, effect: 'reroll', players: [player('a', { effects: 1 }), player('b', { skipped: 1 }), player('c'), player('d')] }), 1);
  assert.equal(f.members[0].facial.getSnapshot().selected, 'thinking'); assert.equal(f.members[1].facial.getSnapshot().selected, 'frustrated');
  f.table.observe(snapshot({ revision: 3, players: [player('a', { effects: 1, winner: true, place: 1 }), player('b', { skipped: 1 }), player('c'), player('d')] }), 4);
  assert.equal(f.members[0].facial.getSnapshot().selected, 'veryHappy');
  assert.equal(f.members[1].facial.getSnapshot().selected, 'frustrated'); // game can continue for ranking
  f.table.observe(snapshot({ revision: 4, finished: true, players: [player('a', { effects: 1, winner: true, place: 1 }), player('b', { skipped: 1, place: 2 }), player('c', { place: 3 }), player('d', { place: 4 })] }), 6);
  for (const c of f.members.slice(1)) assert.equal(c.facial.getSnapshot().selected, 'sad');
  assert.equal(f.members.filter(c => c.bubble.getSnapshot().text).length, 1); f.dispose();
});

test('duplicate revisions, retired epochs, reconnect history and manual mode never replay social events', async () => {
  const f = await fixture(), base = snapshot(); f.table.observe(base, 0);
  const updated = snapshot({ revision: 2, players: [player('a', { discarded: 2, count: 5 }), player('b'), player('c'), player('d')] });
  f.table.observe(updated, 1); const state = f.members[0].getSnapshot();
  f.table.observe({ ...updated }, 2); assert.equal(f.members[0].getSnapshot(), state);
  f.table.observe(base, 3); assert.equal(f.members[0].getSnapshot(), state);
  f.table.observe(snapshot({ epoch: 'b' }), 4); f.table.observe({ ...updated, revision: 99 }, 5);
  f.members[0].manualSelect('confused');
  f.table.observe(snapshot({ epoch: 'b', revision: 2, connected: false }), 6);
  f.table.observe(snapshot({ epoch: 'b', revision: 3, players: [player('a', { bought: 4 }), player('b'), player('c'), player('d')] }), 7);
  assert.equal(f.members[0].facial.getSnapshot().selected, 'confused'); f.dispose();
});

test('manual testing remains one bubble globally and cannot alter a deeply frozen public snapshot', async () => {
  const f = await fixture(); const state = snapshot(); state.players.forEach(Object.freeze); Object.freeze(state.players); Object.freeze(state);
  f.table.observe(state, 0); const before = JSON.stringify(state);
  for (const event of ['thinking', 'goodPlay', 'setback', 'greatPlay', 'opponentDiscard', 'opponentNear', 'effect', 'victory', 'defeat']) f.table.simulate('a', event, 1);
  f.members[1].showBubble('Boa!', 2, 2, 3);
  assert.equal(f.members.filter(c => c.bubble.getSnapshot().text).length, 1); assert.equal(JSON.stringify(state), before); f.dispose();
});

test('seeded probability is stable per semantic id and is not biased by React rerenders', () => {
  let successes = 0; for (let i = 0; i < 10000; i++) { const key = `epoch:actor:discard:${i}:observe`; const r = eventChance(key); assert.equal(r, eventChance(key)); if (r < .4) successes++; }
  assert.ok(successes > 3800 && successes < 4200, successes);
});

test('safe content-sized placement avoids HUD, edges, maintains its side and suppresses impossible cases', () => {
  const bounds = { x: 0, y: 0, width: 390, height: 844 }, hud = [{ x: 60, y: 10, width: 270, height: 70 }];
  for (const x of [10, 195, 380]) for (const width of [64, 95, 210]) {
    const p = placeBubble({ x, y: 25 }, { width, height: 46 }, bounds, hud);
    if (p) { assert(!overlaps(p, hud[0])); assert(p.x >= 10 && p.x + p.width <= 380); assert(p.y >= 10 && p.y + p.height <= 834); }
  }
  assert.equal(placeBubble({ x: 100, y: 100 }, { width: 90, height: 50 }, bounds, [bounds]), null);
  const a = placeBubble({ x: 150, y: 200 }, { width: 90, height: 50 }, bounds, []);
  const b = placeBubble({ x: 151, y: 201 }, { width: 90, height: 50 }, bounds, [], a); assert.equal(a.slot, b.slot);
});

test('compatible patch textures are shared; neutral stays original; last instance and late leases dispose safely', async () => {
  const pool = new TexturePool(), original = new MeshStandardMaterial({ map: new Texture() }); let loads = 0, disposed = 0;
  const make = () => new FacialController(new Mesh(new BufferGeometry(), original), 'ana', p => p,
    async () => { loads++; const t = new Texture({ width: 1367, height: 1016 }); t.addEventListener('dispose', () => disposed++); return t; },
    { patchRect: [.1, .2, .3, .4], pool });
  const a = make(), b = make(); await Promise.all([a.loadTextures(['happy', 'closed']), b.loadTextures(['happy', 'closed'])]);
  assert.equal(loads, 3); a.select('happy'); b.select('happy');
  assert.equal(a.material.map, original.map); assert.equal(a.eyelids.uniforms.facialEmotionMap.value, b.eyelids.uniforms.facialEmotionMap.value);
  a.select('neutral'); assert.equal(a.eyelids.uniforms.facialEmotionWeight.value, 0);
  a.dispose(); assert.equal(disposed, 0); b.dispose(); assert.equal(disposed, 3); assert.equal(pool.size, 0);
  let resolve; const lease = pool.acquire('late', () => new Promise(done => { resolve = done; }));
  await Promise.resolve(); lease.release(); const t = new Texture(); t.addEventListener('dispose', () => disposed++); resolve(t); await lease.promise;
  assert.equal(disposed, 4); assert.equal(pool.size, 0);
});

test('bounded runtime cache retains closed/active maps and releases least-recent unused leases', async () => {
  const pool = new TexturePool(); let disposed = 0;
  const c = new FacialController(new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture() })), 'igor', p => p,
    async () => { const t = new Texture(); t.addEventListener('dispose', () => disposed++); return t; }, { patchRect: [0, 0, 1, 1], pool });
  c.setCacheLimit(3); await c.loadTextures(['closed', 'happy', 'thinking']); c.select('happy');
  await c.loadTextures(['sad']); assert(c.getSnapshot().available.includes('happy')); assert(c.getSnapshot().available.includes('closed'));
  assert(!c.getSnapshot().available.includes('thinking')); assert.equal(pool.size, 4); assert.equal(disposed, 1);
  c.select('sad'); c.setCacheLimit(Infinity); await c.loadTextures(); assert.equal(pool.size, 9);
  c.setCacheLimit(3); assert.equal(pool.size, 4); assert(c.getSnapshot().available.includes('sad'));
  c.dispose(); assert.equal(pool.size, 0);
});
