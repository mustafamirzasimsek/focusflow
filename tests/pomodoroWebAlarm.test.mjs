import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { formatPomodoroTabTitle, isRecentPomodoroDeadline } from '../src/utils/pomodoroAlarmPolicy.ts';

test('tab countdown formats correctly without task details and rejects stale or future alerts', () => {
  assert.equal(formatPomodoroTabTitle(90, 'Butino'), '01:30 · Butino');
  assert.equal(formatPomodoroTabTitle(-1, 'Butino'), '00:00 · Butino');
  assert.equal(isRecentPomodoroDeadline(10_000, 9_999), false);
  assert.equal(isRecentPomodoroDeadline(10_000, 10_000), true);
  assert.equal(isRecentPomodoroDeadline(10_000, 69_999), true);
  assert.equal(isRecentPomodoroDeadline(10_000, 70_000), false);
});

test('notification opens only the app, ignores another site and does not handle fetch or push', async () => {
  const handlers = new Map();
  const actions = [];
  const self = {
    registration: { scope: 'https://example.com/focusflow/notifications/' },
    clients: {
      matchAll: async () => [{ url: 'https://unrelated.test/focusflow/profile', focus: () => actions.push('wrong') }],
      openWindow: async (url) => actions.push(url),
    },
    addEventListener(type, listener) { handlers.set(type, listener); },
  };
  runInNewContext(readFileSync(new URL('../public/notifications/pomodoro.js', import.meta.url), 'utf8'), { self, URL });
  assert.deepEqual([...handlers.keys()], ['install', 'notificationclick']);
  let pending;
  const click = handlers.get('notificationclick');
  click({ notification: { tag: 'other', close: () => actions.push('wrong') }, waitUntil: () => actions.push('wrong') });
  assert.deepEqual(actions, []);
  click({ notification: { tag: 'butino-pomodoro', close: () => actions.push('close') }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(actions, ['close', 'https://example.com/focusflow/']);
  self.clients.matchAll = async () => [{ url: 'https://example.com/focusflow/profile', focus: () => actions.push('focus') }];
  click({ notification: { tag: 'butino-pomodoro', close: () => {} }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(actions.at(-1), 'focus');
});
