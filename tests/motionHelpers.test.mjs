import test from 'node:test';
import assert from 'node:assert/strict';
import { rollDirection, toRollingSlots } from '../src/utils/rollingText.ts';
import { planListMotion, sameOrder } from '../src/utils/listMotion.ts';
import { DIAL_SEGMENTS, DIAL_TEXT_MAX_SCALE, fitDial, litSegments, nextDialStep } from '../src/utils/dialSteps.ts';

test('rolling digits keep their place when a number gains a digit', () => {
  const key = (text, char) => toRollingSlots(text).find((slot) => slot.char === char).key;
  assert.equal(key('9', '9'), 0);
  assert.equal(key('10', '0'), 0);
  assert.equal(key('10', '1'), 1);
  assert.deepEqual(toRollingSlots('2/7').map((slot) => slot.char), ['2', '/', '7']);
  assert.deepEqual(toRollingSlots(''), []);
});

test('rolling direction follows the value', () => {
  assert.equal(rollDirection('4', '5'), 1);
  assert.equal(rollDirection('10', '9'), -1);
  assert.equal(rollDirection('07', '07'), 1);
  assert.equal(rollDirection('Hazır', 'Bitti'), 1);
});

test('list plan slides kept rows, reveals only new rows and ignores rows it never measured', () => {
  const before = new Map([['a', 0], ['b', 80], ['c', 160]]);
  const removed = planListMotion(['a', 'b', 'c'], before, ['a', 'c'], new Map([['a', 0], ['c', 80]]), 800);
  assert.deepEqual(removed, { moved: [{ id: 'c', fromY: 80 }], entered: [] });

  const added = planListMotion(['a', 'b'], before, ['new', 'a', 'b'], new Map([['new', 0], ['a', 80], ['b', 160]]), 800);
  assert.deepEqual(added.entered, ['new']);
  assert.deepEqual(added.moved, [{ id: 'a', fromY: -80 }, { id: 'b', fromY: -80 }]);

  // Sanal liste: veri aynı, satır kaydırınca yeniden kuruldu. Ne kayar ne belirir.
  const remounted = planListMotion(['a', 'z'], new Map([['a', 0]]), ['a', 'z'], new Map([['a', 0], ['z', 900]]), 800);
  assert.deepEqual(remounted, { moved: [], entered: [] });
});

test('list plan never moves a row further than one screen', () => {
  const plan = planListMotion(['a'], new Map([['a', 0]]), ['a'], new Map([['a', 4000]]), 700);
  assert.deepEqual(plan.moved, [{ id: 'a', fromY: -700 }]);
});

test('order check spots completion moves', () => {
  assert.equal(sameOrder(['a', 'b'], ['a', 'b']), true);
  assert.equal(sameOrder(['a', 'b'], ['b', 'a']), false);
  assert.equal(sameOrder(['a'], ['a', 'b']), false);
});

test('dial lights whole segments and tolerates bad input', () => {
  assert.equal(litSegments(0), 0);
  assert.equal(litSegments(0.5), DIAL_SEGMENTS / 2);
  assert.equal(litSegments(1.7), DIAL_SEGMENTS);
  assert.equal(litSegments(-1), 0);
  assert.equal(litSegments(Number.NaN), 0);
});

test('dial steps always reach the target quickly in both directions', () => {
  for (let from = 0; from <= DIAL_SEGMENTS; from++) {
    for (let to = 0; to <= DIAL_SEGMENTS; to++) {
      let shown = from;
      let steps = 0;
      while (shown !== to) {
        const next = nextDialStep(shown, to);
        assert.ok(Math.abs(to - next) < Math.abs(to - shown), `${from} -> ${to} stalled at ${shown}`);
        shown = next;
        steps++;
      }
      assert.ok(steps <= DIAL_SEGMENTS, `${from} -> ${to} took ${steps} steps`);
    }
  }
});

test('a large system font cannot push the digits into the dial segments', () => {
  // The segments begin at 74% of the radius; IBM Plex Mono is 0.6 wide and its digits stand about 0.7 tall.
  const fits = (dial, chars, fontSize, spacing) => {
    const scale = DIAL_TEXT_MAX_SCALE;
    return Math.hypot(chars * (0.6 * fontSize * scale + spacing), 0.7 * fontSize * scale) / 2 <= 0.74 * (dial / 2);
  };
  for (let height = 560; height <= 1000; height += 20) {
    const dial = fitDial(height, false);
    const digit = dial / 224;
    assert.ok(fits(dial, '25:00'.length, Math.round(45 * digit), 1), `25:00 on ${dial}`);
    assert.ok(fits(dial, '1:59:59'.length, Math.round(34 * digit), 0.5), `1:59:59 on ${dial}`);
  }
  assert.ok(fits(216, '00:00.00'.length, 30, 0.4));
  assert.ok(fits(216, '1:00:00.00'.length, 24, 0.4));
});

test('dial shrinks on short screens, never below a readable size, and never grows past the design size', () => {
  assert.equal(fitDial(932, false), 224);
  assert.equal(fitDial(844, false), 224);
  assert.ok(fitDial(844, true) < 224);
  assert.equal(fitDial(667, false), 156);
  assert.equal(fitDial(0, true), 156);
  let previous = 0;
  for (let height = 560; height <= 1000; height += 20) {
    const size = fitDial(height, false);
    assert.ok(size >= previous);
    previous = size;
  }
});

test('a value that gets shorter keeps its empty cells on the left', () => {
  const long = toRollingSlots('6 sa 25 dk', 10), short = toRollingSlots('50 dk', 10);
  assert.deepEqual(long.map((slot) => slot.key), short.map((slot) => slot.key));
  assert.equal(short.map((slot) => slot.char).join('|'), '||||||5|0| |d|k'.slice(1));
});
