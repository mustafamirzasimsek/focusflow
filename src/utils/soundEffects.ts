import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState, Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { isAudibleUiControl, soundPriority } from './uiTapPolicy';
import { createWebSoundPlayer } from './webSoundPlayer';
import { createSoundPlaybackGate } from './soundPlaybackGate';

export type SoundEffectKey = 'complete' | 'pomodoroDone' | 'breakDone' | 'countdownDone' | 'countdownSaved' | 'lapMarked' | 'uiTap' | 'dialTick' | 'focusStart';
/** Ultra Liquid Glass kendi cam sesleriyle çalışır; karşılığı olmayan sesler ortaktır. */
export type SoundSet = 'console' | 'crystal';
interface Cue { source: number; lengthMs: number }

const SOUNDS: Record<Exclude<SoundEffectKey, 'focusStart'>, Cue> = {
  dialTick: { source: require('../../assets/sounds/dial_tick.wav'), lengthMs: 24 },
  uiTap: { source: require('../../assets/sounds/ui_tap.wav'), lengthMs: 78 },
  complete: { source: require('../../assets/sounds/complete.wav'), lengthMs: 145 },
  pomodoroDone: { source: require('../../assets/sounds/pomodoro_done.wav'), lengthMs: 3300 },
  breakDone: { source: require('../../assets/sounds/break_done.wav'), lengthMs: 2650 },
  countdownSaved: { source: require('../../assets/sounds/countdown_saved.wav'), lengthMs: 182 },
  lapMarked: { source: require('../../assets/sounds/lap_marked.wav'), lengthMs: 112 },
  countdownDone: { source: require('../../assets/sounds/countdown_done.wav'), lengthMs: 3850 },
};

const CRYSTAL: Partial<Record<SoundEffectKey, Cue>> = {
  uiTap: { source: require('../../assets/sounds/crystal_tap.wav'), lengthMs: 90 },
  dialTick: { source: require('../../assets/sounds/crystal_tick.wav'), lengthMs: 34 },
  complete: { source: require('../../assets/sounds/crystal_complete.wav'), lengthMs: 520 },
  focusStart: { source: require('../../assets/sounds/crystal_start.wav'), lengthMs: 1150 },
  pomodoroDone: { source: require('../../assets/sounds/crystal_focus_done.wav'), lengthMs: 3300 },
  breakDone: { source: require('../../assets/sounds/crystal_break_done.wav'), lengthMs: 2650 },
};
let soundSet: SoundSet = 'console';

function cueFor(key: SoundEffectKey): Cue | undefined {
  return (soundSet === 'crystal' ? CRYSTAL[key] : undefined) ?? (key === 'focusStart' ? undefined : SOUNDS[key]);
}

const players = new Map<number, AudioPlayer>();
const gate = createSoundPlaybackGate();
let audioMode: Promise<unknown> | undefined;
let active: AudioPlayer | undefined;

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
/** Yalnız kullanılan takım indirilir. */
const webSources = () => [...new Set([...Object.keys(SOUNDS), 'focusStart']
  .map((key) => cueFor(key as SoundEffectKey)?.source).filter((source) => source !== undefined))];
let webUnlocked = false;

export function setSoundSet(next: SoundSet): void {
  if (soundSet === next) return;
  soundSet = next;
  if (webUnlocked) webPlayer.prepare(webSources());
}

/** Listen only while sounds are enabled; never start a cue during unlocking. */
export function listenForWebAudioGesture() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const unlock = () => {
    if (document.hidden) return;
    void webPlayer.unlock();
    webUnlocked = true;
    webPlayer.prepare(webSources());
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

function pauseActive(): void {
  try { active?.pause(); } catch { /* Sound is optional. */ }
  active = undefined;
}

export function setSoundPlaybackEnabled(enabled: boolean): void {
  gate.setEnabled(enabled);
  if (!enabled) { pauseActive(); webPlayer.stop(); }
}

export async function playSoundEffect(key: SoundEffectKey, enabled: boolean, preview = false): Promise<boolean> {
  return playCue(key, enabled, preview, false);
}

/** Only timer expiry can play while a web tab is hidden. Never wakes a suspended browser. */
export function playWebPomodoroAlarm(key: 'pomodoroDone' | 'breakDone', enabled: boolean): Promise<boolean> {
  return playCue(key, enabled, false, Platform.OS === 'web');
}

async function playCue(key: SoundEffectKey, enabled: boolean, preview: boolean, webBackground: boolean): Promise<boolean> {
  const audible = () => webBackground || inForeground();
  if (!enabled || !audible()) return false;
  const cue = cueFor(key);
  if (!cue) return false;
  const { source, lengthMs } = cue;
  const isAlert = key === 'pomodoroDone' || key === 'breakDone' || key === 'countdownDone';
  const ticket = gate.request(soundPriority(isAlert, key === 'uiTap' || key === 'dialTick', preview), lengthMs);
  if (!ticket) return false;
  if (Platform.OS === 'web') {
    if (preview) await previewUnlock();
    const played = await webPlayer.play(source, () => ticket.canPlay() && audible());
    if (played) ticket.played(); else ticket.failed();
    return played;
  }
  pauseActive();
  try {
    audioMode ??= setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    }).catch(() => undefined);
    await audioMode;
    if (!ticket.canPlay() || !inForeground()) {
      ticket.failed();
      return false;
    }
    const existing = players.get(source);
    const player = existing ?? createAudioPlayer(source);
    players.set(source, player);
    if (existing) await player.seekTo(0);
    if (!ticket.canPlay() || !inForeground()) {
      ticket.failed();
      return false;
    }
    active = player;
    ticket.played();
    player.play();
    return true;
  } catch {
    ticket.failed();
    // Native audio routes and silent mode are controlled by the device.
    return false;
  }
}

/** Web uses trusted DOM activation; shared native controls call this directly. */
export function playNativeUiTap(enabled: boolean) {
  if (Platform.OS !== 'web') void playSoundEffect('uiTap', enabled);
}

/** Kadran çevrilirken her dakikada bir kısa tık. Hızlı çevirmede sesler üst üste binmez. */
export function playDialTick(enabled: boolean) {
  void playSoundEffect('dialTick', enabled);
}

export function releaseSoundEffects(): void {
  gate.invalidate();
  webPlayer.stop();
  pauseActive();
  for (const player of players.values()) {
    try { player.release(); } catch { /* Already released. */ }
  }
  players.clear();
}
