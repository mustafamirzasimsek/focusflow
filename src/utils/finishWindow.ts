import type { TodoItem } from '../types/todo.ts';

const MINUTE = 60_000;
/** Süre dolduktan sonra en çok bu kadarı eklenebilir; daha geç dönen kişi büyük olasılıkla ara vermiştir. */
export const MAX_EXTRA_MINUTES = 60;
export const MAX_RESUME_NOTE = 80;
/** Klavye ile yazı alanı arasında kalan boşluk. */
const FIELD_CLEARANCE = 12;

/** Süre dolalı geçen tam dakika. Saat geri alınmışsa sıfırdır. */
export function minutesSince(endedAt: number, now: number): number {
  const minutes = Math.floor((now - endedAt) / MINUTE);
  return Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
}

/** Tura eklenebilecek dakika: ilk tam dakikadan önce ve bir saat geçtikten sonra yoktur (0). */
export function extraMinutes(endedAt: number, now: number): number {
  const minutes = minutesSince(endedAt, now);
  return minutes > MAX_EXTRA_MINUTES ? 0 : minutes;
}

/** Bir sonraki tam dakikaya kalan süre; pencere dakikada bir kez yenilenir. */
export function msUntilNextMinute(endedAt: number, now: number): number {
  const passed = now - endedAt;
  return passed < 0 ? MINUTE : MINUTE - (passed % MINUTE);
}

/** Klavyenin üstünde kalması için pencerenin ne kadar yukarı kayacağı. */
export function keyboardLift(fieldBottom: number, visibleHeight: number): number {
  return Math.max(0, Math.round(fieldBottom + FIELD_CLEARANCE - visibleHeight));
}

/** "Nerede kaldın" yazısını göreve koyar. Boş yazı eskisini kaldırır; değişmediyse aynı liste döner. */
export function withResumeNote(todos: TodoItem[], id: string, text: string): TodoItem[] {
  const note = text.replace(/\s+/g, ' ').trim().slice(0, MAX_RESUME_NOTE);
  if (!todos.some((item) => item.id === id && (item.resumeNote ?? '') !== note)) return todos;
  return todos.map((item) => {
    if (item.id !== id) return item;
    const next: TodoItem = { ...item, resumeNote: note };
    if (!note) delete next.resumeNote;
    return next;
  });
}
