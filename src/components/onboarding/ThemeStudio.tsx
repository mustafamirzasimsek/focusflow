import { daySky, skyLayer } from '@/theme/openAir/airSky';
import { AIR_BODY } from '@/theme/openAir/airRecipes';
import { hasOwnFinish, isOpenAir, type ThemeMode } from '@/types/todo';
import { AMBIENCE_ALPHA, ambienceLayers, ultraRoom } from '@/theme/ambienceField';
import { lightLayer, materialFor } from '@/theme/material';
import { glassPalette } from '@/theme/surfaceRecipes';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { getThemeDisplay } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useMotionPreference } from '@/theme/motion';
import { FONTS, PALETTES, tracking } from '@/theme/tokens';

type Props = { modes: readonly ThemeMode[]; mode: ThemeMode; glass: boolean; onMode: (mode: ThemeMode) => void; onGlass: (glass: boolean) => void };

const NIGHT_SKY = 'linear-gradient(180deg, #0B2147 0%, #12507A 60%, #1C7C7E 100%)';

export function ThemeStudio({ modes, mode, glass, onMode, onGlass }: Props) {
  const { lang, t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const p = PALETTES[mode];
  const ultra = hasOwnFinish(mode);
  const air = isOpenAir(mode);
  const index = Math.max(0, modes.indexOf(mode));
  const [direction, setDirection] = useState(1);
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);
  const stage = useRef<React.ComponentRef<typeof View>>(null);
  const preview = useRef<React.ComponentRef<typeof View>>(null);
  const step = useCallback((delta: number) => {
    if (modes.length < 2) return;
    setDirection(delta);
    onMode(modes[(index + delta + modes.length) % modes.length]);
  }, [index, modes, onMode]);
  const lastMode = useRef(mode);
  useEffect(() => {
    const changed = lastMode.current !== mode;
    lastMode.current = mode;
    cancelAnimation(x);
    cancelAnimation(opacity);
    if (reducedMotion) { x.set(0); opacity.set(1); return; }
    x.set(changed ? 13 * direction : 0);
    opacity.set(changed ? .66 : .88);
    x.set(withTiming(0, { duration: 190, easing: Easing.out(Easing.cubic) }));
    opacity.set(withTiming(1, { duration: 160 }));
    return () => { cancelAnimation(x); cancelAnimation(opacity); };
  }, [direction, glass, mode, opacity, reducedMotion, x]);
  const motion = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: x.get() }] }));
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.45,
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 36 && Math.abs(g.dx) > Math.abs(g.dy)) step(g.dx < 0 ? 1 : -1);
    },
  }), [step]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = preview.current as unknown as HTMLElement | null;
    if (!node) return;
    let origin: { id: number; x: number; y: number } | undefined;
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      origin = { id: event.pointerId, x: event.clientX, y: event.clientY };
      node.setPointerCapture?.(event.pointerId);
    };
    const clear = () => { origin = undefined; };
    const up = (event: PointerEvent) => {
      if (!origin || origin.id !== event.pointerId) return;
      const dx = event.clientX - origin.x;
      const dy = event.clientY - origin.y;
      clear();
      if (Math.abs(dx) > 36 && Math.abs(dx) > 1.45 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', clear);
    node.addEventListener('lostpointercapture', clear);
    return () => {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', clear);
      node.removeEventListener('lostpointercapture', clear);
    };
  }, [step]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = stage.current as unknown as HTMLElement | null;
    if (!node) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if ((e.target as HTMLElement | null)?.closest('[data-testid=buti-finish-controls]')) return;
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    };
    node.addEventListener('keydown', handle);
    return () => node.removeEventListener('keydown', handle);
  }, [step]);
  const title = getThemeDisplay(mode, lang).label;
  const finish = air ? 'air' : ultra ? 'ultra' : glass ? 'glass' : 'matte';
  const material = materialFor(p, finish);
  const skin = finish === 'matte' ? p : air ? glassPalette(p, AIR_BODY) : glassPalette(p);
  const tone = p.isDark ? 'dark' : 'light';
  const room = finish === 'matte' ? null : air ? lightLayer(p.isDark ? NIGHT_SKY : skyLayer(daySky(9), 100))
    : lightLayer(ultra ? ultraRoom(p.isDark ? 19 : 9, p.isDark) : ambienceLayers(p.ambient, p.isDark, AMBIENCE_ALPHA.glass[tone]));
  const arrow = (delta: -1 | 1) => <Pressable
    accessibilityRole="button"
    accessibilityLabel={delta < 0 ? t('Önceki tema', 'Previous theme') : t('Sonraki tema', 'Next theme')}
    onPress={() => step(delta)}
    disabled={modes.length < 2}
    style={({ pressed }) => [styles.nav, { borderColor: p.borderSubtle, backgroundColor: pressed ? p.primarySoft : p.surface }]}
  >
    <Text style={[styles.chevron, { color: p.ink }]}>{delta < 0 ? '‹' : '›'}</Text>
  </Pressable>;
  return <View ref={stage} testID="buti-theme-studio" style={styles.studio}>
    <View
      ref={preview}
      testID="buti-theme-preview"
      {...(Platform.OS === 'web' ? {} : pan.panHandlers)}
      style={[styles.mask, { backgroundColor: p.bg, borderColor: p.borderSubtle }, room, Platform.OS === 'web' && ({ touchAction: 'pan-y pinch-zoom' } as object)]}
    >
      <Animated.View style={[styles.specimen, motion]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <View style={styles.instanceTop}>
          <Text style={[styles.wordmark, { color: p.ink }]}>BUTINO</Text>
          <Text style={[styles.stamp, { color: p.inkMuted }]}>{t('ÖNİZLEME', 'PREVIEW')}</Text>
        </View>
        <View style={[styles.task, material.card, { backgroundColor: skin.surface, borderColor: skin.borderSubtle }]}>
          <View style={[styles.check, { borderColor: p.primary }]}><View style={{ width: 5, height: 5, borderRadius: 2, backgroundColor: p.primary }} /></View>
          <Text style={[styles.taskTitle, { color: p.ink }]} numberOfLines={1}>{t('Kendine bir odak anı ayır', 'Make a little time to focus')}</Text>
          <Text style={[styles.time, { color: p.inkMuted }]}>25:00</Text>
        </View>
        <View style={[styles.dock, material.well, { backgroundColor: skin.bgSecondary, borderColor: skin.borderSubtle }]}>
          {[t('Liste', 'List'), t('Odak', 'Focus'), t('Tarihler', 'Dates'), t('Profil', 'Profile')].map((label, i) =>
            <View key={label} style={[styles.tab, i === 1 && [material.thumb, { backgroundColor: p.surfaceElevated }]]}><Text numberOfLines={1} style={[styles.tabText, { color: p.ink }]}>{label}</Text></View>)}
        </View>
      </Animated.View>
    </View>
    <View style={styles.controls}>
      {arrow(-1)}
      <View style={styles.title} accessibilityLiveRegion="polite" aria-live="polite">
        <Text style={[styles.themeName, { color: p.ink }]}>{title}</Text>
        <Text style={[styles.counter, { color: p.inkMuted }]}>{index + 1} / {modes.length}</Text>
      </View>
      {arrow(1)}
    </View>
    {!ultra && <View testID="buti-finish-controls" accessibilityRole="group" accessibilityLabel={t('Yüzey görünümü', 'Surface finish')}
      style={[styles.finishes, { backgroundColor: p.surfaceSecondary, borderColor: p.borderSubtle }]}>
      {[false, true].map(value => <Pressable key={String(value)} accessibilityRole="button" aria-pressed={glass === value}
        accessibilityState={{ selected: glass === value }}
        accessibilityLabel={value ? t('Cam', 'Glass') : t('Mat', 'Matte')}
        onPress={() => onGlass(value)}
        style={({ pressed }) => [styles.choice, {
          borderColor: glass === value ? p.primary : 'transparent',
          backgroundColor: glass === value ? p.surfaceElevated : pressed ? p.primarySoft : 'transparent',
        }]}>
        <Text style={[styles.choiceLabel, { color: p.ink }]}>{glass === value ? '✓  ' : ''}{value ? t('Cam', 'Glass') : t('Mat', 'Matte')}</Text>
      </Pressable>)}
    </View>}
    <Text style={[styles.materialHint, { color: p.inkMuted }]}>
      {air ? t('Islak cam, gökyüzü ve su. Geri dönüş kapısı ayarlarda.', 'Wet glass, sky and water. The way back is in Settings.') : ultra ? (p.isDark
        ? t('Kesme kristal. Işığı günün saatine göre değişir.', 'Cut crystal. Its light follows the time of day.')
        : t('Gün ışığında kristal. Işığı saate göre değişir.', 'Crystal in daylight. Its light follows the hour.')) : glass ? t('Renkli cam, arkasında yumuşak ışık.', 'Tinted glass over a soft light.')
        : t('Kalıplanmış gövde, basılan tuşlar.', 'A moulded body with keys you press.')}
    </Text>
  </View>;
}
const styles = StyleSheet.create({
  studio: { gap: 7 },
  mask: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  specimen: { position: 'relative', minHeight: 122, paddingHorizontal: 11, paddingVertical: 9, gap: 7, overflow: 'hidden' },
  instanceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  wordmark: { fontSize: 15, fontFamily: FONTS.displayBold, letterSpacing: tracking(1.2) },
  stamp: { fontSize: 9, fontFamily: FONTS.monoSemiBold, letterSpacing: .8 },
  task: { position: 'relative', flexDirection: 'row', alignItems: 'center', minHeight: 38, justifyContent: 'space-between', gap: 7, paddingHorizontal: 8, borderWidth: 1, borderRadius: 9, overflow: 'hidden' },
  check: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  taskTitle: { flex: 1, fontSize: 11, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
  time: { fontSize: 10, fontFamily: FONTS.monoSemiBold },
  dock: { flexDirection: 'row', gap: 3, borderWidth: 1, borderRadius: 10, alignSelf: 'center', padding: 2, width: '96%' },
  tab: { flex: 1, minWidth: 0, borderRadius: 7, paddingHorizontal: 2, alignItems: 'center', paddingVertical: 4 },
  tabText: { fontSize: 9, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nav: { width: 44, height: 44, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 25, lineHeight: 29 },
  title: { flex: 1, gap: 2, alignItems: 'center' },
  themeName: { textAlign: 'center', fontSize: 14, fontFamily: FONTS.uiBold, fontWeight: '700' },
  counter: { fontSize: 12, fontFamily: FONTS.monoSemiBold },
  finishes: { flexDirection: 'row', borderRadius: 13, borderWidth: 1, padding: 3, gap: 4 },
  choice: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  choiceLabel: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 13 },
  materialHint: { fontFamily: FONTS.ui, fontSize: 12, textAlign: 'center', marginBottom: 6 },
});
