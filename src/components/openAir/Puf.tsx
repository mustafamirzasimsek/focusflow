import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, ReduceMotion, type SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { mascotBlinkAt } from '@/components/onboarding/mascotBlink';
import { gestureLift, gestureProgress, greetSmile, MASCOT_BLINK_AT, MASCOT_GESTURE, MASCOT_LOOP_MS, tailBeat } from '@/components/onboarding/mascotMoments';
import type { OnboardingSceneId } from '@/components/onboarding/onboardingData';
import type { MascotPose } from '@/components/onboarding/useMascotMoments';
import { MOTION_CURVES, useMotionPreference } from '@/theme/motion';
import { PUF_ART, PUF_JOINTS, type PufPart } from './pufArt';
import { pufStroke } from './pufPlace';

export type PufLook = 'day' | 'night' | 'sea';
export type PufMood = 'open' | 'focus' | 'asleep' | 'happy' | 'curious';

const [FROM, TO] = MASCOT_GESTURE.puf;
const BLINK_AT = MASCOT_BLINK_AT.puf;
/** Duruşlar: uyurken burnu biraz aşağıda, sevinirken yukarıda. */
const LEAN: Record<PufMood, number> = { open: 0, focus: 4, asleep: 7, happy: -11, curious: -7 };
const TAIL_SWING = 8;
const FIN_SWING = 11;

function moodOf(scene: OnboardingSceneId, celebrating: boolean): PufMood {
  if (celebrating || scene === 'progress' || scene === 'finish') return 'happy';
  if (scene === 'breaks') return 'asleep';
  if (scene === 'focus') return 'focus';
  return scene === 'tasks' || scene === 'dates' ? 'curious' : 'open';
}

type PartStyle = React.ComponentProps<typeof Animated.View>['style'];

/** Çizimin bir parçası, 360 birimlik karedeki kendi yerinde. */
function Part({ part, size }: { part: PufPart; size: number }) {
  const [x, y, width, height] = part.box;
  return <Image source={part.source} resizeMode="stretch" fadeDuration={0} style={[styles.free, { left: x * size, top: y * size, width: width * size, height: height * size }]} />;
}

const joint = ([x, y]: readonly [number, number]) => ({ transformOrigin: `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%` });
const DOT_FADE = { transitionProperty: 'opacity', transitionDuration: 1100, transitionTimingFunction: 'ease-out' } as const;

/** Tek ışıkta çizilmiş Puf. Kuyruk gövdenin arkasında, yakın yüzgeç önündedir; eklem yerleri yumuşak kesilmiştir. */
const Body = React.memo(function Body({ size, look, mood, dots, alive, tail, fin, closed, smile }: {
  size: number; look: PufLook; mood: PufMood; dots: number;
  /** Durgun maskota göz kırpma ve gülümseme parçaları yüklenmez. */
  alive: boolean;
  tail: PartStyle; fin: PartStyle; closed: PartStyle; smile: PartStyle;
}) {
  const art = PUF_ART[look];
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, joint(PUF_JOINTS.tail), tail]}><Part part={art.tail} size={size} /></Animated.View>
      <Part part={art.body} size={size} />
      {([art.dot1, art.dot2, art.dot3] as const).map((dot, index) => alive || dots > index ? (
        <Animated.View key={index} style={[StyleSheet.absoluteFill, { opacity: dots > index ? 1 : 0 }, DOT_FADE]}><Part part={dot} size={size} /></Animated.View>
      ) : null)}
      {mood === 'focus' && 'focus' in art ? <Part part={art.focus} size={size} /> : null}
      {mood === 'curious' && 'curious' in art ? <Part part={art.curious} size={size} /> : null}
      {alive || mood === 'asleep' ? <Animated.View style={[StyleSheet.absoluteFill, mood === 'asleep' ? styles.shown : closed]}><Part part={art.closed} size={size} /></Animated.View> : null}
      {'happy' in art && (alive || mood === 'happy') ? <Animated.View style={[StyleSheet.absoluteFill, mood === 'happy' ? styles.shown : smile]}><Part part={art.happy} size={size} /></Animated.View> : null}
      <Animated.View style={[StyleSheet.absoluteFill, joint(PUF_JOINTS.fin), fin]}><Part part={art.fin} size={size} /></Animated.View>
    </>
  );
});

/**
 * Puf — Açık Hava'nın yunus yavrusu. Başka hiçbir temada yoktur. Gökte yüzer, odakta dalar, molada uyur.
 * `pose` verilirse sürekli oynamaz, yalnız kısa hareketlerini yapar; selam verirken gülümser.
 */
