import { isUltraTheme } from '@/types/todo';
import { bindUltraLiquid } from '@/theme/ultraRuntime';
import { ULTRA_LIQUID_CSS } from '@/theme/ultraWeb';
import { bindGlassMotionBudget } from '@/theme/glassMotionBudget';
import { bindPrismLenses } from '@/theme/prismLens';
import { bindLiquidPointer, LIQUID_WEB_CSS } from '@/theme/liquidWeb';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
  IBMPlexMono_700Bold,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  PixelifySans_500Medium,
  PixelifySans_700Bold,
} from '@expo-google-fonts/pixelify-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import { MascotPicker } from '@/components/onboarding/MascotPicker';
import { MASCOT_OPTIONS, needsFirstMascot, parseMascotId } from '@/components/onboarding/mascotChoices';
import { MascotProvider, useMascot } from '@/context/MascotContext';
import { OnboardingStoryModal } from '@/components/onboarding/OnboardingStoryModal';
import { PaywallModal } from '@/components/pro/PaywallModal';
import { CrtOverlay } from '@/components/ui/CrtOverlay';
import { AppDataProvider } from '@/context/AppDataContext';
import { AuthProvider } from '@/context/AuthContext';
import { OnboardingProvider, useOnboarding } from '@/context/OnboardingContext';
import { SubscriptionProvider, useSubscription } from '@/context/SubscriptionContext';
import type { Palette } from '@/theme/tokens';
import { ThemeProvider, useAppTheme } from '@/theme/ThemeContext';
import { THEME_WIPE_CSS } from '@/theme/themeWipe';
import { isProThemeMode, type ThemeMode } from '@/types/todo';
import { releaseSoundEffects } from '@/utils/soundEffects';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function useWebAccessibility(language: 'tr' | 'en', palette: Palette, liquid: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const root = document.documentElement;
    const previous = root.getAttribute('lang');
    root.lang = language;
    return () => {
      if (previous === null) root.removeAttribute('lang');
      else root.lang = previous;
    };
  }, [language]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    style.textContent = LIQUID_WEB_CSS + `
      /* Selective frost: the full page and scroll content never get a large blur layer. */
      [data-testid="glass-dock"], [data-testid="glass-settings"], [data-testid="glass-sheet"] {
        -webkit-backdrop-filter: blur(14px) saturate(1.14);
        backdrop-filter: blur(14px) saturate(1.14);
        background-image: linear-gradient(171deg, rgba(255,255,255,.14), transparent 46%);
      }
      [data-testid="glass-dock"] {
        -webkit-backdrop-filter: blur(11px) saturate(1.16);
        backdrop-filter: blur(11px) saturate(1.16);
      }
      @media (prefers-reduced-transparency: reduce), (forced-colors: active), (prefers-contrast: more) {
        [data-testid="glass-dock"], [data-testid="glass-settings"], [data-testid="glass-sheet"] {
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          background-image: none;
        }
      }
      #root :is(a[href], button, input, select, textarea, [tabindex], [role="button"]):focus-visible {
        outline: 2px solid var(--butino-keyboard-focus, Highlight) !important;
        outline-offset: -3px !important;
      }
      #root [data-testid="mascot-picker"]:focus-visible { outline: none !important; }
      /* These fields sit in a frame that turns the accent colour on focus. */
      #root input[data-framed-field]:focus-visible { outline: none !important; }
      @media (forced-colors: active) {
        #root :focus-visible { outline: 2px solid Highlight !important; }
      }
    `;
    style.textContent += ULTRA_LIQUID_CSS + THEME_WIPE_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const root = document.documentElement;
    root.style.setProperty('--butino-keyboard-focus', palette.ink);
    return () => { root.style.removeProperty('--butino-keyboard-focus'); };
  }, [palette.ink]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !liquid) return;
    const root = document.documentElement;
    const rgb = (hex: string) => hex.slice(1).match(/../g)?.map((part) => parseInt(part, 16)).join(' ') ?? '255 255 255';
    const values = {
      '--butino-glass-bg': palette.bg,
      '--butino-glass-deep': palette.bgSecondary,
      '--butino-glass-face': rgb(palette.mode === 'liquid' ? '#FFFFFF' : palette.surfaceElevated),
      '--butino-glass-solid': palette.surfaceElevated,
      '--butino-glass-ink': palette.ink,
      '--butino-glass-line': palette.borderSubtle,
      '--butino-glass-accent': rgb(palette.primary),
      '--butino-glass-soft': rgb(palette.primarySoft),
      '--butino-glass-deep-rgb': rgb(palette.bgSecondary),
    };
    root.dataset.butinoGlassDark = String(palette.isDark);
    root.dataset.butinoGlassPalette = palette.mode;
    Object.entries(values).forEach(([key, value]) => root.style.setProperty(key, value));
    return () => {
      Object.keys(values).forEach((key) => root.style.removeProperty(key));
      delete root.dataset.butinoGlassDark;
      delete root.dataset.butinoGlassPalette;
    };
  }, [liquid, palette]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !liquid) return;
    const root = document.documentElement;
    root.dataset.butinoMaterial = 'liquid';
    const unbindLens = bindPrismLenses();
    const unbindBudget = bindGlassMotionBudget();
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let unbind: (() => void) | undefined;
    const sync = () => {
      unbind?.();
      unbind = motion?.matches ? undefined : bindLiquidPointer();
    };
    sync();
    motion?.addEventListener?.('change', sync);
    return () => {
      delete root.dataset.butinoMaterial;
      unbindLens?.();
      unbindBudget();
      unbind?.();
      motion?.removeEventListener?.('change', sync);
    };
  }, [liquid]);
}


