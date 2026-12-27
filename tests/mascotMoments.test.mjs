import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { mascotBlinkAt } from '../src/components/onboarding/mascotBlink.ts';
import {
  createMascotMoments, finishedATask, gestureLift, gestureProgress, gestureSway, gestureWave, idleMoment,
  LUMA_TWITCH, MASCOT_BLINK_AT, MASCOT_GESTURE, mascotMoment, MISO_HOP, MOMENT_ARRIVAL_MS, MOMENT_PAUSE_MAX_MS,
  MOMENT_PAUSE_MIN_MS, MOMENT_PRAISE_MS, nextMomentPause,
} from '../src/components/onboarding/mascotMoments.ts';

const IDS = ['buti', 'luma', 'miso', 'orbit', 'puf'];

/** Repeatable numbers in [0, 1). */
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function fixture(id = 'buti', random = seeded(7)) {
  let t = 0, nextId = 0;
  const pending = new Map(), played = [];
  const moments = createMascotMoments((kind) => {
    const { durationMs } = mascotMoment(id, kind);
    played.push({ kind, at: t, end: t + durationMs });
    return durationMs;
  }, () => t, (fn, delay) => {
    pending.set(++nextId, { fn, when: t + delay });
    return nextId;
  }, (timer) => { pending.delete(timer); }, random);
  function advance(end) {
    for (;;) {
      const next = [...pending].sort((a, b) => a[1].when - b[1].when)[0];
      if (!next || next[1].when > end) break;
      t = next[1].when;
      pending.delete(next[0]);
      next[1].fn();
      assert.ok(pending.size <= 1, 'one paused timer at most');
    }
    t = end;
  }
  return { moments, advance, pending, played, now: () => t };
}

test('The silence between two moments is irregular and lasts 9 to 16 seconds', () => {
  assert.equal(nextMomentPause(0), 9000);
  assert.equal(nextMomentPause(1), 16000);
  assert.equal(nextMomentPause(0.5), 12500);
  for (const odd of [-3, 7, NaN, Infinity, -Infinity]) {
    const pause = nextMomentPause(odd);
    assert.ok(pause >= MOMENT_PAUSE_MIN_MS && pause <= MOMENT_PAUSE_MAX_MS, `${odd} gave ${pause}`);
  }
  assert.equal(idleMoment(0.1), 'blink');
  assert.equal(idleMoment(0.9), 'stir');
});

test('A gesture lasts one to two seconds and keeps the whole signature and blink of the large mascot', () => {
  for (const id of IDS) {
    const { from, to, durationMs } = mascotMoment(id, 'greet');
    assert.ok(durationMs >= 1000 && durationMs <= 2000, `${id}: ${durationMs} ms`);
    assert.deepEqual([from, to], MASCOT_GESTURE[id]);
    // Nothing is cut at either end: the eyes are open and every blink frame is inside.
    const at = MASCOT_BLINK_AT[id];
    assert.ok(from < at - 0.02 && to > at + 0.025, id);
    assert.equal(mascotBlinkAt(from, at), 0);
    assert.equal(mascotBlinkAt(to, at), 0);
    const blink = mascotMoment(id, 'blink');
    assert.ok(blink.durationMs >= 150 && blink.durationMs <= 260, `${id}: ${blink.durationMs} ms`);
    assert.equal(mascotBlinkAt(blink.from, at), 0);
    assert.equal(mascotBlinkAt(at, at), 1);
    assert.equal(mascotBlinkAt(blink.to, at), 0);
  }
  // The keys around the only moving stretch of each curve.
  assert.ok(MASCOT_GESTURE.luma[0] <= LUMA_TWITCH.at[1] && MASCOT_GESTURE.luma[1] >= LUMA_TWITCH.at[4]);
  assert.ok(MASCOT_GESTURE.miso[0] <= MISO_HOP.at[1] && MASCOT_GESTURE.miso[1] >= MISO_HOP.at[3]);
  assert.deepEqual([LUMA_TWITCH.turn[1], LUMA_TWITCH.turn[4], MISO_HOP.rise[1], MISO_HOP.rise[3]], [0, 0, 0, 0]);
});

test('Every gesture leaves its rest pose and returns to it without a jump', () => {
  const sway = (u) => gestureSway(u, -1.5, 4.5) / 4.5;
  const [from, to] = MASCOT_GESTURE.buti;
  // The shared value waits at 0 before the first gesture, at the end of the last one afterwards.
  assert.equal(gestureProgress(0, from, to), 0);
  assert.equal(gestureProgress(from, from, to), 0);
  assert.equal(gestureProgress(to, from, to), 1);
  for (const curve of [gestureWave, gestureLift, sway]) {
    assert.equal(curve(0), 0);
    assert.equal(curve(1), 0);
    // One 60 Hz frame of the shortest gesture is about 1.2 % of it.
    let previous = 0, widest = 0;
    for (let n = 1; n <= 84; n++) {
      const value = curve(n / 84);
      widest = Math.max(widest, Math.abs(value - previous));
      previous = value;
    }
    assert.ok(Math.abs(curve(1 / 84)) < 0.01 && Math.abs(curve(83 / 84)) < 0.01, 'soft start and soft end');
    assert.ok(widest < 0.25, `no frame skips: ${widest}`);
  }
  const samples = Array.from({ length: 1001 }, (_, n) => n / 1000);
  assert.ok(Math.abs(Math.max(...samples.map(gestureWave)) - 1) < 1e-4);
  assert.ok(Math.abs(Math.min(...samples.map(gestureWave)) + 1) < 1e-4);
  assert.equal(gestureLift(0.5), 1);
  assert.ok(Math.abs(Math.min(...samples.map(sway)) + 1 / 3) < 1e-4);
  assert.ok(Math.abs(Math.max(...samples.map(sway)) - 1) < 1e-4);
});

