import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState, Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { isAudibleUiControl, soundPriority } from './uiTapPolicy';
import { createWebSoundPlayer, type VoiceLane } from './webSoundPlayer';
import { createSoundPlaybackGate } from './soundPlaybackGate';
import { isCueHeard } from './cueRoles';

export type SoundEffectKey =
  | 'uiTap' | 'dialTick' | 'dialDetent' | 'dialStop' | 'toggleOn' | 'toggleOff'
  | 'focusStart' | 'timerPause' | 'timerResume' | 'rewind'
  | 'check' | 'complete' | 'uncheck' | 'remove' | 'restore' | 'land' | 'catch' | 'slide'
  | 'themeScan' | 'themeBloom' | 'countdownSaved' | 'lapMarked'
  | 'focusSeal' | 'pomodoroDone' | 'breakDone' | 'countdownDone';
/** Ultra Liquid Glass kendi cam sesleriyle çalışır; karşılığı olmayan sesler ortaktır. */
export type SoundSet = 'console' | 'crystal';

/**
 * Bir sesin çeşitleri. Sık duyulan sesler tek dosya değildir: dokunuşlar sırayla değişir, kadranın tıkı ve
 * alt adımlar basamak basamak incelir. Hepsi `scripts/render-sound-cues.py` ile üretilir.
 */
type Takes = readonly number[];

/** Yeni bir olay sesi öncekini ancak bu kadar sonra kesebilir; kuyruğu beklenmez. */
const EVENT_HOLD_MS = 130;
const ALERTS: Partial<Record<SoundEffectKey, number>> = { pomodoroDone: 3300, breakDone: 2650, countdownDone: 3850 };
const TOUCHES: ReadonlySet<SoundEffectKey> = new Set(['uiTap', 'dialTick', 'dialDetent', 'dialStop', 'toggleOn', 'toggleOff', 'slide']);
/** Bir uyarının üstüne binen vurgular. */
const LAYERS: ReadonlySet<SoundEffectKey> = new Set(['focusSeal']);

const SOUNDS: Record<SoundEffectKey, Takes> = {
  uiTap: [require('../../assets/sounds/ui_tap_1.wav'), require('../../assets/sounds/ui_tap_2.wav'), require('../../assets/sounds/ui_tap_3.wav')],
  dialTick: [
    require('../../assets/sounds/dial_tick_1.wav'), require('../../assets/sounds/dial_tick_2.wav'), require('../../assets/sounds/dial_tick_3.wav'),
    require('../../assets/sounds/dial_tick_4.wav'), require('../../assets/sounds/dial_tick_5.wav'),
  ],
  dialDetent: [require('../../assets/sounds/dial_detent_1.wav'), require('../../assets/sounds/dial_detent_2.wav')],
  dialStop: [require('../../assets/sounds/dial_stop.wav')],
  toggleOn: [require('../../assets/sounds/toggle_on.wav')],
  toggleOff: [require('../../assets/sounds/toggle_off.wav')],
  focusStart: [require('../../assets/sounds/focus_start.wav')],
  timerPause: [require('../../assets/sounds/timer_pause.wav')],
  timerResume: [require('../../assets/sounds/timer_resume.wav')],
  rewind: [require('../../assets/sounds/rewind.wav')],
  check: [require('../../assets/sounds/check_1.wav'), require('../../assets/sounds/check_2.wav'), require('../../assets/sounds/check_3.wav')],
  complete: [require('../../assets/sounds/complete.wav')],
  uncheck: [require('../../assets/sounds/uncheck.wav')],
  remove: [require('../../assets/sounds/remove.wav')],
  restore: [require('../../assets/sounds/restore.wav')],
  land: [require('../../assets/sounds/land.wav')],
  catch: [require('../../assets/sounds/catch.wav')],
  slide: [require('../../assets/sounds/slide.wav')],
  themeScan: [require('../../assets/sounds/theme_scan.wav')],
  themeBloom: [require('../../assets/sounds/theme_bloom.wav')],
  countdownSaved: [require('../../assets/sounds/countdown_saved.wav')],
  lapMarked: [require('../../assets/sounds/lap_marked.wav')],
  focusSeal: [require('../../assets/sounds/focus_seal.wav')],
  pomodoroDone: [require('../../assets/sounds/pomodoro_done.wav')],
  breakDone: [require('../../assets/sounds/break_done.wav')],
  countdownDone: [require('../../assets/sounds/countdown_done.wav')],
};

