import type { CompanionId } from './mascotChoices.ts';

/** Sürekli yaşayan büyük maskotun bir turu (ms). Küçük maskotun kısa hareketi bu turun bir parçasıdır. */
export const MASCOT_LOOP_MS: Record<CompanionId, number> = { buti: 3800, luma: 4450, miso: 4850, orbit: 5350, puf: 5200 };
/** Göz kırpmanın turdaki yeri. */
export const MASCOT_BLINK_AT: Record<CompanionId, number> = { buti: 0.68, luma: 0.56, miso: 0.76, orbit: 0.43, puf: 0.62 };
/** Luma'nın kulak seğirmesi ve Miso'nun sıçrayışı; ikisi de bittiği yerde tam sıfırdır. */
export const LUMA_TWITCH = { at: [0, 0.20, 0.26, 0.31, 0.36, 1], turn: [0, 0, -7, 4, 0, 0] };
export const MISO_HOP = { at: [0, 0.52, 0.61, 0.72, 1], rise: [0, 0, -4, 0, 0] };

/**
 * Turun, kendi imza hareketini ve göz kırpmasını taşıyan kısa parçası. Aynı hızda oynar:
 * göz kırpma, seğirme ve sıçrama büyük maskottakiyle aynı sürededir.
 */
export const MASCOT_GESTURE: Record<CompanionId, readonly [number, number]> = {
  buti: [0.42, 0.84], luma: [0.19, 0.60], miso: [0.50, 0.80], orbit: [0.27, 0.59], puf: [0.30, 0.67],
};

/** Hareketin neresindeyiz: 0 başlamadı, 1 bitti. */
export function gestureProgress(phase: number, from: number, to: number) {
  'worklet';
  return Math.max(0, Math.min(1, (phase - from) / (to - from)));
}

/** Bir yana, sonra öbür yana salınım. İki uçta tam sıfırdır ve oradan yumuşak kalkıp yumuşak iner. */
export function gestureWave(progress: number) {
  'worklet';
  if (progress <= 0 || progress >= 1) return 0;
  return Math.sin(Math.PI * (1 - Math.cos(Math.PI * progress)));
}

/** Bir kez yükselip yerine iner. */
export function gestureLift(progress: number) {
  'worklet';
  if (progress <= 0 || progress >= 1) return 0;
  return (1 - Math.cos(Math.PI * 2 * progress)) / 2;
}

function sineLeg(share: number, from: number, to: number) {
  'worklet';
  return from + (to - from) * (1 - Math.cos(Math.PI * share)) / 2;
}

/** Buti önce `left`, sonra `right` kadar eğilir ve durduğu açıya döner. */
export function gestureSway(progress: number, left: number, right: number) {
  'worklet';
  if (progress <= 0 || progress >= 1) return 0;
  if (progress < 0.24) return sineLeg(progress / 0.24, 0, left);
  if (progress < 0.66) return sineLeg((progress - 0.24) / 0.42, left, right);
  return sineLeg((progress - 0.66) / 0.34, right, 0);
}

export type MomentKind = 'greet' | 'stir' | 'blink';
/** Kendi kendine kıpırdarken aynı hareketin küçüğünü yapar; yalnız göz kırparken gövde durur. */
export const MOMENT_STRENGTH: Record<MomentKind, number> = { greet: 1, stir: 0.6, blink: 0 };

/** Bir hareketin turdaki başı, sonu ve süresi. */
export function mascotMoment(id: CompanionId, kind: MomentKind) {
  const at = MASCOT_BLINK_AT[id];
  const [from, to] = kind === 'blink' ? [at - 0.02, at + 0.025] : MASCOT_GESTURE[id];
  return { from, to, durationMs: Math.round((to - from) * MASCOT_LOOP_MS[id]) };
}

export const MOMENT_PAUSE_MIN_MS = 9000;
export const MOMENT_PAUSE_MAX_MS = 16_000;
/** Sekme yerine otursun, selam ondan sonra gelsin. */
export const MOMENT_ARRIVAL_MS = 420;
/** Damga, çizgi ve satırın yeni yerine geçişi bittikten sonra. */
export const MOMENT_PRAISE_MS = 580;

