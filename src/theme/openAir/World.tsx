import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useAppData } from '@/context/AppDataContext';
import { lightLayer } from '@/theme/material';
import { useMotionPreference } from '@/theme/motion';
import { DEEP, daySky, MENISCUS, skyLayer, sunLayer } from './airSky';
import { ART } from './art';
import { CALM_MS, justArrived, useAwake, useWaking } from './awake';
import { BubbleBurst, BURST_MS, SlowBubbles } from './Bubbles';
import { meadowPlace } from './worldLayout';
import { DIVE_MS, MEADOW_HORIZON, PARALLAX, SURFACE_MS } from './worldScale';

const HIDDEN = {
  pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** Canlanan şey hızlı başlar, dura dura yavaşlar: esintinin dinmesi. */
const CALMING = cubicBezier(0.2, 0.55, 0.4, 1);
const RISE = cubicBezier(0.36, 0.06, 0.16, 1);
const FALL = cubicBezier(0.5, 0.04, 0.3, 1);
const SETTLE = cubicBezier(0.2, 0.9, 0.3, 1);
const CREST = 26;

/** Odak işlerken ekran suyun altındadır; duraklatınca, molada ve bitince yüzeye çıkılır. */
export function useDive(): boolean {
  const { isRunning, phase } = useAppData();
  return isRunning && phase === 'odak';
}

/** Dalga: ekranın enine göre üç tepe, iki yanda taşan pay. */
function crestPath(width: number): string {
  const step = width / 6;
  let d = `M0 ${CREST * 0.55}`;
  for (let index = 0; index < 6; index += 1) d += `q${step / 2} ${index % 2 ? CREST * 0.62 : -CREST * 0.62} ${step} 0`;
  return `${d}V${CREST + 2}H0Z`;
}

const Crest = React.memo(function Crest({ width, fill, line }: { width: number; fill: string; line: string }) {
  const path = crestPath(width);
  return (
    <Svg width={width} height={CREST + 2} viewBox={`0 0 ${width} ${CREST + 2}`}>
      <Path d={path} fill={fill} />
      <Path d={path.slice(0, path.indexOf('V'))} fill="none" stroke={line} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
});

/** Suyun seviyesi: `under` olunca ekranın altından yükselir. Hareket tarayıcının ve telefonun kendi motorundadır. */
function waterline(under: boolean, travel: number, still: boolean) {
  if (still) return { opacity: under ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 260 } as const;
  return {
    transform: [{ translateY: under ? 0 : travel }],
    transitionProperty: 'transform',
    transitionDuration: under ? DIVE_MS : SURFACE_MS,
    transitionTimingFunction: under ? RISE : FALL,
  } as const;
}

const Cloud = React.memo(function Cloud({ source, left, top, width, height, drift, turn, opacity = 1, still }: {
  source: (typeof ART)[keyof typeof ART]; left: number; top: number; width: number; height: number; drift: number; turn: number; opacity?: number; still: boolean;
}) {
  // Bir canlanmada sağa, sonrakinde geri süzülür; hiçbir zaman yerinden atlamaz.
  const out = turn % 2 === 1;
  const calm = still || turn === 0 ? { transform: [{ translateX: 0 }] } : {
    animationName: { from: { transform: [{ translateX: out ? 0 : drift }] }, to: { transform: [{ translateX: out ? drift : 0 }] } },
    animationDuration: CALM_MS, animationTimingFunction: CALMING, animationFillMode: 'both',
  } as const;
  return (
    <Animated.View key={turn} style={[styles.free, { left, top, width, height, opacity }, calm]}>
      <Image source={source} resizeMode="stretch" style={{ width, height }} />
    </Animated.View>
  );
});

/** Giriş: çayır yerine oturur, bulutlar kenardan süzülür. Mod her açıldığında bir kez. */
const arrive = (still: boolean, from: object, ms: number) => (still ? null : {
  animationName: { from, to: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }] } },
  animationDuration: ms, animationTimingFunction: SETTLE, animationFillMode: 'both',
} as const);

/**
 * Açık Hava'nın dünyası. Bütün sekmeler aynı gökyüzünün önünde durur; sekme değişince çayır ve bulutlar pencereden
 * bakar gibi biraz kayar. Gündüz gökyüzü saate göre değişir, gece kuzey ışığı vardır.
 */
