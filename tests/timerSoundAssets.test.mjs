import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';

const expected = new Map([
  ['pomodoro_done', 3300], ['break_done', 2650], ['countdown_done', 3850],
  ['crystal_focus_done', 3300], ['crystal_break_done', 2650], ['crystal_countdown_done', 3850],
]);
const alertKeys = { pomodoro_done: 'pomodoroDone', crystal_focus_done: 'pomodoroDone', break_done: 'breakDone', crystal_break_done: 'breakDone', countdown_done: 'countdownDone', crystal_countdown_done: 'countdownDone' };
const source = readFileSync(new URL('../src/utils/soundEffects.ts', import.meta.url), 'utf8');

test('timer cues are distinct, audible past the old short ping, and match their priority window', () => {
  const recipeSignature = new Set();
  for (const [key, length] of expected) {
    const wav = readFileSync(new URL(`../assets/sounds/${key}.wav`, import.meta.url));
    assert.equal(wav.subarray(0, 4).toString(), 'RIFF');
    const rate = wav.readUInt32LE(24);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.readUInt32LE(40) / 2 / rate * 1000, length, 'the WAV and playback window must agree');
    assert.match(source, new RegExp(`ALERTS[^\\n]*${alertKeys[key]}: ${length}\\b`));
    assert.ok(source.includes(`${key}.wav`));
    let fullPeak = 0, latePeak = 0;
    for (let at = 44; at < wav.length; at += 2) {
      const sample = Math.abs(wav.readInt16LE(at));
      fullPeak = Math.max(fullPeak, sample);
      if (at > 44 + rate * 2 * 2) latePeak = Math.max(latePeak, sample);
    }
    assert.ok(fullPeak < 13_000 && fullPeak > 8_000, `balanced peak: ${key}`);
    assert.ok(latePeak > 650, `audible musical tail: ${key}`);
    assert.ok(Math.abs(wav.readInt16LE(wav.length - 2)) < 30, `smooth release: ${key}`);
    recipeSignature.add(wav.subarray(44, 1200).toString('base64'));
  }
  assert.equal(recipeSignature.size, expected.size);
});

const files = readdirSync(new URL('../assets/sounds/', import.meta.url));
const read = (file) => {
  const wav = readFileSync(new URL(`../assets/sounds/${file}`, import.meta.url));
  const samples = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length));
  return { wav, samples, ms: samples.length / wav.readUInt32LE(24) * 1000, peak: samples.reduce((top, value) => Math.max(top, Math.abs(value)), 0) };
};

test('every bundled cue is used, and every cue the app asks for is bundled', () => {
  const asked = new Set([...source.matchAll(/assets\/sounds\/([a-z0-9_]+\.wav)/g)].map(([, file]) => file));
  assert.deepEqual([...asked].sort(), files.filter((file) => file.endsWith('.wav')).sort());
});

test('short cues fit their playback window and stay quieter than an alert', () => {
  const touchWindow = Number(source.match(/LONGEST_TOUCH_MS = (\d+)/)[1]);
  const cueWindow = Number(source.match(/LONGEST_CUE_MS = (\d+)/)[1]);
  for (const file of files) {
    const key = file.replace('.wav', '');
    if (expected.has(key)) continue;
    const { wav, samples, ms, peak } = read(file);
    assert.equal(wav.readUInt16LE(22), 1, key);
    const touch = /tap|tick|detent|dial_stop|toggle|slide/.test(key);
    assert.ok(ms <= (touch ? touchWindow : cueWindow), `${key}: ${ms} ms`);
    assert.ok(peak > 2_000 && peak < 10_000, `${key}: ${peak}`);
    if (touch) assert.ok(peak < 7_500, `${key} is touched often: ${peak}`);
    assert.equal(samples[0], 0, `clean start: ${key}`);
    assert.ok(Math.abs(samples[samples.length - 1]) < 30, `smooth release: ${key}`);
  }
});

test('takes of one cue differ, but none of them stands out', () => {
  for (const stem of ['ui_tap', 'dial_tick', 'check', 'crystal_tap', 'crystal_tick', 'crystal_check']) {
    const takes = files.filter((file) => new RegExp(`^${stem}_\\d\\.wav$`).test(file)).map(read);
    assert.ok(takes.length >= 3, stem);
    assert.equal(new Set(takes.map(({ samples }) => samples.join())).size, takes.length, stem);
    const loudness = takes.map(({ samples }) => 10 * Math.log10(samples.reduce((sum, value) => sum + value * value, 0) / samples.length));
    assert.ok(Math.max(...loudness) - Math.min(...loudness) < 2, `${stem}: ${loudness}`);
  }
});

test('contact sounds land when the motion does', () => {
  const feel = readFileSync(new URL('../src/utils/feel.ts', import.meta.url), 'utf8');
  for (const [moment, file] of [['stamp', 'complete.wav'], ['rewind', 'rewind.wav'], ['remove', 'remove.wav'], ['restore', 'restore.wav']]) {
    const at = Number(feel.match(new RegExp(`${moment}: \\{[^}]*at: (\\d+)`))[1]);
    const { wav, samples } = read(file);
    const rate = wav.readUInt32LE(24);
    const strength = (from, to) => Math.sqrt(samples.slice(from / 1000 * rate, to / 1000 * rate).reduce((sum, value) => sum + value * value, 0) / ((to - from) / 1000 * rate));
    assert.ok(strength(at, at + 25) > 1.6 * strength(at - 25, at - 3), `${moment} at ${at} ms`);
  }
});
