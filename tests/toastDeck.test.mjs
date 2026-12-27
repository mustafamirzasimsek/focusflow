import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createToastDeck } from '../src/utils/toastDeck.ts';

function deck(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen = [];
  let undos = 0;
  const toasts = createToastDeck({ show: (news) => seen.push(news), undoGone: () => { undos += 1; } });
  return { ...toasts, seen, now: () => seen.at(-1), text: () => seen.at(-1)?.message ?? null, undos: () => undos, pass: (ms) => t.mock.timers.tick(ms) };
}
const offer = (run = () => {}) => ({ label: 'Kaydet', keep: true, run });

test('plain news replaces plain news and leaves after 3.2 seconds', (t) => {
  const d = deck(t);
  d.say('Bir'); d.say('İki');
  assert.equal(d.text(), 'İki');
  d.pass(3199); assert.equal(d.text(), 'İki');
  d.pass(1); assert.equal(d.text(), null);
  assert.equal(d.busy(), false);
});

test('ticking a task off does not take the offered minutes away', (t) => {
  const d = deck(t);
  d.say('20 dk çalıştın', offer());
  d.say('Görev tamamlandı', false, true); // What it says is on the screen already.
  assert.equal(d.text(), '20 dk çalıştın');
  d.say('Görev kaydedilemedi. Tekrar dene.');
  d.later('Geri sayım bitti: Final');
  assert.equal(d.text(), '20 dk çalıştın');
  d.pass(8000); assert.equal(d.text(), 'Görev kaydedilemedi. Tekrar dene.');
  d.pass(3200); assert.equal(d.text(), 'Geri sayım bitti: Final');
  d.pass(3200); assert.equal(d.text(), null);
});

test('the answer to a pressed button takes its place, and a silent one clears it', (t) => {
  const d = deck(t);
  d.say('20 dk çalıştın', offer(() => d.say('20 dk kaydedildi')));
  d.now().button.run();
  assert.equal(d.text(), '20 dk kaydedildi');
  d.say('Süre bitince haber vereyim mi?', { label: 'Olur', run: () => {} });
  d.now().button.run();
  assert.equal(d.text(), null);
});

test('deleting a task while minutes are offered asks again after its undo', (t) => {
  const d = deck(t);
  d.say('20 dk çalıştın', offer());
  d.say('Görev silindi', true);
  assert.equal(d.text(), 'Görev silindi');
  const before = d.undos();
  d.say('2 görev silindi', true);
  assert.equal(d.undos(), before, 'quick deletes share one undo');
  d.pass(8000); assert.equal(d.text(), '20 dk çalıştın');
  assert.ok(d.undos() > before);
  d.pass(8000); assert.equal(d.text(), null);
});

test('an offer that lost its meaning leaves, shown or waiting', (t) => {
  const d = deck(t);
  const back = { label: 'Geri al', undo: true, run: () => {} };
  d.say('Bu odak artık şu göreve yazılacak: b', back);
  d.withdraw(back);
  assert.equal(d.text(), null);
  d.withdraw(back); d.withdraw(null);
  const save = offer();
  d.say('20 dk çalıştın', save); d.say('Görev silindi', true); d.withdraw(save);
  d.pass(8000); assert.equal(d.text(), null);
});

test('the same news waits once, and at most three wait', (t) => {
  const d = deck(t);
  d.say('Görev silindi', true);
  for (const text of ['a', 'a', 'b', 'c', 'd']) d.later(text);
  const order = [];
  d.pass(8000); order.push(d.text());
  for (let i = 0; i < 3; i += 1) { d.pass(3200); order.push(d.text()); }
  assert.deepEqual(order, ['b', 'c', 'd', null]);
});

test('swiping a notice away frees its place for the next one', () => {
  const tabs = readFileSync(new URL('../src/app/(tabs)/_layout.tsx', import.meta.url), 'utf8');
  assert.match(tabs, /onDismiss=\{dismissToast\}/);
});
