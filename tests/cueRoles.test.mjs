import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as cueRoles from '../src/utils/cueRoles.ts';
import * as uiTapPolicy from '../src/utils/uiTapPolicy.ts';
import * as soundPlaybackGate from '../src/utils/soundPlaybackGate.ts';

const { CUE_ROLES, isCueHeard } = cueRoles;
const source = readFileSync(new URL('../src/utils/soundEffects.ts', import.meta.url), 'utf8');
const block = (name) => source.match(new RegExp(`const ${name}: [^=]+= ([\\s\\S]*?);\\n`))[1];
const cues = [...block('SOUNDS').matchAll(/^  (\w+): \[/gm)].map(([, key]) => key);
const touches = Object.keys(CUE_ROLES).filter((key) => CUE_ROLES[key] === 'touch');

test('every cue is classified as a touch or a result', () => {
  assert.ok(cues.length > 20);
  assert.deepEqual(Object.keys(CUE_ROLES).sort(), [...cues].sort());
  assert.deepEqual([...new Set(Object.values(CUE_ROLES))].sort(), ['result', 'touch']);
});

test('keys, the dial and the look are touches; alerts and what happens to a task are results', () => {
  assert.deepEqual([...touches].sort(), [
    'dialDetent', 'dialStop', 'dialTick', 'rewind', 'slide', 'themeBloom', 'themeScan', 'toggleOff', 'toggleOn', 'uiTap',
  ]);
  for (const [, key] of block('TOUCHES').matchAll(/'(\w+)'/g)) assert.equal(CUE_ROLES[key], 'touch', key);
  const alerts = [...block('ALERTS').matchAll(/(\w+): \d+/g)].map(([, key]) => key);
  assert.equal(alerts.length, 3);
  for (const key of [...alerts, 'complete', 'focusSeal']) assert.equal(CUE_ROLES[key], 'result', key);
});

test('the switch silences touches only, and never a preview', () => {
  for (const key of cues) {
    assert.equal(isCueHeard(key, true, false), true, key);
    assert.equal(isCueHeard(key, false, true), true, key);
    assert.equal(isCueHeard(key, false, false), !touches.includes(key), key);
  }
});

/** The real player on a pretend phone; it notes the file each voice starts. */
function phone() {
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const played = [], timers = new Set(), exports = {};
  let now = 0;
  const mocks = {
    'expo-audio': {
      setAudioModeAsync: async () => undefined,
      createAudioPlayer: (file) => ({ play() { played.push(file); }, pause() {}, release() {}, seekTo: async () => undefined, volume: 1 }),
    },
    'react-native': { AppState: { currentState: 'active' }, Platform: { OS: 'ios' } },
    'expo-asset': { Asset: {} },
    './webSoundPlayer': { createWebSoundPlayer: () => ({ stop() {}, prepare() {} }) },
    './uiTapPolicy': uiTapPolicy,
    './cueRoles': cueRoles,
    './soundPlaybackGate': { createSoundPlaybackGate: () => soundPlaybackGate.createSoundPlaybackGate(() => now) },
  };
  vm.runInNewContext(code, {
    exports, require: (name) => mocks[name] ?? name.split('/').at(-1), clearInterval, clearTimeout: (id) => timers.delete(id),
    setInterval: () => 0, setTimeout: (fn) => { timers.add(fn); return fn; },
  });
  return {
    ...exports,
    async heard(key, enabled = true, options) {
      now += 10_000;
      played.length = 0;
      const said = await exports.playSoundEffect(key, enabled, options);
      assert.equal(said, played.length === 1, key);
      return said;
    },
  };
}

test('with touch sounds off the phone still plays results and previews, and the main switch still rules', async () => {
  const app = phone();
  assert.equal(await app.heard('uiTap'), true);
  app.setTouchSoundsEnabled(false);
  for (const key of cues) assert.equal(await app.heard(key), !touches.includes(key), key);
  assert.equal(await app.heard('uiTap', true, { preview: true }), true);
  assert.equal(await app.heard('pomodoroDone', false), false);
  app.setTouchSoundsEnabled(true);
  for (const key of cues) assert.equal(await app.heard(key), true, key);
});
