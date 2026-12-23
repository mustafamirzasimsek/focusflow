import type { NativePomodoroReceipt, NativePomodoroRecords, ReceiptStorage } from './pomodoroReceipt.ts';
import { addFocusReceipt, persistNativePomodoroReceipt } from './pomodoroReceipt.ts';
import { createPomodoroCheckpointQueue } from './pomodoroCheckpoint.ts';
import { rollDailyStatsToToday, type PomodoroTimerSnapshot } from './pomodoroHelpers.ts';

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
    knows: (id: string) => known.has(id),
    waiting: (): readonly NativePomodoroReceipt[] => waiting,
    view: (): NativePomodoroRecords => ({ ...shown, daily: rollDailyStatsToToday(shown.daily, device.todayKey()) }),
  };
}
