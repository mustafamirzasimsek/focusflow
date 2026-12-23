/**
 * A serial queue over the last successfully persisted task list. Its scope is one running app;
 * `changed` brings in what another tab of the same browser saved since.
 */
export function createTodoWriteQueue<T>(
  write: (next: T[]) => Promise<void>,
  initial: T[] = [],
  changed?: () => Promise<T[] | null>,
) {
  let current = initial;
  let ready = false;
  let tail: Promise<unknown> = Promise.resolve();
  return {
    hydrate(snapshot: T[]) { current = snapshot; ready = true; },
    isReady: () => ready,
    commit(update: (previous: T[]) => T[]) {
      const operation = tail.then(async () => {
        current = await changed?.() ?? current;
        const previous = current;
        const next = update(previous);
        if (next !== previous) await write(next);
        current = next;
        return { previous, next };
      });
      // One failed operation must not poison the queue or advance the durable state.
      tail = operation.catch(() => undefined);
      return operation;
    },
  };
}

export function restoreMissingById<T extends { id: string }>(
  current: T[],
  deleted: readonly { item: T; index: number }[],
): T[] {
  const seen = new Set(current.map(({ id }) => id));
  const restored = [...current];
  for (const { item, index } of deleted) {
    if (seen.has(item.id)) continue;
    restored.splice(Math.min(Math.max(index, 0), restored.length), 0, item);
    seen.add(item.id);
  }
  return restored.length !== current.length ? restored : current;
}
