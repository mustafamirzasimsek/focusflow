import assert from 'node:assert/strict';
import test from 'node:test';
import { createBackup } from '../src/utils/backup.ts';

test('a backup holds everything the user entered, countdowns included', () => {
  const data = {
    todos: [{ id: 'a', title: 'Görev' }],
    countdowns: [{ id: 'c', title: 'Final', kind: 'exam', targetMs: 1803053100000 }],
    dailyStats: { dateKey: '2026-12-23', completedSessions: 1, totalFocusMinutes: 25 },
    focusHistory: { '2026-12-23': { minutes: 25, sessions: 1 } },
    sessionLog: [{ id: 's', mode: 'pomodoro', minutes: 25, completedAt: 1 }],
  };
  assert.deepEqual(JSON.parse(createBackup(data, Date.UTC(2026, 11, 23))), {
    app: 'Butino', version: '1.1', exportedAt: '2026-12-23T00:00:00.000Z', ...data,
  });
});
