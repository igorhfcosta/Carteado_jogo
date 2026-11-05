import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Mesh, MeshStandardMaterial, Texture, SRGBColorSpace, NearestFilter } from 'three';
import { FacialController } from './FacialController.ts';

function fixture(load) {
  const originalMap = new Texture({ width: 2048, height: 2048 });
  originalMap.flipY = false; originalMap.colorSpace = SRGBColorSpace; originalMap.magFilter = NearestFilter;
  const original = new MeshStandardMaterial({ map: originalMap, roughness: .9 });
  const geometry = new BufferGeometry();
  const mesh = new Mesh(geometry, original), other = new Mesh(geometry, original);
  const controller = new FacialController(mesh, 'igor', path => `/base/${path}`,
    load ?? (async () => new Texture({ width: 2048, height: 2048 })));
  return { controller, mesh, other, original, originalMap, geometry };
}

test('neutral uses the exact original map; switches isolate material and preserve geometry and sampling', async () => {
  const f = fixture();
  assert.notEqual(f.mesh.material, f.original);
  assert.equal(f.mesh.material.map, f.originalMap);
  await f.controller.loadTextures();
  for (const expression of ['closed', 'neutral', 'happy', 'veryHappy', 'neutral', 'thinking', 'confused', 'neutral', 'surprised', 'neutral', 'frustrated', 'sad', 'closed', 'neutral']) {
    f.controller.select(expression);
    assert.equal(f.controller.getSnapshot().active, expression);
    assert.equal(f.other.material, f.original); assert.equal(f.other.material.map, f.originalMap);
    assert.equal(f.mesh.geometry, f.geometry);
    assert.equal(f.mesh.material.map.flipY, false);
    assert.equal(f.mesh.material.map.colorSpace, SRGBColorSpace);
    assert.equal(f.mesh.material.map.magFilter, NearestFilter);
  }
  f.controller.dispose(); assert.equal(f.mesh.material, f.original);
});

test('manual and automatic blinks return to happy; rapid selection and reset cancel pending blink', async () => {
  const { controller: c } = fixture(); await c.loadTextures();
  c.select('happy'); c.blink(0); assert.equal(c.getSnapshot().active, 'closed');
  c.tick(.15); assert.equal(c.getSnapshot().active, 'happy');
  c.configure(true, 2, 1); c.tick(3); assert.equal(c.getSnapshot().active, 'closed');
  c.tick(3.15); assert.equal(c.getSnapshot().active, 'happy');
  c.blink(4); c.select('neutral'); c.tick(4.2); assert.equal(c.getSnapshot().active, 'neutral');
  c.tick(5); c.tick(5.15); assert.equal(c.getSnapshot().active, 'neutral');
  c.select('closed'); c.tick(7); assert.equal(c.getSnapshot().active, 'closed');
  c.restore(); c.tick(100); assert.equal(c.getSnapshot().active, 'neutral');
  assert.equal(c.getSnapshot().automatic, false); c.dispose();
});

test('loads are deduplicated, errors keep the original and retry loads only missing maps', async () => {
  let calls = 0, fail = true;
  const { controller: c, mesh, originalMap } = fixture(async url => {
    calls++; assert(url.startsWith('/base/'));
    if (url.endsWith('happy-v2.png') && fail) throw new Error('texture unavailable');
    return new Texture({ width: 2048, height: 2048 });
  });
  const a = c.loadTextures(), b = c.loadTextures(); await Promise.all([a, b]);
  assert.equal(calls, 9); assert.equal(c.getSnapshot().loaded, 8);
  assert(c.getSnapshot().available.includes('thinking'));
  assert(!c.getSnapshot().available.includes('happy'));
  assert.match(c.getSnapshot().errors[0], /texture unavailable/);
  c.select('happy'); assert.equal(mesh.material.map, originalMap);
  fail = false; await c.loadTextures(); assert.equal(calls, 10);
  assert.equal(c.getSnapshot().loaded, 9); assert.deepEqual(c.getSnapshot().errors, []);
  await c.loadTextures(); assert.equal(calls, 10); c.dispose();
});

