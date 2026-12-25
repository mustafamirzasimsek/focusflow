import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('native alarms bundle the focus and break chimes without enabling push', () => {
  const config = JSON.parse(read('app.json')).expo;
  const [, notifications] = config.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-notifications');
  const [, widgets] = config.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-widgets');
  assert.equal(notifications.enableRemoteNotifications, false);
  assert.deepEqual(notifications.sounds, ['./assets/sounds/pomodoro_done.wav', './assets/sounds/break_done.wav']);
  assert.equal(widgets.enablePushNotifications, false);
  assert.equal(widgets.frequentUpdates, false);
});

test('Android countdown and the iOS island use system timers without exposing task names', () => {
  const android = read('modules/butino-timer-indicator/android/src/main/java/expo/modules/butinotimerindicator/ButinoTimerIndicatorModule.kt');
  const ios = read('src/utils/pomodoroLiveActivity.ios.tsx');
  const schedule = read('src/utils/nativePomodoroAlert.native.ts');
  assert.match(android, /setChronometerCountDown\(true\)/);
  assert.match(android, /setTimeoutAfter\(remaining\)/);
  assert.match(ios, /timerInterval=\{interval\} countsDown/);
  assert.match(ios, /activity\.end\('immediate'\)/);
  for (const code of [android, ios, schedule]) {
    assert.doesNotMatch(code, /todoTitle|taskTitle|userId|getExpoPushTokenAsync|fetch\(/);
  }
});
