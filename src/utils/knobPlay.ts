/**
 * Kurma kolunun sözü ne zaman geçer. Kol parmaktayken ya da süzülürken gösterdiği dakika buradadır. Başlat o
 * dakikayı alır, başka bir süre seçilirse unutulur; ikisinden sonra koldan gelen gecikmiş dakika sayılmaz.
 */
export function createKnobPlay() {
  let open = false;
  let at: number | null = null;
  return {
    begin() { open = true; },
    /** Kol bir dakika geçti. Sözü geçiyorsa `true`. */
    turn(minute: number): boolean {
      if (open) at = minute;
      return open;
    },
    /** Parmak kalktı ya da süzülme bitti. Kol elden alınmışsa `false`. */
    release(): boolean {
      const heard = open;
      open = false;
      at = null;
      return heard;
    },
    /** Kolu elden alır: yoldaki dakikayı verir, yoksa `null`. */
    take(): number | null {
      const minute = at;
      open = false;
      at = null;
      return minute;
    },
  };
}
