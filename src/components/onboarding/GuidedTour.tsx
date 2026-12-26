import { usePathname, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, PALETTES } from '@/theme/tokens';
import { hasOwnFinish, isProThemeMode, THEME_MODES } from '@/types/todo';
import { MotionReveal } from '../ui/MotionReveal';
import { MascotAvatar } from './MascotAvatar';
import { useMascotName } from '@/context/MascotContext';
import { readFlightRect } from '@/components/nav/FocusTaskFlight';
import { getTourAnchor } from './tourAnchor';
import { ThemeStudio } from './ThemeStudio';
import { getGuidedTourSteps, getTourSpotlight, stableTourSpot, TOUR_PATHS, TOUR_ROUTES, type TourAnchorId, type TourSpot } from './guidedTour';

export function GuidedTour({ initialStage = -2 }: { initialStage?: -1 | -2 }) {
  const { palette: activePalette, settings, settingsLoaded, setThemeMode, toggleThemeMode } = useAppTheme();
  const { lang, t } = useI18n();
  const mascotName = useMascotName();
  const { isPro } = useSubscription();
  const { isReplay, completeOnboarding, skipOnboarding } = useOnboarding();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const router = useRouter();
  const pathname = usePathname();
  const [origin] = useState(pathname);
  const [stage, setStage] = useState<number>(initialStage);
  const [chosen, setChosen] = useState<typeof settings.themeMode | null>(null);
  const [finishDraft, setFinishDraft] = useState<boolean | null>(null);
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  const ending = useRef(false);
  const steps = useMemo(() => getGuidedTourSteps(lang), [lang]);
  const step = steps[stage];
  const [spot, setSpot] = useState<TourSpot | null>(null);
  const [overlaySize, setOverlaySize] = useState({ width, height });
  const target = step?.target;
  const fallback = step?.fallback;
  const stepPath = step?.path;
  const spotRect = spot?.stage === stage && stepPath === pathname ? spot.rect : null;
  const topPanel = !!spotRect && (spotRect.y + spotRect.height / 2 > overlaySize.height * 0.53);
  useEffect(() => {
    if (!target || !fallback || pathname !== stepPath) return;
    let gone = false;
    const measure = () => {
      if (!root.current) return;
      readFlightRect(root.current, (rootRect) => {
        if (gone || !rootRect) return;
        const inspect = (id: TourAnchorId, tryFallback: boolean) => {
          readFlightRect(getTourAnchor(id) ?? null, (item) => {
            if (gone) return;
            const rect = item ? getTourSpotlight({
              x: item.x - rootRect.x, y: item.y - rootRect.y, width: item.w, height: item.h,
            }, overlaySize.width, overlaySize.height) : null;
            if (rect) setSpot((prev) => stableTourSpot(prev, { stage, id, rect }));
            else if (tryFallback && id !== fallback) inspect(fallback, false);
          });
        };
        inspect(target, true);
      });
    };
    // Wait for the pager to settle, then retry once after entry animations.
    const a = setTimeout(measure, 260);
    const b = setTimeout(measure, 510);
    return () => { gone = true; clearTimeout(a); clearTimeout(b); };
  }, [fallback, overlaySize.height, overlaySize.width, pathname, settings.themeMode, settings.liquidGlass, stage, stepPath, target]);
  const welcome = stage === -2;
  const theme = stage === -1;
  const short = height < 560;
  const small = height < 730;
  const themeOptions = THEME_MODES.filter((mode) => isPro || !isProThemeMode(mode));
  const requestedTheme = chosen ?? settings.themeMode;
  const checked = themeOptions.includes(requestedTheme) ? requestedTheme : themeOptions[0];
  const glass = finishDraft ?? settings.liquidGlass;
  const palette = theme ? PALETTES[checked] : activePalette;
  const returningIndex = TOUR_PATHS.findIndex((path) => path === origin);
  const finish = useCallback((completed: boolean) => {
    if (ending.current) return;
    ending.current = true;
    if (stage >= 0) router.replace(TOUR_ROUTES[isReplay && returningIndex >= 0 ? returningIndex : 0]);
    if (completed) completeOnboarding();
    else skipOnboarding();
  }, [completeOnboarding, isReplay, returningIndex, router, skipOnboarding, stage]);

  const go = (next: number) => {
    const nextStep = steps[next];
    if (nextStep && pathname !== nextStep.path) router.replace(nextStep.route);
    setStage(next);
  };

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { finish(false); return true; });
    return () => sub.remove();
  }, [finish]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = heading.current as unknown as HTMLElement | null;
    if (!node) return;
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
  }, [stage]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    return () => {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true }));
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); finish(false); return; }
      if (event.key !== 'Tab') return;
      const node = root.current as unknown as HTMLElement | null;
      const items = Array.from(node?.querySelectorAll<HTMLElement>('button, [role="button"], [role="radio"]') ?? [])
        .filter((el) => el.tabIndex >= 0 && el.getClientRects().length && el.getAttribute('aria-disabled') !== 'true');
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey ? document.activeElement === first || document.activeElement === (heading.current as unknown as HTMLElement | null) : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener('keydown', handle, true);
    return () => document.removeEventListener('keydown', handle, true);
  }, [finish]);

  const next = () => {
    if (welcome) { go(-1); return; }
    if (theme && settingsLoaded && (checked !== settings.themeMode || glass !== settings.liquidGlass)) {
      setThemeMode(checked, hasOwnFinish(checked) ? undefined : glass);
    }
    if (stage === steps.length - 1) finish(true);
    else go(stage + 1);
  };
  const primary = welcome ? t('Evet, tanıtımı başlat', 'Yes, show me around')
    : theme ? t('Bu temayla devam et', 'Continue with this theme')
    : stage === steps.length - 1 ? t('Başlayalım', 'Let’s get started')
    : t('Sonraki', 'Next');
  const bottom = Math.max(insets.bottom, 8) + (settings.liquidGlass || hasOwnFinish(settings.themeMode) ? 64 : 58);
  const shade = palette.isDark ? '#03050B92' : '#1D20336E';

  return (
    <View
      ref={root}
      testID="buti-guided-tour"
      collapsable={false}
      onLayout={event => { const { width: w, height: h } = event.nativeEvent.layout; setOverlaySize(prev => prev.width === w && prev.height === h ? prev : { width: w, height: h }); }}
      aria-modal
      accessibilityViewIsModal
      role="dialog"
      aria-label={t(`${mascotName} ile tanıtım`, `Tour with ${mascotName}`)}
      style={[
        StyleSheet.absoluteFill, styles.overlay,
        { backgroundColor: step
          ? (spotRect ? 'transparent' : shade)
          : (palette.isDark ? '#05070BB8' : '#28241C80') },
      ]}
    >
      {spotRect && <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
        {[
          { left: 0, top: 0, right: 0, height: spotRect.y },
          { left: 0, top: spotRect.y, width: spotRect.x, height: spotRect.height },
          { left: spotRect.x + spotRect.width, right: 0, top: spotRect.y, height: spotRect.height },
          { left: 0, right: 0, top: spotRect.y + spotRect.height, bottom: 0 },
        ].map((bounds, i) => <View key={i} style={[styles.cover, bounds, { backgroundColor: shade }]} />)}
        <View testID={`tour-spotlight-${spot?.id}`} style={[styles.highlight, { left: spotRect.x, top: spotRect.y, width: spotRect.width, height: spotRect.height, borderColor: palette.primary, shadowColor: palette.ink }]} />
        <View style={[styles.pin, { left: Math.max(6, Math.min(overlaySize.width - 34, spotRect.x + spotRect.width / 2 - 14)), top: topPanel ? Math.max(5, spotRect.y - 29) : Math.min(overlaySize.height - 29, spotRect.y + spotRect.height + 3), backgroundColor: palette.primary }]}>
          <Text style={{ color: palette.primaryText, fontSize: 17, fontFamily: FONTS.uiBold, fontWeight: '700' }}>{topPanel ? '↓' : '↑'}</Text>
        </View>
      </View>}
      <View style={[styles.body, { paddingTop: Math.max(insets.top, 8) + 8, paddingBottom: step && !topPanel ? bottom + 8 : Math.max(insets.bottom, 10) + 10 }, step && (topPanel ? styles.withStepTop : styles.withStepBottom)]}>
        <View style={[
          styles.panel,
          step && styles.coachPanel,
          { backgroundColor: palette.surfaceElevated, borderColor: theme && glass ? palette.bevelLight : palette.borderSubtle, shadowColor: palette.isDark ? '#000' : '#221D14' },
        ]}>
          <ScrollView bounces={false} contentContainerStyle={[styles.panelInner, step && styles.coachInner, short && styles.tight]} keyboardShouldPersistTaps="handled">
            <MotionReveal key={stage} travel={7}>
              <View style={styles.top}>
                <View style={styles.topIdentity}>
                  {step && <View style={[styles.avatar, { backgroundColor: palette.primarySoft }]} aria-hidden>
                    <MascotAvatar scene={(['tasks', 'focus', 'dates', 'progress'] as const)[step.pane]} size={31} />
                  </View>}
                  <Text style={[styles.label, { color: palette.inkMuted }]}>{step ? `${stage + 1} / ${steps.length} · ${step.tab}` : `BUTINO / ${mascotName.toUpperCase()}`}</Text>
                </View>
              </View>
              {welcome && <View style={[styles.mascot, { backgroundColor: palette.primarySoft }]}>
                <MascotAvatar scene="welcome" size={short ? 48 : small ? 62 : 76} />
              </View>}
              <Text ref={heading} accessibilityRole="header" style={[styles.title, short && styles.smallTitle, step && styles.stepTitle, { color: palette.ink }]}>
                {step?.title ?? (welcome ? t(`Merhaba, ben ${mascotName}!`, `Hi, I’m ${mascotName}!`) : t('Butino’yu kendine göre ayarla.', 'Make Butino yours.'))}
              </Text>
              <Text style={[styles.description, { color: palette.inkMuted }]}>
                {step?.body ?? (welcome
                  ? t('İstersen Butino’yu birlikte gezelim. Önce temanı seçer, sonra dört ekranda neler yapabileceğine bakarız.', 'Want me to show you around Butino? We’ll pick a theme, then see what you can do on each of the four screens.')
                  : t('Temaları oklarla veya kaydırarak gez. Mat ve Cam seçeneklerini önizle.', 'Browse themes with the arrows or by swiping. Preview matte and glass finishes.'))}
              </Text>
              {theme && <ThemeStudio modes={themeOptions} mode={checked} glass={glass} onMode={setChosen} onGlass={setFinishDraft} />}
            </MotionReveal>
            {step?.target === 'theme' && <Pressable testID="tour-try-theme" accessibilityRole="button" onPress={toggleThemeMode}
              style={[styles.tryTheme, { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle }]}>
              <Text style={[styles.link, { color: palette.ink }]}>{palette.isDark ? t('Açık görünüme geç', 'Try light colors') : t('Gece görünümünü dene', 'Try night colors')}</Text>
            </Pressable>}
            <Pressable testID="tour-next" accessibilityRole="button" disabled={theme && !settingsLoaded}
              onPress={next} style={({ pressed }) => [styles.primary, { backgroundColor: palette.primary, opacity: pressed ? 0.82 : 1 }]}>
              <Text style={[styles.primaryText, { color: palette.primaryText }]}>{primary}</Text>
              <Text accessible={false} style={[styles.primaryText, { color: palette.primaryText }]}>›</Text>
            </Pressable>
            <View style={styles.footer}>
              {!welcome && <Pressable accessibilityRole="button" onPress={() => go(stage - 1)} style={styles.touch}>
                <Text style={[styles.link, { color: palette.ink }]}>{t('Geri', 'Back')}</Text>
              </Pressable>}
              <Pressable accessibilityRole="button" onPress={() => finish(false)} style={styles.touch}>
                <Text style={[styles.link, { color: palette.inkMuted }]}>{t('Tanıtımı geç', 'Skip tour')}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { zIndex: 110, elevation: 110 },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14 },
  withStepTop: { justifyContent: 'flex-start' },
  withStepBottom: { justifyContent: 'flex-end' },
  cover: { position: 'absolute' },
  highlight: { position: 'absolute', borderWidth: 2, borderRadius: 12, shadowOpacity: 0.38, shadowRadius: 8, shadowOffset: { height: 1, width: 0 } },
  pin: { position: 'absolute', width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tryTheme: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: 12, justifyContent: 'center' },
  panel: { width: '100%', maxWidth: 474, flexShrink: 1, borderRadius: 26, borderWidth: 1, overflow: 'hidden', shadowOpacity: 0.21, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  coachPanel: { maxWidth: 415, borderRadius: 20 },
  coachInner: { padding: 13, paddingBottom: 3 },
  panelInner: { padding: 18, paddingBottom: 7 },
  tight: { paddingTop: 10, paddingBottom: 2 },
  top: { minHeight: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topIdentity: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 7 },
  avatar: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, width: 35, height: 35, marginBottom: 2 },
  label: { fontSize: 11, fontFamily: FONTS.monoSemiBold, letterSpacing: 1.15, flexShrink: 1 },
  mascot: { borderRadius: 38, alignSelf: 'flex-start', padding: 5, marginBottom: 8 },
  title: { fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 29, marginBottom: 6 },
  smallTitle: { fontSize: 23 },
  stepTitle: { fontSize: 22 },
  description: { fontFamily: FONTS.ui, fontSize: 15, marginBottom: 10 },
  primary: { marginTop: 6, minHeight: 47, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 12, alignItems: 'center' },
  primaryText: { fontSize: 15, fontFamily: FONTS.uiBold, fontWeight: '700', flexShrink: 1 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  touch: { minHeight: 44, minWidth: 44, paddingHorizontal: 7, justifyContent: 'center' },
  link: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 13 },
});
