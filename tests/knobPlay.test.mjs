import assert from 'node:assert/strict';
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
