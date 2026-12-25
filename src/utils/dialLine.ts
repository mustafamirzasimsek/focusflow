import type { PomodoroPhase } from '../types/todo.ts';

/** Molanın adı bu kadar durur, sonra yerini tek bir öneriye bırakır. */
export const BREAK_NAME_SECONDS = 4;
/** Odakta 2048 tuşuna basınca çıkan "Molada açılır" yazısının süresi. */
export const GAME_NOTE_MS = 1800;

export type DialLine = 'skip' | 'reset' | 'done' | 'gameLocked' | 'tip' | 'active' | 'paused' | 'idle';

/**
 * Kadranın ortasındaki tek satırda ne yazacağı. Sıra yukarıdan aşağıya önceliktir:
 * cevap bekleyen soru, biten tur, "Molada açılır", molanın önerisi, aşamanın adı.
 */
export function dialLine({ question, ended, isRunning, phase, elapsedSeconds, gameNote, started }: {
  /** Onay bekleyen dokunuş; `skip` dışındakilerin hepsi süreyi sıfırlar. */
  question: string | null;
  ended: boolean;
  isRunning: boolean;
  phase: PomodoroPhase;
  elapsedSeconds: number;
  /** Az önce kapalı 2048 tuşuna basıldı. */
  gameNote: boolean;
  /** Duran sayaç yarıda mı, başta mı. */
  started: boolean;
}): DialLine {
  if (question !== null) return question === 'skip' ? 'skip' : 'reset';
  if (ended) return 'done';
  if (!isRunning) return started ? 'paused' : 'idle';
  if (phase === 'odak') return gameNote ? 'gameLocked' : 'active';
  return elapsedSeconds >= BREAK_NAME_SECONDS ? 'tip' : 'active';
}

/** Satıra en çok 15 harf sığar. */
export const BREAK_TIPS = {
  phone: { tr: 'Telefonu bırak', en: 'Phone down' },
  stand: { tr: 'Ayağa kalk', en: 'Stand up' },
  far: { tr: 'Uzağa bak', en: 'Look far away' },
  water: { tr: 'Su iç', en: 'Drink water' },
  walk: { tr: 'Biraz yürü', en: 'Take a walk' },
} as const satisfies Record<string, { tr: string; en: string }>;

export type BreakTip = keyof typeof BREAK_TIPS;

/** Günün ilk molasından sonra kısa molaların sırası. */
const SHORT_BREAKS: readonly BreakTip[] = ['stand', 'far', 'water'];

/**
 * Bu molanın önerisi. Yalnız bugün biten odaklara ve aşamaya bakar: mola boyunca ve yeniden açılınca aynı kalır.
 * Üçlü sıra dörtlü döngüyle çakışmaz; uzun mola nereye denk gelirse gelsin her öneriye sıra gelir.
 */
export function breakTip(sessionsToday: number, phase: PomodoroPhase): BreakTip {
  if (phase === 'uzun_mola') return 'walk';
  // Yarıda bırakılan odaktan sonra gelen mola da günün ilk molası olabilir.
  if (!Number.isFinite(sessionsToday) || sessionsToday <= 1) return 'phone';
  return SHORT_BREAKS[(Math.floor(sessionsToday) - 2) % SHORT_BREAKS.length];
}
