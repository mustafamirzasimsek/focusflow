import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { lightLayer } from '@/theme/material';
import { MOTION_CURVES, MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { withAlpha } from '@/theme/surfaceRecipes';
import { useAppTheme } from '@/theme/ThemeContext';
import { BeadRing, BEADS, BeadTrail, LitBead } from '@/components/openAir/Beads';
import { toneOf, waterLevel } from '@/components/openAir/waterLevel';
import { PufBuddy } from '@/components/openAir/PufBuddy';
import { WaterGlobe } from '@/components/openAir/WaterGlobe';
import { isOpenAir, isUltraTheme } from '@/types/todo';
import { heldWaveMs, repainted, sliceLight } from '@/utils/dialLight';
import { DIAL_SEGMENTS, litSegments } from '@/utils/dialSteps';
import { DEGREES_PER_MINUTE, moveTime, REWIND_MS, WIND_UP_MS, windUpEase } from '@/utils/dialTurn';
import { LightTrail, LitSlice, prismTrail, SegmentDial, spectrum } from './SegmentDial';

/** Başlat'ta ışığın kadranı dolaşma süresi. Kol ve ses de bu süreye göre çalışır. */
export const LAP_MS = 680;
export const PRISM_LAP_MS = 1050;
const REPAINT_MS = 300;
const DEGREES = 360 / DIAL_SEGMENTS;
/** Işığın başı 12'ye varınca orada kalır; arkasındaki üç dilimlik kuyruk bu sürede söner. */
const LAP_SLICES = DIAL_SEGMENTS + 3;
const TAIL_MS = 150;

/** Işık kurulu dakikadaki kola başlattıktan kaç milisaniye sonra varır. */
export function lapArrivalMs(minutes: number, prism: boolean): number {
  const slice = ((minutes * DEGREES_PER_MINUTE) % 360 || 360) / DEGREES;
  return Math.round((prism ? PRISM_LAP_MS : LAP_MS) * moveTime(slice / DIAL_SEGMENTS));
}
const never = { reduceMotion: ReduceMotion.Never } as const;

interface DialValues {
  lit: SharedValue<number>;
  wound: SharedValue<number>;
  hour: SharedValue<number>;
  level: SharedValue<number>;
  wave: SharedValue<number>;
  comet: SharedValue<number>;
  melt: SharedValue<number>;
  paint: SharedValue<number>;
}

/** Bir dilimin ışığı. Hareket bütünüyle UI iş parçacığındadır; dilim yeniden çizilmez, yalnız parlaklığı değişir. */
const Slice = React.memo(function Slice({ index, values, size, color, dark, cut, bead, role }: {
  index: number;
  values: DialValues;
  size: number;
  color: string;
  dark: boolean;
  cut: boolean;
  /** Açık Hava: dilim yerine cam boncuk. */
  bead?: keyof typeof BEADS;
  /** Aşama değişirken giden renk ile gelen renk aynı ışığı paylaşır. */
  role: 'only' | 'coming' | 'going';
}) {
  const { lit, wound, hour, level, wave, comet, melt, paint } = values;
  const glow = useAnimatedStyle(() => {
    const light = sliceLight(index, {
      lit: lit.get(), wound: wound.get(), hour: hour.get(), level: level.get(), wave: wave.get(), comet: comet.get(), melt: melt.get(),
    });
    if (role === 'only') return { opacity: light };
    const share = repainted(index, paint.get());
    return { opacity: light * (role === 'coming' ? share : 1 - share) };
    // Tema değişince dilim yerinde kalır ama başka bir ışığı izler: değerler bağımlılıktır.
  }, [comet, hour, index, level, lit, melt, paint, role, wave, wound]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, glow]} testID="precision-dial-slice">
      {bead ? <LitBead size={size} index={index} tone={BEADS[bead]} />
        : <LitSlice size={size} index={index} color={color} light="#FFFFFF" dark={dark} cut={cut} />}
    </Animated.View>
  );
});

const SLICES = Array.from({ length: DIAL_SEGMENTS }, (_, index) => index);

const Ring = React.memo(function Ring({ colors, ...slice }: Omit<React.ComponentProps<typeof Slice>, 'index' | 'color'> & {
  colors: string | readonly string[];
}) {
  return SLICES.map((index) => (
    <Slice key={index} index={index} color={typeof colors === 'string' ? colors : colors[index]} {...slice} />
  ));
});

