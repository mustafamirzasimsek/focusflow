import { stageTheme, trackStageOrigin, type StageLook } from '@/theme/themeStage';
import { OpticalDemoProvider } from './OpticalDemoContext';
import { isUltraTheme } from '@/types/todo';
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
import { PALETTES, type Palette } from '@/theme/tokens';
import { applyThemeFinish, shouldReduceMotion, type MotionMode, type SystemSettings, type ThemeMode } from '@/types/todo';
import { triggerSelectHaptic } from '@/utils/haptics';
import { listenForWebAudioGesture, setSoundPlaybackEnabled } from '@/utils/soundEffects';

/** Telefonda perdenin ekranı örtme ve açma süresi. */
const CURTAIN_MS = { cover: 150, lift: 250 } as const;

interface ThemeContextValue {
  palette: Palette;
  lightPalette: Palette;
  darkPalette: Palette;
  settings: SystemSettings;
  settingsLoaded: boolean;
  reducedMotion: boolean;
  setMotionMode: (mode: MotionMode) => void;
  /** 0 = Fildişi Açık (klasik), 1 = Koyu temalar (bios / amber / sage) */
  themeProgress: SharedValue<number>;
  /** 0 yok, 1 ekran örtülü, 2 kalktı. Yalnızca telefonda çalışır. */
  curtain: SharedValue<number>;
  curtainTone: SharedValue<string>;
  setThemeMode: (mode: ThemeMode, liquidGlass?: boolean) => void;
  toggleThemeMode: () => void;
  toggleCrt: () => void;
  toggleHaptics: () => void;
  toggleSound: () => void;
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
  if (isUltraTheme(themeMode)) return { settings, lightMode: previous?.lightMode ?? 'klasik', darkMode: previous?.darkMode ?? 'bios' };
  return PALETTES[themeMode].isDark
    ? { settings, lightMode: previous?.lightMode ?? 'klasik', darkMode: themeMode }
    : { settings, lightMode: themeMode, darkMode: previous?.darkMode ?? 'bios' };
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
  const themeProgress = useSharedValue(PALETTES[DEFAULT_SETTINGS.themeMode].isDark ? 1 : 0);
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

  // Zeminler yazılarla aynı karede değişir. Arada bir geçiş olsaydı koyu yazı koyu zeminde kalırdı.
  useLayoutEffect(() => {
    if (!settingsLoaded) return;
    requestedLook.current = `${settings.themeMode}:${settings.liquidGlass}`;
    themeProgress.set(PALETTES[settings.themeMode].isDark ? 1 : 0);
  }, [settings.liquidGlass, settings.themeMode, settingsLoaded, themeProgress]);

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
    const glass = isUltraTheme(next.themeMode) || next.liquidGlass;
    const look: StageLook = glass ? 'bloom' : 'scan';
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
  }, [curtain, curtainTone, liftCurtain, reducedMotion]);

  const setThemeMode = useCallback(
    (mode: ThemeMode, liquidGlass?: boolean) => {
      const next = applyThemeFinish(settings, mode, liquidGlass);
      if (requestedLook.current === lookKey(next)) return;
      void triggerSelectHaptic(settings.hapticsEnabled);
      changeTheme(next, () => updateSettings((prev) => applyThemeFinish(prev, mode, liquidGlass)));
    },
    [changeTheme, settings, updateSettings]
  );

  const toggleThemeMode = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    const opposite = (state: SystemSettings, light: ThemeMode, dark: ThemeMode) => applyThemeFinish(state, isUltraTheme(state.themeMode)
      ? (state.themeMode === 'ultra-liquid' ? 'ultra-liquid-light' : 'ultra-liquid')
      : PALETTES[state.themeMode].isDark ? light : dark);
    changeTheme(opposite(settings, lightMode, darkMode),
      () => updateSettings((prev, modes) => opposite(prev, modes.lightMode, modes.darkMode)));
  }, [changeTheme, darkMode, lightMode, settings, updateSettings]);

  const toggleCrt = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    updateSettings((prev) => ({ ...prev, crtEnabled: !prev.crtEnabled }));
  }, [settings.hapticsEnabled, updateSettings]);

  const toggleHaptics = useCallback(() => {
    updateSettings((prev) => {
      const nextEnabled = !prev.hapticsEnabled;
      if (nextEnabled) {
        void triggerSelectHaptic(true);
      }
      return { ...prev, hapticsEnabled: nextEnabled };
    });
  }, [updateSettings]);

  const toggleSound = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (settings.soundEnabled) setSoundPlaybackEnabled(false);
    updateSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, [settings.hapticsEnabled, settings.soundEnabled, updateSettings]);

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

  const activeSettings = useMemo(() => isUltraTheme(settings.themeMode) ? { ...settings, liquidGlass: false } : settings, [settings]);
  const value = useMemo<ThemeContextValue>(
    () => ({
      palette: PALETTES[settings.themeMode],
      lightPalette: PALETTES[isUltraTheme(settings.themeMode) ? 'ultra-liquid-light' : lightMode],
      darkPalette: PALETTES[isUltraTheme(settings.themeMode) ? 'ultra-liquid' : darkMode],
      settings: activeSettings,
      settingsLoaded,
      reducedMotion,
      setMotionMode,
      themeProgress,
      curtain,
      curtainTone,
      setThemeMode,
      toggleThemeMode,
      toggleCrt,
      toggleHaptics,
      toggleSound,
      setLanguage,
      toggleLanguage,
    }),
    [
      activeSettings,
      darkMode,
      lightMode,
      settings,
      settingsLoaded,
      reducedMotion,
      setMotionMode,
      themeProgress,
      curtain,
      curtainTone,
      setThemeMode,
      toggleThemeMode,
      toggleCrt,
      toggleHaptics,
      toggleSound,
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
