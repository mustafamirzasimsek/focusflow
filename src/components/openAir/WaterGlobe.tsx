import React, { useEffect, useId, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, cubicBezier, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { lightLayer } from '@/theme/material';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';
import { bubbleLook } from '@/theme/openAir/Bubbles';
import { CALM_MS, useAwake, useStir } from '@/theme/openAir/awake';
import type { WaterTone } from './waterLevel';

/** Kürenin yarıçapı, 200 birimlik kadranda. */
const RADIUS = 72.5;
const WATER: Record<WaterTone, { stops: readonly [string, string, string, string]; caustic: string }> = {
  focus: { stops: ['#A8F4FC', '#6CDFF8', '#38BAEE', '#1A8FD8'], caustic: '150, 248, 255' },
  short: { stops: ['#E0FAB0', '#A8E468', '#58BE42', '#2B8C2A'], caustic: '240, 255, 170' },
  long: { stops: ['#F2EAFF', '#D0C0FC', '#A794F0', '#6E58CE'], caustic: '255, 224, 250' },
  done: { stops: ['#FFF9D0', '#FFE683', '#FFC548', '#F0920F'], caustic: '255, 252, 206' },
};
const CALMING = cubicBezier(0.2, 0.55, 0.4, 1);
const POUR = cubicBezier(0.34, 0.08, 0.14, 1);
/** Dalga, her canlanmada tam bu kadar tepe yürür; bittiği yer başladığı yerin aynısıdır. */
const LAPS = 6;

/** Yan yana `count` dalga; tepeden başlar. */
function wavePath(length: number, height: number, count: number, floor: number): string {
  let d = `M0 ${height}`;
  for (let index = 0; index < count * 2; index += 1) d += `q${length / 4} ${index % 2 ? height : -height} ${length / 2} 0`;
  return `${d}V${floor}H0Z`;
}

function Wave({ span, crest, fill, line, opacity, laps, turn, moving, start }: {
  span: number; crest: number; fill: string; line?: string; opacity: number; laps: number; turn: number; moving: boolean; start: number;
}) {
  const length = span * 0.8;
  const count = Math.ceil(Math.abs(laps) + 1.5 / 0.8 + 1);
  const path = wavePath(length, crest, count, crest * 2 + 1);
  const from = laps > 0 ? 0 : laps * length;
  return (
    <Animated.View key={turn} style={[styles.free, { left: start - span * 0.25, top: -crest, opacity }, moving ? {
      animationName: { from: { transform: [{ translateX: from }] }, to: { transform: [{ translateX: from - laps * length }] } },
      animationDuration: CALM_MS, animationTimingFunction: CALMING, animationFillMode: 'both',
    } : { transform: [{ translateX: from }] }]}>
      <Svg width={length * count} height={crest * 2 + 1}>
        <Path d={path} fill={fill} />
        {line && <Path d={path.slice(0, path.indexOf('V'))} fill="none" stroke={line} strokeWidth={1.3} />}
      </Svg>
    </Animated.View>
  );
}

const Water = React.memo(function Water({ tone, span, turn, moving, fresh }: { tone: WaterTone; span: number; turn: number; moving: boolean; fresh: boolean }) {
  const { stops } = WATER[tone];
  const crest = span * 0.024;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fresh && FADE_IN]}>
      <Wave span={span} crest={crest} fill={stops[0]} opacity={0.62} laps={-LAPS + 2} turn={turn} moving={moving} start={-span * 0.2} />
      <Wave span={span} crest={crest} fill={stops[0]} line="rgba(255, 255, 255, 0.95)" opacity={1} laps={LAPS} turn={turn} moving={moving} start={0} />
      <View style={[styles.free, { left: -span * 0.25, right: -span * 0.25, top: crest * 0.96, bottom: 0 },
        lightLayer(`linear-gradient(180deg, ${stops[0]} 0%, ${stops[1]} 16%, ${stops[2]} 56%, ${stops[3]} 100%)`)]} />
    </Animated.View>
  );
});

const FADE_IN = {
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } }, animationDuration: 620, animationTimingFunction: 'ease-in-out', animationFillMode: 'both',
} as const;