/** Ultra: oda kısılınca ışık kadranda toplanır ve seans ilerledikçe güçlenir. */
function PrismPool({ running, progress, color, strength }: { running: boolean; progress: number; color: string; strength: number }) {
  const { reducedMotion } = useMotionPreference();
  const level = useSharedValue(0);
  const target = running ? 0.5 + progress * 0.5 : 0;
  useEffect(() => {
    level.set(reducedMotion ? target : withTiming(target, { duration: running ? 1400 : 360, easing: MOTION_CURVES.move, ...never }));
  }, [level, reducedMotion, running, target]);
  const style = useAnimatedStyle(() => ({ opacity: level.get() }));
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[
      StyleSheet.absoluteFill,
      lightLayer(`radial-gradient(circle at 50% 50%, ${withAlpha(color, strength)} 0%, ${withAlpha(color, strength * 0.4)} 42%, ${withAlpha(color, 0)} 70%)`),
      style,
    ]} />
  );
}

/** Açık Hava: kürenin arkasındaki ışık. Suyun altında küre denizin içinde kaybolmaz, ilk o görülür. */
function haloLook(size: number, dark: boolean): ViewStyle {
  const reach = Math.round(size * 0.2);
  const glow = dark ? '176, 255, 240' : '255, 255, 255';
  return {
    position: 'absolute', left: -reach, top: -reach, width: size + reach * 2, height: size + reach * 2,
    ...lightLayer(`radial-gradient(closest-side circle at 50% 50%, rgba(${glow}, ${dark ? 0.4 : 0.62}) 0%, rgba(${glow}, ${dark ? 0.34 : 0.54}) 52%, rgba(${glow}, 0) 100%)`),
  };
}
const HALO_FADE = { transitionProperty: 'opacity', transitionDuration: 900, transitionTimingFunction: 'ease-in-out' } as const;

type Stage = 'set' | 'running' | 'held';

/**
 * Sayaç kadranı. Tek ışık vardır ve hep saat yönünde ilerler:
 * Başlat'ta kadranı dolaşan ışık kurulmuş dilimleri toplayarak geçer; duraklatınca dilimler baştan 12'ye
 * doğru kısılır, sürdürünce aynı yoldan parlar; sıfırlayınca dolu dilimler kurulu ışığa iner ve kolla birlikte
 * kurulu süreye döner.
 */