const CRYSTAL: Partial<Record<SoundEffectKey, Takes>> = {
  uiTap: [require('../../assets/sounds/crystal_tap_1.wav'), require('../../assets/sounds/crystal_tap_2.wav'), require('../../assets/sounds/crystal_tap_3.wav')],
  dialTick: [
    require('../../assets/sounds/crystal_tick_1.wav'), require('../../assets/sounds/crystal_tick_2.wav'), require('../../assets/sounds/crystal_tick_3.wav'),
    require('../../assets/sounds/crystal_tick_4.wav'), require('../../assets/sounds/crystal_tick_5.wav'),
  ],
  dialDetent: [require('../../assets/sounds/crystal_detent_1.wav'), require('../../assets/sounds/crystal_detent_2.wav')],
  focusStart: [require('../../assets/sounds/crystal_start.wav')],
  timerPause: [require('../../assets/sounds/crystal_pause.wav')],
  timerResume: [require('../../assets/sounds/crystal_resume.wav')],
  rewind: [require('../../assets/sounds/crystal_rewind.wav')],
  check: [require('../../assets/sounds/crystal_check_1.wav'), require('../../assets/sounds/crystal_check_2.wav'), require('../../assets/sounds/crystal_check_3.wav')],
  complete: [require('../../assets/sounds/crystal_complete.wav')],
  uncheck: [require('../../assets/sounds/crystal_uncheck.wav')],
  land: [require('../../assets/sounds/crystal_land.wav')],
  catch: [require('../../assets/sounds/crystal_catch.wav')],
  focusSeal: [require('../../assets/sounds/crystal_seal.wav')],
  pomodoroDone: [require('../../assets/sounds/crystal_focus_done.wav')],
  breakDone: [require('../../assets/sounds/crystal_break_done.wav')],
  countdownDone: [require('../../assets/sounds/crystal_countdown_done.wav')],
};
let soundSet: SoundSet = 'console';

const takesFor = (key: SoundEffectKey): Takes => (soundSet === 'crystal' ? CRYSTAL[key] : undefined) ?? SOUNDS[key];
const turn = new Map<SoundEffectKey, number>();

/** `step` verilirse o basamak, verilmezse sıradaki çeşit. */
function pickTake(key: SoundEffectKey, step?: number): number {
  const takes = takesFor(key);
  if (step !== undefined) return takes[Math.max(0, Math.min(takes.length - 1, step))];
  const next = ((turn.get(key) ?? -1) + 1) % takes.length;
  turn.set(key, next);
  return takes[next];
}

const gate = createSoundPlaybackGate();
let audioMode: Promise<unknown> | undefined;

const webPlayer = createWebSoundPlayer(
  () => {
    if (typeof window === 'undefined') return undefined;
    const ctor = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctor) return undefined;
    try { return new ctor(); } catch { return undefined; }
  },
  async (source) => {
    const asset = Asset.fromModule(source);
    const response = await fetch(asset.localUri ?? asset.uri);
    if (!response.ok) throw new Error('Cue unavailable');
    return response.arrayBuffer();
  },
);
/** Yalnız kullanılan takım indirilir, önce parmağın değdiği sesler. */
const cuesInUse = () => (Object.keys(SOUNDS) as SoundEffectKey[]).flatMap((key) => [...takesFor(key)]);
let webUnlocked = false;

export function setSoundSet(next: SoundSet): void {
  if (soundSet === next) return;
  soundSet = next;
  if (webUnlocked) webPlayer.prepare(cuesInUse());
}

