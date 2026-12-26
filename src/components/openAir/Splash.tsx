import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { lightLayer } from '@/theme/material';
import { bubbleLook } from '@/theme/openAir/Bubbles';

const OUT = cubicBezier(0.12, 0.72, 0.3, 1);
/** Damlaların yönü (derece), yolu ve boyu; kürenin çapına oranla. Üstte seyrek, yanlarda uzun: su böyle sıçrar. */
const DROPS = [
  { turn: 8, way: 0.36, size: 0.05, wait: 20 }, { turn: 38, way: 0.42, size: 0.085, wait: 0 }, { turn: 64, way: 0.34, size: 0.04, wait: 40 },
  { turn: 92, way: 0.45, size: 0.065, wait: 10 }, { turn: 126, way: 0.32, size: 0.045, wait: 50 }, { turn: 158, way: 0.38, size: 0.07, wait: 20 },
  { turn: 200, way: 0.36, size: 0.05, wait: 30 }, { turn: 232, way: 0.33, size: 0.04, wait: 0 }, { turn: 266, way: 0.45, size: 0.075, wait: 20 },
  { turn: 296, way: 0.35, size: 0.045, wait: 50 }, { turn: 322, way: 0.42, size: 0.06, wait: 10 }, { turn: 346, way: 0.38, size: 0.035, wait: 40 },
] as const;

/** Onay değdiğinde küreden saçılan damlalar ve genişleyen tek bir su halkası. Bir kez oynar. */
export const Splash = React.memo(function Splash({ size, delay = 0, reach = 1 }: { size: number; delay?: number; reach?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.free, styles.ring, { left: size * 0.12, top: size * 0.12, width: size * 0.76, height: size * 0.76, borderRadius: size * 0.38 }, {
        animationName: { from: { opacity: 0.9, transform: [{ scale: 0.96 }] }, to: { opacity: 0, transform: [{ scale: 1.5 }] } },
        animationDuration: 760, animationDelay: delay, animationTimingFunction: OUT, animationFillMode: 'both',
      }]} />
      {DROPS.map(({ turn, way, size: share, wait }) => {
        const drop = Math.max(4, size * share);
        const angle = (turn * Math.PI) / 180;
        const from = size * 0.36, to = size * (0.36 + way * reach);
        const at = (distance: number, fall = 0) => [{ translateX: Math.sin(angle) * distance }, { translateY: -Math.cos(angle) * distance + fall }];
        return (
          <Animated.View key={turn} style={[styles.free, { left: (size - drop) / 2, top: (size - drop) / 2 }, {
            animationName: {
              '0%': { opacity: 0, transform: [...at(from), { scale: 0.4 }] },
              '10%': { opacity: 1 },
              '60%': { opacity: 1 },
              '100%': { opacity: 0, transform: [...at(to, size * 0.08), { scale: 0.86 }] },
            },
            animationDuration: 780, animationDelay: delay + wait, animationTimingFunction: OUT, animationFillMode: 'both',
          }]}>
            <View style={[bubbleLook(drop), DROP]} />
          </Animated.View>
        );
      })}
    </View>
  );
});

/** Damla baloncuktan doludur: içinden gökyüzü geçer. */
const DROP = {
  ...lightLayer('radial-gradient(circle at 34% 28%, #FFFFFF 0%, rgba(255, 255, 255, 0.3) 26%, rgba(140, 220, 252, 0.42) 58%, rgba(24, 128, 200, 0.62) 92%)'),
  boxShadow: 'inset 0px -1px 2px rgba(255, 255, 255, 0.95), 0px 2px 3px rgba(4, 60, 110, 0.3)',
};

const styles = StyleSheet.create({
  free: { position: 'absolute' },
  ring: { borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.95)', boxShadow: '0px 0px 0px 1px rgba(40, 150, 214, 0.4), inset 0px 0px 0px 1px rgba(40, 150, 214, 0.3)' },
});