test('unmount restores shared material and disposes late texture loads without disposing original', async () => {
  const pending = []; let derivedDisposals = 0, originalDisposals = 0, materialDisposals = 0;
  const { controller: c, mesh, original, originalMap } = fixture(() => new Promise(resolve => pending.push(resolve)));
  originalMap.addEventListener('dispose', () => originalDisposals++);
  c.material.addEventListener('dispose', () => materialDisposals++);
  const promise = c.loadTextures(); await Promise.resolve(); c.dispose(); c.dispose();
  for (const resolve of pending) {
    const texture = new Texture(); texture.addEventListener('dispose', () => derivedDisposals++); resolve(texture);
  }
  await promise; assert.equal(mesh.material, original); assert.equal(derivedDisposals, 9);
  assert.equal(originalDisposals, 0); assert.equal(materialDisposals, 1);
});

test('manual and automatic blinks honor the configured duration and restore every selected expression', async () => {
  const { controller: c } = fixture(); await c.loadTextures();
  c.setBlinkDuration(320, 0);
  for (const expression of ['neutral', 'happy', 'veryHappy', 'thinking', 'confused', 'surprised', 'frustrated', 'sad', 'closed']) {
    c.configure(false, 1, 0); c.select(expression); c.blink(1);
    c.tick(1.319); assert.equal(c.getSnapshot().active, 'closed');
    c.tick(1.321); assert.equal(c.getSnapshot().active, expression);
    c.configure(true, 1, 2); c.tick(3);
    assert.equal(c.getSnapshot().active, 'closed');
    c.tick(3.319); assert.equal(c.getSnapshot().active, 'closed');
    c.tick(3.321); assert.equal(c.getSnapshot().active, expression);
  }
  c.dispose();
});

test('the eyelid layer never replaces the emotional atlas, even when emotion changes during a blink', async () => {
  const { controller: c, mesh, other, original } = fixture(); await c.loadTextures();
  c.select('sad'); const sadness = mesh.material.map;
  c.blink(1); assert.equal(c.getSnapshot().active, 'closed');
  assert.equal(mesh.material.map, sadness); assert.equal(c.getSnapshot().selected, 'sad');
  assert.equal(c.eyelids.uniforms.igorBlinkWeight.value, 1);
  c.select('veryHappy', true); const celebration = mesh.material.map;
  assert.equal(c.getSnapshot().active, 'closed');
  c.tick(1.15); assert.equal(c.getSnapshot().selected, 'veryHappy'); assert.equal(mesh.material.map, celebration);
  assert.equal(c.eyelids.uniforms.igorBlinkWeight.value, 0); assert.equal(other.material, original); c.dispose();
});

test('runtime can load only common atlases and request a new expression without reloading any resource', async () => {
  const requests = []; const { controller: c } = fixture(async url => { requests.push(url); return new Texture({ width: 2048, height: 2048 }); });
  await c.loadTextures(['closed', 'thinking', 'happy']);
  assert.equal(requests.length, 4); assert.equal(c.getSnapshot().loaded, 4); assert(c.getSnapshot().blinkSupported);
  assert(!c.getSnapshot().available.includes('sad'));
  await Promise.all([c.loadTextures(['sad']), c.loadTextures(['sad'])]);
  assert.equal(requests.length, 5); assert.equal(c.getSnapshot().loaded, 5); c.dispose();
});

test('duration changes affect a blink already in progress; calibration is bounded and selection cancels it', async () => {
  const { controller: c } = fixture(); await c.loadTextures();
  c.select('thinking'); c.blink(1); c.setBlinkDuration(500, 1.1);
  c.tick(1.2); assert.equal(c.getSnapshot().active, 'closed');
  c.setBlinkDuration(60, 1.2); assert.equal(c.getSnapshot().active, 'thinking');
  c.setBlinkDuration(9999, 2); assert.equal(c.getSnapshot().blinkDurationMs, 600);
  c.setBlinkDuration(-1, 2); assert.equal(c.getSnapshot().blinkDurationMs, 60);
  c.setBlinkDuration(NaN, 2); assert.equal(c.getSnapshot().blinkDurationMs, 140);
  c.blink(3); c.select('frustrated'); c.tick(4); assert.equal(c.getSnapshot().active, 'frustrated');
  c.restore(); assert.equal(c.getSnapshot().active, 'neutral'); assert.equal(c.getSnapshot().automatic, false);
  c.dispose();
});
