import assert from 'node:assert/strict';
import test from 'node:test';
import { calmCase } from '../src/i18n/calmCase.ts';

test('open air writes shouted labels in sentence case, in the language of the reader', () => {
  assert.equal(calmCase('ODAK GÖREVİ', 'tr'), 'Odak görevi');
  assert.equal(calmCase('ODAK ZAMANLAYICI', 'tr'), 'Odak zamanlayıcı');
  assert.equal(calmCase('DİĞER GERİ SAYIMLAR', 'tr'), 'Diğer geri sayımlar');
  assert.equal(calmCase('ARALIK', 'tr'), 'Aralık');
  assert.equal(calmCase('TUR', 'tr'), 'Tur');
  assert.equal(calmCase('PRO', 'tr'), 'Pro');
  assert.equal(calmCase('FOCUS INSIGHTS', 'en'), 'Focus insights');
  assert.equal(calmCase('MOLA · 04:32', 'tr'), 'Mola · 04:32');
});

test('names, short marks and ordinary sentences stay as they are', () => {
  assert.equal(calmCase('BUTINO / HESAP', 'tr'), 'Butino / hesap');
  for (const kept of ['XP', 'YZ', '25 dk', 'Bugün ·', '', '12:00']) assert.equal(calmCase(kept, 'tr'), kept);
});
