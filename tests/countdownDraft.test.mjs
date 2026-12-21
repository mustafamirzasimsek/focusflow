import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCountdownEditor, createCountdownEditorWriter } from '../src/utils/countdownDraft.ts';

const clock = { year: '2027', month: '02', day: '19', hour: '08', minute: '', second: '00' };
const draft = { title: 'Robotik finali', kind: 'exam', clock };
const editor = { draft, is12h: true, period: 'PM' };
const item = { id: 'stable-id', title: draft.title, kind: draft.kind, targetMs: 1803053100000 };
const json = (value) => JSON.stringify(value);
const restore = (value, events = []) => restoreCountdownEditor(json(value), events);

test('restores the unsubmitted text, partially typed clock, category and time format', () => {
  assert.deepEqual(restore(editor), editor);
  assert.deepEqual(restore({ ...editor, draft: { ...draft, title: '' } }).draft.title, '');
});
test('a durable cancellation never opens the editor after a reload', () => {
  const cancelled = { ...editor, draft: null };
  assert.deepEqual(restore(cancelled, [item]), cancelled);
});
test('keeps the draft after a failed event save; does not revive a committed event', () => {
  assert.deepEqual(restore({ ...editor, pending: item }), editor);
  assert.deepEqual(restore({ ...editor, pending: item }, [item]), { ...editor, draft: null });
  assert.deepEqual(restore({ ...editor, pending: item }, [{ ...item, targetMs: item.targetMs - 60000 }]), editor);
});
test('an edit restores in place only if the original countdown still exists', () => {
  const editing = { ...editor, draft: { ...draft, id: item.id } };
  assert.deepEqual(restore(editing, [item]), editing);
  assert.deepEqual(restore(editing), editor);
});
test('malformed draft data does not affect the saved event list', () => {
  assert.equal(restoreCountdownEditor('malformed', [item]).draft, null);
  assert.equal(restore({ ...editor, draft: { ...draft, clock: { ...clock, hour: 'oops' } } }, [item]).draft, null);
  assert.equal(restore({ ...editor, draft: { ...draft, clock: null } }, [item]).draft, null);
});
test('ordered writes recover after a failure, skip duplicates, and cannot revive a cancelled draft', async () => {
  const writes = [];
  let unblock;
  const writer = createCountdownEditorWriter(async (snapshot) => {
    const state = JSON.parse(snapshot);
    if (state.draft?.title === 'blocked') await new Promise((resolve) => { unblock = resolve; });
    if (state.draft?.title === 'failed') throw new Error('device unavailable');
    writes.push(state);
  });
  const first = writer({ ...editor, draft: { ...draft, title: 'blocked' } });
  const failure = writer({ ...editor, draft: { ...draft, title: 'failed' } });
  const failed = assert.rejects(failure, /unavailable/);
  const cancelled = { ...editor, draft: null };
  const clear = writer(cancelled);
  const duplicate = writer(cancelled);
  await Promise.resolve();
  assert.deepEqual(writes, []);
  unblock();
  await Promise.all([first, failed, clear, duplicate]);
  assert.deepEqual(writes.map((s) => s.draft?.title ?? null), ['blocked', null]);
});


test('a special day draft stays selected after the editor is reopened', () => {
  const specialDay = { ...editor, draft: { ...draft, kind: 'special_day' } };
  assert.deepEqual(restore(specialDay), specialDay);
});
