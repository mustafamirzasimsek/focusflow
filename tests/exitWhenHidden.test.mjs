import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

/** Runs the hook with a pretend React and a phone that can be locked. */
function mount(leaving, exit) {
  const raw = readFileSync(new URL('../src/components/pomodoro/useExitWhenHidden.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {}, disposers = [];
  let listener = null;
  vm.runInNewContext(code, { exports, require: (name) => ({
    react: { useEffect(fn) { disposers.push(fn()); }, useRef: (current) => ({ current }) },
    'react-native': { AppState: { addEventListener(event, fn) { assert.equal(event, 'change'); listener = fn; return { remove() { listener = null; } }; } } },
  })[name] });
  exports.useExitWhenHidden(leaving, exit);
  return { state: (next) => listener?.(next), unmount: () => disposers.forEach((fn) => fn?.()), listening: () => listener !== null };
}

test('locking the phone right after "start the break" starts the break without waiting for the dial', () => {
  let pending = true;
  const exits = [];
  const phone = mount(() => pending, (starting) => { exits.push(starting); pending = null; });
  phone.state('background');
  phone.state('active');
  phone.state('background');
  assert.deepEqual(exits, [true]);
});

test('closing without a break ends the same way, and an open window stays open', () => {
  const closed = [], open = [];
  mount(() => false, (starting) => closed.push(starting)).state('inactive');
  const waiting = mount(() => null, (starting) => open.push(starting));
  waiting.state('background');
  assert.deepEqual(closed, [false]);
  assert.deepEqual(open, []);
  waiting.unmount();
  assert.equal(waiting.listening(), false);
});
