/** Aynı dokunuştan iki ses çıkmasın diye iki temas arasında kalan en kısa süre. */
const TOUCH_GAP_MS = 26;

/**
 * İki şerit: olaylar ve uyarılar sıraya girmez; süre bitince çalan uyarı başarı sesini kesebilir.
 * Parmağın değdiği sesler (öncelik -1) kısadır ve olay sesinin kuyruğuna binebilir; yalnız bir uyarı
 * çalarken susar. Aynı dokunuşun kendi olay sesi gelirse bekleyen dokunuş sesi düşer.
 */
export function createSoundPlaybackGate(now: () => number = Date.now) {
  let revision = 0;
  let touchRevision = 0;
  let touchedAt = -Infinity;
  let active = { priority: -1, until: 0 };
  let allowed = true;

  return {
    request(priority: number, durationMs: number) {
      const start = now();
      if (!allowed) return null;
      if (priority < 0) {
        if ((start < active.until && active.priority > 0) || start - touchedAt < TOUCH_GAP_MS) return null;
        touchedAt = start;
        const id = touchRevision;
        return {
          canPlay() { return allowed && touchRevision === id && now() <= start + 650; },
          played() {},
          failed() {},
        };
      }
      if (start < active.until && priority <= active.priority) return null;
      const id = ++revision;
      touchRevision++;
      const validUntil = start + 650;
      active = { priority, until: validUntil };
      return {
        canPlay() { return allowed && revision === id && now() <= validUntil; },
        played() {
          if (revision === id) active.until = now() + durationMs + 35;
        },
        failed() {
          if (revision === id) active.until = 0;
        },
      };
    },
    /** Başka bir sesin üstüne binen vurgu (bitiş damgası): yalnız sesin açık olmasına bakar. */
    open() { return allowed; },
    invalidate() {
      revision++;
      touchRevision++;
      active.until = 0;
    },
    setEnabled(enabled: boolean) {
      if (allowed === enabled) return;
      allowed = enabled;
      if (!enabled) {
        revision++;
        touchRevision++;
        active.until = 0;
      }
    },
  };
}
