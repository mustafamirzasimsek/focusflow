import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { computeStreak } from '../src/storage/focusHistoryStorage.ts';

const root = new URL('../src/', import.meta.url);
const files = readdirSync(root, { recursive: true }).filter((file) => /\.tsx?$/.test(file) && !file.includes('vendor'));
const read = (file) => readFileSync(new URL(file, root), 'utf8');

const TEXT = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\x60(?:[^\x60\\]|\\.)*\x60)`;
/** Every `t('Türkçe', 'English')` pair, with the file it is in. */
const pairs = files.flatMap((file) => [...read(file).matchAll(new RegExp(String.raw`\bt\(\s*${TEXT}\s*,\s*${TEXT}\s*,?\s*\)`, 'g'))]
  .map(([, tr, en]) => ({ file, tr: tr.slice(1, -1), en: en.slice(1, -1) })));

test('screen texts are calm: no shouting marks, no jargon, no blame', () => {
  assert.ok(pairs.length > 500, `${pairs.length}`);
  for (const { file, tr, en } of pairs) {
    const where = `${file}: ${tr} | ${en}`;
    assert.ok(tr && en, where);
    // The mascot may greet you and the game may cheer.
    if (!/onboarding|2048/i.test(file)) assert.doesNotMatch(tr + en, /!/, where);
    assert.doesNotMatch(tr + en, /\.\.\./, `${where}: use one … sign`);
    assert.doesNotMatch(tr, /MODÜL|SERBEST|geri bildirim|girin\b|dokunun\b|zihn|oturum günlüğü|kesintisiz/i, where);
    assert.doesNotMatch(en, /MODULE|hardware|haptic|feedback|clear day|headspace|modal\b|invalid/i, where);
  }
});

test('JSON is only a badge beside the backup row', () => {
  const found = pairs.filter(({ tr, en }) => /JSON/.test(tr + en));
  assert.deepEqual(found, [{ file: 'components/hud/SettingsModal.tsx', tr: 'JSON', en: 'JSON' }]);
});

test('the two rest days a week that the card promises are the two the streak allows', () => {
  assert.ok(pairs.some(({ tr, en }) => tr === 'Haftada iki gün dinlensen de serin sürer.' && en === 'You can rest two days a week and keep your streak.'));
  const focus = { minutes: 25, sessions: 1 };
  const week = (days) => Object.fromEntries(days.map((day) => [`2026-12-${String(day).padStart(2, '0')}`, focus]));
  assert.equal(computeStreak(week([14, 15, 16, 19, 20]), '2026-12-20').days, 5);
  assert.equal(computeStreak(week([14, 15, 16, 20]), '2026-12-20').days, 1);
});

test('one word per thing: an open task, a finished session, the introduction and the quick tour', () => {
  const where = (pick) => pairs.filter(({ tr, en }) => pick(tr, en)).map(({ file, tr, en }) => `${file}: ${tr} | ${en}`);
  assert.deepEqual(where((tr, en) => /aktif/i.test(tr) || /\bactive (?:task|\$)/i.test(en)), []);
  assert.deepEqual(where((tr) => /seans/i.test(tr)), []);
  // "Tur" is a lap of the stopwatch or the quick tour. A finished focus is an "oturum".
  const laps = /StopwatchPanel|PaywallModal|onboarding\/|SettingsModal|FocusCompleteModal/;
  assert.deepEqual(pairs.filter(({ file, tr }) => /(?<!\p{L})tur(?:u|un|unu|lar\p{L}*)?(?!\p{L})/iu.test(tr) && !laps.test(file)), []);
  for (const { file, tr, en } of pairs.filter(({ file }) => /onboarding\/|SettingsModal/.test(file))) {
    const said = `${file}: ${tr} | ${en}`;
    if (/tanıtım/i.test(tr)) assert.match(en, /introduction/i, said);
    if (/\btour\b/i.test(en)) assert.match(tr + en, /kısa tur.*quick tour/i, said);
    assert.doesNotMatch(en, /onboarding|\bstory\b/i, said);
  }
});

test('the profile shows the minutes of today when no whole session was finished', () => {
  const profile = read('app/(tabs)/profile.tsx');
  assert.match(profile, /onlyMinutesToday = dailyStats\.completedSessions === 0 && dailyStats\.totalFocusMinutes > 0;/);
  assert.match(profile, /numberText: String\(onlyMinutesToday \? dailyStats\.totalFocusMinutes : dailyStats\.completedSessions\)/);
});
