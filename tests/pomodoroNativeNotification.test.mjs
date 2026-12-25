import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as policy from '../src/utils/nativePomodoroPolicy.ts';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const NATIVE = /expo-notifications|expo-widgets|@expo\/ui|ButinoTimerIndicator/;

test('native alarms bundle the focus and break chimes without enabling push', () => {
  const config = JSON.parse(read('app.json')).expo;
  const [, notifications] = config.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-notifications');
  assert.equal(notifications.enableRemoteNotifications, false);
  assert.deepEqual(notifications.sounds, ['./assets/sounds/pomodoro_done.wav', './assets/sounds/break_done.wav']);
});

test('the iPhone widget plugin joins only when the app has an identifier', () => {
  const inspect = 'console.log(JSON.stringify(require("./app.config.js")({config:require("./app.json").expo})));';
  const config = (env) => JSON.parse(execFileSync(process.execPath, ['-e', inspect], { env }));
  const widgets = ({ plugins }) => plugins.filter((plugin) => plugin[0] === 'expo-widgets' || plugin === 'expo-widgets');
  // No identifier has been chosen yet: the web export and a plain `expo config` must still work.
  for (const env of [{}, { GITHUB_PAGES: 'true' }, { BUTINO_ANDROID_PACKAGE: 'com.example.fixture' }]) assert.deepEqual(widgets(config(env)), []);
  const ios = config({ BUTINO_IOS_BUNDLE_ID: 'com.example.fixture' });
  assert.equal(ios.ios.bundleIdentifier, 'com.example.fixture');
  assert.deepEqual(widgets(ios), [['expo-widgets', { widgets: [], enablePushNotifications: false, frequentUpdates: false }]]);
  assert.equal(ios.plugins.length, JSON.parse(read('app.json')).expo.plugins.length + 1);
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
  const data = read('src/context/AppDataContext.tsx');
  const plan = data.slice(data.indexOf('const updateAlarm = '), data.indexOf('updateAlarm();'));
  assert.doesNotMatch(plan, /todo|title/i);
  for (const line of ['Odak bitti. Mola zamanı.', 'Focus done. Time for a break.', 'Mola bitti. Hazırsan devam.', "Break's over. Ready when you are."]) {
    assert.ok(plan.includes(line), line);
  }
});