function useUltraTheme(mode: ThemeMode, loaded: boolean, reducedMotion: boolean) {
  const previous = useRef<ThemeMode | null>(null);
  const nativeProgress = useSharedValue(1);
  const active = isUltraTheme(mode);
  const variant = mode === 'ultra-liquid-light' ? 'light' : 'dark';
  // html-local scope purposefully encloses React Native Web modal portals as well.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !loaded || !active) return;
    const root = document.documentElement;
    root.dataset.theme = 'ultra-liquid';
    const cleanup = bindUltraLiquid();
    return () => {
      cleanup();
      if (root.dataset.theme === 'ultra-liquid') delete root.dataset.theme;
    };
  }, [active, loaded]);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !loaded || !active) return;
    const root = document.documentElement;
    root.dataset.ulgVariant = variant;
    return () => { delete root.dataset.ulgVariant; };
  }, [active, loaded, variant]);
  useLayoutEffect(() => {
    if (!loaded) return;
    const from=previous.current;
    previous.current=mode;
    if (!from || from===mode || (!isUltraTheme(from) && !active)) return;
    if (reducedMotion) { cancelAnimation(nativeProgress); nativeProgress.set(1); return; }
    if (Platform.OS==='web') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const canvas=document.querySelector<HTMLElement>('[data-testid="butino-canvas"]');
      const animation=canvas?.animate?.(
        [{opacity:.90,transform:'scale(.993)'},{opacity:1,transform:'scale(1)'}],
        {duration:350,easing:'cubic-bezier(.22,1,.36,1)'}
      );
      return () => animation?.cancel();
    }
    nativeProgress.set(.94);
    nativeProgress.set(withTiming(1,{duration:350,easing:Easing.bezier(.22,1,.36,1),reduceMotion:ReduceMotion.Never}));
    return () => { cancelAnimation(nativeProgress); nativeProgress.set(1); };
  },[active,loaded,mode,nativeProgress,reducedMotion]);
  return useAnimatedStyle(() => Platform.OS === 'web' ? {} : ({
    opacity:nativeProgress.get(),transform:[{scale:.993+.007*(nativeProgress.get()-.94)/.06}],
  }));
}

function RootShell() {
  const { palette, lightPalette, darkPalette, settings, settingsLoaded, setThemeMode, themeProgress, reducedMotion } = useAppTheme();
  const ultraMotion = useUltraTheme(settings.themeMode, settingsLoaded, reducedMotion);
  useWebAccessibility(settings.language, palette, settings.liquidGlass);
  const { isHydrated: subscriptionHydrated, isPro } = useSubscription();

  const { isVisible: guideOpen, isHydrated: onboardingHydrated, completed } = useOnboarding();
  const { mascot, mascotHydrated, editingMascot, cancelMascotPicker, chooseMascot } = useMascot();
  const ready = mascotHydrated && onboardingHydrated && settingsLoaded;
  const firstMascot = ready && needsFirstMascot(completed, mascot);
  const pickerOpen = firstMascot || (ready && editingMascot && !guideOpen);
  const surfaceBlocked = !ready || guideOpen || pickerOpen;
  const mainLayer = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = mainLayer.current as unknown as HTMLElement | null;
    if (!node) return;
    node.inert = surfaceBlocked;
    return () => { node.inert = false; };
  }, [surfaceBlocked]);

  useEffect(() => {
    if (
      settingsLoaded &&
      subscriptionHydrated &&
      !isPro &&
      isProThemeMode(settings.themeMode)
    ) {
      setThemeMode('bios');
    }
  }, [settingsLoaded, subscriptionHydrated, isPro, settings.themeMode, setThemeMode]);

  const lightBg = lightPalette.bg;
  const darkBg = darkPalette.bg;

  const animatedShellStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      themeProgress.get(),
      [0, 1],
      [lightBg, darkBg]
    ),
  }), [darkBg, lightBg, themeProgress]);

  return (
    <Animated.View style={[styles.root, animatedShellStyle, ultraMotion]}>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <View
        ref={mainLayer}
        style={styles.root}
        aria-hidden={surfaceBlocked || undefined}
        accessibilityElementsHidden={surfaceBlocked}
        importantForAccessibility={surfaceBlocked ? 'no-hide-descendants' : 'auto'}
      >
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      </View>
      {!ready ? <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.bg, zIndex: 100 }]} /> : null}
      {ready && !pickerOpen ? <OnboardingStoryModal /> : null}
      {pickerOpen ? (
        <MascotPicker
          key={firstMascot ? 'first-mascot' : 'change-mascot'}
          language={settings.language}
          choices={MASCOT_OPTIONS}
          initialChoice={firstMascot ? null : mascot ?? 'buti'}
          onConfirm={chooseMascot}
          onCancel={firstMascot ? undefined : cancelMascotPicker}
          renderMascot={(id, size, selected) => <MascotAvatar id={parseMascotId(id) ?? 'buti'} size={size} celebrating={selected} />}
        />
      ) : null}
      <PaywallModal />
      <CrtOverlay />
    </Animated.View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PixelifySans_500Medium,
    PixelifySans_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    IBMPlexMono_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    return () => {
      releaseSoundEffects();
    };
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <AppDataProvider>
              <SubscriptionProvider>
                <OnboardingProvider>
                  <MascotProvider><RootShell /></MascotProvider>
                </OnboardingProvider>
              </SubscriptionProvider>
            </AppDataProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
