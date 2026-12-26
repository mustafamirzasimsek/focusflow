import type { SoundEffectKey } from './soundEffects.ts';

/**
 * touch: parmağa cevap verir (tuş, anahtar, kadranın dişleri, görünüm değişimi).
 * result: göreve, sayaca ya da kayda bir şey olduğunu söyler.
 */
export type CueRole = 'touch' | 'result';

/**
 * Ses dilinin katları: Diş ve Tuş dokunuştur, Küçük olay ve üstü sonuçtur. Geri sarma kadranın kendi dişleri
 * olduğu için dokunuş sayılır. Yeni bir ses buraya yazılmadan derlenmez.
 */
export const CUE_ROLES: Readonly<Record<SoundEffectKey, CueRole>> = {
  uiTap: 'touch',
  dialTick: 'touch',
  dialDetent: 'touch',
  dialStop: 'touch',
  toggleOn: 'touch',
  toggleOff: 'touch',
  slide: 'touch',
  rewind: 'touch',
  themeScan: 'touch',
  themeBloom: 'touch',
  land: 'result',
  remove: 'result',
  restore: 'result',
  check: 'result',
  uncheck: 'result',
  catch: 'result',
  timerPause: 'result',
  timerResume: 'result',
  countdownSaved: 'result',
  lapMarked: 'result',
  focusStart: 'result',
  complete: 'result',
  focusSeal: 'result',
  pomodoroDone: 'result',
  breakDone: 'result',
  countdownDone: 'result',
};

/** "Dokunuş sesleri" kapalıyken yalnız dokunuşlar susar. Ayarlardaki deneme her sesi çalar. */
export function isCueHeard(key: SoundEffectKey, touchSounds: boolean, preview: boolean): boolean {
  return touchSounds || preview || CUE_ROLES[key] === 'result';
}
