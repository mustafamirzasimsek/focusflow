import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.tsx') && !file.includes('vendor'));
const read = (file) => readFileSync(new URL(file, root), 'utf8');

/** Style names and sizes in a StyleSheet, `name: { ... fontSize: n ... }`. */
function fontSizes(source) {
  return [...source.matchAll(/\n {2}(\w+): \{((?:[^{}]|\{[^{}]*\})*)\}/g)]
    .map(([, name, body]) => [name, Number(body.match(/fontSize: ([\d.]+)/)?.[1])])
    .filter(([, size]) => Number.isFinite(size));
}

/** Smaller on purpose. Everything else a person has to read is 12 or more. */
const SMALLER = {
  // Miniature pictures of the app inside the guide; the words beside them say the same.
  'components/onboarding/SceneVisuals.tsx': ['modeBadgeText', 'pillarMeta', 'miniTaskMeta', 'swipeCueText', 'countTagText', 'miniClockLabel', 'presetChipText', 'breakSub', 'metricLabel', 'towerLabel', 'finishText'],
  'components/onboarding/ThemeStudio.tsx': ['stamp', 'taskTitle', 'time', 'tabText'],
  // Only in development builds.
  'components/onboarding/OnboardingStoryModal.tsx': ['previewTagText', 'devBtnText'],
  // "Countdowns" would break in two under its icon at 360 px.
  'components/nav/ConsoleTabBar.tsx': ['compactLabel'],
  // Inside the smallest dial and the 2048 score boxes.
  'app/(tabs)/pomodoro.tsx': ['statusTag'],
  'components/games/Game2048Modal.tsx': ['kicker', 'scoreLabel'],
  // Not on any screen while subscriptions are off.
  'components/pro/ProBadge.tsx': ['textXs', 'textSm'],
  'components/pro/PaywallModal.tsx': ['planBadgeText'],
  'components/profile/FocusHistoryCard.tsx': ['eyebrow', 'metaHint', 'streakText', 'goalHint', 'barTopLabel', 'dayLabel', 'lockedDesc'],
};

test('text is 12 px or larger wherever the layout has room for it', () => {
  let counted = 0;
  const small = [];
  for (const file of files) for (const [name, size] of fontSizes(read(file))) {
    counted += 1;
    if (size < 12 && !SMALLER[file]?.includes(name)) small.push(`${file}: ${name} ${size}`);
  }
  assert.ok(counted > 200, `${counted}`);
  assert.deepEqual(small, []);
});

test('error messages are 13 px or larger', () => {
  const errors = {
    'components/todo/TaskModal.tsx': 'errorText',
    'components/todo/QuickCaptureSheet.tsx': 'errorText',
    'components/auth/AuthTerminalCard.tsx': 'alertText',
    'components/auth/EmailWebCard.tsx': 'detail',
    'components/onboarding/FirstFocusPage.tsx': 'problem',
    'components/profile/DeleteAccountCard.tsx': 'detail',
    'components/hud/RestoreBackup.tsx': 'notice',
    'app/(tabs)/profile.tsx': 'errorText',
    'app/(tabs)/pomodoro.tsx': 'customErrorText',
    'app/(tabs)/countdown.tsx': 'note',
  };
  for (const [file, name] of Object.entries(errors)) {
    const size = fontSizes(read(file)).find(([style]) => style === name)?.[1];
    assert.ok(size >= 13, `${file}: ${name} ${size}`);
  }
});
