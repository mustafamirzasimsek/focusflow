import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';

const STEP = 360 / DIAL_SEGMENTS;
const CENTER = 100;

/** Merkeze doğru daralan dilim: iç ve dış yarıçap, iç ve dış yarım genişlik. */
const baton = (inner: number, outer: number, slim: number, wide: number, from = -1, to = 1) =>
  `M${CENTER + slim * from} ${CENTER - inner}L${CENTER + wide * from} ${CENTER - outer}L${CENTER + wide * to} ${CENTER - outer}L${CENTER + slim * to} ${CENTER - inner}Z`;

const SHAPES = {
  body: baton(76.5, 91.5, 2.75, 3.5),
  halo: baton(75, 93, 4.4, 5.4),
  tip: baton(88.6, 91.2, 2.7, 2.95),
  facet: baton(74, 93.5, 3.7, 4.9),
  bright: baton(74, 93.5, 3.7, 4.9, -1, 0),
  edge: baton(91.6, 93.4, 4.3, 4.6),
};

export interface DialColors {
  /** Yanan dilim. Prizma kadranda her dilim kendi rengini alır. */
  lit: string | readonly string[];
  idle: string;
  /** Dilimin ışık alan ucu. */
  light: string;
  dark: boolean;
}

/**
 * 24 dilimli kadran. Yanan dilimler doludur, kurulmuş süre yarı ışıktadır, gerisi yuvasında söner.
 * `cut` dilimleri iki yüzlü kristal gibi keser; Ultra temalar bunu kullanır.
 */
export const SegmentDial = React.memo(function SegmentDial({ size, lit, wound, cut = false, colors }: {
  size: number;
  lit: number;
  /** Çalışmadan önce kurulan süre, dilim olarak. */
  wound: number;
  cut?: boolean;
  colors: DialColors;
}) {
  const { idle, light, dark } = colors;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" testID="precision-focus-dial">
      {[0, 90, 180, 270].map((turn) => (
        <Path key={turn} d={`M${CENTER} 1.6V5.4`} stroke={idle} strokeWidth={1.7} strokeLinecap="round"
          opacity={dark ? 0.7 : 0.55} transform={`rotate(${turn}, ${CENTER}, ${CENTER})`} />
      ))}
      {Array.from({ length: DIAL_SEGMENTS }, (_, index) => {
        const on = index < lit;
        const set = !on && index < wound;
        const color = typeof colors.lit === 'string' ? colors.lit : colors.lit[index % colors.lit.length];
        const major = index % 6 === 0;
        return (
          <G key={index} transform={`rotate(${index * STEP}, ${CENTER}, ${CENTER})`}
            testID={on ? 'precision-dial-active' : 'precision-dial-inset'}>
            {on && <Path d={SHAPES.halo} fill={color} opacity={dark ? 0.2 : 0.1} />}
            <Path
              d={cut ? SHAPES.facet : SHAPES.body}
              fill={on || set ? color : idle}
              fillOpacity={on ? 1 : set ? (dark ? 0.42 : 0.34) : cut ? 0.13 : major ? 0.34 : 0.2}
              stroke={on || set ? color : idle}
              strokeOpacity={on ? 1 : set ? 0.62 : cut ? 0.4 : 0.3}
              strokeWidth={cut ? 0.6 : 1.1}
              strokeLinejoin="round"
            />
            {cut && <Path d={SHAPES.bright} fill={light} opacity={on ? 0.34 : set ? 0.2 : 0.1} />}
            <Path d={cut ? SHAPES.edge : SHAPES.tip} fill={light} opacity={on ? (dark ? 0.62 : 0.42) : set ? 0.26 : cut ? 0.28 : 0.12} />
          </G>
        );
      })}
    </Svg>
  );
});

/** Tek bir yanan dilimin kendi küçük tuvali; kadranın tamamı kadar resim tutmaz. */
const SLICE = { x: 92, y: 4, w: 16, h: 25 };
export const LitSlice = React.memo(function LitSlice({ size, index, color, light, dark, cut }: {
  size: number; index: number; color: string; light: string; dark: boolean; cut: boolean;
}) {
  const unit = size / 200;
  return (
    <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${index * STEP}deg` }] }]}>
      <Svg width={SLICE.w * unit} height={SLICE.h * unit} viewBox={`${SLICE.x} ${SLICE.y} ${SLICE.w} ${SLICE.h}`}
        style={{ position: 'absolute', left: SLICE.x * unit, top: SLICE.y * unit }}>
        <Path d={SHAPES.halo} fill={color} opacity={dark ? 0.2 : 0.1} />
        <Path d={cut ? SHAPES.facet : SHAPES.body} fill={color} stroke={color} strokeWidth={cut ? 0.6 : 1.1} strokeLinejoin="round" />
        {cut && <Path d={SHAPES.bright} fill={light} opacity={0.34} />}
        <Path d={cut ? SHAPES.edge : SHAPES.tip} fill={light} opacity={dark ? 0.62 : 0.42} />
      </Svg>
    </View>
  );
});

const TRAIL = [1, 0.52, 0.24] as const;
const PRISM_TRAIL = [1, 0.86, 0.7, 0.54, 0.38, 0.22, 0.1] as const;

/** Kadranı dolaşan ışığın başı ve kuyruğu. Dönmeyi, saran görünüm yapar; baş saat 12'dedir. */
export const LightTrail = React.memo(function LightTrail({ size, colors, long }: {
  size: number; colors: readonly string[]; long: boolean;
}) {
  const unit = size / 200;
  const bar = { width: 7 * unit, height: 17.5 * unit, top: 7.5 * unit };
  return (long ? PRISM_TRAIL : TRAIL).map((opacity, index) => (
    <View key={opacity} style={[StyleSheet.absoluteFill, styles.spoke, { transform: [{ rotate: `${-index * STEP}deg` }] }]}>
      <View style={[styles.bar, bar, { opacity, backgroundColor: colors[Math.min(index, colors.length - 1)] }]} />
    </View>
  ));
});

/** Tam dönen ışıkta beyaz baş, arkasında ışığın ayrılan renkleri. */
export function prismTrail(dark: boolean): readonly string[] {
  const colors = spectrum(dark);
  return ['#FFFFFF', ...[1, 4, 8, 12, 17, 22].map((at) => colors[at])];
}

const styles = StyleSheet.create({
  spoke: { alignItems: 'center' },
  bar: { position: 'absolute', borderRadius: 1.5 },
});

/** Prizmadan çıkan ışık: buz mavisinden güle, oradan altına. Her dilime bir renk. */
const SPECTRUM = {
  dark: ['#8FE6FF', '#9CC4FF', '#B5A8FF', '#D79BFA', '#FF9CCB', '#FFB79B', '#FFE1A3'],
  light: ['#1F7FA8', '#3B68BE', '#6251C0', '#8F45AE', '#B53F7C', '#B9563A', '#9A6B14'],
} as const;

export function spectrum(dark: boolean): readonly string[] {
  const stops = SPECTRUM[dark ? 'dark' : 'light'];
  return Array.from({ length: DIAL_SEGMENTS }, (_, index) => {
    const place = (index / (DIAL_SEGMENTS - 1)) * (stops.length - 1);
    const from = Math.min(stops.length - 2, Math.floor(place));
    const ratio = place - from;
    return '#' + [1, 3, 5].map((at) => {
      const a = Number.parseInt(stops[from].slice(at, at + 2), 16);
      const b = Number.parseInt(stops[from + 1].slice(at, at + 2), 16);
      return Math.round(a + (b - a) * ratio).toString(16).padStart(2, '0');
    }).join('');
  });
}
