import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.tsx') && !file.includes('vendor'));
const read = (file) => readFileSync(new URL(file, root), 'utf8');

/** Opening tags of the pressable parts, with the line they start on. */
function controls(source) {
  return [...source.matchAll(/(?<![\w.])<(Pressable|AnimatedPressable|TactilePressable|BevelButton)(?=[\s>])/g)].map(({ index, 1: name }) => {
    let depth = 0;
    let end = index;
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1;
      else if (source[end] === '}') depth -= 1;
      else if (source[end] === '>' && depth === 0) break;
    }
    return { name, tag: source.slice(index, end), line: source.slice(0, index).split('\n').length };
  });
}

function sheet(source) {
  return Object.fromEntries([...source.matchAll(/\n {2}(\w+): \{((?:[^{}]|\{[^{}]*\})*)\}/g)].map(([, name, body]) => [name, body]));
}
const largest = (body, keys) => Math.max(0, ...[...body.matchAll(new RegExp(`(?<!\\w)(?:${keys}): ([\\d.]+|MIN_TOUCH_TARGET)`, 'g'))]
  .map(([, value]) => (value === 'MIN_TOUCH_TARGET' ? 44 : Number(value))));

// Sized by what is inside them, or by the row they stretch to; or not on any screen a person can reach.
const SKIP = [
  'components/ui/BevelBox.tsx', 'components/ui/TactilePressable.tsx', 'components/ui/SelectChip.tsx', // the shared parts; their users are checked
  'components/profile/FocusHistoryCard.tsx', // unused
];
const FINE = {
  'app/(tabs)/pomodoro.tsx': ['closeCustomBtn'], // the row's full height
  'app/(tabs)/profile.tsx': ['managePlanBtn', 'proCtaContent'], // subscriptions are off
  'components/pomodoro/LiveDial.tsx': ['overlay'], // the digits themselves
  'components/auth/AuthTerminalCard.tsx': ['tabItem'], // fills the 44 px track
  'components/ui/SegmentedControl.tsx': ['item'], // fills the 44 px track
  'components/pro/PaywallModal.tsx': ['planCard'],
  'components/pomodoro/TaskPickerModal.tsx': ['itemRow'], // two lines of text and 11 px of room on each side
  'components/onboarding/OnboardingStoryModal.tsx': ['devBtn'], // development builds only
};

test('every control is at least 44 px where a finger lands', () => {
  let checked = 0;
  const small = [];
  for (const file of files) {
    if (SKIP.includes(file)) continue;
    const source = read(file);
    const styles = sheet(source);
    for (const { name, tag, line } of controls(source)) {
      const names = [...tag.matchAll(/styles\.(\w+)/g)].map(([, style]) => style);
      if (/absoluteFill/.test(tag) || names.some((style) => FINE[file]?.includes(style))) continue;
      const body = names.map((style) => styles[style] ?? '').join('\n') + tag;
      const width = largest(body, 'width|minWidth');
      checked += 1;
      // A BevelButton's frame and edge add at least 2 px around its content.
      const height = largest(body, 'height|minHeight') + (name === 'BevelButton' ? 2 : 0);
      if (height < 44 || (width > 0 && width < 44)) small.push(`${file}:${line} ${name} ${names.join(' ')} ${width}x${height}`);
    }
  }
  assert.ok(checked > 70, `${checked}`);
  assert.deepEqual(small, []);
});

test('the shared chip and switch keep the full target, and stacked buttons do not reach into each other', () => {
  for (const file of ['components/ui/SelectChip.tsx', 'components/ui/SegmentedControl.tsx']) assert.match(read(file), /minHeight: MIN_TOUCH_TARGET/);
  // Rows of 44 px sit edge to edge here: any slop would reach into the next row's button.
  assert.doesNotMatch(read('components/todo/TaskModal.tsx'), /hitSlop/);
});