/** İki hareket arasındaki sessizlik; her seferinde başka uzunlukta. */
export function nextMomentPause(random: number) {
  const share = Number.isFinite(random) ? Math.max(0, Math.min(1, random)) : 0.5;
  return Math.round(MOMENT_PAUSE_MIN_MS + share * (MOMENT_PAUSE_MAX_MS - MOMENT_PAUSE_MIN_MS));
}

/** Kendi kendine çoğunlukla yalnız göz kırpar. */
export function idleMoment(random: number): MomentKind {
  return random < 0.6 ? 'blink' : 'stir';
}

/** Yeni ya da silinen görev değil, listede duran bir görevin bitmesi. */
export function finishedATask(
  before: { completedCount: number; totalCount: number },
  after: { completedCount: number; totalCount: number },
) {
  return after.totalCount === before.totalCount && after.completedCount > before.completedCount;
}

/** Puf'un kısa hareketi: kuyruğunu iki buçuk kez vurur. Başta ve sonda tam sıfırdır, ortada en güçlüdür. */
export function tailBeat(progress: number) {
  'worklet';
  if (progress <= 0 || progress >= 1) return 0;
  return Math.sin(Math.PI * 5 * progress) * (1 - Math.cos(Math.PI * 2 * progress)) / 2;
}

/** Selam verirken gözleri gülümser; hareketin ortasında açılıp kapanır, göz kırpmasının üstünü örter. */
export function greetSmile(progress: number) {
  'worklet';
  if (progress <= 0.1 || progress >= 0.96) return 0;
  return Math.min(1, (progress - 0.1) / 0.06, (0.96 - progress) / 0.06);
}

/** Odak süresinin her üçte biri dolunca alnındaki bir benek yanar; üçüncüsü bitişte. */
export function litDots(progress: number): 0 | 1 | 2 | 3 {
  if (!(progress > 0)) return 0;
  return Math.min(3, Math.floor(progress * 3 + 1e-6)) as 0 | 1 | 2 | 3;
}

type Timer = ReturnType<typeof setTimeout>;

/**
 * Küçük maskotun günü: kısa bir hareket, sonra uzun bir sessizlik. Aynı anda en çok bir sayaç kuruludur
 * ve o da sıradaki hareketi bekler; arada hiçbir şey çalışmaz. `play` hareketi başlatır, süresini döndürür.
 */
export function createMascotMoments(
  play: (kind: MomentKind) => number,
  now: () => number = () => performance.now(),
  schedule: (callback: () => void, delay: number) => Timer = (callback, delay) => setTimeout(callback, delay),
  cancel: (timer: Timer) => void = (timer) => clearTimeout(timer),
  random: () => number = Math.random,
) {
  let timer: Timer | undefined;
  let awake = false;
  /** Odak sürerken yalnız göz kırpar: köşede oynayan bir kuyruk dikkati böler. */
  let calm = false;
  /** Süren hareketin biteceği an. */
  let restAt = -Infinity;

  const clear = () => {
    if (timer !== undefined) cancel(timer);
    timer = undefined;
  };
  const arm = (kind: MomentKind, delay: number) => {
    clear();
    timer = schedule(() => { timer = undefined; perform(kind); }, delay);
  };
  function perform(kind: MomentKind) {
    const duration = play(calm ? 'blink' : kind);
    restAt = now() + duration;
    arm(idleMoment(random()), duration + nextMomentPause(random()));
  }

  return {
    /** Ekran göründü: önce selam verir. Yarım kalan bir hareket varsa onun bitmesini bekler. */
    wake() {
      if (awake) return;
      awake = true;
      arm('greet', Math.max(MOMENT_ARRIVAL_MS, restAt - now()));
    },
    settle(on: boolean) { calm = on; },
    /** Ekran gizlendi: hiçbir şey kurulu kalmaz. Başlamış hareket kendi duruşunda biter. */
    sleep() {
      awake = false;
      clear();
    },
    /** Dokunuldu ya da bir görev bitti. Bir hareket sürerken ikincisi başlamaz. */
    nudge(delay = 0) {
      if (!awake || now() < restAt) return false;
      if (delay > 0) { arm('greet', delay); return true; }
      clear();
      perform('greet');
      return true;
    },
  };
}
