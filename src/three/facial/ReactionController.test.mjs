import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Mesh, MeshStandardMaterial, Texture } from 'three';
import { FacialController } from './FacialController.ts';
import { ReactionController } from './ReactionController.ts';
import { BubbleController } from './BubbleController.ts';
import { reactionMap } from './reactionMap.ts';
const snapshot = (patch = {}) => Object.freeze({ playerId: 'igor', epoch: 'a', revision: 1, turn: 1,
  active: false, winner: false, finished: false, bought: 0, discarded: 0, skipped: 0,
  rollId: 0, resolved: false, rolling: false, playable: false, doubles: false,
  connected: true, effectsUsed: 0, effectsTotal: 0, ...patch });
async function setup() {
  const mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture({ width: 2048, height: 2048 }) }));
  const facial = new FacialController(mesh, 'igor', p => p, async () => new Texture({ width: 2048, height: 2048 }));
  await facial.loadTextures(); return new ReactionController(facial);
}
test('confirmed public events map to facial emotion plus matching short bubble, with timed return', async () => {
  const cases = [
    [{ active: true }, undefined, 'thinking'], [{ discarded: 1 }, 5, 'goodPlay'],
    [{ discarded: 1 }, 2, 'greatPlay'], [{ bought: 1 }, 6, 'setback'],
    [{ skipped: 1 }, 6, 'setback'], [{ effectsUsed: 1, effectsTotal: 1 }, 5, 'goodPlay'],
    [{ effectsTotal: 1 }, 5, 'surprise'], [{ winner: true, placed: true, place: 1 }, 0, 'victory'],
    [{ finished: true }, 4, 'defeat'], [{ placed: true, place: 2 }, 0, 'defeat'],
  ];
  for (const [patch, count, event] of cases) {
    const c = await setup(); c.observe(snapshot(), 0, 7);
    c.observe(snapshot({ revision: 2, ...patch }), 1, count);
    assert.equal(c.getSnapshot().event, event); assert.equal(c.facial.getSnapshot().selected, reactionMap[event].expression);
    assert.equal(c.bubble.getSnapshot().text, reactionMap[event].bubble);
    c.tick(10); assert.equal(c.bubble.getSnapshot().text, '');
    assert.equal(c.facial.getSnapshot().selected, patch.active ? 'thinking' : 'neutral'); c.dispose();
  }
});
test('state waiting, dealing, rolls and hidden-card hints cannot manufacture emotional events or confusion', async () => {
  const c = await setup(); c.observe(snapshot({ dealing: true }), 0, 7); assert.equal(c.facial.getSnapshot().selected, 'neutral');
  c.observe(snapshot({ revision: 2, active: true }), 1, 7); c.tick(4); assert.equal(c.facial.getSnapshot().selected, 'thinking');
  c.observe(snapshot({ revision: 3, active: true, rollId: 3, resolved: true, playable: true, doubles: true }), 5, 7);
  assert.equal(c.getSnapshot().event, null); assert.equal(c.bubble.getSnapshot().text, '');
  c.observe(snapshot({ revision: 4, active: false }), 6, 7); assert.equal(c.facial.getSnapshot().selected, 'neutral'); c.dispose();
});
test('victory priority, duplicates, old revisions, retired matches and reconnections cannot replay history', async () => {
  const c = await setup(); c.observe(snapshot(), 0);
  c.observe(snapshot({ revision: 2, winner: true }), 1); assert.equal(c.getSnapshot().event, 'victory');
  assert.equal(c.play('thinking', 1.1, 'jogo'), false);
  c.observe(snapshot({ revision: 1, bought: 1 }), 1.2); assert.equal(c.getSnapshot().event, 'victory');
  c.tick(5); c.observe(snapshot({ revision: 3, winner: true }), 6); assert.equal(c.getSnapshot().event, null);
  c.observe(snapshot({ epoch: 'b' }), 7); c.observe(snapshot({ epoch: 'a', revision: 99, bought: 2 }), 8); assert.equal(c.getSnapshot().event, null);
  c.observe(snapshot({ epoch: 'b', revision: 2, connected: false }), 9);
  c.observe(snapshot({ epoch: 'b', revision: 3, bought: 5 }), 10); assert.equal(c.getSnapshot().event, null); c.dispose();
});
test('manual debug consumes events without dispatching game actions and resumes without replay', async () => {
  const c = await setup(); c.observe(snapshot(), 0);
  c.manualSelect('confused'); c.observe(snapshot({ revision: 2, discarded: 1 }), 1, 6);
  assert.equal(c.facial.getSnapshot().selected, 'confused'); assert.equal(c.getSnapshot().event, null);
  c.setAutomatic(true); assert.equal(c.facial.getSnapshot().selected, 'neutral');
  c.simulate('defeat', 2); assert.equal(c.facial.getSnapshot().selected, 'sad');
  assert.equal(c.bubble.getSnapshot().text, 'Poxa...'); c.tick(6); assert.equal(c.facial.getSnapshot().selected, 'neutral'); c.dispose();
});
test('bubbles expire, replace only by allowed priority, hide completely and never accumulate', () => {
  const b = new BubbleController(); b.show('Aí sim!', 0, 2, 5);
  assert.equal(b.show('...', .2, 2, 1), false); assert.equal(b.getSnapshot().text, 'Aí sim!');
  b.tick(2.01); assert.equal(b.getSnapshot().text, '');
  b.show('?', 3, 1, 1); b.show('!', 3.2, 1, 2); assert.equal(b.getSnapshot().text, '!');
  b.setVisible(false); assert.equal(b.getSnapshot().text, ''); assert.equal(b.show('Boa!', 4), false);
  b.setVisible(true); b.show('Boa!', 4); b.clear(); assert.equal(b.getSnapshot().text, ''); b.dispose();
});

