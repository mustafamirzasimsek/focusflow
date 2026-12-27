import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeStreak,
  computeStreakDays,
  getLast7DaysSeries,
  getRestDayKeys,
  MAX_HISTORY_DAYS,
} from '../src/storage/focusHistoryStorage.ts';

/** The day `back` days before `today`, counted in UTC so that it does not lean on the code under test. */
const dayBefore = (today, back) => new Date(Date.parse(`${today}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);

/** '#' is a day with focus, '.' an empty one; the last mark is today. */
function historyOf(marks, today) {
  const history = {};
  [...marks].reverse().forEach((mark, back) => {
    if (mark === '#') history[dayBefore(today, back)] = { minutes: 25, sessions: 1 };
  });
  return history;
}
const TODAY = '2026-12-24';
const streakOf = (marks, today = TODAY) => computeStreak(historyOf(marks, today), today);

/** The rule before this one: every single day needed focus. */
function strictStreakDays(history, today) {
  const focused = (back) => Boolean(history[dayBefore(today, back)]);
  let back = focused(0) ? 0 : 1;
  let days = 0;
  while (days < MAX_HISTORY_DAYS && focused(back)) { days += 1; back += 1; }
  return days;
}

/** The rule word for word: grow the streak day by day, look at every window of 7 days in it. */
function streakByDefinition(marks) {
  const days = [...marks].reverse();
  if (days[0] === '.') days.shift();
  let length = 0;
  while (length < days.length) {
    const grown = days.slice(0, length + 1);
    const allowed = grown.every((_, from) => grown.slice(from, from + 7).filter((mark) => mark === '.').length <= 2);
    if (!allowed) break;
    length += 1;
  }
  return days.slice(0, length).filter((mark) => mark === '#').length;
}

test('one or two empty days leave the streak standing and are not counted', () => {
  assert.deepEqual(streakOf('##.##'), { days: 4, restKeys: ['2026-12-22'], activeLast7: 4 });
  assert.deepEqual(streakOf('##..#'), { days: 3, restKeys: ['2026-12-23', '2026-12-22'], activeLast7: 3 });
  assert.deepEqual(streakOf('#.##.#'), { days: 4, restKeys: ['2026-12-23', '2026-12-20'], activeLast7: 4 });
});

test('a third empty day within 7 days ends the streak there', () => {
  assert.deepEqual(streakOf('##...##'), { days: 2, restKeys: [], activeLast7: 4 });
  assert.equal(streakOf('###.#.#.#').days, 3);
  // First and third empty day six days apart share a window; seven days apart they do not.
  assert.equal(streakOf('#.#.###.#').days, 5);
  assert.equal(streakOf('#.#.####.#').days, 7);
});

test('two rests in each of two neighbouring weeks share a 7-day window', () => {
  // With four focus days between the pairs a window holds three empty days, with five it does not.
  assert.equal(streakOf('##..####..##').days, 6);
  assert.equal(streakOf('##..#####..##').days, 9);
  // Two weeks with a free weekend each go on for as long as they are kept.
  assert.equal(streakOf('#####..#####..#####..#####').days, 20);
  assert.equal(streakOf('#####..#####..#####..#####').restKeys.length, 6);
});

test('an empty today neither counts nor uses up a rest day', () => {
  assert.deepEqual(streakOf('###.'), { days: 3, restKeys: [], activeLast7: 3 });
  assert.deepEqual(streakOf('###...'), { days: 3, restKeys: ['2026-12-23', '2026-12-22'], activeLast7: 3 });
  assert.deepEqual(streakOf('###....'), { days: 0, restKeys: [], activeLast7: 3 });
});

test('empty days older than the oldest counted focus day are not part of the streak', () => {
  assert.deepEqual(streakOf('#..'), { days: 1, restKeys: ['2026-12-23'], activeLast7: 1 });
  assert.deepEqual(streakOf('#'), { days: 1, restKeys: [], activeLast7: 1 });
  assert.deepEqual(streakOf('.'), { days: 0, restKeys: [], activeLast7: 0 });
  assert.deepEqual(computeStreak({}, TODAY), { days: 0, restKeys: [], activeLast7: 0 });
});

test('month, year and leap day borders are ordinary days', () => {
  assert.deepEqual(streakOf('##.##', '2027-01-02'), { days: 4, restKeys: ['2026-12-31'], activeLast7: 4 });
  assert.deepEqual(streakOf('#.#', '2028-03-01'), { days: 2, restKeys: ['2028-02-29'], activeLast7: 2 });
  assert.deepEqual(streakOf('#.#', '2027-03-01'), { days: 2, restKeys: ['2027-02-28'], activeLast7: 2 });
});

test('a summer time change neither skips nor doubles a day', () => {
  const zone = process.env.TZ;
  try {
    for (const [name, change] of [
      ['Europe/Berlin', '2027-03-28'], ['Europe/Berlin', '2026-10-25'], ['America/New_York', '2027-03-14'],
      // Here the clock jumped at midnight itself.
      ['America/Sao_Paulo', '2018-11-04'], ['Australia/Lord_Howe', '2026-10-04'], ['Africa/Cairo', '2026-04-24'],
    ]) {
      process.env.TZ = name;
      for (const after of [0, 1, 3]) {
        const today = dayBefore(change, -after);
        assert.equal(streakOf('#'.repeat(20), today).days, 20, `${name} ${today}`);
        assert.deepEqual(streakOf('###.###', today), { days: 6, restKeys: [dayBefore(today, 3)], activeLast7: 6 }, `${name} ${today}`);
      }
    }
  } finally {
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  }
});

test('no history has a shorter streak than under the old rule, and all follow the rule word for word', () => {
  // A fixed seed: a failure can be repeated.
  let seed = 20261224;
  const random = () => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return seed / 4_294_967_296;
  };
  for (let round = 0; round < 4000; round += 1) {
    const share = 0.35 + random() * 0.65;
    const marks = Array.from({ length: 1 + Math.floor(random() * 45) }, () => (random() < share ? '#' : '.')).join('');
    const history = historyOf(marks, TODAY);
    const { days, restKeys } = computeStreak(history, TODAY);
    assert.ok(days >= strictStreakDays(history, TODAY), marks);
    assert.equal(days, streakByDefinition(marks), marks);
    assert.equal(computeStreakDays(history, TODAY), days);
    assert.ok(restKeys.every((key) => !history[key] && key !== TODAY), marks);
  }
});

test('the longest kept history is read whole, and never beyond', () => {
  const full = '#'.repeat(MAX_HISTORY_DAYS);
  assert.equal(streakOf(full).days, MAX_HISTORY_DAYS);
  assert.equal(streakOf(`${full}.`).days, MAX_HISTORY_DAYS);
  assert.equal(streakOf(`##${full}`).days, MAX_HISTORY_DAYS);
});

test('the chart marks every empty past day after the first record alike', () => {
  const restsOf = (marks) => {
    const history = historyOf(marks, TODAY);
    return getRestDayKeys(history, getLast7DaysSeries(history, TODAY));
  };
  // Before the first record nothing is a rest day, and today never is.
  assert.deepEqual(restsOf('...#.#.'), ['2026-12-22']);
  assert.deepEqual(restsOf('......#'), []);
  assert.deepEqual(restsOf('.......'), []);
  // Also beyond the two days a streak allows.
  assert.deepEqual(restsOf('#......'), ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']);
  assert.equal(restsOf('#...........').length, 6);
  // A key that is not a day does not count as the first record.
  assert.deepEqual(getRestDayKeys({ '': { minutes: 5, sessions: 1 } }, getLast7DaysSeries({}, TODAY)), []);
});
