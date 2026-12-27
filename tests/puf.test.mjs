import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { companionFor, companionName, MASCOT_OPTIONS, parseMascotId, PUF } from '../src/components/onboarding/mascotChoices.ts';
import { greetSmile, litDots, tailBeat } from '../src/components/onboarding/mascotMoments.ts';
import { pufAt, pufNose, pufScene, pufSize, pufStroke, PUF_X } from '../src/components/openAir/pufPlace.ts';

const near = (a, b, slack = 1e-9) => assert.ok(Math.abs(a - b) <= slack, `${a} is not ${b}`);

test('Puf lives only in Open Air and never replaces the chosen mascot', () => {
  assert.equal(companionFor('miso', true), 'puf');
  assert.equal(companionFor(null, true), 'puf');
  assert.equal(companionFor('miso', false), 'miso');
  assert.equal(companionFor(null, false), 'buti');
  // It can be neither picked nor stored, so a saved choice stays what it was.
  assert.equal(parseMascotId(PUF.id), null);
  assert.ok(!MASCOT_OPTIONS.some(({ id }) => id === PUF.id));
  assert.equal(companionName('puf', 'tr'), 'Puf');
  assert.equal(companionName('luma', 'en'), 'Luma');
});

test('The dots count thirds of a focus: none at the start, the third only at the end', () => {
  assert.deepEqual([0, 0.2, 1 / 3, 0.5, 2 / 3, 0.99, 1, 1.4].map(litDots), [0, 0, 1, 1, 2, 2, 3, 3]);
  for (const odd of [-1, NaN, undefined]) assert.equal(litDots(odd), 0);
  // The dial tells the progress in 24 steps; a third is not lost to rounding.
  assert.equal(litDots(8 / 24), 1);
  assert.equal(litDots(16 / 24), 2);
});

test('The tail and the smile rest exactly at both ends of a greeting', () => {
  for (const curve of [tailBeat, greetSmile]) for (const u of [-1, 0, 1, 2]) assert.equal(curve(u), 0);
  let peak = 0;
  for (let u = 0; u <= 1; u += 0.01) {
    peak = Math.max(peak, Math.abs(tailBeat(u)));
    const smile = greetSmile(u);
    assert.ok(smile >= 0 && smile <= 1);
  }
  assert.ok(peak > 0.8 && peak <= 1);
  assert.equal(greetSmile(0.5), 1);
});

test('Puf dives only for a running focus and keeps out of the numbers', () => {
  assert.deepEqual(pufScene('running', 'focus'), { deep: true, mood: 'focus' });
  assert.deepEqual(pufScene('held', 'focus'), { deep: false, mood: 'curious' });
  assert.deepEqual(pufScene('set', 'focus'), { deep: false, mood: 'open' });
  assert.deepEqual(pufScene('running', 'short'), { deep: false, mood: 'asleep' });
  assert.deepEqual(pufScene('running', 'done'), { deep: false, mood: 'happy' });
  // The world stays in the sky while the stopwatch runs, and so does Puf.
  assert.deepEqual(pufScene('running', 'focus', false), { deep: false, mood: 'open' });
  const dial = 220;
  for (let depth = -0.08; depth <= 1.031; depth += 0.01) {
    const { x, y } = pufAt(depth, dial);
    const half = pufSize(dial, 390) * 0.43;
    // Its body never reaches the glass, whose radius is 72.5 % of the dial's.
    assert.ok(Math.hypot(x + half, y) > dial * 0.5 * 0.725 - half * 0.35, `depth ${depth.toFixed(2)}`);
    // Nor does it leave a phone's screen on the way down.
    assert.ok(195 + x - half >= -4, `depth ${depth.toFixed(2)} leaves the screen`);
  }
  near(pufNose(0, true), 0);
  near(pufNose(1, true), 0, 1e-9);
  near(pufNose(1, false), 0, 1e-9);
  // The nose is well down before the water reaches it, up on the hop, and still when it has settled.
  assert.ok(pufNose(0.2, true) > 55 && pufNose(0.5, false) < -50 && pufNose(-0.08, true) < 0);
  near(pufNose(1.03, true), 0);
  for (const depth of [-0.08, 0, 1, 1.03]) { near(pufStroke(depth).tail, 0); near(pufStroke(depth).fin, 0); }
  assert.ok(pufStroke(0.5).tail < -15 && pufStroke(0.5).fin > 13);
});

test('Puf fits beside the dial on every width and steps aside when there is no room', () => {
  for (const [dial, width] of [[140, 320], [200, 360], [220, 390], [240, 430], [254, 390], [300, 1280]]) {
    const size = pufSize(dial, width);
    assert.ok(size >= 46 && size <= 100, `${dial} on ${width}: ${size}`);
    assert.ok(width / 2 + PUF_X * dial - size * 0.43 >= 4, `${dial} on ${width} leaves the screen`);
  }
  assert.equal(pufSize(300, 340), 0);
});

test('Every piece of art is there, sits inside its square and the whole set stays light', () => {
  const code = readFileSync(new URL('../src/components/openAir/pufArt.ts', import.meta.url), 'utf8');
  const folder = new URL('../assets/open-air/puf/', import.meta.url);
  const pieces = [...code.matchAll(/puf\/([a-z0-9-]+\.webp)'\) as ImageSourcePropType, box: \[([^\]]+)\]/g)];
  assert.deepEqual(pieces.map(([, name]) => name).sort(), readdirSync(folder).sort());
  let bytes = 0;
  for (const [, name, box] of pieces) {
    const [x, y, w, h] = box.split(',').map(Number);
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.0001 && y + h <= 1.0001, name);
    bytes += statSync(new URL(name, folder)).size;
  }
  assert.ok(bytes < 110_000, `${bytes} bytes`);
});
