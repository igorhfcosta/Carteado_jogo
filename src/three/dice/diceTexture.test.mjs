import test from 'node:test';
import assert from 'node:assert/strict';
import { createDieDefinition } from './diceGeometry.ts';
import { createDieTexture } from './diceTexture.ts';

// Record actual canvas drawing commands without requiring a browser in the unit suite.
function draw(sides, result) {
  const labels = [], marks = [], fills = [], stack = [];
  const context = {
    globalAlpha: 1, fillStyle: '', font: '',
    save() { stack.push({ globalAlpha: this.globalAlpha, fillStyle: this.fillStyle, font: this.font }); },
    restore() { Object.assign(this, stack.pop()); },
    translate() {}, rotate() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, arc() {},
    createLinearGradient() { return { addColorStop() {} }; },
    fillText(value) { labels.push({ value: Number(value), alpha: this.globalAlpha, color: this.fillStyle, font: this.font }); },
    fillRect(x, y, width, height) { if (width === 22 && height === 2) marks.push({ alpha: this.globalAlpha, color: this.fillStyle, label: labels.at(-1).value }); },
    fill() { fills.push(this.globalAlpha); },
  };
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try { return { texture: createDieTexture(createDieDefinition(sides), result), labels, marks, fills }; }
  finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; }
}

for (const sides of [8, 10]) {
  for (let result = 1; result <= sides; result++) {
    test(`D${sides} result ${result}: only its face label is primary, with unchanged value/font/6-9 mark`, () => {
      const normal = draw(sides), shown = draw(sides, result);
      try {
        assert.equal(shown.labels.length, sides);
        assert.deepEqual(shown.labels.filter(label => label.alpha === 1).map(label => label.value), [result]);
        assert(shown.labels.filter(label => label.value !== result).every(label => label.alpha > 0 && label.alpha <= .25));
        assert.deepEqual(shown.labels.map(({ alpha, ...label }) => label), normal.labels.map(({ alpha, ...label }) => label));
        assert(normal.labels.every(label => label.alpha === 1), 'launch texture keeps all labels normal');
        for (const mark of shown.marks) {
          const label = shown.labels.find(label => label.value === mark.label);
          assert.equal(mark.alpha, label.alpha);
          assert.equal(mark.color, label.color);
        }
        assert.deepEqual(shown.marks.map(mark => mark.label).sort(), sides === 10 ? [6, 9] : [6]);
      } finally { normal.texture.dispose(); shown.texture.dispose(); }
    });
  }
}

test('D4 vertex highlighting and D6 pips retain their existing appearance', () => {
  const d4 = draw(4, 3), d6 = draw(6), d6Selected = draw(6, 6);
  try {
    assert.equal(d4.labels.filter(label => label.value === 3).length, 3);
    assert(d4.labels.filter(label => label.value === 3).every(label => label.alpha === 1 && label.font.includes('35px')));
    assert(d4.labels.filter(label => label.value !== 3).every(label => label.alpha === .35 && label.font.includes('27px')));
    assert.deepEqual(d6Selected.fills, d6.fills);
    assert.equal(d6.fills.length, 21);
    assert(d6.fills.every(alpha => alpha === 1));
  } finally { d4.texture.dispose(); d6.texture.dispose(); d6Selected.texture.dispose(); }
});
