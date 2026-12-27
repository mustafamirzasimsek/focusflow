import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, cubicBezier, Easing, ReduceMotion, type SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { litDots } from '@/components/onboarding/mascotMoments';
import { useMascotMoments } from '@/components/onboarding/useMascotMoments';
import { useMotionPreference } from '@/theme/motion';
import { useAwake } from '@/theme/openAir/awake';
import { bubbleLook } from '@/theme/openAir/Bubbles';
import { Puf } from './Puf';
import { pufAt, pufNose, pufScene, pufSize, type PufStage } from './pufPlace';
import type { WaterTone } from './waterLevel';

const never = { reduceMotion: ReduceMotion.Never } as const;
const DIVE_MS = 1300;
const HOP_MS = 200;
const SETTLE_MS = 420;
const SURFACE_MS = 1150;

/**
 * Dünya canlıyken su gibi yavaşça salınır; dünya durulunca o da durur. Çift sayıda gidip gelir, yerinde biter.
 * Her canlanmada boyu çok az değişir: hareket, çizim sökülüp takılmadan baştan başlar.
 */
const DRIFT = (rise: number, turn: number) => ({
  animationName: { from: { transform: [{ translateY: 0 }] }, to: { transform: [{ translateY: turn % 2 ? -rise : -rise * 0.92 }] } },
  animationDuration: 2900, animationIterationCount: 20, animationDirection: 'alternate', animationTimingFunction: cubicBezier(0.42, 0, 0.58, 1),
} as const);

/** Dalınca arkasında bıraktığı hava. */
const TRAIL = [{ x: -0.1, y: -0.04, d: 0.13, ms: 1500, wait: 420 }, { x: 0.12, y: 0.06, d: 0.2, ms: 1800, wait: 620 }, { x: 0.02, y: 0.12, d: 0.09, ms: 1300, wait: 860 }, { x: 0.2, y: 0.02, d: 0.11, ms: 1600, wait: 1080 }] as const;

/**
 * Kürenin yanında yüzen Puf. Başlat'ta küçük bir sıçrayışla suya dalar, süre geçtikçe alnındaki benekler yanar;
 * duraklayınca ve bitince yüzeye çıkar.
 */
