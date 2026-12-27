import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSoundPlaybackGate } from '../src/utils/soundPlaybackGate.ts';

test('rapid success cues never stack; a timer alert supersedes them', () => {
  let now = 0;
  const gate = createSoundPlaybackGate(() => now);
  const finish = gate.request(0, 145);
  assert.ok(finish.canPlay());
  assert.equal(gate.request(0, 145), null);
  const alarm = gate.request(1, 465);
  assert.ok(alarm.canPlay());
  assert.equal(finish.canPlay(), false);
  finish.failed();
  assert.equal(gate.request(0, 145), null);
  alarm.played();
  now += 499;
  assert.equal(gate.request(1, 324), null);
  now += 2;
  assert.ok(gate.request(0, 145)?.canPlay());
});

test('mute cancels a pending seek and stale cues do not reappear on unmute', () => {
  const gate = createSoundPlaybackGate(() => 0);
  const pending = gate.request(1, 465);
  gate.setEnabled(false);
  assert.equal(pending.canPlay(), false);
  assert.equal(gate.request(1, 465), null);
  gate.setEnabled(true);
  assert.equal(pending.canPlay(), false);
  assert.ok(gate.request(1, 465)?.canPlay());
});

test('a stalled player never catches up, and releasing the pool invalidates a pending sound', () => {
  let now = 0;
  const gate = createSoundPlaybackGate(() => now);
  const stalled = gate.request(1, 465);
  now = 660;
  assert.equal(stalled.canPlay(), false);
  const fallback = gate.request(0, 145);
  assert.ok(fallback.canPlay());
  gate.invalidate();
  assert.equal(fallback.canPlay(), false);
});

test('interface cues stay short and alarms stay under four seconds, with clean mono PCM peaks', () => {
  const names = ['complete', 'pomodoro_done', 'break_done', 'countdown_done', 'countdown_saved', 'lap_marked'];
  const lengths = names.map((name) => {
    const wav = readFileSync(new URL('../assets/sounds/' + name + '.wav', import.meta.url));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt16LE(22), 1);
    const rate = wav.readUInt32LE(24);
    assert.ok([24000, 32000, 48000].includes(rate));
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.readInt16LE(44), 0);
    assert.ok(Math.abs(wav.readInt16LE(wav.length - 2)) < 3);
    let peak = 0;
    for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
    assert.ok(peak > 6000 && peak < 13000);
    const duration = (wav.length - 44) / 2 / rate;
    if (name.endsWith('_done')) {
      assert.ok(duration >= 2.5 && duration < 4);
    } else {
      assert.ok(duration >= 0.1 && duration < 0.7);
    }
    return duration;
  });
  assert.equal(new Set(lengths).size, 6);
});


test('an alarm opens alone and is never cut; what the finger does is heard over its ending', () => {
  let now = 0;
  const gate = createSoundPlaybackGate(() => now);
  const alarm = gate.request(2, 3850);
  assert.ok(alarm?.canPlay());
  alarm.played();
  now = 900;
  assert.equal(gate.request(0, 78), null);
  assert.equal(gate.request(-1, 60), null);
  now = 1600;
  assert.ok(gate.request(-1, 60)?.canPlay());
  const stamp = gate.request(0, 620);
  assert.equal(stamp?.over, true);
  assert.ok(stamp.canPlay());
  stamp.played();
  assert.equal(gate.request(2, 3850), null);
  now = 3885;
  assert.ok(gate.request(0, 78)?.canPlay());
});

test('setting the clock back does not silence the app', (t) => {
  const start = Date.now();
  t.mock.method(Date, 'now', () => start);
  const gate = createSoundPlaybackGate();
  gate.request(1, 465).played();
  gate.request(-1, 40);
  Date.now.mock.mockImplementation(() => start - 3_600_000);
  const real = performance.now();
  t.mock.method(performance, 'now', () => real + 5_000);
  assert.ok(gate.request(-1, 40), 'a key is heard');
  assert.ok(gate.request(1, 465), 'the next alarm is heard');
});
