import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { PALETTES } from '@/theme/tokens';
import { gestureLift, gestureProgress, gestureSway, MASCOT_GESTURE } from './mascotMoments';
import { useMascotSignature } from './mascotMotion';
import type { OnboardingSceneId } from './onboardingData';
import type { MascotPose } from './useMascotMoments';

const AnimatedG = Animated.createAnimatedComponent(G);

const [GESTURE_START, GESTURE_END] = MASCOT_GESTURE.buti;
/** Kısa hareketin ölçüsü: sahnenin sürekli salınımıyla aynı yükseklik ve eğim, durduğu açıdan başlar. */
const gestureSize = (scene: OnboardingSceneId) => scene === 'welcome' ? { rise: -4, left: -1.5, right: 4.5 }
  : scene === 'tasks' ? { rise: -2.5, left: 0, right: 1 }
  : scene === 'breaks' ? { rise: -5, left: -2, right: 2 }
  : { rise: -4, left: -2, right: 2 };

interface ButiMascotProps {
  accessory?: React.ReactNode;
  scene: OnboardingSceneId;
  size?: number;
  celebrating?: boolean;
  proCrown?: boolean;
  still?: boolean;
  /** Verilirse sürekli oynamaz, yalnız kısa hareketlerini yapar. */
  pose?: MascotPose;
}

/**
 * Buti — Butino'nun sade, taktil ve olgun konsol-küp yol arkadaşı.
 * Tüm 6 sahnede aynı silueti koruyarak yalnızca göz, duruş ve minimal detaylarla duygu verir.
 */
