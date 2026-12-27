import React, { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Polygon, Rect } from 'react-native-svg';
import { useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { PALETTES } from '@/theme/tokens';
import type { ThemeMode } from '@/types/todo';
import { ButiMascot } from './ButiMascot';
import { Puf } from '@/components/openAir/Puf';
import type { CompanionId, MascotId } from './mascotChoices';
import type { OnboardingSceneId } from './onboardingData';
import { useCompanion } from '@/context/MascotContext';
import { useMascotSignature } from './mascotMotion';
import type { MascotPose } from './useMascotMoments';

const AnimatedG = Animated.createAnimatedComponent(G);

const accent = { klasik: '#3B62C5', bios: '#A9BBFF', amber: '#E9AF5A', sage: '#557F69', lilac: '#8161B7', peach: '#C65D49', rose: '#BD668B', liquid: '#4486BB', 'ultra-liquid': '#A3E3FA', 'ultra-liquid-light': '#2E508E', 'open-air': '#1E9DE1', 'open-air-night': '#8CF5DE' } satisfies Record<ThemeMode, string>;

function ThemeDetail({ mode }: { mode: ThemeMode }) {
  const c = accent[mode];
  switch (mode) {
    case 'klasik': return <G><Path d="M-8 1Q0-10 8 1L4 6H-4Z" fill={c}/><Path d="M-4 1Q0-4 4 1" fill="none" stroke="#FFFDF3" strokeWidth={1.7} strokeLinecap="round"/></G>;
    case 'bios': return <G><Path d="M4-7A8 8 0 1 0 7 6 8 8 0 0 1 4-7Z" fill={c}/><Circle cx={7} cy={-5} r={1.7} fill={c}/></G>;
    case 'amber': return <G><Polygon points="0,-9 8,-3 8,4 0,9 -8,4 -8,-3" fill={c}/><Path d="M-5-3H5M-5 0H5M-3 3H3" fill="none" stroke="#57340E" strokeWidth={1.4} strokeLinecap="round"/></G>;
    case 'sage': return <G><Path d="M-7 7Q-7-7 9-8Q10 7-7 7Z" fill={c}/><Path d="M-5 5L5-4" fill="none" stroke="#EFF9E6" strokeWidth={1.6} strokeLinecap="round"/></G>;
    case 'lilac': return <G><Path d="M-7 5A4 4 0 0 1-7-3A6 6 0 0 1 4-5A5 5 0 0 1 6 5Z" fill={c}/><Circle cx={3} cy={-2} r={1.2} fill="#F9EEFF"/></G>;
    case 'peach': return <G><Circle cy={1} r={7} fill={c}/><Path d="M0-5Q0-10 6-9M-3 0Q0 3-1 6" fill="none" stroke="#FFE0B9" strokeWidth={1.5} strokeLinecap="round"/></G>;
    case 'rose': return <G><Path d="M-1 0C-6-8-12-6-10 1C-10 7-4 5-1 2M1 0C6-8 12-6 10 1C10 7 4 5 1 2" fill="#ECA9C3" stroke={c} strokeWidth={1.5}/><Rect x={-3} y={-3} width={6} height={7} rx={2} fill={c}/><Circle cy={-1} r={0.9} fill="#FFF4F8"/></G>;
    case 'open-air':
    case 'open-air-night': return <G><Circle r={8} fill={c} opacity={0.32}/><Circle r={8} fill="none" stroke={c} strokeWidth={1.7}/><Path d="M-4.600-1.200A5 5 0 0 1-1-4.700" fill="none" stroke="#FFFFFF" strokeWidth={2.200} strokeLinecap="round"/><Circle cx={3} cy={3.200} r={1.100} fill="#FFFFFF"/></G>;
    case 'ultra-liquid-light':
    case 'ultra-liquid':
    case 'liquid': return <G><Polygon points="0,-9 9,0 0,9 -9,0" fill="#B9E5FF" stroke={c} strokeWidth={1.4}/><Path d="M0-6L-5 0 0 5" fill="none" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round"/><Path d="M0 5L5 0 1-2" fill="none" stroke={PALETTES[mode].ink} strokeWidth={1} opacity={0.38}/></G>;
  }
}

function NewAvatar({ id, size, still, celebrating, mode, scene, proCrown, pose }: { id: Exclude<MascotId, 'buti'>; size: number; still: boolean; celebrating: boolean; mode: ThemeMode; scene: OnboardingSceneId; proCrown: boolean; pose?: MascotPose }) {
  const { reducedMotion } = useMotionPreference();
  const motion = useMascotSignature(id, !still, size, pose);
  const happy = celebrating || scene === 'progress' || scene === 'launch';
  const pulse = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(pulse);
    pulse.set(1);
    if (celebrating && !still && !reducedMotion) pulse.set(withSequence(withTiming(1.08, { duration: 125 }), withTiming(1, { duration: 235, easing: Easing.out(Easing.cubic) })));
    return () => cancelAnimation(pulse);
  }, [celebrating, pulse, reducedMotion, still]);
  const movement = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const p = PALETTES[mode];
  const c = accent[mode];
  const shell = p.isDark ? p.surfaceElevated : id === 'luma' ? '#FAE5CE' : id === 'miso' ? '#E4F0DA' : '#E0EBFC';
  const face = p.isDark ? p.surfaceSecondary : '#FAF9F4';
  const rim = p.isDark ? p.bevelLight : '#334155';
  const eyes = p.isDark ? p.ink : '#233044';
  return <Animated.View style={motion.spriteStyle}><Animated.View style={movement}>
    <Animated.View testID={`mascot-signature-${id}`} pointerEvents="none" style={[StyleSheet.absoluteFill, motion.accentStyle]}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {id === 'luma' ? <>
        <Path d="M27 55Q16 36 26 24Q39 26 48 42M72 42Q81 26 94 24Q104 36 93 55" fill={shell} stroke={rim} strokeWidth={3} strokeLinejoin="round"/>
        <Path d="M28 33 42 44 31 47Z M92 33 78 44 89 47Z" fill={c} opacity={0.57}/>
        </> : id === 'miso' ?
        <Path d="M59 37Q53 23 42 19Q38 12 49 14Q57 15 61 27Q66 15 79 15Q84 24 62 36" fill={c} stroke={rim} strokeWidth={2} strokeLinejoin="round"/>
        : <>
        <Path d="M25 67Q10 69 15 78Q24 92 69 93Q96 92 105 81Q110 74 95 70" fill="none" stroke={c} strokeWidth={4} strokeLinecap="round"/>
          <Circle cx={23} cy={80} r={3.5} fill={c}/><Circle cx={96} cy={85} r={2} fill={c}/>
        </>}
      </Svg>
    </Animated.View>
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Rect x={31} y={102} width={58} height={5} rx={2.5} fill={p.bgSecondary}/>
      {id === 'luma' ? <>
        <Path d="M24 57C24 43 41 35 60 35S96 43 96 57C96 79 82 91 60 95 38 91 24 79 24 57Z" fill={shell} stroke={rim} strokeWidth={3}/>
        <Path d="M30 66Q47 64 60 77Q73 64 90 66Q83 87 60 92Q37 87 30 66Z" fill={face}/>
        <Polygon points="56,68 60,72 64,68" fill={eyes}/>
      </> : id === 'miso' ? <>
        <Path d="M27 65C27 47 39 35 60 35S93 47 93 65V76C93 89 81 96 60 96S27 89 27 76Z" fill={shell} stroke={rim} strokeWidth={3}/>
        <Rect x={34} y={53} width={52} height={29} rx={14.5} fill={face}/>
        <Rect x={40} y={92} width={14} height={6} rx={3} fill={c}/><Rect x={66} y={92} width={14} height={6} rx={3} fill={c}/>
      </> : <>
        <Circle cx={60} cy={60} r={34} fill={shell} stroke={rim} strokeWidth={3}/>
        <Path d="M31 51Q42 40 54 41" fill="none" stroke={p.isDark ? c : '#FFFFFF'} strokeWidth={3} strokeLinecap="round"/>
        <Rect x={34} y={49} width={52} height={30} rx={15} fill={face} stroke={c} strokeWidth={1.5}/>
      </>}
      <AnimatedG animatedProps={motion.opened}>
        {happy || scene === 'breaks' ? <Path d="M45 62Q49 56 53 62M67 62Q71 56 75 62" fill="none" stroke={eyes} strokeWidth={2.7} strokeLinecap="round"/> :
          <><Rect x={45} y={scene === 'focus' ? 58 : 55} width={7} height={scene === 'focus' ? 5 : 10} rx={2} fill={eyes}/><Rect x={68} y={scene === 'focus' ? 58 : 55} width={7} height={scene === 'focus' ? 5 : 10} rx={2} fill={eyes}/></>}
      </AnimatedG>
      <AnimatedG animatedProps={motion.closed}><Path d="M45 61h8m15 0h7" fill="none" stroke={eyes} strokeWidth={2.5} strokeLinecap="round"/></AnimatedG>
      {id !== 'luma' && <Path d={happy ? 'M55 68Q60 75 65 68' : 'M56 69Q60 72 64 69'} fill="none" stroke={eyes} strokeWidth={1.9} strokeLinecap="round"/>}
      {proCrown && <G><Path d="M49 24l-3-11 8 4 6-8 6 8 8-4-3 11Z" fill={p.warning} stroke={rim} strokeWidth={1.6} strokeLinejoin="round"/><Circle cx={60} cy={17} r={1.5} fill={p.surfaceElevated}/></G>}
      <G transform={id === 'luma' ? 'translate(83 35) rotate(12)' : id === 'miso' ? 'translate(78 38) rotate(10)' : 'translate(83 36) rotate(10)'}><ThemeDetail mode={mode}/></G>
    </Svg></Animated.View></Animated.View>;
}