export const PufBuddy = React.memo(function PufBuddy({ dial, stage, tone, progress, dark, live, counts }: {
  /** Kadranın eni. */
  dial: number;
  stage: PufStage;
  tone: WaterTone;
  progress: number;
  dark: boolean;
  live: boolean;
  /** Kronometrede süre bir hedefe gitmez: dünya dalmaz, benekler sayılmaz. */
  counts: boolean;
}) {
  const { width } = useWindowDimensions();
  const { reducedMotion } = useMotionPreference();
  const turn = useAwake();
  const size = pufSize(dial, width);
  const { deep, mood } = pufScene(stage, tone, counts);
  const { pose } = useMascotMoments('puf', live, deep);
  const still = reducedMotion || !live;

  const depth = useSharedValue(deep ? 1 : 0);
  const down = useSharedValue(deep);
  const was = useRef(deep);
  useEffect(() => {
    if (was.current === deep) return;
    was.current = deep;
    cancelAnimation(depth);
    down.set(deep);
    if (still) { depth.set(deep ? 1 : 0); return; }
    depth.set(deep
      ? withSequence(ReduceMotion.Never,
        withTiming(-0.08, { duration: HOP_MS, easing: Easing.out(Easing.quad), ...never }),
        withTiming(1.03, { duration: DIVE_MS, easing: Easing.bezier(0.3, 0.12, 0.2, 1), ...never }),
        withTiming(1, { duration: SETTLE_MS, easing: Easing.inOut(Easing.sin), ...never }))
      : withTiming(0, { duration: SURFACE_MS, easing: Easing.bezier(0.3, 0, 0.2, 1), ...never }));
  }, [deep, depth, down, still]);
  const place = useAnimatedStyle(() => {
    const { x, y } = pufAt(depth.get(), dial);
    return { transform: [{ translateX: x }, { translateY: y }, { rotate: `${pufNose(depth.get(), down.get())}deg` }] };
  }, [depth, dial, down]);

  const [trail, setTrail] = useState({ deep, runs: 0 });
  if (trail.deep !== deep) setTrail({ deep, runs: deep && !still ? trail.runs + 1 : trail.runs });

  if (size === 0) return null;
  const home = { left: (dial - size) / 2, top: (dial - size) / 2, width: size, height: size };
  const landing = pufAt(1, dial);
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="puf-buddy" style={StyleSheet.absoluteFill}>
      {deep && trail.runs > 0 && TRAIL.map(({ x, y, d, ms, wait }) => (
        <Animated.View key={`${trail.runs}:${x}`} style={[styles.free, bubbleLook(Math.round(size * d)), {
          left: dial / 2 + landing.x + size * x, top: dial / 2 + landing.y + size * y,
        }, {
          animationName: {
            '0%': { opacity: 0, transform: [{ translateY: 0 }, { scale: 0.5 }] }, '20%': { opacity: 1 }, '75%': { opacity: 0.9 },
            '100%': { opacity: 0, transform: [{ translateY: -dial * 0.62 }, { scale: 1.1 }] },
          },
          animationDuration: ms, animationDelay: wait, animationTimingFunction: 'ease-out', animationFillMode: 'both',
        }]} />
      ))}
      <Animated.View style={[styles.free, home, place]}>
        <Animated.View style={still || turn === 0 ? null : DRIFT(size * 0.055, turn)}>
          <Puf size={size} look={dark ? 'night' : 'day'} under={dark ? undefined : deep} mood={mood} pose={pose} depth={depth}
            dots={counts && tone === 'focus' && stage !== 'set' ? litDots(progress) : tone === 'done' ? 3 : dark && stage === 'set' ? 3 : 0} />
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const LEAP_MS = 1050;
/**
 * Bitiş anı: gökkuşağı açılırken Puf ufkun ardından sıçrar, soldaki bulutun üstüne konar. Üç beneği de yanar.
 */
export const PufLeap = React.memo(function PufLeap({ dark, base, radius, dawn, land }: {
  dark: boolean;
  /** Bulutların tabanı ve gökkuşağının yarıçapı. */
  base: number;
  radius: number;
  dawn: SharedValue<number>;
  /** Buluta konduğu an: Puf ezilir, bulut da onunla çöker. */
  land: SharedValue<number>;
}) {
  const { reducedMotion } = useMotionPreference();
  const leap = useSharedValue(reducedMotion ? 1 : 0);
  useAnimatedReaction(() => dawn.get() > 0, (open, before) => {
    if (!open || open === before) return;
    leap.set(reducedMotion ? 1 : withDelay(260, withTiming(1, { duration: LEAP_MS, easing: Easing.bezier(0.25, 0.3, 0.75, 0.8), ...never })));
    if (!reducedMotion) land.set(withDelay(260 + LEAP_MS, withSequence(ReduceMotion.Never,
      withTiming(1, { duration: 110, easing: Easing.out(Easing.quad), ...never }),
      withTiming(0, { duration: 380, easing: Easing.bezier(0.3, 0, 0.3, 1), ...never }))));
  }, [dawn, land, leap, reducedMotion]);
  const size = Math.round(Math.min(92, radius * 0.5));
  const style = useAnimatedStyle(() => {
    const u = leap.get();
    // Yükselir, tepede yavaşlar, bulutun üstüne iner.
    const height = 1.42 * Math.sin(Math.PI * 0.76 * u) / Math.sin(Math.PI * 0.5);
    const rest = 1.42 * Math.sin(Math.PI * 0.76);
    return {
      // Bulutun arkasından belirir: ufuk çizgisi onu kesmez.
      opacity: Math.max(0, Math.min(1, (u - 0.08) / 0.12)),
      transform: [{ translateX: -radius * (0.95 - 0.15 * u) }, { translateY: base + size * 0.52 - (base * 0.27 + size * 0.52) * height / rest + 6 * land.get() },
        { rotate: `${-46 * Math.cos(Math.PI * 0.76 * Math.min(1, u * 1.1)) * (1 - u) ** 0.6}deg` },
        { scaleY: 1 - 0.07 * land.get() }, { scaleX: 1 + 0.04 * land.get() }],
    };
  }, [base, land, leap, radius, size]);
  return (
    <Animated.View style={[styles.free, { left: '50%', top: -size / 2, marginLeft: -size / 2 }, style]}>
      <Puf size={size} look={dark ? 'night' : 'day'} mood="happy" dots={3} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({ free: { position: 'absolute' } });