export const Puf = React.memo(function Puf({ size, look, scene = 'welcome', mood: asked, dots, under, still = false, celebrating = false, proCrown = false, pose, depth }: {
  size: number;
  look: PufLook;
  scene?: OnboardingSceneId;
  /** Verilirse sahnenin yüzü yerine bu yüz görünür. */
  mood?: PufMood;
  /** Yanan benek sayısı. Verilmezse gece üçü de yanar, gündüz hiçbiri. */
  dots?: number;
  /** Suyun altındaki ışığı da taşır; `true` olunca gündüz ışığı ona karışır. */
  under?: boolean;
  still?: boolean;
  celebrating?: boolean;
  proCrown?: boolean;
  pose?: MascotPose;
  /** Dalış yolundaki yeri: yoldayken kuyruğunu vurarak gider. */
  depth?: SharedValue<number>;
}) {
  const { reducedMotion } = useMotionPreference();
  const mood = asked ?? moodOf(scene, celebrating);
  const enabled = !still && !reducedMotion;
  const looping = enabled && !pose;
  const loop = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(loop);
    loop.set(0);
    if (looping) loop.set(withRepeat(withTiming(1, { duration: MASCOT_LOOP_MS.puf, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(loop);
  }, [loop, looping]);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!celebrating || !enabled) return;
    pulse.set(withSequence(ReduceMotion.Never, withTiming(1.09, { duration: 130, reduceMotion: ReduceMotion.Never }),
      withTiming(1, { duration: 260, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never })));
    return () => { cancelAnimation(pulse); pulse.set(1); };
  }, [celebrating, enabled, pulse]);

  const phase: SharedValue<number> = pose ? pose.phase : loop;
  const strength = pose?.strength;
  const lean = LEAN[mood];
  const calm = mood === 'asleep' ? 0.4 : 1;

  const swim = useAnimatedStyle(() => {
    const p = enabled ? phase.get() : 0;
    const u = gestureProgress(p, FROM, TO);
    const lift = strength ? strength.get() * gestureLift(u) : Math.sin(Math.PI * 2 * p);
    const roll = strength ? -10 * lift : 1.6 * Math.sin(Math.PI * 4 * p);
    return { transform: [{ translateY: (strength ? -0.055 : -0.035) * size * lift * calm }, { rotate: `${lean + roll * calm}deg` }, { scale: pulse.get() }] };
  }, [calm, enabled, lean, phase, pulse, size, strength]);
  const tail = useAnimatedStyle(() => {
    const p = enabled ? phase.get() : 0;
    const beat = strength ? strength.get() * tailBeat(gestureProgress(p, FROM, TO)) : 0.8 * Math.sin(Math.PI * 6 * p);
    return { transform: [{ rotate: `${TAIL_SWING * beat * calm + (depth ? pufStroke(depth.get()).tail : 0)}deg` }] };
  }, [calm, depth, enabled, phase, strength]);
  const fin = useAnimatedStyle(() => {
    const p = enabled ? phase.get() : 0;
    const wave = strength ? strength.get() * gestureLift(gestureProgress(p, FROM, TO)) : 0.55 * Math.sin(Math.PI * 4 * p);
    return { transform: [{ rotate: `${FIN_SWING * wave * calm + (depth ? pufStroke(depth.get()).fin : 0)}deg` }] };
  }, [calm, depth, enabled, phase, strength]);

  // Göz kapağı turun çoğunda kıpırdamaz; değer yalnız değişince yazılır.
  const lid = useSharedValue(0);
  const grin = useSharedValue(0);
  useAnimatedReaction(() => mascotBlinkAt(enabled ? phase.get() : 0, BLINK_AT), (now, before) => { if (now !== before) lid.set(now); }, [enabled, phase]);
  const smiles = strength !== undefined && enabled && (mood === 'open' || mood === 'curious');
  useAnimatedReaction(
    () => smiles && strength && strength.get() > 0.9 ? greetSmile(gestureProgress(phase.get(), FROM, TO)) : 0,
    (now, before) => { if (now !== before) grin.set(now); }, [phase, smiles, strength]);
  const closed = useAnimatedStyle(() => ({ opacity: lid.get() }));
  const smile = useAnimatedStyle(() => ({ opacity: grin.get() }));

  const lit = dots ?? (look === 'night' ? 3 : 0);
  const shared = { size, mood, dots: lit, alive: enabled, tail, fin, closed, smile };
  return (
    <View pointerEvents="none" aria-hidden testID={`puf-${look}-${mood}`} style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, swim]}>
        {under === undefined || look !== 'day' ? <Body look={look} {...shared} /> : (
          <>
            <Body look="day" {...shared} />
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: under ? 1 : 0 }, WATERLINE]}><Body look="sea" {...shared} /></Animated.View>
          </>
        )}
        {proCrown ? (
          <Svg width={size} height={size} viewBox="0 0 120 120" style={StyleSheet.absoluteFill}>
            <Path transform="translate(16 13) rotate(13 60 24)" d="M49 24l-3-11 8 4 6-8 6 8 8-4-3 11Z" fill="#FFC53D" stroke="#A85B00" strokeWidth={1.3} strokeLinejoin="round" />
            <Circle cx={77.4} cy={29.4} r={1.5} fill="#FFFFFF" />
          </Svg>
        ) : null}
      </Animated.View>
    </View>
  );
});

/** Suya girince suyun ışığı gündüz ışığının üstüne gelir, çıkınca silinir. */
const WATERLINE = { transitionProperty: 'opacity', transitionDuration: 700, transitionTimingFunction: 'ease-in-out' } as const;

const styles = StyleSheet.create({ free: { position: 'absolute' }, shown: { opacity: 1 } });
