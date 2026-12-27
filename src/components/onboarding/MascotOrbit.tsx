import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MascotAvatar } from '@/components/onboarding/MascotAvatar';
import { useAppTheme } from '@/theme/ThemeContext';

/** Seçilen yol arkadaşı, etrafında ince bir halkayla. Tanıtımın son sayfası ile ilk iş sayfası aynısını kullanır. */
export function MascotOrbit({ label, size, mascot, celebrating, inset = 12, pixel = 23 }: {
  label: string;
  size: number;
  mascot: number;
  celebrating: boolean;
  /** İç dairenin ve iki küçük pikselin halkaya uzaklığı. */
  inset?: number;
  pixel?: number;
}) {
  const { palette } = useAppTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}
      style={[styles.orbit, { width: size, height: size, borderRadius: size / 2, borderColor: palette.borderSubtle }]}>
      <View style={[styles.halo, { top: inset, right: inset, bottom: inset, left: inset, backgroundColor: palette.brand.primarySoft, borderColor: palette.borderSubtle, borderRadius: size / 2 }]} />
      <View style={[styles.pixel, { right: pixel, top: pixel, backgroundColor: palette.brand.primary }]} />
      <View style={[styles.pixel, styles.faint, { left: pixel, bottom: pixel, backgroundColor: palette.brand.primary }]} />
      <MascotAvatar scene="launch" size={mascot} celebrating={celebrating} />
    </View>
  );
}

const styles = StyleSheet.create({
  orbit: { position: 'relative', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  halo: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth },
  pixel: { position: 'absolute', width: 7, height: 7, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  faint: { opacity: 0.55 },
});
