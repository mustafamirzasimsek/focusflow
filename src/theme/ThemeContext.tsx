import { stageTheme, trackStageOrigin, type StageLook } from '@/theme/themeStage';
import { OpticalDemoProvider } from './OpticalDemoContext';
import { hasOwnFinish, isOpenAir, isUltraTheme } from '@/types/todo';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  ReducedMotionConfig,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { AppLanguage } from '@/i18n/core';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/storage/todoStorage';
import { AIR_BODY } from '@/theme/openAir/airRecipes';
import { glassPalette } from '@/theme/surfaceRecipes';
import { PALETTES, type Palette } from '@/theme/tokens';
import { applyThemeFinish, shouldReduceMotion, type MotionMode, type SystemSettings, type ThemeMode } from '@/types/todo';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { listenForWebAudioGesture, setSoundPlaybackEnabled, setTouchSoundsEnabled } from '@/utils/soundEffects';

/** Telefonda perdenin ekranı örtme ve açma süresi. */
const CURTAIN_MS = { cover: 150, lift: 250 } as const;

interface ThemeContextValue {
  palette: Palette;
  settings: SystemSettings;
  settingsLoaded: boolean;
  reducedMotion: boolean;
  setMotionMode: (mode: MotionMode) => void;
  /** 0 yok, 1 ekran örtülü, 2 kalktı. Yalnızca telefonda çalışır. */
  curtain: SharedValue<number>;
  curtainTone: SharedValue<string>;
  setThemeMode: (mode: ThemeMode, liquidGlass?: boolean) => void;
  toggleThemeMode: () => void;
  toggleCrt: () => void;
  toggleHaptics: () => void;
  toggleSound: () => void;
  toggleTouchSounds: () => void;
  toggleKeepScreenOn: () => void;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeState {
  settings: SystemSettings;
  lightMode: ThemeMode;
  darkMode: ThemeMode;
}

function rememberPalette(settings: SystemSettings, previous?: ThemeState): ThemeState {
  const { themeMode } = settings;
  if (hasOwnFinish(themeMode)) return { settings, lightMode: previous?.lightMode ?? 'klasik', darkMode: previous?.darkMode ?? 'bios' };
  return PALETTES[themeMode].isDark
    ? { settings, lightMode: previous?.lightMode ?? 'klasik', darkMode: themeMode }
    : { settings, lightMode: themeMode, darkMode: previous?.darkMode ?? 'bios' };
}

const GLASS_PALETTES = new Map<ThemeMode, Palette>();
/** Cam ve Ultra görünümde yüzeyler arkadaki ışığı geçirir; palet bir kez hesaplanır. */
function finishedPalette(mode: ThemeMode, glass: boolean): Palette {
  if (!glass) return PALETTES[mode];
  const known = GLASS_PALETTES.get(mode);
  if (known) return known;
  const made = isOpenAir(mode) ? glassPalette(PALETTES[mode], AIR_BODY) : glassPalette(PALETTES[mode]);
  GLASS_PALETTES.set(mode, made);
  return made;
}

/** Açık Hava'ya girerken ve çıkarken ekran bir baloncuğun içinden geçer; öbür geçişler temanın malzemesine göredir. */
function lookOf(from: SystemSettings, next: SystemSettings): StageLook {
  if (isOpenAir(from.themeMode) !== isOpenAir(next.themeMode)) return isOpenAir(next.themeMode) ? 'bubble' : 'pop';
  return hasOwnFinish(next.themeMode) || next.liquidGlass ? 'bloom' : 'scan';
}

const lookKey = (settings: SystemSettings) => `${settings.themeMode}:${settings.liquidGlass}`;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeState, setThemeState] = useState(() => rememberPalette(DEFAULT_SETTINGS));
  const { settings, lightMode, darkMode } = themeState;
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  useEffect(() => {
    setSoundPlaybackEnabled(settings.soundEnabled);
    if (settingsLoaded && settings.soundEnabled) return listenForWebAudioGesture();
  }, [settings.soundEnabled, settingsLoaded]);
  useEffect(() => setTouchSoundsEnabled(settings.touchSoundsEnabled !== false), [settings.touchSoundsEnabled]);
  const initialSystemMotion = Boolean(useReducedMotion());
  const [systemReduced, setSystemReduced] = useState(initialSystemMotion);
  const reducedMotion = shouldReduceMotion(settings.motionMode, systemReduced);

  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => { if (active) setSystemReduced(preference.matches); };
      queueMicrotask(update);
      if (preference.addEventListener) preference.addEventListener('change', update);
      else preference.addListener?.(update);
      return () => {
        active = false;
        if (preference.removeEventListener) preference.removeEventListener('change', update);
        else preference.removeListener?.(update);
      };
    }
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      if (active) setSystemReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setSystemReduced(value);
    }).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, []);
  const curtain = useSharedValue(0);
  const curtainTone = useSharedValue<string>(PALETTES[DEFAULT_SETTINGS.themeMode].bg);
  const waitingChange = useRef<(() => void) | null>(null);
  /** İstenen son görünüm; aynı seçime ikinci dokunuş geçiş başlatmaz. */
  const requestedLook = useRef('');
  useEffect(() => trackStageOrigin(), []);

  useEffect(() => {
    let active = true;
    loadSettings().then((loaded) => {
      if (active) {
        setThemeState(rememberPalette(loaded));
        setSettingsLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useLayoutEffect(() => {
    requestedLook.current = `${settings.themeMode}:${settings.liquidGlass}`;
  }, [settings.liquidGlass, settings.themeMode]);

  const updateSettings = useCallback((updater: (prev: SystemSettings, themes: ThemeState) => SystemSettings) => {
    setThemeState((prev) => {
      const next = updater(prev.settings, prev);
      void saveSettings(next);
      return rememberPalette(next, prev);
    });
  }, []);

  const liftCurtain = useCallback(() => {
    waitingChange.current?.();
    waitingChange.current = null;
    // Yeni renkler iki kare içinde boyanır; perde ancak ondan sonra kalkar.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (waitingChange.current) return;
      curtain.set(withTiming(2, { duration: CURTAIN_MS.lift, easing: Easing.bezier(0.3, 0.1, 0.2, 1), reduceMotion: ReduceMotion.Never }));
    }));
  }, [curtain]);

  const changeTheme = useCallback((next: SystemSettings, apply: () => void) => {
    requestedLook.current = lookKey(next);
    const look: StageLook = lookOf(settings, next);
    if (Platform.OS === 'web') {
      stageTheme(apply, look, reducedMotion);
      return;
    }
    waitingChange.current?.();
    waitingChange.current = null;
    cancelAnimation(curtain);
    if (reducedMotion) {
      curtain.set(0);
      apply();
      return;
    }
    waitingChange.current = apply;
    curtainTone.set(PALETTES[next.themeMode].bg);
    curtain.set(0);
    curtain.set(withTiming(1, {
      duration: CURTAIN_MS.cover, easing: Easing.bezier(0.3, 0.1, 0.2, 1), reduceMotion: ReduceMotion.Never,
    }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(liftCurtain);
    }));
  }, [curtain, curtainTone, liftCurtain, reducedMotion, settings]);

  const setThemeMode = useCallback(
    (mode: ThemeMode, liquidGlass?: boolean) => {
      const next = applyThemeFinish(settings, mode, liquidGlass);
      if (requestedLook.current === lookKey(next)) return;
      feel(lookOf(settings, next) === 'scan' ? 'scan' : 'bloom', settings);
      changeTheme(next, () => updateSettings((prev) => applyThemeFinish(prev, mode, liquidGlass)));
    },
    [changeTheme, settings, updateSettings]
  );

  const toggleThemeMode = useCallback(() => {
    // Mat temada ekran satır satır yenilenir, camda ışık yayılır; ses de o hareketi anlatır.
    feel(settings.liquidGlass || hasOwnFinish(settings.themeMode) ? 'bloom' : 'scan', settings);
    const opposite = (state: SystemSettings, light: ThemeMode, dark: ThemeMode) => applyThemeFinish(state, isOpenAir(state.themeMode)
      ? (state.themeMode === 'open-air' ? 'open-air-night' : 'open-air')
      : isUltraTheme(state.themeMode)
      ? (state.themeMode === 'ultra-liquid' ? 'ultra-liquid-light' : 'ultra-liquid')
      : PALETTES[state.themeMode].isDark ? light : dark);
    changeTheme(opposite(settings, lightMode, darkMode),
      () => updateSettings((prev, modes) => opposite(prev, modes.lightMode, modes.darkMode)));
  }, [changeTheme, darkMode, lightMode, settings, updateSettings]);

  const toggleCrt = useCallback(() => {
    feel(settings.crtEnabled ? 'toggleOff' : 'toggleOn', settings);
    updateSettings((prev) => ({ ...prev, crtEnabled: !prev.crtEnabled }));
  }, [settings, updateSettings]);

  const toggleHaptics = useCallback(() => {
    const hapticsEnabled = !settings.hapticsEnabled;
    feel(hapticsEnabled ? 'toggleOn' : 'toggleOff', { ...settings, hapticsEnabled });
    updateSettings((prev) => ({ ...prev, hapticsEnabled }));
  }, [settings, updateSettings]);

  const toggleSound = useCallback(() => {
    const soundEnabled = !settings.soundEnabled;
    // Açılırken ilk ses anahtarın kendisidir; kapanırken çalan ses hemen susar.
    setSoundPlaybackEnabled(soundEnabled);
    feel(soundEnabled ? 'toggleOn' : 'toggleOff', { ...settings, soundEnabled });
    updateSettings((prev) => ({ ...prev, soundEnabled }));
  }, [settings, updateSettings]);

  const toggleTouchSounds = useCallback(() => {
    const touchSoundsEnabled = settings.touchSoundsEnabled === false;
    // Anahtarın kendi sesi de bir dokunuştur: açılırken duyulur, kapanırken susar.
    setTouchSoundsEnabled(touchSoundsEnabled);
    feel(touchSoundsEnabled ? 'toggleOn' : 'toggleOff', settings);
    updateSettings((prev) => ({ ...prev, touchSoundsEnabled }));
  }, [settings, updateSettings]);

  const toggleKeepScreenOn = useCallback(() => {
    const keepScreenOn = !settings.keepScreenOn;
    feel(keepScreenOn ? 'toggleOn' : 'toggleOff', settings);
    updateSettings((prev) => ({ ...prev, keepScreenOn }));
  }, [settings, updateSettings]);

  const setMotionMode = useCallback((motionMode: MotionMode) => {
    if (settings.motionMode === motionMode) return;
    void triggerSelectHaptic(settings.hapticsEnabled);
    updateSettings((prev) => ({ ...prev, motionMode }));
  }, [settings.hapticsEnabled, settings.motionMode, updateSettings]);

  const setLanguage = useCallback(
    (language: AppLanguage) => {
      void triggerSelectHaptic(settings.hapticsEnabled);
      updateSettings((prev) => ({ ...prev, language }));
    },
    [settings.hapticsEnabled, updateSettings]
  );

  const toggleLanguage = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    updateSettings((prev) => ({
      ...prev,
      language: prev.language === 'tr' ? 'en' : 'tr',
    }));
  }, [settings.hapticsEnabled, updateSettings]);

  const activeSettings = useMemo(() => hasOwnFinish(settings.themeMode) ? { ...settings, liquidGlass: false } : settings, [settings]);
  const glass = hasOwnFinish(settings.themeMode) || settings.liquidGlass;
  const value = useMemo<ThemeContextValue>(
    () => ({
      palette: finishedPalette(settings.themeMode, glass),
      settings: activeSettings,
      settingsLoaded,
      reducedMotion,
      setMotionMode,
      curtain,
      curtainTone,
      setThemeMode,
      toggleThemeMode,
      toggleCrt,
      toggleHaptics,
      toggleSound,
      toggleTouchSounds,
      toggleKeepScreenOn,
      setLanguage,
      toggleLanguage,
    }),
    [
      activeSettings,
      glass,
      settings.themeMode,
      settingsLoaded,
      reducedMotion,
      setMotionMode,
      curtain,
      curtainTone,
      setThemeMode,
      toggleThemeMode,
      toggleCrt,
      toggleHaptics,
      toggleSound,
      toggleTouchSounds,
      toggleKeepScreenOn,
      setLanguage,
      toggleLanguage,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>
      <ReducedMotionConfig mode={reducedMotion ? ReduceMotion.Always : ReduceMotion.Never} />
      <OpticalDemoProvider>{children}</OpticalDemoProvider>
    </ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside ThemeProvider');
  }
  return ctx;
}

/** Share one application decision, including decorative icons and gesture animations. */
export function useAppReducedMotion(): boolean {
  return useContext(ThemeContext)?.reducedMotion ?? false;
}