test('It greets once the list has arrived, then waits with a single timer between short moments', () => {
  const f = fixture();
  f.moments.wake();
  f.moments.wake();
  assert.equal(f.pending.size, 1);
  f.advance(MOMENT_ARRIVAL_MS - 1);
  assert.equal(f.played.length, 0);
  f.advance(3_600_000);
  assert.deepEqual([f.played[0].kind, f.played[0].at], ['greet', MOMENT_ARRIVAL_MS]);
  assert.equal(f.pending.size, 1);
  const gaps = f.played.slice(1).map((moment, i) => moment.at - f.played[i].end);
  assert.ok(gaps.every((gap) => gap >= MOMENT_PAUSE_MIN_MS && gap <= MOMENT_PAUSE_MAX_MS));
  assert.ok(new Set(gaps).size > gaps.length * 0.9, 'irregular');
  assert.deepEqual([...new Set(f.played.slice(1).map((moment) => moment.kind))].sort(), ['blink', 'stir']);
  // One hour on the list: the mascot moves for a few percent of it.
  const moving = f.played.reduce((sum, moment) => sum + moment.end - moment.at, 0);
  assert.ok(moving / 3_600_000 < 0.08, `${moving} ms`);
});

test('Hidden means nothing is scheduled; coming back greets again', () => {
  const f = fixture();
  f.moments.sleep();
  f.moments.wake();
  f.advance(200);
  f.moments.sleep();
  assert.equal(f.pending.size, 0);
  f.advance(120_000);
  assert.equal(f.played.length, 0);
  assert.equal(f.moments.nudge(), false);
  assert.equal(f.moments.nudge(MOMENT_PRAISE_MS), false);
  assert.equal(f.pending.size, 0);
  f.moments.wake();
  f.advance(121_000);
  assert.deepEqual(f.played.map((moment) => moment.kind), ['greet']);
});

test('Two gestures never run at once, also when the list is left and reopened in the middle of one', () => {
  const f = fixture('luma');
  f.moments.wake();
  f.advance(MOMENT_ARRIVAL_MS);
  const [greeting] = f.played;
  f.advance(greeting.at + 300);
  assert.equal(f.moments.nudge(), false, 'a tap during a gesture lets it finish');
  f.moments.sleep();
  f.moments.wake();
  f.advance(greeting.end - 1);
  assert.equal(f.played.length, 1);
  f.advance(greeting.end);
  assert.equal(f.played.length, 2);

  // Random taps, finished tasks and tab changes for ten minutes.
  const chance = seeded(99);
  for (let at = greeting.end; at < 600_000; at += 30 + chance() * 900) {
    f.advance(at);
    const roll = chance();
    if (roll < 0.35) f.moments.nudge();
    else if (roll < 0.7) f.moments.nudge(MOMENT_PRAISE_MS);
    else if (roll < 0.8) f.moments.sleep();
    else f.moments.wake();
    assert.ok(f.pending.size <= 1);
  }
  assert.ok(f.played.length > 50);
  f.played.slice(1).forEach((moment, i) => assert.ok(moment.at >= f.played[i].end));
});

test('A tap answers at once; a finished task is answered after its row has settled, once per burst', () => {
  const f = fixture('orbit');
  f.moments.wake();
  f.advance(6000);
  assert.equal(f.played.length, 1);
  assert.equal(f.moments.nudge(), true);
  assert.deepEqual([f.played[1].kind, f.played[1].at], ['greet', 6000]);
  assert.equal(f.pending.size, 1);

  f.advance(9000);
  for (const at of [9000, 9200, 9400]) {
    f.advance(at);
    assert.equal(f.moments.nudge(MOMENT_PRAISE_MS), true);
  }
  f.advance(12_000);
  assert.deepEqual(f.played.slice(2).map((moment) => [moment.kind, moment.at]), [['greet', 9400 + MOMENT_PRAISE_MS]]);
});

test('Only a task that was already on the list and got done counts as finished', () => {
  const list = (completedCount, totalCount) => ({ completedCount, totalCount });
  assert.equal(finishedATask(list(1, 4), list(2, 4)), true);
  assert.equal(finishedATask(list(2, 4), list(1, 4)), false, 'reopened');
  assert.equal(finishedATask(list(0, 0), list(3, 5)), false, 'the list was loaded');
  assert.equal(finishedATask(list(1, 3), list(2, 4)), false, 'a deleted task was brought back');
  assert.equal(finishedATask(list(1, 4), list(1, 4)), false);
});

test('A mascot that stays on screen all day never gets the endless loop of the welcome screens', () => {
  for (const file of ['hud/ConsoleHeader.tsx', 'ui/EmptyStateCard.tsx', 'hud/SettingsModal.tsx']) {
    const source = readFileSync(new URL(`../src/components/${file}`, import.meta.url), 'utf8');
    const uses = source.match(/<MascotAvatar\b[^>]*>/g) ?? [];
    assert.ok(uses.length > 0, file);
    for (const use of uses) assert.match(use, /\b(pose=|still\b)/, `${file}: ${use}`);
  }
});

test('While it is settled beside a running focus it only blinks, whatever was planned', () => {
  const { moments, advance, played } = fixture('puf', seeded(3));
  moments.settle(true);
  moments.wake();
  advance(400_000);
  assert.ok(played.length > 20);
  assert.ok(played.every(({ kind }) => kind === 'blink'));
  moments.settle(false);
  const before = played.length;
  advance(800_000);
  assert.ok(played.slice(before).some(({ kind }) => kind === 'stir'));
});