const SPARKS = [{ x: 0.24, y: 0.82, r: 0.036 }, { x: 0.31, y: 0.7, r: 0.022 }, { x: 0.7, y: 0.86, r: 0.044 }, { x: 0.77, y: 0.74, r: 0.026 }, { x: 0.62, y: 0.93, r: 0.024 }] as const;

const FIZZ = [{ x: 0.34, r: 0.07, ms: 900, delay: 60 }, { x: 0.5, r: 0.1, ms: 1050, delay: 0 }, { x: 0.63, r: 0.055, ms: 820, delay: 140 }] as const;

/**
 * Su dolu cam küre: kadranın ortası. Suyun yüksekliği süredir. Su değişince çalkalanır, dokununca canlanır,
 * bırakınca durulur.
 */
export const WaterGlobe = React.memo(function WaterGlobe({ size, level, tone, dark = false, quick = false, live = true }: {
  size: number;
  /** 0 boş, 1 dolu. */
  level: number;
  tone: WaterTone;
  /** Gece: kürenin havası ay ışığı rengindedir, arkası karanlık olsa da rakamlar okunur. */
  dark?: boolean;
  /** Parmak kolu çeviriyor: su beklemeden izler. */
  quick?: boolean;
  /** Ekranda değilse ya da uçuyorsa su kıpırdamaz. */
  live?: boolean;
}) {
  const { reducedMotion } = useMotionPreference();
  const turn = useAwake();
  const glossId = `air-gloss-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const unit = size / 200;
  const span = RADIUS * 2 * unit;
  const inset = (100 - RADIUS) * unit;
  const moving = live && !reducedMotion && turn > 0;
  const { caustic } = WATER[tone];

  const [tint, setTint] = useState<{ now: WaterTone; before: WaterTone | null }>({ now: tone, before: null });
  if (tint.now !== tone) setTint({ now: tone, before: reducedMotion ? null : tint.now });
  useEffect(() => {
    if (tint.before === null) return;
    const done = setTimeout(() => setTint((state) => ({ ...state, before: null })), 700);
    return () => clearTimeout(done);
  }, [tint.before]);

  // Su bir yana yaslanır, sonra durulur. Yön, suyun yükselip alçalmasına göredir.
  const tilt = useSharedValue(0);
  const last = useRef(level);
  useEffect(() => {
    const change = level - last.current;
    last.current = level;
    if (change === 0 || !live || reducedMotion) return;
    const lean = Math.sign(change) * Math.min(7, 2.2 + Math.abs(change) * 16);
    cancelAnimation(tilt);
    tilt.set(withSequence(ReduceMotion.Never,
      withTiming(lean, { duration: quick ? 90 : 260, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }),
      withSpring(0, { damping: 5.5, stiffness: 62, mass: 1, reduceMotion: ReduceMotion.Never })));
  }, [level, live, quick, reducedMotion, tilt]);
  // Küreye dokunulunca su yana yatar, durulur ve dipten üç kabarcık kalkar.
  const stir = useStir();
  const stirred = useRef(stir);
  const [fizz, setFizz] = useState({ stir, rising: 0 });
  if (fizz.stir !== stir) setFizz({ stir, rising: live && !reducedMotion ? stir : fizz.rising });
  const { rising } = fizz;
  useEffect(() => {
    if (stirred.current === stir) return;
    stirred.current = stir;
    if (!live || reducedMotion) return;
    cancelAnimation(tilt);
    tilt.set(withSequence(ReduceMotion.Never,
      withTiming(stir % 2 ? 6.5 : -6.5, { duration: 170, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }),
      withSpring(0, { damping: 5.5, stiffness: 78, mass: 1, reduceMotion: ReduceMotion.Never })));
  }, [live, reducedMotion, stir, tilt]);
  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.get()}deg` }] }));

  return (
    <View pointerEvents="none" aria-hidden testID="air-globe" style={[styles.free, styles.ball, dark ? NIGHT_INSIDE : AIR_INSIDE,
      { left: inset, top: inset, width: span, height: span, borderRadius: span / 2 }]}>
      <View style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: span / 2 }]}>
        <Animated.View style={[styles.free, { left: 0, top: 0, width: span, height: span * 1.35 }, {
          transform: [{ translateY: span * (1 - level) }],
          transitionProperty: 'transform',
          transitionDuration: reducedMotion || !live ? 0 : quick ? 130 : 1500,
          transitionTimingFunction: quick ? 'ease-out' : POUR,
        }]}>
          <Animated.View style={[StyleSheet.absoluteFill, sway]}>
            {tint.before && <Water tone={tint.before} span={span} turn={turn} moving={false} fresh={false} />}
            <Water key={tint.now} tone={tint.now} span={span} turn={turn} moving={moving} fresh={tint.before !== null} />
          </Animated.View>
        </Animated.View>
        {/* Dipte toplanan ışık ve cama yapışmış birkaç hava kabarcığı. */}
        <View style={[StyleSheet.absoluteFill, { opacity: level > 0.12 ? 1 : 0.4 },
          lightLayer(`radial-gradient(ellipse 74% 46% at 50% 104%, rgba(226, 255, 240, 0.92) 0%, rgba(${caustic}, 0.55) 46%, rgba(${caustic}, 0) 100%)`)]} />
        {SPARKS.map(({ x, y, r }) => 1 - level < y - 0.08 && (
          <View key={x} style={[styles.free, bubbleLook(span * r), { left: span * (x - r / 2), top: span * (y - r / 2) }]} />
        ))}
      </View>
      {rising > 0 && <View style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: span / 2 }]}>
        {FIZZ.map(({ x, r, ms, delay }) => (
          <Animated.View key={`${rising}-${x}`} style={[styles.free, bubbleLook(Math.round(span * r)), { left: span * x, top: span * 0.9 }, {
            animationName: {
              '0%': { opacity: 0, transform: [{ translateY: 0 }] }, '18%': { opacity: 1 }, '86%': { opacity: 1 },
              '100%': { opacity: 0, transform: [{ translateY: -span * Math.max(0.12, level - 0.12) }] },
            },
            animationDuration: ms, animationDelay: delay, animationTimingFunction: 'ease-out', animationFillMode: 'both',
          }]} />
        ))}
      </View>}
      <View style={[StyleSheet.absoluteFill, { borderRadius: span / 2 }, tone === 'done' ? SUN_RIM : RIM]} />
      <Svg width={span} height={span} viewBox="27.5 27.5 145 145" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={glossId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.08} />
          </LinearGradient>
        </Defs>
        <Path d="M100 31.5C133 31.5 157 50 162 71C144 85 121 78.5 100 78.5S56 85 38 71C43 50 67 31.5 100 31.5Z" fill={`url(#${glossId})`} opacity={0.66} />
      </Svg>
    </View>
  );
});

