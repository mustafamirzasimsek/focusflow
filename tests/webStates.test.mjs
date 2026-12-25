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
    for (const [key, prop] of Object.entries(NEEDS)) {
      if (new RegExp(`[{,]\\s*${key}\\s*[:,}]`).test(state) && !prop.test(tag)) missing.push(`${file}: ${key} in ${tag.slice(0, 60).replace(/\s+/g, ' ')}`);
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