export const World = React.memo(function World({ dark, hour, progress }: { dark: boolean; hour: number; progress?: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  const { reducedMotion } = useMotionPreference();
  useWaking();
  const turn = useAwake();
  const under = useDive();
  const place = meadowPlace(width, height);
  const horizon = 100 * (1 - (place.shown - place.height * MEADOW_HORIZON) / height);
  const sky = useMemo(() => daySky(hour), [hour]);
  const morning = Math.max(0, Math.min(1, (hour < 5 || hour > 21 ? 9 : hour) / 24));

  const near = useAnimatedStyle(() => ({ transform: [{ translateX: progress ? (1.5 - progress.get()) * PARALLAX : 0 }] }), [progress]);
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: progress ? (1.5 - progress.get()) * (PARALLAX / 3) : 0 }] }), [progress]);

  const scale = Math.max(1, Math.min(1.9, width / 390));
  const sun = 440 * scale;
  return (
    <View {...HIDDEN} testID="air-world" style={[StyleSheet.absoluteFill, styles.clip]}>
      {dark ? (
        <Animated.View style={[StyleSheet.absoluteFill, far]}>
          <Image source={ART.aurora} resizeMode="stretch" style={[styles.free, { left: -20, top: 0, width: width + 40, height: Math.max(height * 0.86, (width + 40) * 0.8) }]} />
          {turn > 0 && !reducedMotion && (
            <Animated.View key={turn} style={[styles.free, { left: -20, top: 0, width: width + 40, height: Math.max(height * 0.86, (width + 40) * 0.8) }, {
              animationName: {
                '0%': { opacity: 0, transform: [{ translateX: -26 }, { scaleX: 1.12 }] },
                '16%': { opacity: 0.5 }, '42%': { opacity: 0.16 }, '68%': { opacity: 0.42 },
                '100%': { opacity: 0, transform: [{ translateX: 30 }, { scaleX: 1.04 }] },
              },
              animationDuration: CALM_MS, animationTimingFunction: 'ease-in-out', animationFillMode: 'both',
            }]}>
              <Image source={ART.aurora} resizeMode="stretch" style={StyleSheet.absoluteFill} />
            </Animated.View>
          )}
        </Animated.View>
      ) : (
        <>
          <View style={[StyleSheet.absoluteFill, lightLayer(skyLayer(sky, horizon))]} />
          <View style={[styles.free, { left: morning * width - sun / 2 - 30 * scale, top: -sun * (0.34 + 0.2 * Math.sin(morning * Math.PI)), width: sun, height: sun }, lightLayer(sunLayer(sky))]} />
          <Animated.View style={[StyleSheet.absoluteFill, far]}>
            <Animated.View style={[StyleSheet.absoluteFill, arrive(reducedMotion, { opacity: 0, transform: [{ translateX: 70 }, { translateY: 0 }] }, 1900)]}>
              <Cloud source={ART.cloudA} left={width - 370 * scale} top={height * 0.065} width={470 * scale} height={219 * scale} drift={44} turn={turn} still={reducedMotion} />
              <Cloud source={ART.cloudB} left={-120 * scale} top={height * 0.35} width={300 * scale} height={129 * scale} drift={30} turn={turn} opacity={0.95} still={reducedMotion} />
              <Cloud source={ART.cloudB} left={width - 140 * scale} top={height * 0.5} width={230 * scale} height={99 * scale} drift={22} turn={turn} opacity={0.85} still={reducedMotion} />
            </Animated.View>
          </Animated.View>
        </>
      )}
      <Animated.View style={[styles.free, { left: place.left, bottom: place.bottom, width: place.width, height: place.height }, near]}>
        <Animated.View style={[StyleSheet.absoluteFill, arrive(reducedMotion, { opacity: 1, transform: [{ translateX: 0 }, { translateY: 64 }] }, 1300)]}>
          <Image source={dark ? ART.meadowNight : ART.meadow} resizeMode="stretch" style={{ width: place.width, height: place.height }} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.free, { left: 0, top: -CREST, width, height: height + CREST }, waterline(under, height + CREST + 12, reducedMotion)]}>
        <Crest width={width} fill={dark ? '#1C6C8A' : '#A6F1F8'} line={dark ? 'rgba(200, 255, 244, 0.9)' : 'rgba(255, 255, 255, 0.95)'} />
        <View style={[styles.free, styles.clip, { left: 0, right: 0, top: CREST, bottom: 0 }, lightLayer(DEEP[dark ? 'night' : 'day'])]}>
          <Image source={ART.caustic} resizeMode="stretch" style={[styles.free, {
            left: -width * 0.16, bottom: -30, width: width * 1.32, height: Math.min(260, height * 0.3), opacity: dark ? 0.2 : 0.36,
            transform: [{ perspective: 320 }, { rotateX: '46deg' }],
          }]} />
          <Rays turn={turn} width={width} height={height} dark={dark} still={reducedMotion} />
          {/* Gece ışık huzmesi başlığın arkasında başlamaz; yazı sakin suyun üstünde kalır. */}
          {dark && <View style={[styles.free, { left: 0, right: 0, top: 0, height: 150 }, lightLayer('linear-gradient(180deg, rgba(20, 84, 116, 0.94) 0%, rgba(20, 84, 116, 0.8) 46%, rgba(20, 84, 116, 0) 100%)')]} />}
          {under && !reducedMotion && <SlowBubbles width={width} height={height} turn={turn} />}
        </View>
      </Animated.View>
    </View>
  );
});

