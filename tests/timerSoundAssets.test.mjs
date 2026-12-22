import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const expected = new Map([
  ['pomodoro_done', 3300], ['break_done', 2650], ['countdown_done', 3850],
  ['crystal_focus_done', 3300], ['crystal_break_done', 2650],
]);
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
    const definition = new RegExp(`${key}\\.wav'\\), lengthMs: ${length} \\}`);
    assert.match(source, definition);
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

test('short cues agree with their playback window and stay far quieter than an alert', () => {
  for (const [key, length] of [['dial_tick', 24], ['crystal_tick', 34], ['crystal_tap', 90], ['crystal_complete', 520], ['crystal_start', 1150]]) {
    const wav = readFileSync(new URL(`../assets/sounds/${key}.wav`, import.meta.url));
    const rate = wav.readUInt32LE(24);
    assert.equal(Math.round(wav.readUInt32LE(40) / 2 / rate * 1000), length, key);
    assert.match(source, new RegExp(`${key}\\.wav'\\), lengthMs: ${length} \\}`));
    let peak = 0;
    for (let at = 44; at < wav.length; at += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(at)));
    assert.ok(peak > 2_000 && peak < 8_000, `${key}: ${peak}`);
    assert.ok(Math.abs(wav.readInt16LE(wav.length - 2)) < 60, `smooth release: ${key}`);
  }
});
