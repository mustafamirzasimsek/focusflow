import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.tsx') && !file.includes('vendor'));
const read = (file) => readFileSync(new URL(file, root), 'utf8');

/** Opening tags that carry `accessibilityState`, whole, with every prop. */
function tagsWithState(source) {
  return [...source.matchAll(/accessibilityState=/g)].map(({ index }) => {
    const start = source.slice(0, index).search(/<[A-Z][\w.]*(?:<[^>]*>)?\s(?![\s\S]*<[A-Z][\w.]*(?:<[^>]*>)?\s)/);
    let depth = 0;
    let end = start;
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1;
      else if (source[end] === '}') depth -= 1;
      else if (source[end] === '>' && depth === 0) break;
    }
    return source.slice(start, end + 1);
  });
}

// react-native-web 0.21 drops `accessibilityState`, so a browser only hears the aria props beside it.
const NEEDS = {
  expanded: /aria-expanded=/,
  checked: /aria-checked=/,
  selected: /aria-(pressed|selected|current|checked)=/,
  busy: /aria-busy=/,
  disabled: /(\sdisabled=|aria-disabled=)/,
};

test('every state a control tells the phone is also told to the browser', () => {
  let seen = 0;
  const missing = [];
  for (const file of files) for (const tag of tagsWithState(read(file))) {
    if (tag.startsWith('<Text')) continue; // the struck title on phones; its checkbox carries the state on the web
    seen += 1;
    const state = tag.slice(tag.indexOf('accessibilityState=')).split(/\}\}|\} (?=aria)|\}\n/)[0] + '}';
    // The 2048 key answers a tap while it rests, so it writes `aria-disabled` on its own element.
    const written = [...read(file).matchAll(/setAttribute\('aria-(\w+)'/g)].map(([, name]) => name);
    for (const [key, prop] of Object.entries(NEEDS)) {
      if (!written.includes(key) && new RegExp(`[{,]\\s*${key}\\s*[:,}]`).test(state) && !prop.test(tag)) missing.push(`${file}: ${key} in ${tag.slice(0, 60).replace(/\s+/g, ' ')}`);
    }
  }
  assert.ok(seen > 45, `${seen}`);
  assert.deepEqual(missing, []);
});

test('a radio is checked, never selected', () => {
  for (const file of files) for (const tag of tagsWithState(read(file))) {
    if (/accessibilityRole="radio"/.test(tag)) assert.doesNotMatch(tag, /accessibilityState=\{\{ selected/, `${file}: ${tag.slice(0, 80)}`);
  }
});

const CONTROLS = ['Pressable', 'AnimatedPressable', 'TactilePressable', 'BevelButton', 'SelectChip'];

/** Controls opened inside another control, walking the tags in order. */
function nestedControls(source) {
  const found = [];
  const open = [];
  const tag = new RegExp(`<(/?)(${CONTROLS.join('|')})(?=[\\s>/])`, 'g');
  for (const { index, 1: closing, 2: name } of source.matchAll(tag)) {
    if (closing) { open.pop(); continue; }
    if (/[\w.]/.test(source[index - 1] ?? '')) continue; // ComponentRef<typeof Pressable> and the like
    let depth = 0;
    let end = index;
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1;
      else if (source[end] === '}') depth -= 1;
      else if (source[end] === '>' && depth === 0) break;
    }
    if (open.length > 0) found.push(`${name} in ${open.at(-1)}`);
    if (source[end - 1] !== '/') open.push(name);
  }
  return found;
}

test('no control sits inside another control', () => {
  assert.deepEqual(nestedControls('<Pressable a={() => 1}><View><BevelButton/></View></Pressable><SelectChip />'), ['BevelButton in Pressable']);
  for (const file of files) assert.deepEqual(nestedControls(read(file)), [], file);
});

/** The opening tag that begins at `index`. */
function tagAt(source, index) {
  let depth = 0;
  let end = index;
  for (; end < source.length; end += 1) {
    if (source[end] === '{') depth += 1;
    else if (source[end] === '}') depth -= 1;
    else if (source[end] === '>' && depth === 0) break;
  }
  return source.slice(index, end);
}

test('every window tells its name, holds the reader inside and takes the focus', () => {
  let windows = 0;
  for (const file of files) {
    const source = read(file);
    // react-native-web gives a Modal its role and aria-modal, but not a name.
    for (const { index } of source.matchAll(/<Modal(?=[\s>])/g)) {
      windows += 1;
      assert.match(tagAt(source, index), /aria-label=|accessibilityLabel:/, `${file}: nameless Modal`);
    }
    for (const { index } of source.matchAll(/(?<=\s)role="dialog"/g)) {
      windows += 1;
      const tag = tagAt(source, source.lastIndexOf('<', index));
      assert.match(tag, /aria-modal/, `${file}: dialog without aria-modal`);
      assert.match(tag, /aria-label=|accessibilityLabel=/, `${file}: nameless dialog`);
    }
    // A backdrop hidden from readers must not be a Tab stop. Pressable ignores `focusable` on the web.
    for (const { index } of source.matchAll(/focusable=\{false\}/g)) {
      assert.match(tagAt(source, source.lastIndexOf('<', index)), /tabIndex=\{-1\}/, `${file}: hidden Tab stop`);
    }
  }
  assert.ok(windows >= 8, `${windows}`);
  for (const file of ['components/hud/SettingsModal.tsx', 'components/ui/InteractiveBottomSheet.tsx', 'components/pomodoro/FocusCompleteModal.tsx']) {
    assert.match(read(file), /focusTitle\(titleRef\.current\)/, file);
  }
});

test('focusTitle puts the focus on the title in a browser and does nothing on a phone', async () => {
  const { focusTitle } = await import('../src/components/onboarding/dialogKeys.ts');
  assert.doesNotThrow(() => focusTitle({}));
  const calls = [];
  class HTMLElement {
    style = {};
    setAttribute(name, value) { calls.push([name, value]); }
    focus(options) { calls.push(['focus', options]); }
  }
  globalThis.HTMLElement = HTMLElement;
  globalThis.document = {};
  try {
    focusTitle(null);
    assert.equal(calls.length, 0);
    focusTitle(new HTMLElement());
    assert.deepEqual(calls, [['tabindex', '-1'], ['focus', { preventScroll: true }]]);
  } finally {
    delete globalThis.HTMLElement;
    delete globalThis.document;
  }
});
