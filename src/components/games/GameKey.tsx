import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { TileMergeIcon } from '@/components/icons/RetroIcons';
import { BevelButton } from '@/components/ui/BevelBox';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { MIN_TOUCH_TARGET } from '@/theme/tokens';

/**
 * Üst çubuktaki 2048 tuşu. Odak işlerken yerinde kalır ama söner: basınca oyun açılmaz, `onPress` nedenini söyler.
 */
export function GameKey({ locked, onPress }: { locked: boolean; onPress: () => void }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const frame = useRef<React.ComponentRef<typeof Animated.View>>(null);
  const resting = useSharedValue(locked ? 1 : 0);
  useEffect(() => {
    const next = locked ? 1 : 0;
    resting.set(reducedMotion ? next : withTiming(next, {
      duration: locked ? MOTION_DURATIONS.quiet : MOTION_DURATIONS.reveal, easing: MOTION_CURVES.move,
    }));
  }, [locked, reducedMotion, resting]);
  const dim = useAnimatedStyle(() => ({ opacity: 1 - 0.6 * resting.get() }));
  const lit = useAnimatedStyle(() => ({ opacity: 1 - resting.get() }));
  const unlit = useAnimatedStyle(() => ({ opacity: resting.get() }));

  // Web'de `disabled` dokunuşu da keser. Tuş cevap verebilsin diye yalnız ekran okuyucunun duyduğu işaret konur.
  useEffect(() => {
    const node: unknown = frame.current;
    if (Platform.OS !== 'web' || !(node instanceof HTMLElement)) return;
    const key = node.querySelector('button, [role="button"]');
    if (locked) key?.setAttribute('aria-disabled', 'true');
    else key?.removeAttribute('aria-disabled');
  }, [locked]);

  return (
    <Animated.View ref={frame} style={dim}>
      <BevelButton
        accessibilityRole="button"
        tourAnchor="2048"
        ownSound={locked}
        accessibilityLabel={locked ? t('2048 mola oyunu, molada açılır', '2048 break game, opens on break')
          : t('2048 mola oyununu aç', 'Open 2048 break game')}
        accessibilityState={{ disabled: locked }}
        backgroundColor={palette.surface}
        pressedBackgroundColor={palette.surfaceInteractive}
        onPress={onPress}
        contentStyle={styles.key}
      >
        <Animated.View style={lit}>
          <TileMergeIcon size={18} color={palette.ink} accentColor={palette.brand.primary} accentInk={palette.brand.onPrimary} />
        </Animated.View>
        <Animated.View style={[styles.over, unlit]}>
          <TileMergeIcon size={18} color={palette.ink} accentColor={palette.inkSubtle} accentInk={palette.surface} />
        </Animated.View>
      </BevelButton>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  key: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