/** Yüzeyden süzülen ışık. Uyanıkken yavaşça salınır. */
const Rays = React.memo(function Rays({ turn, width, height, dark, still }: { turn: number; width: number; height: number; dark: boolean; still: boolean }) {
  const strength = dark ? 0.42 : 0.9;
  const out = turn % 2 === 1;
  const pose = (at: number) => ({ transform: [{ translateX: at * 16 }, { rotate: `${at * 2.2}deg` }] });
  return (
    <Animated.View key={turn} style={[styles.free, { left: -width * 0.14, top: -height * 0.04, width: width * 1.28, height: height * 1.06, opacity: strength }, still || turn === 0 ? pose(-1) : {
      animationName: { from: pose(out ? -1 : 1), to: pose(out ? 1 : -1) },
      animationDuration: CALM_MS, animationTimingFunction: CALMING, animationFillMode: 'both',
    } as const]}>
      <Image source={ART.rays} resizeMode="stretch" style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
});

/**
 * Dalış anı: ekranın önünden geçen su çizgisi ve yükselen baloncuklar. Kamera suya girer; çizgi, arkadaki suyun
 * yüzeyiyle aynı hızda yürür ve üst kenarı geçince söner.
 */
export const DiveFront = React.memo(function DiveFront({ dark }: { dark: boolean }) {
  const { width, height } = useWindowDimensions();
  const { reducedMotion } = useMotionPreference();
  const under = useDive();
  const [burst, setBurst] = useState(() => ({ under, id: justArrived() ? 1 : -1 }));
  // Moda girince ve her dalışta baloncuklar bir kez yükselir; yüzeye çıkarken yükselmez.
  if (burst.under !== under) setBurst({ under, id: under ? Math.abs(burst.id) + 1 : burst.id });
  const { id } = burst;
  useEffect(() => {
    if (id <= 0) return;
    const done = setTimeout(() => setBurst((now) => now.id === id ? { ...now, id: -id } : now), BURST_MS);
    return () => clearTimeout(done);
  }, [id]);
  if (reducedMotion) return null;
  const strip = Math.min(420, height * 0.56);
  return (
    <View {...HIDDEN} testID="air-dive" style={[StyleSheet.absoluteFill, styles.clip, styles.front]}>
      <Animated.View style={[styles.free, { left: 0, top: -CREST, width, height: strip + CREST }, {
        opacity: under ? 0 : 1,
        transform: [{ translateY: under ? 0 : height + CREST + 12 }],
        transitionProperty: ['transform', 'opacity'],
        transitionDuration: under ? [DIVE_MS, 260] : [SURFACE_MS, 90],
        transitionDelay: under ? [0, DIVE_MS * 0.62] : [0, 0],
        transitionTimingFunction: under ? RISE : FALL,
      }]}>
        <Crest width={width} fill={dark ? 'rgba(178, 255, 240, 0.6)' : 'rgba(214, 252, 255, 0.78)'} line="rgba(255, 255, 255, 0.95)" />
        <View style={[styles.free, { left: 0, right: 0, top: CREST, bottom: 0 }, lightLayer(MENISCUS[dark ? 'night' : 'day'])]} />
      </Animated.View>
      {id > 0 && <BubbleBurst key={id} width={width} height={height} />}
    </View>
  );
});

const styles = StyleSheet.create({
  free: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  front: { zIndex: 80 },
});
