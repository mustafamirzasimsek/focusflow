import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CheckPixelIcon } from '@/components/icons/RetroIcons';
import { Splash } from '@/components/openAir/Splash';
import { lightLayer } from '@/theme/material';
import { MOTION_CURVES, MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';
import { contactMs } from '@/utils/feel';

/**
 * Görev, alt adım ve odak görevinin ortak onay kutusu: zemin ortadan dolar, işaret damga gibi basılır.
 * Ekran ilk açıldığında veya satır yeniden kurulduğunda oynamaz; yalnızca durum değişince oynar.
 */
export function StampCheck({ checked, pressed = false, size = 22, motionActive = true, restBackground, contact = contactMs('stamp') }: {
  checked: boolean;
  /** Parmak üstündeyken kutu batar, kenarı biten işin rengine döner. */
  pressed?: boolean;
  size?: number;
  motionActive?: boolean;
  restBackground?: string;
  /** İşaretin kutuya değdiği an; ses ve titreşim de o anda gelir. */
  contact?: number;
}) {
  const { palette } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const air = isOpenAir(palette.mode);
  // Açık Hava: işaret değince baloncuktan su sıçrar. Yalnız işaretlenince, bir kez.
  const [splash, setSplash] = useState({ checked, turn: 0 });
  if (splash.checked !== checked) setSplash({ checked, turn: air && checked && motionActive && !reducedMotion ? splash.turn + 1 : 0 });
  const fill = useSharedValue(checked ? 1 : 0);
  const stamp = useSharedValue(checked ? 1 : 0);
  const give = useSharedValue(0);
  const press = useSharedValue(0);
  const before = useRef(checked);

  useEffect(() => {
    press.set(withTiming(pressed ? 1 : 0, { duration: pressed ? MOTION_DURATIONS.pressIn : MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter }));
  }, [press, pressed]);

  useEffect(() => {
    if (before.current === checked) return;
    before.current = checked;
    cancelAnimation(fill);
    cancelAnimation(stamp);
    const target = checked ? 1 : 0;
    if (!motionActive || reducedMotion) {
      fill.set(target);
      stamp.set(target);
      return;
    }
    // İşaret yukarıdan hızlanarak iner; kutu değdiği anda dolar ve darbeyi alır.
    fill.set(checked
      ? withDelay(Math.max(0, contact - 20), withTiming(1, { duration: MOTION_DURATIONS.fast, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }))
      : withTiming(0, { duration: MOTION_DURATIONS.pressOut, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }));
    stamp.set(checked
      ? withTiming(1, { duration: Math.max(30, contact), easing: MOTION_CURVES.exit, reduceMotion: ReduceMotion.Never })
      : withTiming(0, { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.exit }));
    if (checked) {
      give.set(withDelay(contact, withSequence(
        withTiming(1, { duration: 50, easing: MOTION_CURVES.enter }),
        withSpring(0, MOTION_SPRINGS.tactile),
      )));
    }
  }, [checked, contact, fill, give, motionActive, reducedMotion, stamp]);

  const restEdge = air ? (palette.isDark ? '#9FD4F2' : '#2F7DB8') : palette.inkSubtle;
  const restFill = air ? (palette.isDark ? 'rgba(170, 222, 250, 0.2)' : 'rgba(255, 255, 255, 0.72)') : restBackground ?? palette.bgSecondary;
  const chosen = air ? LIME : palette.success;
  const frame = useAnimatedStyle(() => ({
    borderColor: interpolateColor(Math.max(fill.get(), press.get() * 0.85), [0, 1], [restEdge, chosen]),
    // Dolgu kutuya yayılınca zemin de aynı renge geçer; köşelerde eski renk kalmaz.
    backgroundColor: interpolateColor(fill.get(), [0.5, 1], [restFill, chosen]),
    transform: [{ scale: 1 - 0.12 * give.get() - (reducedMotion ? 0 : 0.1 * press.get()) }],
  }), [chosen, reducedMotion, restEdge, restFill]);
  const core = useAnimatedStyle(() => ({
    opacity: Math.min(1, fill.get() * 1.6),
    transform: [{ scale: interpolate(fill.get(), [0, 1], [0.35, 1]) }],
  }));
  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.get() * 1.4),
    transform: [{ scale: interpolate(stamp.get(), [0, 1], [1.9, 1]) }],
  }));

  const box = (
    <Animated.View style={[styles.box, { width: size, height: size }, air && { borderRadius: size / 2 }, frame]}>
      {air && <View style={[StyleSheet.absoluteFill, BUBBLE]} />}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: chosen }, air && GEL, core]} />
      <View style={styles.center}>
        <Animated.View style={mark}>
          <CheckPixelIcon size={Math.round(size * (air ? 0.72 : 0.64))} color={air ? '#FFFFFF' : palette.brand.onPrimary} />
        </Animated.View>
      </View>
    </Animated.View>
  );
  if (!air) return box;
  return (
    <View style={{ width: size, height: size }}>
      {box}
      {splash.turn > 0 && <Splash key={splash.turn} size={size} delay={contact} />}
    </View>
  );
}

/** Çimen yeşili jel; üstündeki beyaz işaret her ışıkta okunur. */
const LIME = '#2F7F14';
const GEL = lightLayer('radial-gradient(ellipse 80% 60% at 50% 106%, rgba(206, 255, 120, 0.9) 0%, rgba(206, 255, 120, 0) 100%), '
  + 'linear-gradient(180deg, rgba(255, 255, 255, 0.62) 0%, rgba(255, 255, 255, 0.16) 44%, rgba(255, 255, 255, 0) 50%)');
const BUBBLE = lightLayer('radial-gradient(circle at 34% 28%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0) 32%), '
  + 'radial-gradient(circle at 60% 82%, rgba(150, 226, 255, 0.5) 0%, rgba(150, 226, 255, 0) 60%)');

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, borderRadius: 6, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
