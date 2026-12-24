/** Aynı dokunuştan iki ses çıkmasın diye iki temas arasında kalan en kısa süre. */
const TOUCH_GAP_MS = 26;
/** Uyarı bu kadar süre yalnız çalar. Sonrası kuyruğudur: kesilmez, ama parmağın yaptığı iş üstünde duyulur. */
const ALERT_GUARD_MS = 1400;

/**
 * İki şerit: olaylar ve uyarılar sıraya girmez; süre bitince çalan uyarı başarı sesini kesebilir.
 * Parmağın değdiği sesler (öncelik -1) kısadır ve olay sesinin kuyruğuna binebilir; yalnız bir uyarı
 * söyleyeceğini söylerken susar. Aynı dokunuşun kendi olay sesi gelirse bekleyen dokunuş sesi düşer.
 * Süreler takvim saatiyle değil geçen zamanla ölçülür; telefonun saati geri alınınca sesler susmaz.
 */
export function createSoundPlaybackGate(now: () => number = () => performance.now()) {
  let revision = 0;
  let touchRevision = 0;
  let touchedAt = -Infinity;
  let active = { priority: -1, until: 0, alone: 0 };
  let allowed = true;

  return {
    /** `mark`: kadranın beşlik dişi ve sonu. Yolu gösteren ses, hemen önceki dişin ardından da duyulur. */
    request(priority: number, durationMs: number, mark = false) {
      const start = now();
      if (!allowed) return null;
      if (priority < 0) {
        if ((start < active.alone && active.priority > 0) || (!mark && start - touchedAt < TOUCH_GAP_MS)) return null;
        touchedAt = start;
        const id = touchRevision;
        return {
          canPlay() { return allowed && touchRevision === id && now() <= start + 650; },
          played() {},
          failed() {},
        };
      }
      if (start < active.until && priority <= active.priority) {
        if (priority === active.priority || start < active.alone) return null;
        const id = revision;
        touchRevision++;
        return {
          over: true,
          canPlay() { return allowed && revision === id && now() <= start + 650; },
          played() {},
          failed() {},
        };
      }
      const id = ++revision;
      touchRevision++;
      const validUntil = start + 650;
      active = { priority, until: validUntil, alone: validUntil };
      return {
        canPlay() { return allowed && revision === id && now() <= validUntil; },
        played() {
          if (revision !== id) return;
          active.until = now() + durationMs + 35;
          active.alone = now() + Math.min(durationMs + 35, ALERT_GUARD_MS);
        },
        failed() {
          if (revision === id) active.until = active.alone = 0;
        },
      };
    },
    /** Başka bir sesin üstüne binen vurgu (bitiş damgası): yalnız sesin açık olmasına bakar. */
    open() { return allowed; },
    invalidate() {
      revision++;
      touchRevision++;
      active.until = active.alone = 0;
    },
    setEnabled(enabled: boolean) {
      if (allowed === enabled) return;
      allowed = enabled;
      if (!enabled) {
        revision++;
        touchRevision++;
        active.until = active.alone = 0;
      }
    },
  };
}
