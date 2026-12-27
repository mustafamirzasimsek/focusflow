import assert from 'node:assert/strict';
import test from 'node:test';
import { windedSegments } from '../src/utils/dialSteps.ts';
import { DEGREES_PER_MINUTE, dialAngle, minuteAt, seatedAngle, turnBetween, windUpEase, windUpTime } from '../src/utils/dialTurn.ts';

test('angles start at twelve o’clock and run clockwise', () => {
  assert.equal(dialAngle(0, -10), 0);
  assert.equal(Math.round(dialAngle(10, 0)), 90);
  assert.equal(Math.round(dialAngle(0, 10)), 180);
  assert.equal(Math.round(dialAngle(-10, 0)), 270);
});

test('passing the top never unwinds a whole turn', () => {
  assert.equal(turnBetween(358, 4), 6);
  assert.equal(turnBetween(4, 358), -6);
  assert.equal(turnBetween(10, 40), 30);
});

test('a full circle by finger sets an hour more, whatever the step size', () => {
  for (const step of [3, 17, 45]) {
    let turned = 25 * DEGREES_PER_MINUTE, last = 150;
    for (let moved = step; moved <= 360; moved += step) {
      const next = (150 + moved) % 360;
      turned += turnBetween(last, next);
      last = next;
    }
    const swept = Math.floor(360 / step) * step;
    assert.equal(minuteAt(turned, 1, 180), minuteAt(150 + swept, 1, 180));
  }
});

test('minutes stick to multiples of five and stay within the limits', () => {
  assert.equal(minuteAt(25.6 * DEGREES_PER_MINUTE, 1, 180), 25);
  assert.equal(minuteAt(24.4 * DEGREES_PER_MINUTE, 1, 180), 25);
  assert.equal(minuteAt(27.2 * DEGREES_PER_MINUTE, 1, 180), 27);
  assert.equal(minuteAt(-20, 1, 180), 1);
  assert.equal(minuteAt(999 * DEGREES_PER_MINUTE, 1, 180), 180);
  const reachable = new Set();
  for (let degrees = 0; degrees <= 180 * DEGREES_PER_MINUTE; degrees += 0.5) reachable.add(minuteAt(degrees, 1, 180));
  assert.equal(reachable.size, 180, 'every minute can be set');
});

test('the dial shows the set time as segments; whole hours fill it', () => {
  assert.equal(windedSegments(25), 10);
  assert.equal(windedSegments(60), 24);
  assert.equal(windedSegments(90), 12);
  assert.equal(windedSegments(1), 1);
  assert.equal(windedSegments(0), 0);
});

test('segments light at the moment the winding knob passes them', () => {
  assert.equal(windUpEase(0), 0);
  assert.equal(windUpEase(1), 1);
  let last = -1;
  for (let step = 0; step <= 24; step += 1) {
    const time = windUpTime(step / 24);
    assert.ok(Math.abs(windUpEase(time) - step / 24) < 1e-9, `${step}`);
    assert.ok(time > last);
    last = time;
  }
});

test('the knob stays under the finger and leans into each minute', () => {
  const step = 0.02;
  let before = null;
  for (let minutes = 1; minutes <= 60; minutes += step) {
    const turned = minutes * DEGREES_PER_MINUTE;
    const minute = minuteAt(turned, 1, 180);
    const seated = seatedAngle(turned, minute);
    // Never further than a minute from the finger, never backwards.
    assert.ok(Math.abs(seated - turned) < 0.62 * DEGREES_PER_MINUTE);
    if (before !== null) assert.ok(seated >= before - 1e-9, `went back at ${minutes}`);
    before = seated;
  }
  assert.equal(seatedAngle(25 * DEGREES_PER_MINUTE, 25), 25 * DEGREES_PER_MINUTE);
  assert.ok(Math.abs(seatedAngle(25.2 * DEGREES_PER_MINUTE, 25) - 25 * DEGREES_PER_MINUTE) < 0.4);
});
