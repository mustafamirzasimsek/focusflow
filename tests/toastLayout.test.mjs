import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getToastLayout, shortTitle, toastMs } from '../src/utils/toastLayout.ts';

test('undo notice avoids the floating add button on narrow screens', () => {
  assert.deepEqual(getToastLayout(320, 1, true, true), { right: 16, bottom: 82, stacked: false });
  assert.deepEqual(getToastLayout(320, 2, true, true), { right: 16, bottom: 82, stacked: true });
  assert.deepEqual(getToastLayout(760, 1, true, true), { right: 88, bottom: 16, stacked: false });
});

test('notices sit above the pinned focus controls', () => {
  assert.deepEqual(getToastLayout(390, 1, false, false, 70), { right: 16, bottom: 86, stacked: false });
});

test('cancelled notification pans leave the undo action available', () => {
  const source = readFileSync(new URL('../src/components/ui/SaveToast.tsx', import.meta.url), 'utf8');
  assert.match(source, /\.onEnd\(\(event, success\)[\s\S]*?if \(!success \|\| isSwipingOut\.get\(\)\) return/);
  assert.match(source, /undoBtn:\s*\{\s*minHeight: MIN_TOUCH_TARGET,\s*minWidth: MIN_TOUCH_TARGET/);
});

test('a notice with a button stays long enough to decide', () => {
  assert.equal(toastMs(true), 8000);
  assert.equal(toastMs(false), 3200);
  const data = readFileSync(new URL('../src/context/AppDataContext.tsx', import.meta.url), 'utf8');
  assert.match(data, /setTimeout\(finishToast, toastMs\(button !== false\)\)/);
  assert.match(data, /if \(button !== true\) undoLog\.clear\(\)/);
});

test('an action runs once per notice, never from one that is already leaving', () => {
  const source = readFileSync(new URL('../src/components/ui/SaveToast.tsx', import.meta.url), 'utf8');
  assert.match(source, /activeToastId !== displayedToast\.id \|\| ranToastId\.current === displayedToast\.id\) return/);
});

test('a long task name is shortened for a notice', () => {
  assert.equal(shortTitle(' Makale taslağı '), 'Makale taslağı');
  assert.equal(shortTitle('a'.repeat(32)), 'a'.repeat(32));
  assert.equal(shortTitle('a'.repeat(33)), 'a'.repeat(31) + '…');
  assert.equal(shortTitle('Biyoloji sınavı için bütün notlar'.padEnd(60, 'x'), 17), 'Biyoloji sınavı…');
  assert.equal(shortTitle('📚'.repeat(5), 3), '📚📚…');
});
