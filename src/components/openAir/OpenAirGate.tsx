import React, { useEffect } from 'react';
import { Image, type ImageSourcePropType, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useI18n } from '@/i18n/useI18n';
import { lightLayer, materialFor } from '@/theme/material';
import { useMotionPreference } from '@/theme/motion';
import { announceArrival } from '@/theme/openAir/awake';
import { preloadOpenAir } from '@/theme/openAir/airWeb';
import { bubbleFront, bubbleLook } from '@/theme/openAir/Bubbles';
import { useAppTheme } from '@/theme/ThemeContext';
import { MIN_TOUCH_TARGET, PALETTES, RADIUS } from '@/theme/tokens';
import { isOpenAir, normalizeHomeTheme } from '@/types/todo';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { AirGlyph } from './AirGlyph';
import { Puf } from './Puf';

const VIEW = {
  day: require('../../../assets/open-air/gate-day.webp') as ImageSourcePropType,
  night: require('../../../assets/open-air/gate-night.webp') as ImageSourcePropType,
} as const;
const LOOK = {
  day: { palette: PALETTES['open-air'], material: materialFor(PALETTES['open-air'], 'air') },
  night: { palette: PALETTES['open-air-night'], material: materialFor(PALETTES['open-air-night'], 'air') },
} as const;
/** Kapı, girilecek dünyanın kendi yazısıyla yazılır; ayarların yazısı değişmez. */
const FACE = Platform.OS === 'web' ? { bold: '"Butino Air Bold", system-ui, sans-serif', text: '"Butino Air", system-ui, sans-serif' } : { bold: undefined, text: undefined };
const BUBBLE = 108;

/** Akşam sekizden sabah altıya kadar, koyu temadan çıkan kişiyi gece karşılar. */
function startsAtNight(dark: boolean, hour: number): boolean {
  return dark && (hour >= 20 || hour < 6);
}

function GelButton({ label, look, pressed }: { label: string; look: (typeof LOOK)[keyof typeof LOOK]; pressed: boolean }) {
  return (
    <View style={[styles.gel, look.material.accent, { backgroundColor: look.palette.brand.primary, borderColor: look.palette.brand.primaryBorder }, pressed && styles.sunk]}>
      <Text numberOfLines={1} style={[styles.gelText, { color: look.palette.brand.onPrimary, fontFamily: FACE.bold }]}>{label}</Text>
    </View>
  );
}

/**
 * Açık Hava'nın kapısı: ayarların en üstünde, öbür temalardan ayrı duran küçük bir pencere. Dışarıda o dünya görünür;
 * basınca dünya parmağın altından bir baloncuk gibi büyür. İçerideyken aynı yerden geri dönülür.
 */