/** Listen only while sounds are enabled; never start a cue during unlocking. */
export function listenForWebAudioGesture() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const unlock = () => {
    if (document.hidden) return;
    void webPlayer.unlock();
    webUnlocked = true;
    webPlayer.prepare(cuesInUse());
  };
  const playButton = (event: MouseEvent) => {
    if (isAudibleUiControl(event)) void playSoundEffect('uiTap', true);
  };
  const events = ['pointerup', 'click', 'keydown'] as const;
  for (const event of events) document.addEventListener(event, unlock, { capture: true, passive: true });
  document.addEventListener('click', playButton, true);
  const hidden = () => { if (document.hidden) { gate.invalidate(); webPlayer.stop(); } };
  document.addEventListener('visibilitychange', hidden);
  return () => {
    for (const event of events) document.removeEventListener(event, unlock, true);
    document.removeEventListener('visibilitychange', hidden);
    document.removeEventListener('click', playButton, true);
  };
}

async function previewUnlock() {
  // A blocked browser can leave resume() pending; the preview button must give a result.
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([webPlayer.unlock(), new Promise<void>((resolve) => {
      timeout = setTimeout(resolve, 440);
    })]);
  } finally {
    clearTimeout(timeout);
  }
}

function inForeground(): boolean {
  if (Platform.OS === 'web') return typeof document !== 'undefined' && !document.hidden;
  return AppState.currentState == null || AppState.currentState === 'active';
}

/**
 * Yerel ses: her dosyanın bir çalıcısı vardır, sık duyulanların iki. Çalıcı susunca kendini başa sarar;
 * sonraki dokunuşta beklemeden başlar.
 */
interface NativeVoice { player: AudioPlayer; busy: boolean; rewind?: ReturnType<typeof setTimeout>; fade?: ReturnType<typeof setInterval> }
const voices = new Map<number, NativeVoice[]>();
let mainVoice: NativeVoice | undefined;

function voiceFor(source: number, spare: boolean): NativeVoice {
  const pool = voices.get(source) ?? [];
  voices.set(source, pool);
  const idle = pool.find((voice) => !voice.busy);
  if (idle) return idle;
  if (pool.length > 0 && (!spare || pool.length > 1)) return pool[0];
  const voice: NativeVoice = { player: createAudioPlayer(source), busy: false };
  pool.push(voice);
  return voice;
}

function quiet(voice: NativeVoice | undefined): void {
  if (!voice) return;
  try { voice.player.pause(); } catch { /* Sound is optional. */ }
}

function pauseMain(): void {
  quiet(mainVoice);
  mainVoice = undefined;
}

/** Uzun çalan ses, yerine geleni beklerken kesilmez; altında kısaca söner. */
function fadeMain(): void {
  const voice = mainVoice;
  mainVoice = undefined;
  if (!voice) return;
  let volume = 1;
  clearInterval(voice.fade);
  voice.fade = setInterval(() => {
    volume -= 0.2;
    try {
      if (volume > 0.05) { voice.player.volume = volume; return; }
      voice.player.pause();
      voice.player.volume = 1;
    } catch { /* Sound is optional. */ }
    clearInterval(voice.fade);
  }, 32);
}

async function startNative(source: number, lane: VoiceLane, lengthMs: number, canPlay: () => boolean): Promise<boolean> {
  audioMode ??= setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
  await audioMode;
  if (!canPlay()) return false;
  if (lane === 'main') fadeMain();
  const voice = voiceFor(source, lane === 'touch');
  if (voice.fade !== undefined) {
    clearInterval(voice.fade);
    voice.fade = undefined;
    voice.player.volume = 1;
  }
  if (voice.busy) {
    clearTimeout(voice.rewind);
    await voice.player.seekTo(0);
    if (!canPlay()) return false;
  }
  voice.busy = true;
  if (lane === 'main') mainVoice = voice;
  voice.player.play();
  voice.rewind = setTimeout(() => {
    if (mainVoice === voice) mainVoice = undefined;
    quiet(voice);
    void voice.player.seekTo(0).then(() => { voice.busy = false; }).catch(() => undefined);
  }, lengthMs + 80);
  return true;
}

