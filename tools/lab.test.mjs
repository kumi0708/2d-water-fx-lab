// ブラウザなしで確かめられる約束ごと: 波が暴れない、玉が浮く、設定と文言がそろっている
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Water, N } from '../docs/js/waves.mjs';
import { Ball, Spray, School, submerged, RADIUS } from '../docs/js/actors.mjs';
import { settings, defaults, board, isColor, toLinear, toHex } from '../docs/js/settings.mjs';
import { looks } from '../docs/js/looks.mjs';
import { words, layers, parents } from '../docs/js/text.mjs';

const peak = w => w.h.reduce((m, h) => Math.max(m, Math.abs(h)), 0);
const run = (w, n, each = () => {}) => { for (let i = 0; i < n; i++) { each(i); w.step(); } };

test('何もしなければ水面は平らなまま', () => { const w = new Water(); run(w, 300); assert.equal(peak(w), 0); });
test('着水の波は左右同じ速さで広がる', () => {
  const w = new Water(); w.impact(0, 1); run(w, 40);
  for (let i = 0; i < N / 2; i++) assert.ok(Math.abs(w.h[i] - w.h[N - 1 - i]) < 2e-4);
  assert.ok(peak(w) > 0.005);
});
test('強くたたき続けても発散せず、やめれば静まる', () => {
  const w = new Water(); run(w, 600, i => { if (i % 6 === 0) w.impact(Math.sin(i) * 1.2, 1.25); });
  assert.ok(peak(w) < 0.5); assert.ok(w.h.every(Number.isFinite));
  run(w, 1200); assert.ok(peak(w) < 0.004, `残り ${peak(w)}`);
});
test('波の強さが 0 なら、たたいても動かない（氷）', () => { const w = new Water(); w.strength = 0; w.impact(0, 1); run(w, 60); assert.equal(peak(w), 0); });
test('沈んだ面積: 真上で 0、半分で 1/2、沈みきって 1', () => {
  assert.ok(Math.abs(submerged(-RADIUS, RADIUS)) < 1e-9); assert.ok(Math.abs(submerged(0, RADIUS) - 0.5) < 1e-9); assert.ok(Math.abs(submerged(RADIUS, RADIUS) - 1) < 1e-9);
});
test('落とした玉は浮き、しぶきと泡は消え、魚は水の中にいる', () => {
  const w = new Water(), b = new Ball(), s = new Spray(), f = new School(); let most = 0;
  run(w, 1500, () => { b.step(w, s); s.step(w); f.step(b, w); most = Math.max(most, s.drops.length); });
  assert.ok(most > 100); assert.equal(s.drops.length, 0); assert.equal(s.bubbles.length, 0);
  assert.ok(Math.abs(b.y) < RADIUS * 0.6, `y=${b.y}`); assert.ok(Math.abs(submerged(-b.y, RADIUS) - 0.40) < 0.06);
  for (const x of f.fish) assert.ok(x.y < 0.02 && x.y > -0.36 && Math.abs(x.x) < 1.7, `${x.x}, ${x.y}`);
});
test('画風に書いた設定は、すべて実在し、型と範囲が合う', () => {
  assert.equal(looks.length, 9); assert.equal(new Set(looks.map(l => l.id)).size, 9);
  const map = new Map(settings.map(s => [s[0], s])); assert.equal(map.size, settings.length);
  for (const look of looks) for (const [key, value] of Object.entries(look.settings)) {
    const s = map.get(key); assert.ok(s, `${look.id}.${key}`); assert.equal(typeof value, typeof defaults[key], `${look.id}.${key}`);
    if (isColor(value)) assert.match(value, /^#[0-9a-f]{6}$/); else assert.ok(value >= s[4] && value <= s[5], `${look.id}.${key}=${value}`);
  }
  for (const key of board) assert.ok(map.has(key));
});
test('すべての設定がシェーダーか計算で使われている', () => {
  const code = ['scene.glsl', 'water.glsl', 'finish.glsl', 'renderer', 'main'].map(n => readFileSync(new URL(`../docs/js/${n}.mjs`, import.meta.url), 'utf8')).join('\n');
  for (const [key] of settings) assert.match(code, new RegExp(`\\b${key}\\b`), key);
});
test('日本語と英語の文言がそろっている', () => {
  const shape = o => typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o;
  assert.deepEqual(shape(words.ja), shape(words.en)); assert.equal(layers.length, 11);
  for (const [, text] of layers) assert.ok(text.ja.length === 2 && text.en.length === 2);
  for (const l of looks) assert.ok(l.ja && l.en && l.about.ja && l.about.en);
  const keys = layers.map(l => l[0]); for (const [a, b] of Object.entries(parents)) assert.ok(keys.indexOf(b) < keys.indexOf(a));
});
test('色の往復で値が変わらない', () => { for (const c of ['#000000', '#12757a', '#ffffff', '#ff5a0c']) assert.equal(toHex(toLinear(c)), c); });
