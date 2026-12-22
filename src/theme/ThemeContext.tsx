import { canWipeTheme, wipeTheme } from '@/theme/themeWipe';
import { OpticalDemoProvider } from './OpticalDemoContext';
import { isUltraTheme } from '@/types/todo';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import {
  Easing,
  ReduceMotion,
  ReducedMotionConfig,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { AppLanguage } from '@/i18n/core';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/storage/todoStorage';
import { PALETTES, type Palette } from '@/theme/tokens';
import { applyThemeFinish, shouldReduceMotion, type MotionMode, type SystemSettings, type ThemeMode } from '@/types/todo';
import { triggerSelectHaptic } from '@/utils/haptics';
import { listenForWebAudioGesture, setSoundPlaybackEnabled } from '@/utils/soundEffects';

const THEME_TRANSITION_DURATION_MS = 220;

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
  const hasSyncedInitialThemeRef = useRef(false);
  // Web'de tema silme geçişi sürerken doludur; yeni tema işlenince çağrılır.
  const settleWipe = useRef<(() => void) | null>(null);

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

  useEffect(() => {
    if (!settingsLoaded) return;
    const wiping = settleWipe.current !== null;
    settleWipe.current?.();
    const isDarkTheme = PALETTES[settings.themeMode].isDark;
    const target = isDarkTheme ? 1 : 0;

    if (!hasSyncedInitialThemeRef.current || reducedMotion || wiping) {
      hasSyncedInitialThemeRef.current = true;
      themeProgress.set(target);
      return;
    }

    themeProgress.set(
      withTiming(target, {
        duration: THEME_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [reducedMotion, settings.themeMode, settingsLoaded, themeProgress]);

  const updateSettings = useCallback((updater: (prev: SystemSettings, themes: ThemeState) => SystemSettings) => {
    setThemeState((prev) => {
      const next = updater(prev.settings, prev);
      void saveSettings(next);
      return rememberPalette(next, prev);
    });
  }, []);

  /** Ultra Liquid kendi giriş hareketini kullanır; diğer temalar web'de satır satır yenilenir. */
  const changeTheme = useCallback((apply: () => void, ultra: boolean) => {
    if (reducedMotion || ultra || !canWipeTheme()) {
      apply();
      return;
    }
    wipeTheme(() => new Promise<void>((resolve) => {
      settleWipe.current?.();
      // Yalnızca kaplama değişirse tema etkisi çalışmaz; ekran bu süreden fazla beklemez.
      const timer = setTimeout(() => settle(), 160);
      const settle = () => {
        clearTimeout(timer);
        if (settleWipe.current === settle) settleWipe.current = null;
        resolve();
      };
      settleWipe.current = settle;
      apply();
    }));
  }, [reducedMotion]);

  const setThemeMode = useCallback(
    (mode: ThemeMode, liquidGlass?: boolean) => {
      void triggerSelectHaptic(settings.hapticsEnabled);
      changeTheme(() => updateSettings((prev) => applyThemeFinish(prev, mode, liquidGlass)),
        isUltraTheme(mode) || isUltraTheme(settings.themeMode));
    },
    [changeTheme, settings.hapticsEnabled, settings.themeMode, updateSettings]
  );

  const toggleThemeMode = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    changeTheme(() => updateSettings((prev, modes) => applyThemeFinish(prev, isUltraTheme(prev.themeMode)
      ? (prev.themeMode === 'ultra-liquid' ? 'ultra-liquid-light' : 'ultra-liquid')
      : PALETTES[prev.themeMode].isDark ? modes.lightMode : modes.darkMode)), isUltraTheme(settings.themeMode));
  }, [changeTheme, settings.hapticsEnabled, settings.themeMode, updateSettings]);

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
