import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createKnobPlay } from '../src/utils/knobPlay.ts';

test('a turn that ends by itself sets its minute once', () => {
  const knob = createKnobPlay();
  assert.equal(knob.turn(30), false, 'nobody holds the knob yet');
  knob.begin();
  assert.equal(knob.turn(30), true);
  assert.equal(knob.turn(34), true);
  assert.equal(knob.release(), true);
  assert.equal(knob.release(), false);
  assert.equal(knob.take(), null);
});

test('start takes the minute on the screen, and what the knob says afterwards is not heard', () => {
  const knob = createKnobPlay();
  knob.begin();
  knob.turn(33);
  assert.equal(knob.take(), 33);
  assert.equal(knob.turn(34), false, 'a minute that was still on its way');
  assert.equal(knob.release(), false, 'the finger lifts after the timer has started');
  knob.begin();
  assert.equal(knob.turn(20), true, 'the next turn counts again');
});

test('catching the coasting knob keeps the minute it had reached', () => {
  const knob = createKnobPlay();
  knob.begin();
  knob.turn(37);
  knob.begin();
  assert.equal(knob.take(), 37);
});

test('every other way to choose a length first takes the coasting knob out of play', () => {
  const screen = readFileSync(new URL('../src/app/(tabs)/pomodoro.tsx', import.meta.url), 'utf8');
  const body = (name) => screen.slice(screen.indexOf(`const ${name} = `)).split('\n  };')[0];
  for (const name of ['handlePhaseSelect', 'handlePresetSelect', 'handleApplyCustomDuration']) {
    assert.match(body(name), /crown\.current\?\.drop\(\)/, name);
  }
  // The box for a typed length would otherwise close by itself when the knob comes to rest.
  assert.match(body('openCustomEditor'), /crown\.current\?\.settle\(\)[\s\S]*setCustomEditorOpen\(true\)/);
  assert.match(body('handleStartOrPause'), /crown\.current\?\.settle\(\)/);
});
