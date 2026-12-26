import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as language from '../src/i18n/core.ts';
import * as types from '../src/types/todo.ts';

/** The real settings storage on a pretend device that holds `record`. */
function device(record) {
  const raw = readFileSync(new URL('../src/storage/todoStorage.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const exports = {}, stored = new Map();
  if (record !== undefined) stored.set('@ps1_gorev_karti/settings_v1', typeof record === 'string' ? record : JSON.stringify(record));
  const mocks = {
    '@react-native-async-storage/async-storage': { __esModule: true, default: {
      getItem: async (key) => stored.get(key) ?? null, setItem: async (key, value) => { stored.set(key, value); },
    } },
    './guardedJson.ts': { createStoredList: () => ({}) },
    '@/i18n/core': language,
    '@/types/todo': types,
  };
  vm.runInNewContext(code, { exports, require: (name) => mocks[name] ?? {} });
  return { ...exports, saved: () => JSON.parse(stored.get('@ps1_gorev_karti/settings_v1')) };
}

const old = { themeMode: 'bios', liquidGlass: false, crtEnabled: false, hapticsEnabled: false, soundEnabled: true, motionMode: 'smooth', language: 'tr' };

test('settings saved before the two switches existed open as they were: touch sounds on, screen left alone', async () => {
  for (const record of [undefined, 'not json', old]) {
    const settings = await device(record).loadSettings();
    assert.equal(settings.touchSoundsEnabled, true);
    assert.equal(settings.keepScreenOn, false);
  }
  const settings = await device(old).loadSettings();
  for (const [key, value] of Object.entries(old)) assert.equal(settings[key], value, key);
});

test('a switch that holds something other than on or off returns to its usual place', async () => {
  for (const odd of [null, 0, 1, 'true', 'false', {}, []]) {
    const settings = await device({ ...old, touchSoundsEnabled: odd, keepScreenOn: odd }).loadSettings();
    assert.equal(settings.touchSoundsEnabled, true, JSON.stringify(odd));
    assert.equal(settings.keepScreenOn, false, JSON.stringify(odd));
    assert.equal(settings.themeMode, 'bios');
  }
});

test('both switches are kept, beside the fields an older version reads', async () => {
  const phone = device(old);
  await phone.saveSettings({ ...await phone.loadSettings(), touchSoundsEnabled: false, keepScreenOn: true });
  const again = await phone.loadSettings();
  assert.equal(again.touchSoundsEnabled, false);
  assert.equal(again.keepScreenOn, true);
  for (const [key, value] of Object.entries(old)) assert.equal(phone.saved()[key], value, key);
});

test('the resting touch sounds row says what to turn on, and the backup is named after the local day', () => {
  const modal = readFileSync(new URL('../src/components/hud/SettingsModal.tsx', import.meta.url), 'utf8');
  assert.match(modal, /description: settings\.soundEnabled \? t\('Tuşların[^\n]*\n\s*: t\('Önce ses efektlerini aç\.', 'Turn on sound effects first\.'\)/);
  assert.match(modal, /link\.download = `butino-yedek-\$\{getLocalDateKey\(\)\}\.json`;/);
  assert.doesNotMatch(modal, /toISOString\(\)\.slice/);
});