/** Sık duyulan seslerin çalıcıları önceden kurulur; ilk dokunuş da gecikmez. */
export function warmSoundEffects(enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  try {
    for (const key of ['uiTap', 'dialTick', 'dialDetent', 'focusStart', 'complete'] as const) for (const source of takesFor(key)) voiceFor(source, false);
  } catch { /* Sound is optional. */ }
}

export function setSoundPlaybackEnabled(enabled: boolean): void {
  gate.setEnabled(enabled);
  if (!enabled) { pauseMain(); webPlayer.stop(); }
}

let touchSounds = true;
/** "Dokunuş sesleri" ayarı. Hangi sesin dokunuş olduğunu `cueRoles.ts` söyler. */
export function setTouchSoundsEnabled(enabled: boolean): void {
  touchSounds = enabled;
}

export interface PlayOptions {
  preview?: boolean;
  /** Basamaklı seslerde hangi basamak: kadranın dakikası, biten alt adım sayısı. */
  step?: number;
}

export async function playSoundEffect(key: SoundEffectKey, enabled: boolean, options: PlayOptions = {}): Promise<boolean> {
  return playCue(key, enabled, options, false);
}

/** Only timer expiry can play while a web tab is hidden. Never wakes a suspended browser. */
export function playWebPomodoroAlarm(key: 'pomodoroDone' | 'breakDone', enabled: boolean): Promise<boolean> {
  return playCue(key, enabled, {}, Platform.OS === 'web');
}

async function playCue(key: SoundEffectKey, enabled: boolean, { preview = false, step }: PlayOptions, webBackground: boolean): Promise<boolean> {
  const audible = () => webBackground || inForeground();
  if (!enabled || !audible() || !isCueHeard(key, touchSounds, preview)) return false;
  const alertMs = ALERTS[key];
  const lane: VoiceLane = preview ? 'main' : LAYERS.has(key) ? 'layer' : TOUCHES.has(key) ? 'touch' : 'main';
  const ticket = lane === 'layer' ? OPEN_TICKET
    : gate.request(soundPriority(alertMs !== undefined, lane === 'touch', preview), alertMs ?? EVENT_HOLD_MS, key === 'dialDetent' || key === 'dialStop');
  if (!ticket) return false;
  // Uyarının kuyruğu çalıyorsa onu susturmaz, üstüne biner.
  const voice: VoiceLane = 'over' in ticket && ticket.over ? 'layer' : lane;
  const source = pickTake(key, step);
  const canPlay = () => ticket.canPlay() && audible();
  let played = false;
  if (Platform.OS === 'web') {
    if (preview) await previewUnlock();
    played = await webPlayer.play(source, canPlay, voice);
  } else {
    try {
      played = await startNative(source, voice, alertMs ?? (lane === 'touch' ? LONGEST_TOUCH_MS : LONGEST_CUE_MS), canPlay);
    } catch {
      // Native audio routes and silent mode are controlled by the device.
    }
  }
  if (played) ticket.played(); else ticket.failed();
  return played;
}

const OPEN_TICKET = { canPlay: () => gate.open(), played() {}, failed() {} };
/** Uyarılar dışındaki en uzun ses (`crystal_seal`); çalıcı bundan sonra başa sarılır. */
const LONGEST_CUE_MS = 1900;
const LONGEST_TOUCH_MS = 125;

/** Web uses trusted DOM activation; shared native controls call this directly. */
export function playNativeUiTap(enabled: boolean) {
  if (Platform.OS !== 'web') void playSoundEffect('uiTap', enabled);
}

export function releaseSoundEffects(): void {
  gate.invalidate();
  webPlayer.stop();
  pauseMain();
  for (const pool of voices.values()) for (const voice of pool) {
    clearTimeout(voice.rewind);
    clearInterval(voice.fade);
    try { voice.player.release(); } catch { /* Already released. */ }
  }
  voices.clear();
}
