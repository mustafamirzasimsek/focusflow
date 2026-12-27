import test from 'node:test';
import assert from 'node:assert/strict';
import { clampPage, finishPageDrag, getLongTabTiming, leapPane } from '../src/utils/pagerMotion.ts';

test('tab flings commit only one page and stay within the dock', () => {
  assert.equal(finishPageDrag(0, 2.6, -2500, 3), 1);
  assert.equal(finishPageDrag(3, 0.2, 2600, 3), 2);
  assert.equal(finishPageDrag(0, -0.8, 2200, 3), 0);
  assert.equal(finishPageDrag(3, 3.6, -2800, 3), 3);
});
test('a gentle drag settles to the closest reachable page', () => {
  assert.equal(finishPageDrag(1, 1.3, 25, 3), 1);
  assert.equal(finishPageDrag(1, 1.65, 25, 3), 2);
  assert.equal(finishPageDrag(2, 1.1, 25, 3), 1);
  assert.equal(clampPage(-0.3, 3), 0);
});
test('nearby taps keep the spring; two and three stops glide with bounded duration', () => {
  assert.equal(getLongTabTiming(0, 1), null);
  assert.equal(getLongTabTiming(1.4, 1), null);
  assert.equal(getLongTabTiming(0, 2)?.duration, 334);
  assert.equal(getLongTabTiming(0, 3)?.duration, 387);
  assert.deepEqual(getLongTabTiming(0, 3), getLongTabTiming(3, 0));
  assert.ok(getLongTabTiming(3.25, 0)?.duration <= 390);
});

test('quick retargets use the live fractional position without resetting to a tab', () => {
  const moving = getLongTabTiming(0.53, 2);
  assert.ok(moving.duration < getLongTabTiming(0, 2).duration);
  assert.ok(getLongTabTiming(2.86, 0).duration > moving.duration);
  assert.deepEqual(moving.curve, [0.31, 0.10, 0.28, 1]);
});

test('a far tab tap slides only the leaving and arriving screens, one screen wide', () => {
  const place = (index, progress, leap) => {
    const pane = leapPane(index, progress, leap);
    return { ...pane, x: index - progress + pane.shift };
  };
  for (const leap of [{ from: 3, to: 0 }, { from: 0, to: 3 }, { from: 0, to: 2 }]) {
    const way = Math.sign(leap.to - leap.from);
    for (const part of [0, 0.25, 0.5, 1]) {
      const progress = leap.from + (leap.to - leap.from) * part;
      const [out, arriving] = [place(leap.from, progress, leap), place(leap.to, progress, leap)];
      assert.ok(Math.abs(out.x + way * part) < 1e-9);
      assert.ok(Math.abs(arriving.x - way * (1 - part)) < 1e-9);
      assert.equal(out.seen && arriving.seen, true);
    }
    assert.equal(leapPane(1, 1, leap).seen, false);
  }
});