export const MascotAvatar = memo(function MascotAvatar({ id: override, size = 64, still = false, celebrating = false, scene = 'welcome', proCrown = false, pose }: {
  id?: CompanionId; size?: number; still?: boolean; celebrating?: boolean; scene?: OnboardingSceneId; proCrown?: boolean;
  /** Bütün gün ekranda duran maskot: sürekli oynamaz, `useMascotMoments` ile kısa hareketler yapar. */
  pose?: MascotPose;
}) {
  const companion = useCompanion();
  const id = override ?? companion;
  const { palette } = useAppTheme();
  const mode = palette.mode;
  return <View testID={`butino-mascot-${id}-${mode}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
    {id === 'puf' ? <Puf size={size} look={palette.isDark ? 'night' : 'day'} scene={scene} still={still} celebrating={celebrating} proCrown={proCrown} pose={pose} />
      : id === 'buti' ? <ButiMascot scene={scene} size={size} still={still} celebrating={celebrating} proCrown={proCrown} pose={pose}
      accessory={!proCrown && mode !== 'klasik' && mode !== 'rose' ? <G transform="translate(86 33) rotate(9)"><ThemeDetail mode={mode}/></G> : undefined} />
      : <NewAvatar id={id} size={size} still={still} celebrating={celebrating} mode={mode} scene={scene} proCrown={proCrown} pose={pose} />}
  </View>;
});
