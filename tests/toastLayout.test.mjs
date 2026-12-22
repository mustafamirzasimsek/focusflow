import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getToastLayout } from '../src/utils/toastLayout.ts';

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