/** Suyun üstündeki hava: gökyüzünü geçiren ince cam. */
const AIR_INSIDE = lightLayer('radial-gradient(circle at 50% 34%, rgba(255, 255, 255, 0.86) 0%, rgba(222, 245, 255, 0.72) 44%, rgba(132, 202, 240, 0.86) 74%)');
const NIGHT_INSIDE = lightLayer('radial-gradient(circle at 50% 30%, #F1FFFE 0%, #CDF6F6 40%, #7FCDE2 74%)');
/** Camın kalınlığı: kenara doğru koyulaşır, en dışta ışık çizgisi kalır. Yüzdeler köşegene göredir. */
const RIM = {
  ...lightLayer('radial-gradient(circle at 50% 50%, rgba(10, 92, 168, 0) 56%, rgba(10, 92, 168, 0.28) 65%, rgba(8, 63, 124, 0.52) 69.4%, rgba(255, 255, 255, 0.92) 70.7%)'),
  boxShadow: 'inset 0px 0px 0px 1px rgba(255, 255, 255, 0.7)',
};
/** Güneşin kenarı mavi değil kehribardır; sarının üstünde mavi gölge haki görünür. */
const SUN_RIM = {
  ...lightLayer('radial-gradient(circle at 50% 50%, rgba(226, 134, 0, 0) 54%, rgba(226, 134, 0, 0.26) 64%, rgba(204, 104, 0, 0.5) 69.4%, rgba(255, 255, 255, 0.92) 70.7%)'),
  boxShadow: 'inset 0px 0px 0px 1px rgba(255, 252, 226, 0.8)',
};

const styles = StyleSheet.create({
  free: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  ball: { boxShadow: '0px 0px 0px 1px rgba(10, 84, 148, 0.4), 0px 18px 30px -14px rgba(4, 48, 104, 0.62)' },
});
