import { hasOwnFinish, isOpenAir, isUltraTheme } from '@/types/todo';
import { bindUltraLiquid } from '@/theme/ultraRuntime';
import { ULTRA_LIQUID_CSS } from '@/theme/ultraWeb';
import { airWebCss } from '@/theme/openAir/airWeb';
import { finishOf } from '@/theme/material';
import { bindGlassMotionBudget } from '@/theme/glassMotionBudget';
import { bindPrismLenses } from '@/theme/prismLens';
import { bindLiquidPointer, LIQUID_WEB_CSS } from '@/theme/liquidWeb';
// Her yüz kendi alt yolundan gelir: paketin kökü, kullanılmayan 13 yazı tipini de çıktıya ekler.
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { IBMPlexMono_700Bold } from '@expo-google-fonts/ibm-plex-mono/700Bold';
import { PixelifySans_700Bold } from '@expo-google-fonts/pixelify-sans/700Bold';
import { FontDisplay, useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import { MascotPicker } from '@/components/onboarding/MascotPicker';
import { MASCOT_OPTIONS, needsFirstMascot, parseMascotId } from '@/components/onboarding/mascotChoices';
import { MascotProvider, useMascot } from '@/context/MascotContext';
import { CrtOverlay } from '@/components/ui/CrtOverlay';
import { OnboardingPart, PaywallPart, preloadOnboarding, useOnboardingReady } from '@/components/ui/LaterParts';
import { AppDataProvider } from '@/context/AppDataContext';
import { AuthProvider } from '@/context/AuthContext';
import { OnboardingProvider, useOnboarding } from '@/context/OnboardingContext';
import { SubscriptionProvider, useSubscription } from '@/context/SubscriptionContext';
import { PALETTES } from '@/theme/tokens';
import { SCROLL_EDGE_CSS } from '@/theme/scrollEdge';
import { SURFACE_CSS } from '@/theme/surfaceRecipes';
import { ThemeProvider, useAppTheme } from '@/theme/ThemeContext';
import { THEME_STAGE_CSS } from '@/theme/themeStage';
import { ThemeCurtain } from '@/components/ui/ThemeCurtain';
import { isProThemeMode, type ThemeMode } from '@/types/todo';
import { dismissLaunchShell } from '@/utils/launchShell';
import { releaseSoundEffects, setSoundSet, warmSoundEffects } from '@/utils/soundEffects';

void SplashScreen.preventAutoHideAsync().catch(() => {});

/** Web'de `swap`: süre dolup ekran açılırsa yazı görünmez kalmaz, yedeğiyle okunur. */
const face = (source: string | number) => (Platform.OS === 'web' ? { uri: source, display: FontDisplay.SWAP } : source);
/** Telefon genişliğindeki Liste ekranında görünen yüzler. */
const FIRST_FACES = {
  PixelifySans_700Bold: face(PixelifySans_700Bold),
  IBMPlexMono_600SemiBold: face(IBMPlexMono_600SemiBold),
};
const OTHER_FACES = {
  IBMPlexMono_400Regular: face(IBMPlexMono_400Regular),
  IBMPlexMono_500Medium: face(IBMPlexMono_500Medium),
  IBMPlexMono_700Bold: face(IBMPlexMono_700Bold),
};
/** Web'de uygulama hazır olduktan sonra yazı tipleri için en fazla bu kadar beklenir. */
const FONT_GRACE_MS = 300;
const FontsReadyContext = createContext(false);

/** Telefonda açılan Liste ilk iki yüzle tamdır. Başka sekmede ve geniş menüde kalan yüzler de görünür. */
const opensOnPhoneList = () => Platform.OS === 'web' && window.innerWidth < 515
  && !/\/(?:pomodoro|countdown|profile)\/?$/.test(window.location.pathname);

/** Ekran, kayıtlar okununca ve görünecek yazı tipleri inince açılır; bir kez açılınca geri kapanmaz. */
function useOpening(recordsRead: boolean) {
  const fontsReady = useContext(FontsReadyContext);
  const [graceOver, setGraceOver] = useState(false);
  const waiting = recordsRead && !fontsReady && !graceOver;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setGraceOver(true), FONT_GRACE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  return recordsRead && !waiting;
}

function useWebAccessibility(language: 'tr' | 'en', mode: ThemeMode, liquid: boolean) {
  // Tarayıcı değişkenleri düz renk ister; cam görünümün saydam paleti burada kullanılmaz.
  const palette = PALETTES[mode];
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
      /* Koddan odaklanan, klavyeyle gezilmeyen katmanlar bütün ekranı çerçevelemez. */
      #root [tabindex="-1"]:focus-visible { outline: none !important; }
      #root [data-testid="mascot-picker"]:focus-visible { outline: none !important; }
      /* Çerçeve klavyeyle gezene görünür. Bir pencere kapanınca odak tuşuna döner; parmakla kullanan orada kutu görmez. */
      @media (forced-colors: none) {
        html:not([data-keys]) :is(#root, body) :focus-visible:not(input, textarea) { outline: none !important; }
      }
      /* These fields sit in a frame that turns the accent colour on focus. */
      :is(#root, body) input[data-framed-field]:focus-visible { outline: none !important; }
      @media (forced-colors: active) {
        #root :focus-visible { outline: 2px solid Highlight !important; }
      }
    `;
    style.textContent += ULTRA_LIQUID_CSS + THEME_STAGE_CSS + SURFACE_CSS + SCROLL_EDGE_CSS + airWebCss();
    document.head.appendChild(style);
    const root = document.documentElement;
    const keys = (event: KeyboardEvent) => { if (event.key === 'Tab' || event.key.startsWith('Arrow')) root.dataset.keys = ''; };
    const pointer = () => { delete root.dataset.keys; };
    window.addEventListener('keydown', keys, true);
    window.addEventListener('pointerdown', pointer, true);
    return () => {
      style.remove();
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('pointerdown', pointer, true);
    };
  }, []);

  // Sayfanın kendi zemini de temadadır: tarayıcı çubukları ve kenar boşlukları beyaz kalmaz.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const root = document.documentElement;
    const values = {
      '--butino-keyboard-focus': palette.ink,
      '--butino-shade': palette.shade.replace(/,/g, ''),
      '--stage-line': palette.isDark ? palette.brand.primaryMuted : palette.brand.primary,
      '--stage-glow': `${palette.brand.primary}${palette.isDark ? '66' : '3d'}`,
    };
    Object.entries(values).forEach(([key, value]) => root.style.setProperty(key, value));
    root.dataset.butinoFinish = finishOf(palette.mode, liquid);
    root.style.backgroundColor = palette.bg;
    root.style.colorScheme = palette.isDark ? 'dark' : 'light';
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.append(meta);
    }
    meta.content = palette.bg;
    return () => { Object.keys(values).forEach((key) => root.style.removeProperty(key)); };
  }, [liquid, palette]);

  useLayoutEffect(() => {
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

  useLayoutEffect(() => {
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


function useUltraTheme(mode: ThemeMode, loaded: boolean, sound: boolean) {
  const active = isUltraTheme(mode);
  const variant = mode === 'ultra-liquid-light' ? 'light' : 'dark';
  useEffect(() => {
    setSoundSet(hasOwnFinish(mode) && loaded ? 'crystal' : 'console');
    if (loaded) warmSoundEffects(sound);
  }, [loaded, mode, sound]);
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
}

/** Açık Hava'nın kökteki işareti; açılan pencereler de ana ekranın dışında durduğu için onu buradan okur. */
function useOpenAirRoot(mode: ThemeMode, loaded: boolean) {
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !loaded || !isOpenAir(mode)) return;
    const root = document.documentElement;
    root.dataset.theme = 'open-air';
    root.dataset.air = mode === 'open-air' ? 'day' : 'night';
    return () => {
      if (root.dataset.theme === 'open-air') delete root.dataset.theme;
      delete root.dataset.air;
    };
  }, [loaded, mode]);
}

function RootShell() {
  const { palette, settings, settingsLoaded, reducedMotion, setThemeMode } = useAppTheme();
  useUltraTheme(settings.themeMode, settingsLoaded, settings.soundEnabled);
  useOpenAirRoot(settings.themeMode, settingsLoaded);
  useWebAccessibility(settings.language, palette.mode, settings.liquidGlass);
  const { isHydrated: subscriptionHydrated, isPro } = useSubscription();

  const { isVisible: guideOpen, isPreviewMode: guideAsked, isHydrated: onboardingHydrated, completed } = useOnboarding();
  const guideReady = useOnboardingReady();
  const { mascot, mascotHydrated, editingMascot, cancelMascotPicker, chooseMascot } = useMascot();
  const ready = useOpening(mascotHydrated && onboardingHydrated && settingsLoaded);
  // Örtünün kalktığı karede, boyanmadan önce: iki görüntünün arasında boş kare kalmaz.
  useLayoutEffect(() => {
    if (ready) dismissLaunchShell(reducedMotion);
  }, [ready, reducedMotion]);
  const firstMascot = ready && needsFirstMascot(completed, mascot);
  const pickerOpen = firstMascot || (ready && editingMascot && !guideOpen);
  // Kişinin açtığı tanıtım inene kadar uygulama kullanılır. Yeni kişide ise ilk sayfa gelene kadar yalnız zemin
  // durur: boş liste görünüp sonra altından kaymaz.
  const covered = !ready || (guideOpen && !guideReady && !guideAsked);
  const surfaceBlocked = covered || pickerOpen || (guideOpen && guideReady);
  // İlk ziyarette yazı tiplerini ve maskot seçimini beklemeden inmeye başlar.
  useEffect(() => {
    if (guideOpen) preloadOnboarding();
  }, [guideOpen]);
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

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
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
      {covered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.bg, zIndex: 100 }]} /> : null}
      {ready && !pickerOpen ? <OnboardingPart /> : null}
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
      <PaywallPart />
      <CrtOverlay />
      <ThemeCurtain />
    </View>
  );
}

function AppTree() {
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
// Tek örnek: yazı tipleri indikçe yalnızca onları bekleyen parça yeniden çizilir, bütün ağaç değil.
const appTree = <AppTree />;

export default function RootLayout() {
  const [firstLoaded, firstError] = useFonts(FIRST_FACES);
  const [othersLoaded, othersError] = useFonts(OTHER_FACES);
  const [phoneList] = useState(opensOnPhoneList);
  const firstReady = firstLoaded || Boolean(firstError);
  const allReady = firstReady && (othersLoaded || Boolean(othersError));

  useEffect(() => {
    if (allReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [allReady]);

  useEffect(() => {
    return () => {
      releaseSoundEffects();
    };
  }, []);

  // Telefonda açılış görseli bütün yazı tipleri hazır olana kadar kalır. Web'de sağlayıcılar ve ekranlar
  // hemen kurulur; kayıtlar okunurken yazı tipleri iner.
  if (Platform.OS !== 'web' && !allReady) {
    return null;
  }

  return (
    <FontsReadyContext.Provider value={phoneList ? firstReady : allReady}>{appTree}</FontsReadyContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
