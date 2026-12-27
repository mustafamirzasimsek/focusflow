/**
 * Local JSON records must never be replaced by an empty value just because a read failed.
 *
 * - Storage that cannot be read blocks writes to that key until a later read succeeds.
 * - Unparseable data is first copied to `<key>.corrupt-backup`; only then may the key be rewritten.
 */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type GuardedRead = { status: 'ok'; value: unknown } | { status: 'empty' } | { status: 'unreadable' };

export const CORRUPT_BACKUP_SUFFIX = '.corrupt-backup';

export function createGuardedJsonStore(store: KeyValueStore) {
  const blocked = new Set<string>();

  async function read(key: string): Promise<GuardedRead> {
    let raw: string | null;
    try {
      raw = await store.getItem(key);
    } catch {
      blocked.add(key);
      return { status: 'unreadable' };
    }
    if (raw == null || raw === '') {
      blocked.delete(key);
      return { status: 'empty' };
    }
    try {
      const value: unknown = JSON.parse(raw);
      blocked.delete(key);
      return { status: 'ok', value };
    } catch {
      try {
        await store.setItem(key + CORRUPT_BACKUP_SUFFIX, raw);
        blocked.delete(key);
      } catch {
        blocked.add(key);
      }
      return { status: 'empty' };
    }
  }

  async function write(key: string, value: unknown): Promise<boolean> {
    if (blocked.has(key)) return false;
    try {
      await store.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  return { read, write, isBlocked: (key: string) => blocked.has(key) };
}

export type Salvaged<T> = { items: T[]; damaged: boolean };
type Entry = Record<string, unknown>;

/**
 * Open a stored list even when some of it is damaged: healthy rows stay as they are, `repair` fixes
 * or drops the rest. Null when nothing in it can be read, which is not the same as an empty list.
 */
export function salvageList<T extends { id: string }>(
  raw: string,
  isIntact: (rows: unknown[]) => boolean,
  repair: (row: Entry) => T | null,
): Salvaged<T> | null {
  let rows: unknown;
  try { rows = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(rows)) return null;
  if (isIntact(rows)) return { items: rows as T[], damaged: false };
  const ids = new Set<string>();
  const items = rows.flatMap((row: unknown) => {
    const item = row !== null && typeof row === 'object' && !Array.isArray(row) ? repair(row as Entry) : null;
    if (!item) return [];
    let { id } = item;
    for (let copy = 2; ids.has(id); copy += 1) id = `${item.id}-${copy}`;
    ids.add(id);
    return id === item.id ? item : { ...item, id };
  });
  return items.length ? { items, damaged: true } : null;
}

/** One stored list. On the web several tabs may have it open, so it can be asked what changed. */
export function createStoredList<T>(store: KeyValueStore, key: string, salvage: (raw: string) => Salvaged<T> | null) {
  let last: string | null = null;
  return {
    /**
     * Null when the key was never written. A damaged original is copied aside before its list is
     * used, so a later save cannot erase what could not be read. `startOver` is the user's own way
     * out of a list that cannot be opened at all.
     */
    async open({ startOver = false } = {}): Promise<T[] | null> {
      const raw = await store.getItem(key);
      if (raw === null) return null;
      const found = salvage(raw);
      if (!found && !startOver) throw new Error('Unreadable record: ' + key);
      if (!found || found.damaged) await store.setItem(key + CORRUPT_BACKUP_SUFFIX, raw);
      if (found) {
        last = raw;
        return found.items;
      }
      await store.setItem(key, '[]');
      last = '[]';
      return [];
    },
    async save(items: readonly T[]): Promise<void> {
      const raw = JSON.stringify(items);
      await store.setItem(key, raw);
      last = raw;
    },
    /** The list as another tab left it, or null when it is still what this one last saw. */
    async changed(): Promise<T[] | null> {
      const raw = await store.getItem(key);
      if (raw === null || raw === last) return null;
      const found = salvage(raw);
      if (!found) return null;
      last = raw;
      return found.items;
    },
  };
}

/**
 * A stored list that more than one part of the app changes. Every change starts from the list as it is
 * stored at that moment, one after the other, and whoever shows the list is told, so an open screen
 * never saves an older copy over rows that came from elsewhere.
 */
export function shareStoredList<T>(list: ReturnType<typeof createStoredList<T>>) {
  let items: T[] = [];
  let opened = false;
  let turn: Promise<unknown> = Promise.resolve();
  const listeners = new Set<(items: T[]) => void>();
  const inTurn = <R>(work: () => Promise<R>): Promise<R> => {
    const result = turn.then(work);
    turn = result.catch(() => undefined);
    return result;
  };
  const show = (next: T[]) => {
    items = next;
    listeners.forEach((listener) => listener(next));
  };
  const open = async (options?: { startOver?: boolean }) => {
    const found = await list.open(options);
    opened = true;
    show(found ?? []);
    return found;
  };
  const follow = async () => {
    const next = await list.changed();
    if (next) show(next);
    return next;
  };
  return {
    open: (options?: { startOver?: boolean }) => inTurn(() => open(options)),
    changed: () => inTurn(follow),
    /** Returns the saved list. An unreadable list is refused by `open` before anything is written. */
    update: (change: (items: T[]) => T[]): Promise<T[]> => inTurn(async () => {
      if (!opened) await open();
      await follow();
      const next = change(items);
      if (next !== items) {
        await list.save(next);
        show(next);
      }
      return next;
    }),
    /** The newest list this app knows. */
    current: () => items,
    subscribe(listener: (items: T[]) => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
