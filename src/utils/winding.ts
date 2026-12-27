/**
 * Çevrilen kolun gösterdiği dakika. Ekranın tamamı değil, yalnız rakamlar, dilimler ve "Özel" tuşu dinler;
 * kol dönerken geri kalan hiçbir şey yeniden çizilmez.
 */
export interface Winding {
  /** Kol çevrilmiyorsa `null`. */
  get: () => number | null;
  set: (minutes: number | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createWinding(): Winding {
  let minutes: number | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => minutes,
    set(next) {
      if (next === minutes) return;
      minutes = next;
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
