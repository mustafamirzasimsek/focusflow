import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { canHoldScreen, holdScreen } from '../src/utils/screenHold.ts';

const settle = () => new Promise((resolve) => setImmediate(resolve));

/** A browser with one tab. Hiding the tab drops its locks, as the real one does. */
function browser() {
  const listeners = new Map(), locks = [], waiting = [];
  let answer = 'at once';
  const makeLock = () => {
    const lock = { released: false, async release() { lock.released = true; } };
    locks.push(lock);
    return lock;
  };
  const page = {
    visibilityState: 'visible',
    addEventListener(type, listener) { listeners.set(type, (listeners.get(type) ?? new Set()).add(listener)); },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
  };
  const fire = async (type) => { for (const listener of [...listeners.get(type) ?? []]) listener({ type }); await settle(); };
  let asked = 0;
  return {
    page, locks, waiting,
    nav: { wakeLock: { async request(type) {
      assert.equal(type, 'screen');
      asked += 1;
      if (answer === 'never') throw new DOMException('Battery is low', 'NotAllowedError');
      if (answer === 'later') await new Promise((resolve) => waiting.push(resolve));
      return makeLock();
    } } },
    answer(next) { answer = next; },
    tap: () => fire('click'),
    async show(visible) {
      page.visibilityState = visible ? 'visible' : 'hidden';
      if (!visible) for (const lock of locks) lock.released = true;
      await fire('visibilitychange');
    },
    asked: () => asked,
    lit: () => locks.filter((lock) => !lock.released).length,
    listening: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
  };
}

test('the screen is held while it is wanted, and left alone afterwards', async () => {
  const tab = browser();
  const release = holdScreen(tab.nav, tab.page);
  await settle();
  assert.equal(tab.lit(), 1);
  release();
  await settle();
  assert.equal(tab.lit(), 0);
  assert.equal(tab.listening(), 0);
  await tab.show(false);
  await tab.show(true);
  assert.equal(tab.asked(), 1);
});

test('coming back to the tab asks again, once', async () => {
  const tab = browser();
  const release = holdScreen(tab.nav, tab.page);
  await settle();
  await tab.show(false);
  assert.equal(tab.lit(), 0);
  assert.equal(tab.asked(), 1, 'a hidden tab does not ask');
  await tab.show(true);
  await tab.show(true);
  assert.equal(tab.lit(), 1);
  assert.equal(tab.asked(), 2);
  release();
  assert.equal(tab.lit(), 0);
});

test('a timer that starts in a hidden tab holds the screen when the tab is opened', async () => {
  const tab = browser();
  tab.page.visibilityState = 'hidden';
  holdScreen(tab.nav, tab.page);
  await settle();
  assert.equal(tab.asked(), 0);
  await tab.show(true);
  assert.equal(tab.lit(), 1);
});

test('an answer that comes after the timer stopped is given back', async () => {
  const tab = browser();
  tab.answer('later');
  const release = holdScreen(tab.nav, tab.page);
  release();
  tab.waiting.forEach((resolve) => resolve());
  await settle();
  assert.equal(tab.locks.length, 1);
  assert.equal(tab.lit(), 0);
});

test('two answers on the way leave one lock', async () => {
  const tab = browser();
  tab.answer('later');
  const release = holdScreen(tab.nav, tab.page);
  await tab.show(false);
  await tab.show(true);
  assert.equal(tab.asked(), 2);
  tab.waiting.forEach((resolve) => resolve());
  await settle();
  assert.equal(tab.lit(), 1);
  release();
  assert.equal(tab.lit(), 0);
});

test('a refusal is silent, and the next tap asks once more', async () => {
  const tab = browser();
  tab.answer('never');
  const release = holdScreen(tab.nav, tab.page);
  await settle();
  await tab.tap();
  assert.equal(tab.asked(), 2);
  tab.answer('at once');
  await tab.tap();
  assert.equal(tab.lit(), 1);
  await tab.tap();
  assert.equal(tab.asked(), 3, 'taps are left alone once the screen is held');
  release();
  assert.equal(tab.listening(), 0);
});

test('a refusal that comes after the timer stopped leaves nothing behind', async () => {
  const tab = browser();
  tab.answer('never');
  holdScreen(tab.nav, tab.page)();
  await settle();
  assert.equal(tab.listening(), 0);
});

test('the timer and the stopwatch do not release each other', async () => {
  const tab = browser();
  const timer = holdScreen(tab.nav, tab.page);
  const stopwatch = holdScreen(tab.nav, tab.page);
  await settle();
  timer();
  assert.equal(tab.lit(), 1);
  stopwatch();
  assert.equal(tab.lit(), 0);
});

test('a browser without the lock, and a page built without a browser, are told apart from one that has it', () => {
  const tab = browser();
  assert.equal(canHoldScreen(tab.nav), true);
  assert.equal(canHoldScreen({}), false);
  assert.equal(canHoldScreen(undefined), false);
  holdScreen({}, tab.page)();
  assert.equal(tab.listening(), 0);
});

test('on a phone each user has its own tag, and a refusal stays quiet', async () => {
  const raw = readFileSync(new URL('../src/utils/useKeepScreenOn.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const tags = new Set(), exports = {};
  let id = 0, cleanup;
  vm.runInNewContext(code, { exports, require: (name) => ({
    react: { useId: () => `:r${++id}:`, useEffect(fn) { cleanup = fn(); } },
    'expo-keep-awake': {
      async activateKeepAwakeAsync(tag) { tags.add(tag); throw new Error('The activity is gone'); },
      async deactivateKeepAwake(tag) { tags.delete(tag); throw new Error('The activity is gone'); },
    },
  })[name] });
  const use = (active) => { cleanup = undefined; exports.useKeepScreenOn(active); return cleanup; };
  assert.equal(use(false), undefined);
  assert.equal(tags.size, 0);
  const timer = use(true), stopwatch = use(true);
  assert.equal(tags.size, 2);
  timer();
  assert.equal(tags.size, 1);
  stopwatch();
  await settle();
  assert.equal(tags.size, 0);
});
