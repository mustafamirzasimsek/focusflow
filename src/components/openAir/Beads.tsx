import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { lightLayer } from '@/theme/material';
import { DIAL_SEGMENTS } from '@/utils/dialSteps';

const STEP = 360 / DIAL_SEGMENTS;
/** Boncukların ortasından geçen çember ve boncuğun yarıçapı, 200 birimlik kadranda. Kol da bu çemberde yürür. */
const ORBIT = 84;
const RADIUS = 4.9;

export interface BeadTone { core: string; deep: string; glow: string }
/** Boş yuva berraktır; kurulan süre gök mavisi, geçen süre çimen yeşili, biten tur güneş rengi. */
export const BEADS = {
  set: { core: '#2AA2EA', deep: '#0B62B2', glow: '#A6F7FF' },
  lit: { core: '#7ED036', deep: '#38931B', glow: '#F2FFB0' },
  done: { core: '#FFBE36', deep: '#DE7F0C', glow: '#FFF9C4' },
  light: { core: '#FFFFFF', deep: '#C6F0FF', glow: '#FFFFFF' },
} as const satisfies Record<string, BeadTone>;

export function beadLook(size: number, tone: BeadTone | null): ViewStyle {
  const gloss = `radial-gradient(ellipse 62% 40% at 46% 22%, rgba(255, 255, 255, ${tone ? 0.92 : 0.98}) 0%, rgba(255, 255, 255, ${tone ? 0.5 : 0.7}) 48%, rgba(255, 255, 255, 0) 100%)`;
  return {
    width: size, height: size, borderRadius: size / 2,
    ...lightLayer(tone
      ? `${gloss}, radial-gradient(circle at 50% 100%, ${tone.glow} 0%, ${tone.core} 46%, ${tone.deep} 96%)`
      : `${gloss}, radial-gradient(circle at 50% 96%, rgba(255, 255, 255, 0.95) 0%, rgba(190, 228, 248, 0.66) 58%, rgba(120, 186, 226, 0.7) 100%)`),
    boxShadow: tone
      ? `0px 0px 0px 0.7px ${tone.deep}, 0px 1.5px 3px rgba(4, 50, 100, 0.38)`
      : '0px 0px 0px 0.7px rgba(18, 96, 158, 0.5), 0px 1px 2px rgba(4, 50, 100, 0.22)',
  };
}

/** Boncuğun eni tam, yeri yarım pikseldir; kesirli ölçüde yuvarlak boncuk yassı çizilir. */
const whole = (value: number) => Math.max(2, Math.round(value));
const half = (value: number) => Math.round(value * 2) / 2;

/** Kadranda bir boncuğun yeri. */
function seat(size: number, index: number, radius = RADIUS): ViewStyle {
  const unit = size / 200;
  const angle = (index * STEP * Math.PI) / 180;
  return {
    position: 'absolute',
    left: half((100 + Math.sin(angle) * ORBIT) * unit - whole(radius * 2 * unit) / 2),
    top: half((100 - Math.cos(angle) * ORBIT) * unit - whole(radius * 2 * unit) / 2),
  };
}

/** 24 cam boncuk. `tones` verilirse her boncuk kendi renginde doludur; verilmezse hepsi boş yuvadır. */
export const BeadRing = React.memo(function BeadRing({ size, tones }: { size: number; tones?: readonly BeadTone[] }) {
  const width = whole(RADIUS * 2 * (size / 200));
  return (
    <View testID="precision-focus-dial" style={{ width: size, height: size }}>
      {Array.from({ length: DIAL_SEGMENTS }, (_, index) => (
        <View key={index} testID={tones ? 'precision-dial-active' : 'precision-dial-inset'}
          style={[seat(size, index), beadLook(width, tones?.[index] ?? null)]} />
      ))}
    </View>
  );
});

/** Yanan tek boncuk; parlaklığını saran görünüm verir. */
export const LitBead = React.memo(function LitBead({ size, index, tone }: { size: number; index: number; tone: BeadTone }) {
  return <View style={[seat(size, index), beadLook(whole(RADIUS * 2 * (size / 200)), tone)]} />;
});

const TRAIL = [1, 0.82, 0.62, 0.42, 0.24, 0.1] as const;

/** Başlat'ta kadranı dolaşan ışık: ardında sönen damlalar bırakan parlak bir boncuk. Baş saat 12'dedir. */
export const BeadTrail = React.memo(function BeadTrail({ size }: { size: number }) {
  return TRAIL.map((opacity, index) => {
    const radius = RADIUS * (index === 0 ? 1.34 : 1.06 - index * 0.09);
    return <View key={opacity} style={[seat(size, -index, radius), beadLook(whole(radius * 2 * (size / 200)), BEADS.light), { opacity },
      index === 0 && styles.head]} />;
  });
});

/** Kurma kolu: boncukların arasında yürüyen küçük bir güneş. */
export function sunLook(size: number): ViewStyle {
  return {
    width: size, height: size, borderRadius: size / 2,
    ...lightLayer('radial-gradient(ellipse 60% 36% at 47% 22%, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.5) 52%, rgba(255, 255, 255, 0) 100%), '
      + 'radial-gradient(circle at 50% 100%, #FFF8BC 0%, #FFC636 46%, #F08A0E 96%)'),
    boxShadow: '0px 0px 0px 1px #C06C08, 0px 0px 0px 6px rgba(255, 224, 120, 0.36), 0px 0px 18px 5px rgba(255, 214, 92, 0.62), 0px 4px 8px rgba(120, 60, 0, 0.4)',
  };
}

const styles = StyleSheet.create({
  head: { boxShadow: '0px 0px 0px 0.7px #7CC8EE, 0px 0px 12px 4px rgba(214, 252, 255, 0.95)' },
});
