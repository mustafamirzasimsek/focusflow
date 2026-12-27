import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { createCountdownAlerts } from '../src/utils/countdownAlerts.ts';

test('Android countdown hook suppresses missed background alerts while foreground sound and haptics remain independent', () => {
  const raw = readFileSync(new URL('../src/components/countdown/useCountdownAlerts.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  let now = 10, appState, timer, removeCount = 0;
  const calls = [], disposers = [], exports = {};
  const mocks = {
    react: { useEffect(fn) { disposers.push(fn()); }, useRef(current) { return { current }; } },
    'react-native': { Platform: { OS: 'android' }, AppState: { currentState: 'active', addEventListener(_, fn) { appState = fn; return { remove() { removeCount++; } }; } } },
    '@/utils/haptics': { triggerSuccessHaptic(e) { calls.push(['haptic', e]); } },
    '@/utils/soundEffects': { playSoundEffect(k, e) { calls.push([k, e]); } },
    '@/utils/countdownAlerts': { createCountdownAlerts },
  };
  vm.runInNewContext(code, {
    exports, require: (k) => mocks[k], Date: { now: () => now },
    setTimeout(fn) { timer = fn; return fn; }, clearTimeout() { timer = undefined; },
  });
  exports.useCountdownAlerts([
    { id: 'missed', title: 'Missed', targetMs: 20 },
    { id: 'future', title: 'Future', targetMs: 40 },
  ], true, false, true, (titles) => calls.push(['announce', ...titles]));
  appState('background');
  assert.equal(timer, undefined);
  now = 30;
  appState('active');
  assert.deepEqual(calls, []);
  now = 40;
  timer();
  assert.deepEqual(calls, [['haptic', true], ['countdownDone', false], ['announce', 'Future']]);
  appState('inactive');
  appState('active');
  assert.equal(calls.length, 3);
  disposers.filter(Boolean).forEach((fn) => fn());
  assert.equal(removeCount, 1);
});
