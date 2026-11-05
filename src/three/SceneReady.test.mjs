import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { Group } from 'three';
import { sceneInstancesPrepared } from './scenePreparation.ts';

// Exercise the actual component while controlling the renderer's first frame,
// React's passive effect, and the asynchronous GPU result independently.
const source = ts.transpileModule(fs.readFileSync(new URL('./SceneReady.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
function harness({ prepared = true, compile } = {}) {
  const scene = new Group(), avatar = new Group(); avatar.name = 'avatar-bot';
  avatar.userData.presentationPrepared = prepared; scene.add(avatar);
  let effect, frame, ref, error = null, calls = 0, ready = 0, invalidations = 0;
  const after = new Set();
  const gl = { compileAsync() { calls++; return compile ? compile() : Promise.resolve(); } };
  const dependencies = {
    react: {
      useRef: value => ref ??= { current: value },
      useState: () => [error, value => { error = value; }],
      useEffect: callback => { effect = callback; },
    },
    '@react-three/fiber': {
      useThree: () => ({ scene, gl, camera: {}, invalidate: () => invalidations++ }),
      useFrame: callback => { frame = callback; },
      addAfterEffect: callback => { after.add(callback); return () => after.delete(callback); },
    },
    './scenePreparation': { sceneInstancesPrepared },
  };
  const context = { exports: {}, Error, require: id => {
    assert(id in dependencies, `Unexpected dependency: ${id}`); return dependencies[id];
  } };
  vm.runInNewContext(source, context);
  const render = () => context.exports.SceneReady({ onReady: () => ready++, opponentIds: ['bot'], human: false });
  render();
  return { scene, avatar, render, mount: () => effect(), frame: () => frame(),
    after: () => [...after].forEach(callback => callback()),
    get calls() { return calls; }, get ready() { return ready; }, get invalidations() { return invalidations; } };
}

test('first renderer frame before the passive effect cannot lose a fast compilation result', async () => {
  const h = harness();
  h.frame(); await Promise.resolve();
  assert.equal(h.calls, 0, 'compilation must wait until its completion can be accepted');
  const unmount = h.mount(); h.frame(); await Promise.resolve();
  assert.equal(h.calls, 1); assert.equal(h.invalidations, 1);
  h.after(); assert.equal(h.ready, 0, 'compilation alone is not a rendered frame');
  h.frame(); h.after(); assert.equal(h.ready, 1);
  assert.equal(h.scene.userData.presentationReady, true);
  h.frame(); h.after(); assert.equal(h.ready, 1); assert.equal(h.calls, 1); unmount();
});

test('StrictMode setup/cleanup/setup and pending instance poses keep the real readiness gates', async () => {
  const h = harness({ prepared: false });
  h.frame(); const cleanup = h.mount(); cleanup(); h.frame(); assert.equal(h.calls, 0);
  const unmount = h.mount(); h.frame(); h.after(); assert.equal(h.calls, 0); assert.equal(h.ready, 0);
  h.avatar.userData.presentationPrepared = true;
  h.frame(); await Promise.resolve(); h.frame(); h.after(); assert.equal(h.ready, 1); unmount();
});

test('pending GPU compilation prevents entry; completion after unmount cannot notify', async () => {
  let resolve;
  const h = harness({ compile: () => new Promise(done => { resolve = done; }) });
  const unmount = h.mount(); h.frame(); h.frame(); h.after();
  assert.equal(h.calls, 1); assert.equal(h.ready, 0); assert.equal(h.invalidations, 0);
  unmount(); resolve(); await Promise.resolve(); h.frame(); h.after();
  assert.equal(h.ready, 0); assert.equal(h.invalidations, 0);
});

test('GPU compilation errors still propagate to the existing scene error boundary', async () => {
  const failure = new Error('Shader compilation failed');
  const h = harness({ compile: () => Promise.reject(failure) });
  const unmount = h.mount(); h.frame(); await Promise.resolve();
  assert.throws(h.render, error => error === failure);
  assert.equal(h.ready, 0); unmount();
});