export function OpenAirGate({ ready, onEnter }: {
  /** Pencerenin açılış hareketi bitti: dünyanın resimleri artık arkada indirilebilir. */
  ready: boolean;
  onEnter: () => void;
}) {
  const { settings, palette, setThemeMode } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const inside = isOpenAir(settings.themeMode);
  const night = inside ? settings.themeMode === 'open-air-night' : startsAtNight(palette.isDark, new Date().getHours());
  const time = night ? 'night' : 'day';
  const look = LOOK[time];
  const { ink } = look.palette;
  useEffect(() => { if (ready && !inside) preloadOpenAir(night); }, [inside, night, ready]);

  const enter = () => {
    announceArrival();
    setThemeMode(night ? 'open-air-night' : 'open-air');
    onEnter();
  };
  const scene = (
    <>
      <Image source={VIEW[time]} resizeMode="cover" style={styles.view} />
      <View style={[StyleSheet.absoluteFill, lightLayer(night
        ? 'linear-gradient(90deg, rgba(6, 22, 58, 0.62) 0%, rgba(6, 22, 58, 0.3) 52%, rgba(6, 22, 58, 0) 78%)'
        : 'linear-gradient(90deg, rgba(255, 255, 255, 0.46) 0%, rgba(255, 255, 255, 0.24) 50%, rgba(255, 255, 255, 0) 78%)')]} />
    </>
  );
  const bubble = (
    <Animated.View aria-hidden pointerEvents="none" style={[styles.bubble, reducedMotion ? null : FLOAT]}>
      <View style={[StyleSheet.absoluteFill, bubbleLook(BUBBLE)]} />
      <View style={styles.rider}><Puf size={96} look={time} still /></View>
      <View style={[StyleSheet.absoluteFill, bubbleFront(BUBBLE)]} />
      <View style={[styles.small, bubbleLook(17), { left: -13, bottom: 6 }]} />
      <View style={[styles.small, bubbleLook(10), { right: -4, top: 2 }]} />
    </Animated.View>
  );
  const words = (
    <View style={styles.words}>
      <Text style={[styles.title, { color: ink, fontFamily: FACE.bold }]}>{inside ? t('Açık Hava’dasın', 'You’re in Open Air') : t('Açık Hava', 'Open Air')}</Text>
      <Text style={[styles.line, { color: ink, fontFamily: FACE.text }]}>
        {inside ? t('Çıktığın tema bıraktığın gibi duruyor.', 'Your theme is waiting the way you left it.')
          : t('Gökyüzü, su ve çimen. Odaklanınca suya dalarsın.', 'Sky, water and grass. Start a focus and you dive in.')}
      </Text>
    </View>
  );
  const edge = { borderColor: night ? 'rgba(150, 215, 245, 0.5)' : 'rgba(26, 110, 176, 0.5)' };

  if (!inside) {
    return (
      <Pressable testID="open-air-gate" {...OWN_SOUND} accessibilityRole="button"
        accessibilityLabel={t('Açık Hava’ya çık', 'Go out to Open Air')}
        accessibilityHint={t('Bütün uygulama ayrı bir dünyaya geçer. Aynı yerden geri dönersin.', 'The whole app moves to a world of its own. You come back from the same place.')}
        onPress={enter} style={({ pressed }) => [styles.frame, edge, pressed && styles.pressed]}>
        {({ pressed }) => (
          <>
            {scene}
            {bubble}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, PANE]} />
            <View style={styles.content}>
              {words}
              <GelButton label={t('Dışarı çık', 'Go outside')} look={look} pressed={pressed} />
            </View>
          </>
        )}
      </Pressable>
    );
  }
  return (
    <View testID="open-air-gate" role="group" accessibilityLabel={t('Açık Hava', 'Open Air')} style={[styles.frame, edge]}>
      {scene}
      {bubble}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, PANE]} />
      <View style={styles.content}>
        {words}
        <View accessibilityRole="radiogroup" accessibilityLabel={t('Gündüz ya da gece', 'Day or night')} style={[styles.times, look.material.well, edge,
          { backgroundColor: night ? 'rgba(8, 30, 66, 0.55)' : 'rgba(205, 234, 249, 0.72)' }]}>
          {([['open-air', 'sun', t('Gündüz', 'Day')], ['open-air-night', 'moon', t('Gece', 'Night')]] as const).map(([mode, glyph, label]) => {
            const chosen = settings.themeMode === mode;
            return (
              <Pressable key={mode} testID={`open-air-${glyph}`} accessibilityRole="radio" accessibilityState={{ checked: chosen }} aria-checked={chosen}
                {...OWN_SOUND} onPress={() => { if (!chosen) setThemeMode(mode); }}
                style={[styles.time, chosen && [look.material.thumb, { backgroundColor: night ? 'rgba(40, 100, 150, 0.7)' : 'rgba(255, 255, 255, 0.86)' }]]}>
                <AirGlyph name={glyph} size={15} color={ink} />
                <Text style={[styles.timeText, { color: ink, fontFamily: FACE.bold }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable testID="open-air-return" {...OWN_SOUND} accessibilityRole="button" style={styles.back}
          accessibilityLabel={t('İçeri dön: önceki temana geç', 'Go back inside: return to your theme')}
          onPress={() => setThemeMode(normalizeHomeTheme(settings.homeTheme))}>
          {({ pressed }) => <GelButton label={t('İçeri dön', 'Go back inside')} look={look} pressed={pressed} />}
        </Pressable>
      </View>
    </View>
  );
}

/** Baloncuk dört kez yükselip iner ve başladığı yerde durur. */
const FLOAT = {
  animationName: { from: { transform: [{ translateY: 0 }, { rotate: '0deg' }] }, to: { transform: [{ translateY: -9 }, { rotate: '3deg' }] } },
  animationDuration: 2600, animationIterationCount: 8, animationDirection: 'alternate', animationTimingFunction: cubicBezier(0.42, 0, 0.58, 1),
} as const;
/** Pencerenin camı: üstte gökyüzünü yakalayan ışık, kenarda ince bir çizgi. */
const PANE = {
  ...lightLayer('linear-gradient(180deg, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.06) 34%, rgba(255, 255, 255, 0) 35%)'),
  boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.95), inset 0px 0px 0px 1px rgba(255, 255, 255, 0.4)',
  borderRadius: RADIUS.md,
};

const styles = StyleSheet.create({
  frame: { minHeight: 186, borderWidth: 1, borderRadius: RADIUS.md, overflow: 'hidden', boxShadow: '0px 10px 22px -12px rgba(4, 48, 104, 0.6)' },
  pressed: { transform: [{ scale: 0.985 }] },
  view: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  content: { flex: 1, padding: 14, gap: 12, alignItems: 'flex-start', justifyContent: 'space-between' },
  words: { alignSelf: 'stretch', paddingRight: BUBBLE + 12, gap: 3 },
  title: { fontSize: 23, lineHeight: 29, fontWeight: '700' },
  line: { fontSize: 14, lineHeight: 19 },
  back: { minHeight: MIN_TOUCH_TARGET },
  gel: { minHeight: MIN_TOUCH_TARGET, minWidth: 128, paddingHorizontal: 22, borderWidth: 1, borderRadius: MIN_TOUCH_TARGET / 2, alignItems: 'center', justifyContent: 'center' },
  gelText: { fontSize: 15.5, lineHeight: 20, fontWeight: '700' },
  sunk: { transform: [{ scale: 0.965 }], opacity: 0.94 },
  bubble: { position: 'absolute', right: 14, top: 14, width: BUBBLE, height: BUBBLE },
  rider: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingTop: 6 },
  small: { position: 'absolute' },
  times: { flexDirection: 'row', borderWidth: 1, borderRadius: 24, padding: 2 },
  time: { minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 14, fontWeight: '700' },
});