test('the web download holds none of the native packages', () => {
  assert.doesNotMatch(read('src/utils/nativePomodoroAlert.ts'), /^import (?!type )|import\(|require\(/m);
  const files = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((file) => /\.tsx?$/.test(file));
  // Metro never opens .native and .ios files for the web.
  const shared = files.filter((file) => !/\.(?:native|ios|android)\.tsx?$/.test(file));
  assert.deepEqual(shared.filter((file) => NATIVE.test(read(`src/${file}`))), []);
  assert.deepEqual(shared.filter((file) => /nativePomodoroPolicy/.test(read(`src/${file}`))), []);
  assert.equal(files.length - shared.length, 2);
});

test('the alert is set again when the clock moves or the app returns, and a finish never records itself twice', () => {
  const data = read('src/context/AppDataContext.tsx');
  const effect = data.slice(data.indexOf('const updateAlarm = '), data.indexOf('const snapshot: PomodoroTimerSnapshot'));
  assert.match(effect, /if \(state === 'active'\) updateAlarm\(true\)/);
  assert.match(effect, /\[isRunning, phase, timerReady, clockMoves, settings\.language, /);
  // Sessions are written by the timer alone, under the deadline's own id. The notification has no way to add one.
  assert.doesNotMatch(read('src/utils/nativePomodoroAlert.native.ts'), /journal|receipt|addNotificationResponse|AsyncStorage/i);
});

test('one finish rings once, and doubt rings', () => {
  const { alertStep, finishBell, phoneRang } = policy;
  const step = (deadline, finishing = false) => alertStep({ deadline, now: 1000, finishing });
  assert.equal(step(61_000), 'schedule');
  assert.equal(step(null), 'cancel');
  assert.equal(step(null, true), 'keep');
  // Due, but the phase is not closed yet: the phone may be about to ring.
  assert.equal(step(1000), 'keep');
  assert.equal(step(400), 'keep');

  const bell = (late, activeSince) => finishBell({ deadline: 100_000, now: 100_000 + late, activeSince });
  assert.equal(bell(20, 5000), 'ring');
  assert.equal(bell(20, 100_000), 'ring');
  assert.equal(bell(900, 100_500), 'check');
  assert.equal(bell(59_999, 150_000), 'check');
  assert.equal(bell(60_000, 5000), 'late');

  const seen = { allowed: true, shown: false, waiting: false, hushed: false, missed: false };
  assert.equal(phoneRang({ ...seen, shown: true }), true);
  assert.equal(phoneRang(seen), true, 'tapped or swiped away');
  for (const silent of [{ allowed: false }, { allowed: false, shown: true }, { waiting: true }, { hushed: true }, { missed: true }]) {
    assert.equal(phoneRang({ ...seen, ...silent }), false, JSON.stringify(silent));
  }
});

test('the permission question comes at the first focus and once more two focuses later', () => {
  const starts = (saved, times) => {
    const asked = [];
    for (let start = 1; start <= times; start += 1) {
      const next = policy.countFocusStart(saved);
      if (!next) break;
      saved = JSON.parse(JSON.stringify(next.record));
      if (next.ask) asked.push(start);
    }
    return asked;
  };
  assert.deepEqual(starts(null, 12), [1, 3]);
  assert.deepEqual(starts('damaged', 12), [1, 3]);
  assert.deepEqual(starts({ starts: -4, asks: 'x' }, 12), [1, 3]);
  assert.deepEqual(starts(policy.ANSWERED, 12), []);
});

/** The real native module on a made-up phone: its clock, its app states and its notification list. */
function phone({ granted = true, canAskAgain = true, os = 'ios', live = true, exact = true, store = new Map(), tray = { waiting: new Map(), shown: new Map() }, at = 1_000_000, state = 'active' } = {}) {
  const now = { value: at };
  const world = { now, store, tray, rings: 0, phoneRings: 0, prompts: 0, log: [], granted, canAskAgain, exact, channel: 6 };
  const listeners = [];
  const AppState = { currentState: state, addEventListener: (_, fn) => { listeners.push(fn); return { remove() {} }; } };
  let handler = null;
  const api = {
    AndroidImportance: { NONE: 2, HIGH: 6 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    setNotificationHandler: (next) => { handler = next; },
    getPermissionsAsync: async () => {
      if (world.granted === 'broken') throw new Error('no answer');
      return { granted: world.granted, canAskAgain: world.canAskAgain };
    },
    requestPermissionsAsync: async () => { world.prompts += 1; world.granted = true; },
    getExactAlarmPermissionsAsync: async () => ({ granted: world.exact }),
    requestExactAlarmPermissionsAsync: async () => { world.exact = true; },
    setNotificationChannelAsync: async (id) => ({ id, importance: world.channel }),
    scheduleNotificationAsync: async ({ identifier, content, trigger }) => {
      if (world.failing) throw new Error('refused');
      world.log.push(['set', trigger.date]);
      tray.waiting.set(identifier, { identifier, content, date: trigger.date });
    },
    cancelScheduledNotificationAsync: async (id) => { world.log.push(['cancel']); tray.waiting.delete(id); },
    dismissNotificationAsync: async (id) => { tray.shown.delete(id); },
    getPresentedNotificationsAsync: async () => [...tray.shown.values()].map((request) => ({ request })),
    getAllScheduledNotificationsAsync: async () => [...tray.waiting.values()],
  };
  const mocks = {
    expo: { requireOptionalNativeModule: (name) => (name === 'ExpoNotificationScheduler' ? (live ? {} : null) : null) },
    'react-native': { AppState, Platform: { OS: os } },
    'expo-notifications': api,
    './nativePomodoroPolicy': policy,
    '@/storage/localJson': { localJson: {
      read: async (key) => (world.unreadable ? { status: 'unreadable' } : store.has(key) ? { status: 'ok', value: JSON.parse(store.get(key)) } : { status: 'empty' }),
      write: async (key, value) => { if (world.full) return false; store.set(key, JSON.stringify(value)); return true; },
    } },
  };
  class Clock extends Date { static now() { return now.value; } }
  const { outputText } = ts.transpileModule(read('src/utils/nativePomodoroAlert.native.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: (name) => mocks[name], Date: Clock });
  const settled = async () => { for (let turn = 0; turn < 60; turn += 1) await null; await new Promise(setImmediate); };
  const plan = (deadline) => ({ deadline, focus: true, sound: true, vibration: true, label: 'Focusing', message: 'Done' });
  return Object.assign(world, exports, {
    api, plan, settled,
    async run(deadline, returned) { exports.syncNativePomodoroAlert(deadline === null ? null : plan(deadline), returned); await settled(); },
    async go(next) { AppState.currentState = next; for (const fn of listeners) fn(next); await settled(); },
    /** Time passes. The phone delivers what is due, `lateBy` ms after its moment. */
    async wait(ms, lateBy = 0) {
      now.value += ms;
      for (const [id, request] of [...tray.waiting]) {
        if (request.date + lateBy > now.value) continue;
        tray.waiting.delete(id);
        const open = AppState.currentState !== 'background';
        const behavior = open && handler ? await handler.handleNotification({ request }) : { shouldPlaySound: true, shouldShowList: true };
        if (behavior.shouldShowList) tray.shown.set(id, request);
        if (behavior.shouldPlaySound) world.phoneRings += 1;
      }
      await settled();
    },
    /** What the timer does when it sees that the time is up: settle first, then report that it stopped. */
    async finish(deadline) {
      exports.settleNativePomodoroFinish(deadline, () => { world.rings += 1; });
      exports.syncNativePomodoroAlert(null);
      await settled();
    },
  });
}
const T = 1_060_000;

test('on screen the app rings and the notification stays quiet', async () => {
  const p = phone();
  await p.run(T);
  await p.wait(60_000);
  await p.finish(T);
  assert.deepEqual([p.rings, p.phoneRings, p.tray.waiting.size, p.tray.shown.size], [1, 0, 0, 0]);
  await p.go('background');
  await p.wait(300_000);
  assert.deepEqual([p.rings, p.phoneRings], [1, 0]);
});

test('a finish seen while the app is leaving, or behind Control Center, leaves the notification alone', async () => {
  for (const state of ['background', 'inactive']) {
    const p = phone();
    await p.run(T);
    await p.go(state);
    p.now.value = T;
    // The timer is first: its stop used to cancel the alert that had not been shown yet.
    await p.finish(T);
    assert.equal(p.tray.waiting.size, 1, state);
    await p.wait(40);
    assert.deepEqual([p.rings, p.phoneRings, p.tray.shown.size], [0, 1, 1], state);
    await p.go('active');
    assert.deepEqual([p.rings, p.phoneRings, p.tray.shown.size], [0, 1, 0], state);
  }
});

test('an alert already on the lock screen stays there until the app is opened', async () => {
  const p = phone();
  await p.run(T);
  await p.go('background');
  await p.wait(60_040);
  // The timer still runs for a moment in the background and closes the phase after the phone has rung.
  await p.finish(T);
  assert.deepEqual([p.rings, p.phoneRings, p.tray.shown.size], [0, 1, 1]);
  await p.go('active');
  assert.deepEqual([p.rings, p.phoneRings, p.tray.shown.size], [0, 1, 0]);
});

test('coming back to a finish the phone has announced stays quiet, also after a tap or a swipe', async () => {
  for (const cleared of [false, true]) {
    const p = phone();
    await p.run(T);
    await p.go('background');
    await p.wait(61_000);
    assert.equal(p.phoneRings, 1);
    if (cleared) p.tray.shown.clear();
    await p.go('active');
    await p.finish(T);
    assert.deepEqual([p.rings, p.tray.shown.size], [0, 0]);
  }
});

test('without permission, or when it cannot be read, the app never believes the phone rang', async () => {
  for (const granted of [false, 'broken']) {
    const p = phone({ granted });
    await p.run(T);
    assert.equal(p.tray.waiting.size, 0);
    await p.go('background');
    p.now.value = T;
    await p.finish(T);
    assert.equal(await p.wasNativePomodoroAlertPresented(T), false);
    p.now.value = T + 9000;
    await p.go('active');
    assert.equal(p.rings, 1, String(granted));
    await p.go('background');
    await p.go('active');
    assert.equal(p.rings, 1);
  }
});

test('an alert that is late, refused or switched off by its category is not counted as heard', async () => {
  const late = phone({ os: 'android', exact: false });
  await late.run(T);
  await late.go('background');
  await late.wait(65_000, 600_000);
  await late.go('active');
  await late.finish(T);
  await late.wait(700_000);
  assert.deepEqual([late.rings, late.phoneRings], [1, 0]);

  for (const trouble of [{ failing: true }, { channel: 2 }]) {
    const p = Object.assign(phone({ os: 'android' }), trouble);
    await p.run(T);
    await p.go('background');
    p.tray.waiting.clear();
    p.now.value = T + 3000;
    await p.go('active');
    await p.finish(T);
    assert.equal(p.rings, 1, JSON.stringify(trouble));
  }
});

test('pause, reset and skip take the alert back at once, even when the permission cannot be read', async () => {
  const p = phone();
  await p.run(T);
  p.granted = 'broken';
  await p.run(null);
  assert.equal(p.tray.waiting.size, 0);
  await p.wait(600_000);
  assert.deepEqual([p.rings, p.phoneRings], [0, 0]);
});

test('a moved clock, a return and a new permission each set the alert again', async () => {
  const p = phone({ os: 'android' });
  await p.run(T);
  await p.run(T);
  assert.deepEqual(p.log, [['set', T]]);
  await p.run(T - 20_000);
  await p.run(T - 20_000, true);
  assert.deepEqual(p.log, [['set', T], ['set', T - 20_000], ['set', T - 20_000]]);
  assert.equal(p.tray.waiting.size, 1);

  const later = phone({ granted: false });
  await later.run(T);
  assert.equal(later.tray.waiting.size, 0);
  assert.equal(await later.enableNativePomodoroAlerts(), 'allowed');
  await later.settled();
  assert.equal(later.tray.waiting.size, 1);
});

test('killed while running: the notification rings alone and the next launch only tidies up', async () => {
  const first = phone();
  await first.run(T);
  await first.go('background');
  await first.wait(75_000);
  assert.equal(first.phoneRings, 1);
  // A new process: it knows nothing, but the phone still has its list.
  for (const tapped of [false, true]) {
    const tray = { waiting: new Map(), shown: new Map(tapped ? [] : first.tray.shown) };
    const next = phone({ tray, at: T + 15_000 });
    await next.run(T, true);
    await next.finish(T);
    assert.deepEqual([next.rings, next.phoneRings, tray.shown.size], [0, 0, 0]);
  }
});

test('the phone asks for permission only after the app’s own question was accepted', async () => {
  const p = phone({ granted: false });
  const asked = [];
  const start = async () => { await p.offerNativePomodoroAlerts((accept) => asked.push(accept)); };
  await start();
  await start();
  await start();
  await start();
  assert.equal(asked.length, 2);
  assert.equal(p.prompts, 0);
  asked[0]();
  await p.settled();
  assert.equal(p.prompts, 1);

  const accepted = phone({ granted: false });
  await accepted.offerNativePomodoroAlerts((accept) => accept());
  await accepted.settled();
  // Said no in the phone's own window: that was an answer.
  accepted.granted = false;
  for (let i = 0; i < 5; i += 1) await accepted.offerNativePomodoroAlerts(() => assert.fail('asked again'));

  for (const quiet of [{ granted: true }, { granted: false, canAskAgain: false }, { granted: false, live: false }]) {
    await phone(quiet).offerNativePomodoroAlerts(() => assert.fail(JSON.stringify(quiet)));
  }
  // What cannot be remembered is not asked, or it would come back at every start.
  for (const trouble of ['full', 'unreadable']) {
    const stuck = phone({ granted: false });
    stuck[trouble] = true;
    await stuck.offerNativePomodoroAlerts(() => assert.fail(trouble));
  }
});

test('the question waits for the light on the dial and never covers another notice', () => {
  const data = read('src/context/AppDataContext.tsx');
  const offer = data.slice(data.indexOf('const offerAlerts = '), data.indexOf('const startOrPause = useCallback('));
  assert.match(offer, /if \(Platform\.OS === 'web'\) return;/);
  assert.match(offer, /endTimestampRef\.current !== deadline \|\| toastTimerRef\.current\) return;/);
  assert.match(offer, /PRISM_LAP_MS : LAP_MS\) \+ ALERT_OFFER_MS/);
  assert.match(data, /if \(fresh && phase === 'odak'\) offerAlerts\(\);/);
});
