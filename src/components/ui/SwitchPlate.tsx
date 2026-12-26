import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useI18n } from '@/i18n/useI18n';
import { lightLayer } from '@/theme/material';
import { MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, RADIUS, tracking } from '@/theme/tokens';
import { isOpenAir } from '@/types/todo';

const TRACK = 44;
const THUMB = 18;
const INSET = 3;

/**
 * Ayar satırlarının açma kapama düğmesi. Yalnızca görünümdür: dokunma ve erişilebilirlik satırındır.
 * Durum hem yazıyla hem yerle söylenir, renge bağlı kalmaz.
 */
export function SwitchPlate({ on }: { on: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const air = isOpenAir(palette.mode);
  const position = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    position.set(reducedMotion ? Number(on)
      : withSpring(Number(on), { ...MOTION_SPRINGS.snappy, reduceMotion: ReduceMotion.Never }));
  }, [on, position, reducedMotion]);

  const lit = air ? '#3C9A1C' : palette.success;
  const thumbRest = air ? '#FFFFFF' : palette.inkMuted;
  const thumbOn = air ? '#FFFFFF' : palette.surfaceElevated;
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(position.get(), [0, 1], [palette.surfaceSecondary, lit]),
    borderColor: interpolateColor(position.get(), [0, 1], [palette.inkSubtle, lit]),
  }), [lit, palette.inkSubtle, palette.surfaceSecondary]);
  const thumb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(position.get(), [0, 1], [thumbRest, thumbOn]),
    transform: [{ translateX: position.get() * (TRACK - THUMB - INSET * 2 - 2) }],
  }), [thumbOn, thumbRest]);

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.plate}>
      <Text style={[styles.label, { color: on ? palette.text.success : palette.inkMuted, fontFamily: FONTS.monoSemiBold }]}>
        {on ? t('AÇIK', 'ON') : t('KAPALI', 'OFF')}
      </Text>
      <Animated.View style={[styles.track, air && AIR_TRACK, track]}>
        <Animated.View style={[styles.thumb, air && AIR_THUMB, thumb]} />
      </Animated.View>
    </View>
  );
}

/** Açık Hava: suyla dolan kanal ve üstünde yüzen cam bilye. */
const AIR_TRACK = {
  borderRadius: 14,
  ...lightLayer('linear-gradient(180deg, rgba(4, 50, 100, 0.26) 0%, rgba(4, 50, 100, 0) 52%), radial-gradient(ellipse 70% 60% at 50% 108%, rgba(226, 255, 160, 0.7) 0%, rgba(226, 255, 160, 0) 100%)'),
};
const AIR_THUMB = {
  borderRadius: THUMB / 2,
  ...lightLayer('radial-gradient(ellipse 64% 42% at 48% 22%, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%), linear-gradient(180deg, #F4FBFF 0%, #BFDFF2 100%)'),
  boxShadow: '0px 0px 0px 1px rgba(8, 70, 124, 0.5), 0px 2px 4px rgba(4, 50, 100, 0.45)',
};

const styles = StyleSheet.create({
  plate: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  label: { minWidth: 48, textAlign: 'right', fontSize: 12, letterSpacing: tracking(0.4) },
  track: { width: TRACK, borderWidth: 1, borderRadius: airRadius('key'), padding: INSET },
  thumb: { width: THUMB, height: THUMB, borderRadius: 2 },
});