test('late on-demand textures cannot overwrite a newer reaction, expired event, manual choice or disposed instance', async () => {
  const mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture() }));
  const requests = new Map();
  const facial = new FacialController(mesh, 'igor', p => p, url => new Promise(resolve => requests.set(url, resolve)));
  const c = new ReactionController(facial);
  const complete = async name => {
    const request = [...requests].find(([url]) => url.endsWith('/' + name + '.png'));
    assert.ok(request, name); request[1](new Texture());
    await facial.loadTextures([name === 'very-happy' ? 'veryHappy' : name]);
    await Promise.resolve();
  };
  c.play('goodPlay', 0); await Promise.resolve();
  c.play('defeat', .1); await Promise.resolve();
  await complete('happy-v2'); assert.equal(facial.getSnapshot().selected, 'neutral');
  await complete('sad'); assert.equal(facial.getSnapshot().selected, 'sad');
  assert.equal(c.bubble.getSnapshot().text, 'Poxa...');
  c.tick(4); c.play('surprise', 5); await Promise.resolve();
  c.tick(8); await complete('surprised');
  assert.equal(facial.getSnapshot().selected, 'neutral'); assert.equal(c.bubble.getSnapshot().text, '');
  c.play('confusion', 8); await Promise.resolve(); c.manualSelect('sad'); await complete('confused');
  assert.equal(facial.getSnapshot().selected, 'sad');
  c.play('victory', 10); await Promise.resolve(); c.dispose(); await complete('very-happy');
  assert.equal(mesh.material.map.name, '');
});

test('resuming automatic mode while the baseline atlas loads still applies the latest confirmed state', async () => {
  let resolve;
  const mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture() }));
  const facial = new FacialController(mesh, 'igor', p => p, () => new Promise(done => { resolve = done; }));
  const c = new ReactionController(facial);
  c.observe(snapshot({ active: true }), 0, 7); await Promise.resolve();
  c.setAutomatic(false); c.setAutomatic(true);
  resolve(new Texture()); await facial.loadTextures(['thinking']); await Promise.resolve();
  assert.equal(facial.getSnapshot().selected, 'thinking'); c.dispose();
});

test('a manual bubble owns its full duration independently from the prior reaction timer', async () => {
  const c = await setup(); c.simulate('victory', 0);
  c.showBubble('Texto próprio', 1, 5, 5); c.tick(3.1);
  assert.equal(c.facial.getSnapshot().selected, 'veryHappy');
  assert.equal(c.bubble.getSnapshot().text, 'Texto próprio');
  assert.equal(c.getSnapshot().event, null); c.tick(6.01);
  assert.equal(c.bubble.getSnapshot().text, ''); c.dispose();
});
