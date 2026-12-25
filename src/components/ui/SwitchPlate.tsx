import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, RADIUS } from '@/theme/tokens';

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
  const position = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    position.set(reducedMotion ? Number(on)
      : withSpring(Number(on), { ...MOTION_SPRINGS.snappy, reduceMotion: ReduceMotion.Never }));
  }, [on, position, reducedMotion]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(position.get(), [0, 1], [palette.surfaceSecondary, palette.success]),
    borderColor: interpolateColor(position.get(), [0, 1], [palette.inkSubtle, palette.success]),
  }), [palette.inkSubtle, palette.success, palette.surfaceSecondary]);
  const thumb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(position.get(), [0, 1], [palette.inkMuted, palette.surfaceElevated]),
    transform: [{ translateX: position.get() * (TRACK - THUMB - INSET * 2 - 2) }],
  }), [palette.inkMuted, palette.surfaceElevated]);

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.plate}>
      <Text style={[styles.label, { color: on ? palette.text.success : palette.inkMuted, fontFamily: FONTS.monoSemiBold }]}>
        {on ? t('AÇIK', 'ON') : t('KAPALI', 'OFF')}
      </Text>
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.thumb, thumb]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  label: { minWidth: 48, textAlign: 'right', fontSize: 11, letterSpacing: 0.5 },
  track: { width: TRACK, borderWidth: 1, borderRadius: RADIUS.sm, padding: INSET },
  thumb: { width: THUMB, height: THUMB, borderRadius: 2 },
});
