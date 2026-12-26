import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ColorBlend } from '@/components/ui/ColorBlend';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { MOTION_CURVES, MOTION_DURATIONS, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { sunLook } from '@/components/openAir/Beads';
import { isOpenAir } from '@/types/todo';
import {
  type Coast, coastEase, coastFrom, DEGREES_PER_MINUTE, dialAngle, minuteAt, REWIND_MS, rewindFrom, seatedAngle, turnBetween, WIND_UP_MS, windUpEase,
} from '@/utils/dialTurn';
import { createKnobPlay } from '@/utils/knobPlay';
import { useStableCallback } from '@/utils/useStableCallback';

const HIT = 48;
/** Kol, dilimlerin ortasından geçen çemberde durur. */
const ORBIT = 0.42;
const KNOB = 26;
/** Uçta kol en fazla bu kadar esner. */
const GIVE_DEGREES = 12;
/** Parmak bırakmadan önce bu kadar durduysa kol süzülmez. */
const STILL_MS = 70;
const clock = () => {
  'worklet';
  return Date.now();
};

export interface CrownHandle {
  /** Çevrilen ya da süzülen kolu gösterdiği dakikada durdurur ve o dakikayı kurar. */
  settle: () => void;
  /** Başka bir süre ya da aşama seçildi: kolun yoldaki dakikası unutulur. */
  drop: () => void;
}

/** Kol, geçen sürenin ucundan (derece) kurulu süreye geri döner. `id` değişince oynar. */
export interface DialRewind { id: number; degrees: number }

/**
 * Kurma kolu. Süre, mutfak saati gibi kadranın kenarı çevrilerek kurulur: bir tur bir saattir, beşin
 * katlarında hafifçe tutunur. Hızlı bırakılınca biraz daha süzülür ve bir dakikaya oturur. Kol yalnız kendi
 * üzerindeki dokunuşu alır; kadranın üstünden sayfa kayar.
 */
export function DialCrown({ size, minutes, min, max, color, blendKey, available, absorbMs, parked, rewind, onTurn, onSet, onStop, ref }: {
  size: number;
  minutes: number;
  min: number;
  max: number;
  color: string;
  /** Aşama. Değişince kolun rengi eskisinden yenisine geçer. */
  blendKey: string;
  /** Sayaç işlerken ya da duraklatılmışken kol çekilir. */
  available: boolean;
  /** Başlat'ta kadranı dolaşan ışığın kola vardığı an; kol o anda ışığa karışır. Başka durumda `null`. */
  absorbMs: number | null;
  /** Uygulama yeni açıldı: kol sıfırda bekler, sonra kurulu süreye döner. */
  parked: boolean;
  rewind: DialRewind | null;
  onTurn: (minutes: number) => void;
  onSet: (minutes: number) => void;
  /** Kol en kısa ya da en uzun sürenin ucuna dayandı. */
  onStop: () => void;
  ref?: React.Ref<CrownHandle>;
}) {
  const { palette } = useAppTheme();
  const air = isOpenAir(palette.mode);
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
  const coasting = useSharedValue(false);
  const unset = useSharedValue(false);
  const stopped = useSharedValue(false);
  const movedAt = useSharedValue(0);
  const knob = useRef<React.ComponentRef<typeof View>>(null);

  const waited = useRef(parked);
  const rewound = useRef(rewind?.id);
  // Hazır süre seçilince kol yeni yerine en kısa yoldan değil, çevrilerek gider.
  useEffect(() => {
    const first = waited.current && !parked;
    waited.current = parked;
    const back = rewind && rewind.id !== rewound.current ? rewind.degrees : null;
    rewound.current = rewind?.id;
    if (dragging.get()) return;
    coasting.set(false);
    unset.set(false);
    current.set(minutes);
    const next = parked ? 0 : minutes * DEGREES_PER_MINUTE;
    cancelAnimation(turned);
    if (reducedMotion) { turned.set(next); return; }
    if (back !== null) {
      turned.set(rewindFrom(back, next));
      turned.set(withTiming(next, { duration: REWIND_MS, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
      return;
    }
    turned.set(first ? withTiming(next, { duration: WIND_UP_MS, easing: windUpEase, reduceMotion: ReduceMotion.Never })
      : withSpring(next, MOTION_SPRINGS.gentle));
  }, [coasting, current, dragging, minutes, parked, reducedMotion, rewind, turned, unset]);

  useEffect(() => {
    const next = available ? 1 : 0;
    cancelAnimation(shown);
    if (reducedMotion) { shown.set(next); return; }
    const change = withTiming(next, {
      duration: next ? MOTION_DURATIONS.fast : MOTION_DURATIONS.instant,
      easing: next ? MOTION_CURVES.enter : MOTION_CURVES.exit, reduceMotion: ReduceMotion.Never,
    });
    shown.set(next === 0 && absorbMs !== null ? withDelay(absorbMs, change) : change);
  }, [absorbMs, available, reducedMotion, shown]);

  const [play] = useState(createKnobPlay);
  const latest = useRef({ onTurn, onSet, minutes });
  useEffect(() => { latest.current = { onTurn, onSet, minutes }; }, [minutes, onSet, onTurn]);
  const park = useCallback((minute: number) => {
    coasting.set(false);
    unset.set(false);
    current.set(minute);
    cancelAnimation(turned);
    turned.set(withTiming(minute * DEGREES_PER_MINUTE, { duration: MOTION_DURATIONS.instant, easing: MOTION_CURVES.enter }));
  }, [coasting, current, turned, unset]);
  const begin = useCallback(() => play.begin(), [play]);
  const turn = useStableCallback((minute: number) => {
    if (play.turn(minute)) latest.current.onTurn(minute);
  });
  const finish = useStableCallback((minute: number) => {
    // Parmak daha kalkmadan başka bir düğmeye basıldıysa kol kurulu süreye döner.
    if (play.release()) latest.current.onSet(minute); else park(latest.current.minutes);
  });

  // Süzülürken geçilen her dakika sayılır ve duyulur.
  useAnimatedReaction(
    () => coasting.get() ? Math.max(min, Math.min(max, Math.round(turned.get() / DEGREES_PER_MINUTE))) : -1,
    (minute) => {
      if (minute < 0 || minute === current.get()) return;
      current.set(minute);
      scheduleOnRN(turn, minute);
    },
    [max, min, turn],
  );

  useImperativeHandle(ref, () => ({
    settle: () => {
      const minute = play.take();
      if (minute === null) return;
      park(minute);
      latest.current.onSet(minute);
    },
    drop: () => { if (play.take() !== null) park(latest.current.minutes); },
  }), [park, play]);

  // Gesture Handler bu işlevleri parmak hareket ettikçe çağırır, çizim sırasında değil.
  const pan = useMemo(() => Gesture.Pan()
    .enabled(available)
    .minDistance(1)
    .hitSlop(4)
    .onBegin((event) => {
      scheduleOnRN(begin);
      cancelAnimation(turned);
      coasting.set(false);
      stopped.set(false);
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
      movedAt.set(clock());
      const low = min * DEGREES_PER_MINUTE;
      const high = max * DEGREES_PER_MINUTE;
      raw.set(Math.max(low - 60, Math.min(high + 60, next)));
      const past = raw.get() < low ? raw.get() - low : raw.get() > high ? raw.get() - high : 0;
      const minute = minuteAt(raw.get(), min, max);
      // Kol parmağın altında kalır, her dakikada hafifçe tutunur. Uçta esner ama ilerlemez.
      const give = past === 0 ? 0 : Math.sign(past) * GIVE_DEGREES * (1 - Math.exp(-Math.abs(past) / 30));
      turned.set((past === 0 ? seatedAngle(raw.get(), minute) : minute * DEGREES_PER_MINUTE) + give);
      if (minute !== current.get()) {
        current.set(minute);
        unset.set(true);
        scheduleOnRN(turn, minute);
      }
      const atEnd = Math.abs(past) > 3;
      if (atEnd && !stopped.get()) scheduleOnRN(onStop);
      stopped.set(atEnd);
    })
    .onFinalize((event, success) => {
      held.set(withSpring(0, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.System }));
      const moved = dragging.get();
      dragging.set(false);
      if (!moved && !unset.get()) return;
      const angle = (raw.get() * Math.PI) / 180;
      const speed = !moved || !success || reducedMotion || clock() - movedAt.get() > STILL_MS ? 0
        : ((event.velocityX * Math.cos(angle) + event.velocityY * Math.sin(angle)) / (size * ORBIT)) * (180 / Math.PI);
      const coast: Coast | null = coastFrom(turned.get(), speed, min, max);
      if (coast === null) {
        turned.set(withSpring(current.get() * DEGREES_PER_MINUTE, { ...MOTION_SPRINGS.tactile, reduceMotion: ReduceMotion.Never }));
        unset.set(false);
        scheduleOnRN(finish, current.get());
        return;
      }
      unset.set(true);
      coasting.set(true);
      turned.set(withTiming(coast.target * DEGREES_PER_MINUTE, {
        duration: coast.duration, easing: (time) => { 'worklet'; return coastEase(time, coast); }, reduceMotion: ReduceMotion.Never,
      }, (finished) => {
        'worklet';
        if (!finished || !coasting.get()) return;
        coasting.set(false);
        unset.set(false);
        scheduleOnRN(finish, coast.target);
      }));
    }), [available, begin, coasting, current, dragging, finish, held, lastAngle, max, min, movedAt, onStop, originX, originY, raw, reducedMotion, size, stopped, turn, turned, unset]);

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
          {air ? <Animated.View testID="air-sun" style={[sunLook(KNOB - 2), grip]} />
          : <Animated.View style={[styles.knob, material.float, { backgroundColor: color }, grip]}>
            <ColorBlend blendKey={blendKey} color={color} style={styles.tint} />
            <View style={[styles.eye, { backgroundColor: palette.isDark ? palette.display.ink : '#FFFFFF' }]} />
          </Animated.View>}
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
  tint: { borderRadius: KNOB / 2 },
  eye: { width: 7, height: 7, borderRadius: 3.5, opacity: 0.92 },
});
