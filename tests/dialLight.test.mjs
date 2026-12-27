import assert from 'node:assert/strict';
import test from 'node:test';
import { HELD_LIGHT, heldWaveMs, repainted, sliceLight } from '../src/utils/dialLight.ts';
import { coastEase, coastFrom, moveEase, moveTime, rewindFrom } from '../src/utils/dialTurn.ts';
import { springCss } from '../src/utils/listMotion.ts';

const rest = { lit: 0, wound: 0, level: 0.5, wave: 0, comet: -1, melt: 0 };
const ring = (light) => Array.from({ length: 24 }, (_, index) => sliceLight(index, { ...rest, ...light }));

test('the starting light gathers the set slices as it passes and never brightens one behind it', () => {
  let last = ring({ wound: 10, comet: 0 });
  assert.ok(last.slice(0, 10).every((light) => light === 0.5));
  for (let comet = 0.5; comet <= 27; comet += 0.5) {
    const now = ring({ wound: 10, comet });
    now.forEach((light, index) => assert.ok(light <= last[index] + 1e-9, `slice ${index} at ${comet}`));
    now.forEach((light, index) => { if (index >= comet && index < 10) assert.equal(light, 0.5); });
    last = now;
  }
  assert.ok(last.every((light) => light === 0));
});

test('pausing dims from the head back to twelve, stays under 360 ms and never goes dark', () => {
  for (const lit of [1, 2, 10, 24]) {
    assert.ok(heldWaveMs(lit) <= 360);
    const half = ring({ lit, wave: 0.5 });
    for (let index = 1; index < lit; index += 1) assert.ok(half[index] <= half[index - 1] + 1e-9);
    ring({ lit, wave: 1 }).slice(0, lit).forEach((light) => assert.ok(Math.abs(light - HELD_LIGHT) < 1e-9));
  }
});

test('resetting melts the solid light into the set light without a dark frame', () => {
  for (let melt = 0; melt <= 1; melt += 0.1) {
    ring({ lit: 12, wound: 12, melt }).slice(0, 12).forEach((light) => assert.ok(light >= 0.5));
  }
});

test('a new phase repaints clockwise from twelve and ends fully painted', () => {
  assert.ok(Array.from({ length: 24 }, (_, index) => repainted(index, 0)).every((share) => share === 0));
  assert.ok(Array.from({ length: 24 }, (_, index) => repainted(index, 1)).every((share) => share === 1));
  assert.ok(repainted(0, 0.3) > repainted(20, 0.3));
});

test('the move curve and its inverse agree', () => {
  assert.equal(moveEase(0), 0);
  assert.equal(moveEase(1), 1);
  for (const place of [0.05, 0.3, 0.5, 0.8, 0.97]) assert.ok(Math.abs(moveEase(moveTime(place)) - place) < 1e-4);
});

test('a flicked knob glides on, ends on a whole minute and never leaves the scale', () => {
  assert.equal(coastFrom(150, 120, 1, 180), null);
  const forward = coastFrom(150, 900, 1, 180);
  assert.ok(forward.target > 25 && forward.target <= 55);
  assert.equal(forward.target, Math.round(forward.target));
  assert.ok(forward.duration <= 900);
  const back = coastFrom(60, -2000, 1, 180);
  assert.equal(back.target, 1);
  assert.equal(coastFrom(1080, 1500, 1, 180), null);
  // Süzülmenin ilk hızı parmağın hızıdır.
  const path = forward.target * 6 - 150;
  const speed = (path * coastEase(0.001, forward)) / (0.001 * forward.duration / 1000);
  assert.ok(Math.abs(speed - 900) < 60, String(speed));
  assert.ok(Math.abs(coastEase(1, forward) - 1) < 1e-9);
});

test('near a five the gliding knob prefers it', () => {
  for (let speed = 260; speed < 1400; speed += 37) {
    const coast = coastFrom(150, speed, 1, 180);
    if (coast && coast.target % 5) assert.ok(Math.min(coast.target % 5, 5 - coast.target % 5) >= 2 || coast.target < 27, `${speed} -> ${coast.target}`);
  }
});

test('the knob winds back in at most one turn', () => {
  for (const [elapsed, target] of [[180, 150], [30, 540], [359, 6], [0, 1080], [360, 30]]) {
    const from = rewindFrom(elapsed, target);
    assert.ok(Math.abs(target - from) <= 360, `${elapsed} -> ${target}: ${from}`);
    assert.equal((from - elapsed) % 360, 0);
  }
});

test('the browser spring starts at rest, overshoots once and settles', () => {
  const { duration, easing } = springCss({ damping: 22, stiffness: 280, mass: 0.85 });
  const points = easing.slice(7, -1).split(', ').map(Number);
  assert.equal(points[0], 0);
  assert.equal(points.at(-1), 1);
  assert.ok(Math.max(...points) > 1 && Math.max(...points) < 1.08);
  assert.ok(duration > 300 && duration < 600);
});