export const FocusDial = React.memo(function FocusDial({
  size, progressRatio, running, held = false, wound = 0, pastHour = false, windingUp = false, turning = false, away = false, fills = false, live = true, activeColor, paintKey,
}: {
  size: number;
  progressRatio: number;
  running: boolean;
  /** Süre başlamış ama duraklatılmış. */
  held?: boolean;
  /** Kurulu süre, dilim olarak. Sayaç işlerken 0 verilir. */
  wound?: number;
  /** Kurulu süre bir saati geçti: kol ikinci turda. */
  pastHour?: boolean;
  /** Açılıştaki ilk kurulum: dilimler kolun hızına uyar. */
  windingUp?: boolean;
  /** Parmak kolu çeviriyor: dilimler beklemeden izler. */
  turning?: boolean;
  /** Kadran bitiş penceresinde. Dönünce dolu kadrandan devam eder. */
  away?: boolean;
  /** Kronometre: geçen dakika küreyi boşaltmaz, doldurur. */
  fills?: boolean;
  /** Ekranda görünmüyorsa süs hareketi durur. */
  live?: boolean;
  activeColor: string;
  /** Aşama. Değişince renk 12'den başlayıp kolla yolculuk eder; tema değişiminde beklemez. */
  paintKey?: string;
}) {
  const { reducedMotion } = useMotionPreference();
  const { palette } = useAppTheme();
  const prism = isUltraTheme(palette.mode);
  const air = isOpenAir(palette.mode);
  const { isDark } = palette;
  const { idle } = palette.display;
  const setLevel = air ? 1 : isDark ? 0.5 : 0.44;
  const lapMs = prism ? PRISM_LAP_MS : LAP_MS;

  const stage: Stage = running ? 'running' : held ? 'held' : 'set';
  // Yarıda duran seans da en az bir dilim gösterir; duraklatınca ışık kaybolmaz.
  const target = stage === 'set' ? 0 : Math.max(1, litSegments(progressRatio));
  const lit = useSharedValue(target);
  const woundLight = useSharedValue(wound);
  const hour = useSharedValue(pastHour ? 1 : 0);
  const level = useSharedValue(setLevel);
  const wave = useSharedValue(stage === 'held' ? 1 : 0);
  const comet = useSharedValue(-1);
  const melt = useSharedValue(0);
  const values = useMemo<DialValues>(() => ({ lit, wound: woundLight, hour, level, wave, comet, melt, paint: comet }), [comet, hour, level, lit, melt, wave, woundLight]);

  // Aşama rengi: eski renk bir an daha kalır, yenisi üstünden geçer.
  const [ink, setInk] = useState<{ key: string | undefined; color: string; from: string | null; turn: number }>(
    { key: paintKey, color: activeColor, from: null, turn: 0 });
  if (ink.key !== paintKey) {
    setInk({ key: paintKey, color: activeColor, from: !prism && !air && !reducedMotion && ink.color !== activeColor ? ink.color : null, turn: ink.turn + 1 });
  } else if (ink.color !== activeColor) setInk({ ...ink, color: activeColor, from: null });
  const { from: leaving, turn } = ink;
  const painted = useSharedValue(turn);
  const paint = useSharedValue(1);
  useEffect(() => {
    if (leaving === null) return;
    painted.set(turn);
    paint.set(0);
    paint.set(withTiming(1, { duration: REPAINT_MS, easing: MOTION_CURVES.move, ...never }));
    const done = setTimeout(() => setInk((now) => now.turn === turn ? { ...now, from: null } : now), REPAINT_MS + 60);
    return () => { clearTimeout(done); cancelAnimation(paint); paint.set(1); };
  }, [leaving, paint, painted, turn]);
  useEffect(() => {
    if (stage !== 'set') return;
    const next = pastHour ? 1 : 0;
    hour.set(reducedMotion ? next : withTiming(next, { duration: 60, easing: Easing.linear, ...never }));
  }, [hour, pastHour, reducedMotion, stage]);
  const inked = useMemo(() => ({ ...values, paint }), [paint, values]);

  const before = useRef({ stage, wound, target, away, level: setLevel, session: paintKey });
  useEffect(() => {
    const last = before.current;
    before.current = { stage, wound, target, away, level: setLevel, session: paintKey };
    const settle = () => {
      for (const value of [lit, woundLight, level, wave, comet, melt]) cancelAnimation(value);
      comet.set(-1);
      melt.set(0);
      level.set(setLevel);
      wave.set(stage === 'held' ? 1 : 0);
      lit.set(target);
      woundLight.set(wound);
      if (stage !== 'set') hour.set(0);
    };
    if (reducedMotion) { settle(); return; }
    // Kadran pencereye uçtu: buradaki ışık dönüşe kadar olduğu gibi durur.
    if (away) return;
    if (last.level !== setLevel && stage === 'set') level.set(setLevel);
    const landed = last.away;

    if (stage === 'running' && (last.stage === 'set' || landed || last.session !== paintKey)) {
      // Yeni seans: ışık bir tur atar, geçtiği kurulu dilimleri toplar, tur kapanınca ilk dilimde kalır.
      if (landed) { woundLight.set(DIAL_SEGMENTS); level.set(1); lit.set(0); }
      cancelAnimation(woundLight);
      cancelAnimation(melt); melt.set(0);
      cancelAnimation(wave); wave.set(0);
      cancelAnimation(lit); lit.set(0);
      comet.set(0);
      comet.set(withSequence(ReduceMotion.Never,
        withTiming(DIAL_SEGMENTS, { duration: lapMs, easing: MOTION_CURVES.move, ...never }),
        withTiming(LAP_SLICES, { duration: TAIL_MS, easing: Easing.linear, ...never }, (finished) => {
          if (!finished) return;
          woundLight.set(0);
          hour.set(0);
          comet.set(-1);
        })));
      // Işık 12'ye vardığı dilimde kalır; arada kadran hiç kararmaz.
      lit.set(withDelay(lapMs - 60, withTiming(target, { duration: 60, easing: Easing.linear, ...never })));
      return;
    }
    if (stage === 'set' && (last.stage !== 'set' || landed)) {
      // Sıfırlama ya da pencereden dönüş: dolu dilimler kurulu ışığa iner, sınır kolla birlikte yürür.
      const reached = landed ? DIAL_SEGMENTS : last.target;
      cancelAnimation(comet); comet.set(-1);
      cancelAnimation(woundLight); woundLight.set(reached);
      cancelAnimation(level); level.set(setLevel);
      if (landed) lit.set(reached);
      woundLight.set(withTiming(wound, { duration: REWIND_MS, easing: MOTION_CURVES.move, ...never }));
      melt.set(withTiming(1, { duration: 160, easing: MOTION_CURVES.enter, ...never }, (finished) => {
        if (!finished) return;
        lit.set(0); melt.set(0); wave.set(0);
      }));
      return;
    }
    if (stage !== last.stage) {
      if (comet.get() >= 0) {
        cancelAnimation(comet);
        comet.set(-1);
        woundLight.set(0);
        hour.set(0);
        cancelAnimation(lit);
        lit.set(target);
      }
      const span = heldWaveMs(target);
      wave.set(withTiming(stage === 'held' ? 1 : 0, {
        duration: stage === 'held' ? span : Math.min(240, span), easing: Easing.linear, ...never,
      }));
      return;
    }
    if (stage === 'running' && target < last.target) {
      // Kronometrede dakika doldu: dolu halka söner, yeni dakika 12'den başlar.
      woundLight.set(last.target);
      level.set(1);
      level.set(withTiming(0, { duration: 160, easing: MOTION_CURVES.move, ...never }, (finished) => {
        if (!finished) return;
        woundLight.set(0);
        level.set(setLevel);
      }));
      cancelAnimation(lit);
      lit.set(target);
      return;
    }
    if (stage !== 'set') {
      if (target !== last.target) lit.set(withTiming(target, { duration: Math.abs(target - last.target) > 1 ? REWIND_MS : 180, easing: MOTION_CURVES.move, ...never }));
      return;
    }
    if (wound === last.wound) return;
    woundLight.set(windingUp ? withTiming(wound, { duration: WIND_UP_MS, easing: windUpEase, ...never })
      : turning ? withTiming(wound, { duration: 60, easing: Easing.linear, ...never })
        : withSpring(wound, { ...MOTION_SPRINGS.gentle, overshootClamping: true, ...never }));
  }, [away, comet, hour, paintKey, lapMs, level, lit, melt, reducedMotion, setLevel, stage, target, turning, wave, windingUp, wound, woundLight]);

  // Açık Hava'da kurulan süre ile geçen süre ayrı renktedir: iki halka, tek ışık kuralı.
  const none = useSharedValue(0);
  const woundOnly = useMemo(() => ({ ...values, lit: none }), [none, values]);
  const litOnly = useMemo(() => ({ ...values, wound: none, hour: none }), [none, values]);
  const base = useMemo(() => ({ lit: idle, idle, light: '#FFFFFF', dark: isDark }), [idle, isDark]);
  const trail = useMemo(() => prism ? prismTrail(isDark) : [activeColor], [activeColor, isDark, prism]);
  const prismColors = useMemo(() => spectrum(isDark), [isDark]);
  const orbit = useAnimatedStyle(() => {
    const at = comet.get();
    return {
      opacity: at < 0 ? 0 : interpolate(at, [0, 1.4, DIAL_SEGMENTS, DIAL_SEGMENTS + 2], [0, 1, 1, 0], 'clamp'),
      transform: [{ rotate: `${Math.min(DIAL_SEGMENTS, prism ? at : Math.round(at)) * DEGREES}deg` }],
    };
  }, [prism]);

  if (air) {
    const tone = toneOf(paintKey);
    return (
      <View style={{ width: size, height: size }}>
        <Animated.View pointerEvents="none" aria-hidden style={[haloLook(size, isDark), { opacity: running && tone === 'focus' ? 1 : 0.5 }, HALO_FADE]} />
        <WaterGlobe size={size} tone={tone} dark={isDark} quick={turning} live={live}
          level={away || tone === 'done' ? 1 : waterLevel({ stage, wound, pastHour, progress: stage === 'set' ? 0 : progressRatio, fills })} />
        <BeadRing size={size} />
        <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
          <Ring colors={activeColor} values={woundOnly} size={size} dark={isDark} cut={false} bead={fills ? 'lit' : 'set'} role="only" />
          <Ring colors={activeColor} values={litOnly} size={size} dark={isDark} cut={false} bead={tone === 'done' ? 'done' : 'lit'} role="only" />
        </View>
        <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, orbit]}>
          <BeadTrail size={size} />
        </Animated.View>
        <PufBuddy dial={size} stage={stage} tone={tone} progress={progressRatio} dark={isDark} live={live} counts={!fills} />
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size }}>
      {prism && <PrismPool running={running} progress={target / DIAL_SEGMENTS} color={palette.primary} strength={isDark ? 0.34 : 0.17} />}
      <SegmentDial size={size} lit={0} wound={0} cut={prism} colors={base} />
      <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
        {leaving !== null && <Ring colors={leaving} values={inked} size={size} dark={isDark} cut={prism} role="going" />}
        <Ring colors={prism ? prismColors : activeColor} values={inked} size={size} dark={isDark} cut={prism}
          role={leaving === null ? 'only' : 'coming'} />
      </View>
      <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, orbit]}>
        <LightTrail size={size} colors={trail} long={prism} />
      </Animated.View>
    </View>
  );
});
