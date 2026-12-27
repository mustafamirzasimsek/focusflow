import type { NativePomodoroReceipt, NativePomodoroRecords, ReceiptStorage } from './pomodoroReceipt.ts';
import { addFocusReceipt, persistNativePomodoroReceipt, POMODORO_RECEIPT_KEYS } from './pomodoroReceipt.ts';
import { createPomodoroCheckpointQueue } from './pomodoroCheckpoint.ts';
import { rollDailyStatsToToday, type PomodoroTimerSnapshot } from './pomodoroHelpers.ts';
import { CORRUPT_BACKUP_SUFFIX } from '../storage/guardedJson.ts';
import { mergeDailyStats, mergeFocusHistory, mergeSessionLog, readFocusRecords, type FocusRecords } from './restoreBackup.ts';

/** Add a backup's focus records to what is stored at this moment. Only a record that gains something is written. */
async function storeFocusRecords(backup: FocusRecords, todayKey: string, storage: ReceiptStorage): Promise<NativePomodoroRecords> {
  const keys = POMODORO_RECEIPT_KEYS;
  const [rawHistory, rawDaily, rawLog] = await Promise.all([
    storage.getItem(keys.history), storage.getItem(keys.daily), storage.getItem(keys.log),
  ]);
  const parse = (raw: string | null): unknown => {
    if (raw === null) return undefined;
    try { return JSON.parse(raw); } catch { return null; }
  };
  const here = readFocusRecords({ focusHistory: parse(rawHistory), dailyStats: parse(rawDaily), sessionLog: parse(rawLog) });
  // The history counts the same sessions, so a missing total for today can be taken from it.
  const { minutes = 0, sessions = 0 } = here.history[todayKey] ?? {};
  const today = here.daily ? rollDailyStatsToToday(here.daily, todayKey)
    : { dateKey: todayKey, completedSessions: sessions, totalFocusMinutes: minutes };
  const next = {
    history: mergeFocusHistory(here.history, backup.history, todayKey),
    daily: mergeDailyStats(today, backup.daily, todayKey),
    log: mergeSessionLog(here.log, backup.log),
  };
  const save = async (key: string, raw: string | null, damaged: number, value: unknown) => {
    if (raw !== null && damaged) await storage.setItem(key + CORRUPT_BACKUP_SUFFIX, raw);
    await storage.setItem(key, JSON.stringify(value));
  };
  if (next.history !== here.history) await save(keys.history, rawHistory, here.skipped.history, next.history);
  if (next.daily !== today) await save(keys.daily, rawDaily, here.skipped.daily, next.daily);
  if (next.log !== here.log) await save(keys.log, rawLog, here.skipped.log, next.log);
  return next;
}

/**
 * Finished sessions on their way to the device's records.
 *
 * A session counts on screen at once. Until every record has it, it travels inside the timer's own
 * record, so neither a full disk nor closing the app can lose it, and the timer never waits for it.
 */
export function createFocusJournal(device: {
  todayKey: () => string;
  storage: ReceiptStorage;
  writeTimer: (raw: string) => Promise<void>;
  countOnTask: (receipt: NativePomodoroReceipt) => Promise<void>;
}) {
  const queue = createPomodoroCheckpointQueue(device.writeTimer);
  const known = new Set<string>();
  let stored: NativePomodoroRecords = {
    history: {}, daily: { dateKey: device.todayKey(), completedSessions: 0, totalFocusMinutes: 0 }, log: [],
  };
  let shown = stored;
  let waiting: NativePomodoroReceipt[] = [];
  let timer: PomodoroTimerSnapshot | null = null;
  let writable = false;
  let saves = 0;
  let timerBehind = false;
  let tail: Promise<unknown> = Promise.resolve();

  const recount = () => {
    shown = waiting.reduce((records, receipt) => addFocusReceipt(records, receipt, device.todayKey()), stored);
  };
  const add = (receipt: NativePomodoroReceipt) => {
    if (waiting.some(({ id }) => id === receipt.id)) return;
    known.add(receipt.id);
    waiting = [...waiting, receipt];
    recount();
  };
  /** False when the timer's record may not be written at all. */
  const saveTimer = async (next?: PomodoroTimerSnapshot): Promise<boolean> => {
    if (next) timer = next;
    if (!writable || !timer) return false;
    timerBehind = true;
    const save = ++saves;
    await queue.checkpoint(waiting.length ? { ...timer, pendingCompletions: waiting } : timer);
    if (save === saves) timerBehind = false;
    return true;
  };
  const write = async (): Promise<unknown> => {
    let problem: unknown = null;
    const settleTimer = () => saveTimer().then(() => { problem = null; }, (error: unknown) => { problem = error; });
    if (timerBehind) await settleTimer();
    while (waiting.length) {
      const [receipt] = waiting;
      try {
        stored = await persistNativePomodoroReceipt(receipt, device.todayKey(), device.storage, device.countOnTask);
      } catch (error) {
        return error;
      }
      waiting = waiting.filter((item) => item !== receipt);
      recount();
      await settleTimer();
    }
    return problem;
  };
  /** Write whatever waits, oldest first. Resolves with what went wrong, or null. */
  const flush = (): Promise<unknown> => {
    const attempt = tail.then(write);
    tail = attempt;
    return attempt;
  };

  return {
    hydrate(records: NativePomodoroRecords) {
      stored = records;
      for (const { id } of records.log) known.add(id);
      recount();
    },
    restore(receipts: readonly NativePomodoroReceipt[]) { receipts.forEach(add); },
    /** Only after the stored timer record was read; until then it might still hold a session. */
    allowTimerWrites() { writable = true; },
    saveTimer,
    record(receipt: NativePomodoroReceipt, next?: PomodoroTimerSnapshot): Promise<unknown> {
      add(receipt);
      // One write moves the timer on and keeps the session.
      void saveTimer(next).catch(() => undefined);
      return flush();
    },
    flush,
    /**
     * Takes in a backup's records, in turn with the sessions: those waiting are written first, one that
     * finishes meanwhile is added afterwards. Resolves with what went wrong, or null. Safe to repeat.
     */
    absorb(backup: FocusRecords): Promise<unknown> {
      const attempt = tail.then(async () => {
        const problem = await write();
        // A session that is stuck halfway must not meet records that may already count it.
        if (problem !== null && waiting.length) return problem;
        try {
          stored = await storeFocusRecords(backup, device.todayKey(), device.storage);
        } catch (error) {
          return error;
        }
        for (const { id } of stored.log) known.add(id);
        recount();
        return null;
      });
      tail = attempt;
      return attempt;
    },
    knows: (id: string) => known.has(id),
    waiting: (): readonly NativePomodoroReceipt[] => waiting,
    view: (): NativePomodoroRecords => ({ ...shown, daily: rollDailyStatsToToday(shown.daily, device.todayKey()) }),
  };
}
