import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { DEGREES_PER_MINUTE, dialAngle, minuteAt, turnBetween, WIND_UP_MS, windUpEase } from '@/utils/dialTurn';

const HIT = 48;
/** Kol, dilimlerin ortasından geçen çemberde durur. */
const ORBIT = 0.42;
const KNOB = 26;

/**
 * Kurma kolu. Süre, mutfak saati gibi kadranın kenarı çevrilerek kurulur: bir tur bir saattir, beşin
 * katlarında hafifçe tutunur. Kol yalnız kendi üzerindeki dokunuşu alır; kadranın üstünden sayfa kayar.
 */
export function DialCrown({ size, minutes, min, max, color, available, parked, onTurn, onSet }: {
  size: number;
  minutes: number;
  min: number;
  max: number;
  color: string;
  /** Sayaç işlerken ya da duraklatılmışken kol çekilir. */
  available: boolean;
  /** Uygulama yeni açıldı: kol sıfırda bekler, sonra kurulu süreye döner. */
  parked: boolean;
  onTurn: (minutes: number) => void;
  onSet: (minutes: number) => void;
}) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const turned = useSharedValue(parked ? 0 : minutes * DEGREES_PER_MINUTE);
  const shown = useSharedValue(available ? 1 : 0);
  const held = useSharedValue(0);
  const dragging = useSharedValue(false);
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const lastAngle = useSharedValue(0);
  const raw = useSharedValue(0);
  const current = useSharedValue(minutes);
  const knob = useRef<React.ComponentRef<typeof View>>(null);

  const waited = useRef(parked);
  // Hazır süre seçilince kol yeni yerine en kısa yoldan değil, çevrilerek gider.
  useEffect(() => {
    const first = waited.current && !parked;
    waited.current = parked;
    if (dragging.get()) return;
    current.set(minutes);
    const next = parked ? 0 : minutes * DEGREES_PER_MINUTE;
    cancelAnimation(turned);
    turned.set(reducedMotion ? next
      : first ? withTiming(next, { duration: WIND_UP_MS, easing: windUpEase, reduceMotion: ReduceMotion.Never })
        : withSpring(next, MOTION_SPRINGS.gentle));
  }, [current, dragging, minutes, parked, reducedMotion, turned]);

  useEffect(() => {
    const next = available ? 1 : 0;
    shown.set(reducedMotion ? next : withTiming(next, { duration: MOTION_DURATIONS.normal, reduceMotion: ReduceMotion.Never }));
  }, [available, reducedMotion, shown]);

  const pan = useMemo(() => Gesture.Pan()
    .enabled(available)
    .minDistance(1)
    .hitSlop(4)
    .onBegin((event) => {
      cancelAnimation(turned);
      const angle = (turned.get() * Math.PI) / 180;
      const orbit = size * ORBIT;
      // Kadranın ortası, kolun bilinen yerinden bulunur; ekran ölçülmez.
      originX.set(event.absoluteX - (Math.sin(angle) * orbit + event.x - HIT / 2));
      originY.set(event.absoluteY - (-Math.cos(angle) * orbit + event.y - HIT / 2));
      raw.set(turned.get());
      lastAngle.set(dialAngle(event.absoluteX - originX.get(), event.absoluteY - originY.get()));
      held.set(withSpring(1, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.System }));
    })
    .onUpdate((event) => {
      dragging.set(true);
      const angle = dialAngle(event.absoluteX - originX.get(), event.absoluteY - originY.get());
      const next = raw.get() + turnBetween(lastAngle.get(), angle);
      lastAngle.set(angle);
      raw.set(Math.max((min - 1) * DEGREES_PER_MINUTE, Math.min((max + 1) * DEGREES_PER_MINUTE, next)));
      const minute = minuteAt(raw.get(), min, max);
      // Kol dakikaya oturur; tutunma parmağın altında da hissedilir.
      turned.set(withSpring(minute * DEGREES_PER_MINUTE, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.Never }));
      if (minute === current.get()) return;
      current.set(minute);
      scheduleOnRN(onTurn, minute);
    })
    .onFinalize(() => {
      held.set(withSpring(0, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.System }));
      if (!dragging.get()) return;
      dragging.set(false);
      scheduleOnRN(onSet, current.get());
    }), [available, current, dragging, held, lastAngle, max, min, onSet, onTurn, originX, originY, raw, size, turned]);

  const nudge = useCallback((step: number) => {
    const next = Math.max(min, Math.min(max, minutes + step));
    if (next !== minutes) onSet(next);
  }, [max, min, minutes, onSet]);

  // Klavye: ok tuşları bir, sayfa tuşları beş dakika değiştirir.
  useEffect(() => {
    if (Platform.OS !== 'web' || !available) return;
    const node = knob.current as unknown as HTMLElement | null;
    if (!node) return;
    const press = (event: KeyboardEvent) => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[event.key];
      if (!step) return;
      event.preventDefault();
      nudge(step);
    };
    node.addEventListener('keydown', press);
    return () => node.removeEventListener('keydown', press);
  }, [available, nudge]);

  const place = useAnimatedStyle(() => {
    const angle = (turned.get() * Math.PI) / 180;
    const orbit = size * ORBIT;
    return {
      opacity: shown.get(),
      transform: [
        { translateX: Math.sin(angle) * orbit },
        { translateY: -Math.cos(angle) * orbit },
        { scale: 0.7 + shown.get() * 0.3 },
      ],
    };
  }, [size]);
  const grip = useAnimatedStyle(() => ({ transform: [{ scale: 1 + held.get() * 0.22 }] }));

  return (
    <Animated.View
      pointerEvents={available ? 'box-none' : 'none'}
      aria-hidden={!available}
      style={[styles.seat, { left: size / 2 - HIT / 2, top: size / 2 - HIT / 2 }, place]}
    >
      <GestureDetector gesture={pan} touchAction="none">
        <View
          ref={knob}
          testID="dial-crown"
          accessible={available}
          accessibilityRole="adjustable"
          role="slider"
          tabIndex={available ? 0 : -1}
          accessibilityLabel={t('Süreyi çevirerek ayarla', 'Turn to set the duration')}
          accessibilityValue={{ min, max, now: minutes, text: t(`${minutes} dakika`, `${minutes} minutes`) }}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={minutes}
          aria-valuetext={t(`${minutes} dakika`, `${minutes} minutes`)}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
          style={[styles.hit, Platform.OS === 'web' && GRAB]}
        >
          <Animated.View style={[styles.knob, material.float, { backgroundColor: color }, grip]}>
            <View style={[styles.eye, { backgroundColor: palette.isDark ? palette.display.ink : '#FFFFFF' }]} />
          </Animated.View>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const GRAB = { cursor: 'grab', touchAction: 'none', userSelect: 'none' } as object;

const styles = StyleSheet.create({
  seat: { position: 'absolute', width: HIT, height: HIT },
  hit: { width: HIT, height: HIT, borderRadius: HIT / 2, alignItems: 'center', justifyContent: 'center' },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, alignItems: 'center', justifyContent: 'center' },
  eye: { width: 7, height: 7, borderRadius: 3.5, opacity: 0.92 },
});
