import { type SoundEffectKey, playSoundEffect } from './soundEffects';
import { type Touch, triggerTouch } from './haptics';

/**
 * Uygulamanın anları. Her an tek bir şeydir: ses, titreşim ve hareketin temas ettiği kare birlikte gelir.
 * `at`, sesin dosyasında temasın kaçıncı milisaniyede olduğudur; titreşim o ana kadar bekler. Hareket de
 * aynı süreyi kullanır (`contactMs`).
 */
const MOMENTS = {
  tick: { sound: 'dialTick', touch: 'tick' },
  detent: { sound: 'dialDetent', touch: 'detent' },
  stop: { sound: 'dialStop', touch: 'stop' },
  start: { sound: 'focusStart', touch: 'medium' },
  startGlass: { sound: 'focusStart', touch: 'glass' },
  pause: { sound: 'timerPause', touch: 'soft' },
  resume: { sound: 'timerResume', touch: 'light' },
  rewind: { sound: 'rewind', touch: 'light', at: 435 },
  toggleOn: { sound: 'toggleOn', touch: 'light', at: 40 },
  toggleOff: { sound: 'toggleOff', touch: 'soft', at: 40 },
  step: { sound: 'check', touch: 'light' },
  stamp: { sound: 'complete', touch: 'firm', at: 60 },
  unstamp: { sound: 'uncheck', touch: 'soft' },
  remove: { sound: 'remove', touch: 'medium', at: 215 },
  restore: { sound: 'restore', touch: 'light', at: 165 },
  land: { sound: 'land', touch: 'light' },
  catch: { sound: 'catch', touch: 'light' },
  slide: { sound: 'slide', touch: 'tick' },
  merge: { sound: 'check', touch: 'light' },
  scan: { sound: 'themeScan', touch: 'light' },
  bloom: { sound: 'themeBloom', touch: 'soft' },
  saved: { sound: 'countdownSaved', touch: 'success' },
  lap: { sound: 'lapMarked', touch: 'light' },
  seal: { sound: 'focusSeal', touch: 'firm' },
} as const satisfies Record<string, { sound: SoundEffectKey; touch: Touch; at?: number }>;

export type Moment = keyof typeof MOMENTS;

export interface FeelSettings { soundEnabled: boolean; hapticsEnabled: boolean }

/** Temasın, an başladıktan kaç milisaniye sonra geldiği. Hareketler buna göre zamanlanır. */
export function contactMs(moment: Moment): number {
  const entry = MOMENTS[moment];
  return 'at' in entry ? entry.at : 0;
}

export function feel(moment: Moment, settings: FeelSettings, step?: number): void {
  const { sound, touch } = MOMENTS[moment];
  void playSoundEffect(sound, settings.soundEnabled, { step });
  const wait = contactMs(moment);
  if (wait === 0) void triggerTouch(touch, settings.hapticsEnabled);
  else if (settings.hapticsEnabled) setTimeout(() => void triggerTouch(touch, true), wait);
}
