import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Bulut, su ve ışık sürekli oynamaz: ekrana dokununca canlanır, yavaşlayarak durulur. Böylece masada açık duran
 * telefon pil harcamaz. Her canlanma `CALM_MS` sürer ve başladığı yerde biter; yenisi ancak biri bitince başlar.
 */
export const CALM_MS = 64_000;

let turn = 0;
let startedAt = -CALM_MS;
const listeners = new Set<() => void>();

export function wake(): void {
  const now = Date.now();
  if (now - startedAt < CALM_MS) return;
  startedAt = now;
  turn += 1;
  for (const listener of listeners) listener();
}

let arrivedAt = -Infinity;
/** Moda ayarlardaki kapıdan girildi: baloncuklar o anda bir kez yükselir, uygulama açılınca yükselmez. */
export function announceArrival(): void {
  arrivedAt = Date.now();
}
export function justArrived(): boolean {
  return Date.now() - arrivedAt < 4000;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const read = () => turn;

/** Kaçıncı canlanmada olunduğu. Hareket bu sayıyla yeniden başlar. */
export function useAwake(): number {
  return useSyncExternalStore(subscribe, read, read);
}

/** Dünyayı uyandıran şeyler: dokunuş, klavye ve uygulamaya dönüş. */
export function useWaking(): void {
  useEffect(() => {
    wake();
    const state = AppState.addEventListener('change', (next) => { if (next === 'active') wake(); });
    if (Platform.OS !== 'web') return () => state.remove();
    document.addEventListener('pointerdown', wake, { capture: true, passive: true });
    document.addEventListener('keydown', wake, { capture: true, passive: true });
    return () => {
      state.remove();
      document.removeEventListener('pointerdown', wake, true);
      document.removeEventListener('keydown', wake, true);
    };
  }, []);
}

let stirs = 0;
const stirred = new Set<() => void>();
const onStir = (listener: () => void) => {
  stirred.add(listener);
  return () => { stirred.delete(listener); };
};
const readStirs = () => stirs;
/** Küreye kaçıncı kez dokunulduğu. Her dokunuşta su bir kez çalkalanır. */
export function useStir(): number {
  return useSyncExternalStore(onStir, readStirs, readStirs);
}
/** Kadranı saran görünüme verilir: dokunuşu görür ama almaz, altındaki tuş işini yapar. */
export const STIR_ON_TOUCH = {
  onStartShouldSetResponderCapture: () => {
    stirs += 1;
    for (const listener of stirred) listener();
    return false;
  },
};
