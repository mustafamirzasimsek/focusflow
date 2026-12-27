import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { breakRunning, gameAvailable, gameEnd } from '../src/utils/breakGame.ts';

const PHASES = ['odak', 'kisa_mola', 'uzun_mola'];
const at = (phase, isRunning) => ({ phase, isRunning });
const every = PHASES.flatMap((phase) => [at(phase, true), at(phase, false)]);

test('2048 is closed only while focus is running', () => {
  for (const moment of every) {
    assert.equal(gameAvailable(moment), !(moment.phase === 'odak' && moment.isRunning), JSON.stringify(moment));
  }
});

test('only a break that is running shows its time in the game', () => {
  assert.deepEqual(every.filter(breakRunning), [at('kisa_mola', true), at('uzun_mola', true)]);
});

test('an open game closes when its break runs out, and not when the break is paused or resumed', () => {
  for (const rest of ['kisa_mola', 'uzun_mola']) {
    assert.equal(gameEnd(at(rest, true), at('odak', false)), 'breakOver');
    assert.equal(gameEnd(at(rest, true), at(rest, false)), null);
    assert.equal(gameEnd(at(rest, false), at(rest, true)), null);
    // Nobody was on a break, so nothing ran out.
    assert.equal(gameEnd(at(rest, false), at('odak', false)), null);
  }
});

test('focus that starts by any route closes the game, whatever came before', () => {
  for (const before of every) assert.equal(gameEnd(before, at('odak', true)), 'focusStarted', JSON.stringify(before));
  for (const now of every.filter(gameAvailable)) assert.equal(gameEnd(at('odak', false), now), null, JSON.stringify(now));
});

test('the clock in the game redraws its own line and never the board', () => {
  const game = readFileSync(new URL('../src/components/games/Game2048Modal.tsx', import.meta.url), 'utf8');
  const board = game.slice(game.indexOf('export const Game2048Modal'));
  assert.match(board, /^export const Game2048Modal = React\.memo\(/);
  assert.doesNotMatch(board, /usePomodoroSeconds|useAppData/);
});