export function ButiMascot({
  scene,
  size = 112,
  celebrating = false,
  proCrown = false,
  still = false,
  accessory,
  pose,
}: ButiMascotProps) {
  // Maskot camdan değildir: yüzü ve gövdesi her görünümde dolu renktir.
  const palette = PALETTES[useAppTheme().palette.mode];
  const { reducedMotion } = useMotionPreference();
  const isRose = palette.mode === 'rose';
  const quiet = reducedMotion || still;
  const motionOff = quiet || pose !== undefined;
  const blink = useMascotSignature('buti', !quiet && !celebrating, size, pose);

  const floatY = useSharedValue(0);
  const tiltDeg = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(floatY);
    cancelAnimation(tiltDeg);
    cancelAnimation(scale);

    if (motionOff) {
      floatY.set(0);
      tiltDeg.set(scene === 'welcome' ? -2 : scene === 'tasks' ? 2 : 0);
      scale.set(1);
      return;
    }

    // Sahne girişinde hafif ve tok yerleşme
    scale.set(
      withSequence(
        withTiming(0.95, { duration: 90, easing: Easing.out(Easing.quad) }),
        withSpring(1, MOTION_SPRINGS.snappy)
      )
    );

    if (scene === 'welcome') {
      floatY.set(
        withRepeat(
          withTiming(-4, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
      tiltDeg.set(
        withRepeat(
          withSequence(
            withTiming(-3.5, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
            withTiming(2.5, { duration: 1100, easing: Easing.inOut(Easing.sin) })
          ),
          -1,
          true
        )
      );
    } else if (scene === 'tasks') {
      floatY.set(
        withRepeat(
          withTiming(-2.5, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
      tiltDeg.set(withSpring(3, MOTION_SPRINGS.gentle));
    } else if (scene === 'focus') {
      // Sakin, merkezde ve dikkat dağıtmayan nefes ritmi
      floatY.set(
        withRepeat(
          withTiming(-1.8, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
      tiltDeg.set(withSpring(0, MOTION_SPRINGS.gentle));
    } else if (scene === 'breaks') {
      // Yavaş, dingin dinlenme salınımı
      floatY.set(
        withRepeat(
          withTiming(-5, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
      tiltDeg.set(
        withRepeat(
          withSequence(
            withTiming(-2, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
            withTiming(2, { duration: 2200, easing: Easing.inOut(Easing.sin) })
          ),
          -1,
          true
        )
      );
    } else if (scene === 'progress') {
      // İlerlemeyi kutlayan yumuşak sekme
      floatY.set(
        withRepeat(
          withSequence(
            withTiming(-5.5, { duration: 540, easing: Easing.out(Easing.cubic) }),
            withTiming(0, { duration: 540, easing: Easing.in(Easing.cubic) }),
            withTiming(0, { duration: 900 })
          ),
          -1,
          false
        )
      );
      tiltDeg.set(withSpring(-2, MOTION_SPRINGS.gentle));
    } else {
      // finish
      floatY.set(
        withRepeat(
          withTiming(-4, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
      tiltDeg.set(withSpring(-2.5, MOTION_SPRINGS.snappy));
    }
  }, [floatY, motionOff, scale, scene, tiltDeg]);

  useEffect(() => {
    if (!celebrating || motionOff) return;
    scale.set(
      withSequence(
        withSpring(1.08, MOTION_SPRINGS.tactile),
        withSpring(1, MOTION_SPRINGS.snappy)
      )
    );
    tiltDeg.set(
      withSequence(
        withTiming(-6, { duration: 90 }),
        withTiming(5, { duration: 100 }),
        withSpring(0, MOTION_SPRINGS.snappy)
      )
    );
  }, [celebrating, motionOff, scale, tiltDeg]);

  const phase = pose?.phase;
  const strength = pose?.strength;
  const { rise, left, right } = gestureSize(scene);
  const bodyAnimatedStyle = useAnimatedStyle(() => {
    const progress = phase && !quiet ? gestureProgress(phase.get(), GESTURE_START, GESTURE_END) : 0;
    const gain = strength ? strength.get() : 0;
    return {
      transform: [
        { translateY: floatY.get() + gain * rise * gestureLift(progress) },
        { rotate: `${tiltDeg.get() + gain * gestureSway(progress, left, right)}deg` },
        { scale: scale.get() },
      ],
    };
  });

  const ledColor =
    scene === 'progress' || scene === 'breaks'
      ? palette.success
      : (scene === 'finish' || scene === 'launch') && celebrating
      ? palette.success
      : palette.brand.primary;

  const renderEyes = () => {
    if (scene === 'welcome') {
      return (
        <G>
          <Rect x={45} y={49} width={7} height={11} rx={3.5} fill={palette.ink} />
          <Rect x={68} y={49} width={7} height={11} rx={3.5} fill={palette.ink} />
          <Circle cx={47.5} cy={52} r={1.4} fill={palette.surfaceElevated} />
          <Circle cx={70.5} cy={52} r={1.4} fill={palette.surfaceElevated} />
          <Path
            d="M55 64.5 Q60 68 65 64.5"
            fill="none"
            stroke={palette.brand.primary}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </G>
      );
    }

    if (scene === 'tasks') {
      return (
        <G>
          {/* Gözler hafif sağ-aşağı, görev kartına bakıyor */}
          <Rect x={47} y={51} width={7} height={10} rx={3.5} fill={palette.ink} />
          <Rect x={70} y={51} width={7} height={10} rx={3.5} fill={palette.ink} />
          <Circle cx={51.2} cy={55.5} r={1.3} fill={palette.surfaceElevated} />
          <Circle cx={74.2} cy={55.5} r={1.3} fill={palette.surfaceElevated} />
          <Line
            x1={56}
            y1={65.5}
            x2={64}
            y2={65.5}
            stroke={palette.inkMuted}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </G>
      );
    }

    if (scene === 'focus') {
      return (
        <G>
          {/* Sakin, kararlı ve odaklanmış ince gözler */}
          <Rect x={43} y={53} width={11} height={5} rx={2.5} fill={palette.ink} />
          <Rect x={66} y={53} width={11} height={5} rx={2.5} fill={palette.ink} />
          <Rect x={53} y={64} width={14} height={2.5} rx={1.25} fill={palette.brand.primary} />
        </G>
      );
    }

    if (scene === 'breaks') {
      return (
        <G>
          {/* Dinlenen yumuşak kavisli gözler */}
          <Path
            d="M44 56 Q49 60.5 54 56"
            fill="none"
            stroke={palette.ink}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
          <Path
            d="M66 56 Q71 60.5 76 56"
            fill="none"
            stroke={palette.ink}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
          <Path
            d="M56 65 Q60 67.5 64 65"
            fill="none"
            stroke={palette.inkMuted}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </G>
      );
    }

    if (scene === 'progress') {
      return (
        <G>
          {/* Mutlu yukarı kavisli gözler */}
          <Path
            d="M44 57 Q49 50.5 54 57"
            fill="none"
            stroke={palette.ink}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Path
            d="M66 57 Q71 50.5 76 57"
            fill="none"
            stroke={palette.ink}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Path
            d="M54 63.5 Q60 68.5 66 63.5"
            fill="none"
            stroke={palette.success}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </G>
      );
    }

    // finish
    return (
      <G>
        <Path
          d="M44 56.5 Q49 50 54 56.5"
          fill="none"
          stroke={palette.ink}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Path
          d="M66 56.5 Q71 50 76 56.5"
          fill="none"
          stroke={palette.ink}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Path
          d="M53.5 63.5 Q60 69 66.5 63.5"
          fill="none"
          stroke={palette.brand.primary}
          strokeWidth={2.3}
          strokeLinecap="round"
        />
      </G>
    );
  };

  const renderSceneAccents = () => {
    if (scene === 'welcome') {
      return (
        <G>
          {/* Sağ el sallama çıkıntısı */}
          <Rect
            x={96}
            y={46}
            width={10}
            height={18}
            rx={5}
            transform="rotate(24 101 55)"
            fill={palette.surfaceElevated}
            stroke={palette.borderSubtle}
            strokeWidth={2}
          />
          {/* Minimal 4-köşeli karşılama kıvılcımı */}
          <Path
            d="M104 28 L106 33 L111 35 L106 37 L104 42 L102 37 L97 35 L102 33 Z"
            fill={palette.brand.primary}
          />
        </G>
      );
    }

    if (scene === 'tasks') {
      return (
        <G>
          {/* Aşağı-sağa görev kartını işaret eden küçük kol */}
          <Rect
            x={95}
            y={64}
            width={11}
            height={18}
            rx={5.5}
            transform="rotate(-32 100 73)"
            fill={palette.surfaceElevated}
            stroke={palette.borderSubtle}
            strokeWidth={2}
          />
          <Circle cx={108} cy={83} r={2.5} fill={palette.brand.primary} />
        </G>
      );
    }

    if (scene === 'breaks') {
      return (
        <G>
          {/* Sakin sıcak buhar çizgileri */}
          <Path
            d="M93 32 C90 27, 96 23, 93 18"
            fill="none"
            stroke={palette.warning}
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.8}
          />
          <Path
            d="M101 36 C98 31, 104 28, 101 23"
            fill="none"
            stroke={palette.inkMuted}
            strokeWidth={1.8}
            strokeLinecap="round"
            opacity={0.7}
          />
        </G>
      );
    }

    if (scene === 'progress') {
      return (
        <G>
          {/* Minimal geometrik başarı vurguları */}
          <Polygon points="20,30 23,34 20,38 17,34" fill={palette.success} />
          <Polygon points="102,26 105,30 102,34 99,30" fill={palette.brand.primary} />
          <Circle cx={99} cy={43} r={2} fill={palette.warning} />
        </G>
      );
    }

    if (scene === 'finish' || scene === 'launch') {
      return (
        <G>
          <Rect
            x={96}
            y={44}
            width={10}
            height={18}
            rx={5}
            transform="rotate(26 101 53)"
            fill={palette.surfaceElevated}
            stroke={palette.borderSubtle}
            strokeWidth={2}
          />
          <Polygon points="18,32 22,36 18,40 14,36" fill={palette.brand.primary} />
          <Polygon points="104,24 108,28 104,32 100,28" fill={palette.success} />
          {celebrating ? (
            <G>
              <Line
                x1={26}
                y1={20}
                x2={31}
                y2={25}
                stroke={palette.warning}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
              <Line
                x1={92}
                y1={19}
                x2={87}
                y2={24}
                stroke={palette.brand.primary}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </G>
          ) : null}
        </G>
      );
    }

    return null;
  };

  return (
    <View testID={isRose ? "buti-rose" : undefined} style={[styles.root, { width: size, height: size }]}>
      <Animated.View style={[styles.animatedWrap, bodyAnimatedStyle]}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          {/* Alt ince zemin gölgesi (mat, sıfır neon) */}
          <Rect
            x={34}
            y={104}
            width={52}
            height={5}
            rx={2.5}
            fill={palette.bgSecondary}
            opacity={0.9}
          />

          {/* Üst Cobalt kristal amblem (Butino imzası) + isteğe bağlı işlenmiş Pro taç halkası */}
          {proCrown ? (
            <G>
              <Path
                d="M44 21 Q60 6 76 21"
                fill="none"
                stroke={palette.brand.primaryBorder}
                strokeWidth={1.6}
                strokeLinecap="round"
              />
              <Polygon points="44,17 47,20 44,23 41,20" fill={palette.brand.primaryMuted} />
              <Polygon points="76,17 79,20 76,23 73,20" fill={palette.brand.primaryMuted} />
              <Circle cx={60} cy={5.5} r={2} fill={palette.warning} />
            </G>
          ) : null}
          <Line
            x1={60}
            y1={22}
            x2={60}
            y2={29}
            stroke={palette.borderSubtle}
            strokeWidth={2.2}
          />
          {isRose ? (
            <G>
              <Path
                d="M59 17 C54 13 49 11 47 15 C45 18 47 22 50 23 C53 23 56 22 59 20 Z M61 17 C66 13 71 11 73 15 C75 18 73 22 70 23 C67 23 64 22 61 20 Z"
                fill="#E6AABF"
                stroke={palette.brand.primary}
                strokeWidth={1.35}
              />
              <Path d="M49 17 Q53 16 57 19 M71 17 Q67 16 63 19" fill="none" stroke="#FFF6F1" strokeWidth={1.4} strokeLinecap="round" />
              <Rect x={56.5} y={15.5} width={7} height={7} rx={2.4} fill={palette.brand.primary} />
              <Circle cx={60} cy={18} r={1.2} fill={palette.primaryText} />
            </G>
          ) : (
            <G>
              <Polygon
                points="60,9 68,18 60,25 52,18"
                fill={palette.brand.primary}
                stroke={palette.brand.primaryBorder}
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
              <Polygon points="60,11 60,23 54,18" fill={palette.brand.primaryMuted} opacity={0.45} />
            </G>
          )}

          {/* İki küçük donanım ayağı */}
          <Rect
            x={36}
            y={92}
            width={14}
            height={8}
            rx={3.5}
            fill={palette.surfaceSecondary}
            stroke={palette.borderSubtle}
            strokeWidth={1.8}
          />
          <Rect
            x={70}
            y={92}
            width={14}
            height={8}
            rx={3.5}
            fill={palette.surfaceSecondary}
            stroke={palette.borderSubtle}
            strokeWidth={1.8}
          />

          {/* Sol yan minimal tutamak / kulakçık */}
          <Rect
            x={18}
            y={54}
            width={6}
            height={16}
            rx={3}
            fill={palette.surfaceSecondary}
            stroke={palette.borderSubtle}
            strokeWidth={1.8}
          />

          {/* Ana mat konsol-küp gövdesi */}
          <Rect
            x={24}
            y={28}
            width={72}
            height={66}
            rx={16}
            fill={isRose ? '#FFF6F1' : palette.surfaceElevated}
            stroke={palette.borderSubtle}
            strokeWidth={2}
          />

          {/* Üst ince donanım pahı */}
          <Line
            x1={38}
            y1={32}
            x2={82}
            y2={32}
            stroke={palette.bevelLight}
            strokeWidth={1.4}
            strokeLinecap="round"
            opacity={0.75}
          />

          {/* İç vizör ekranı */}
          <Rect
            x={34}
            y={40}
            width={52}
            height={36}
            rx={10}
            fill={palette.bgSecondary}
            stroke={palette.borderSubtle}
            strokeWidth={1.6}
          />

          {isRose && scene !== 'breaks' ? (
            <G fill="#DE91AD" opacity={0.64}>
              <Rect x={40} y={62} width={7} height={3} rx={1.5} />
              <Rect x={73} y={62} width={7} height={3} rx={1.5} />
            </G>
          ) : null}

          {/* Sahneye özel göz ve yüz ifadesi */}
          <AnimatedG animatedProps={blink.opened}>{renderEyes()}</AnimatedG>
          <AnimatedG animatedProps={blink.closed}>
            <Path d="M45 56h8m14 0h8m-17 9h4" fill="none" stroke={palette.ink} strokeWidth={2.3} strokeLinecap="round"/>
          </AnimatedG>

          {/* Alt kontrol paneli: durum LED'i + 2 ince ızgara çizgisi */}
          <Circle cx={40} cy={84.5} r={3} fill={ledColor} />
          <Line
            x1={68}
            y1={83}
            x2={82}
            y2={83}
            stroke={palette.inkSubtle}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
          <Line
            x1={72}
            y1={86.5}
            x2={82}
            y2={86.5}
            stroke={palette.inkSubtle}
            strokeWidth={1.6}
            strokeLinecap="round"
          />

          {/* Sahneye özel kol/aksesuar vurguları */}
          {renderSceneAccents()}
          {accessory}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
