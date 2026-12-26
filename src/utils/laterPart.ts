/** Başlayan bir indirme: gelecek parça ve onu "inmedi" saymanın yolu. */
export interface PartDownload<T> {
  part: Promise<T>;
  cancel: () => void;
}

/**
 * Yalnızca istenince inen parça. Aynı anda kaç kişi isterse istesin tek indirme sürer. İnmeyen ya da
 * takılıp vazgeçilen indirme unutulur: sonraki istek yeniden dener.
 */
export function createLaterPart<T>(download: () => PartDownload<T>) {
  let ready: T | null = null;
  let current: PartDownload<T> | null = null;
  const listeners = new Set<() => void>();
  return {
    ready: () => ready,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    load(): Promise<T> {
      if (current) return current.part;
      const attempt = download();
      const part = attempt.part.then((value) => {
        ready ??= value;
        listeners.forEach((listener) => listener());
        return ready;
      }, (error: unknown) => {
        if (current?.part === part) current = null;
        throw error;
      });
      current = { part, cancel: attempt.cancel };
      return part;
    },
    /** Beklemek bitti. Geç gelen parça yine de saklanır, ekranı kendiliğinden açmaz. */
    giveUp() {
      if (ready !== null || !current) return;
      const { cancel } = current;
      current = null;
      cancel();
    },
  };
}
