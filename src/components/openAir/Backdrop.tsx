import React from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { lightLayer } from '@/theme/material';
import { daySky, skyLayer, sunLayer } from '@/theme/openAir/airSky';
import { ART } from '@/theme/openAir/art';
import { meadowPlace } from '@/theme/openAir/worldLayout';
import { MEADOW_HORIZON } from '@/theme/openAir/worldScale';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';

const HIDDEN = {
  pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants',
} as const;

const SHEET = {
  day: 'linear-gradient(180deg, rgba(158, 219, 252, 0.95) 0px, rgba(206, 239, 254, 0.8) 72px, rgba(240, 251, 255, 0.7) 168px, rgba(250, 254, 255, 0.55) 62%, rgba(196, 236, 254, 0.75) 100%)',
  night: 'linear-gradient(180deg, rgba(10, 26, 74, 0.7) 0px, rgba(12, 44, 88, 0.4) 90px, rgba(18, 58, 104, 0) 190px, rgba(18, 58, 104, 0) 62%, rgba(24, 104, 120, 0.42) 100%)',
} as const;

/** Pencerelerin içi: kâğıt değil gök. Başlığın arkasından bir bulut geçer, dibinde su ışığı toplanır. */
export const SheetSky = React.memo(function SheetSky({ height = 150 }: { height?: number }) {
  const { mode, isDark } = useAppTheme().palette;
  if (!isOpenAir(mode)) return null;
  return (
    <View {...HIDDEN} testID="air-sheet-sky" style={[StyleSheet.absoluteFill, styles.clip, lightLayer(SHEET[isDark ? 'night' : 'day'])]}>
      {isDark ? (
        <Image source={ART.aurora} resizeMode="cover" style={[styles.free, styles.aurora, { height }]} />
      ) : (
        <>
          <Image source={ART.cloudA} resizeMode="stretch" style={[styles.free, { right: -54, top: height * 0.06, width: 236, height: 110, opacity: 0.9 }]} />
          <Image source={ART.cloudB} resizeMode="stretch" style={[styles.free, { left: -46, top: height * 0.4, width: 150, height: 64, opacity: 0.75 }]} />
        </>
      )}
    </View>
  );
});

/** Bütün ekranı kaplayan sayfaların (tanıtım, maskot seçimi) ardındaki durgun dünya. */
export const PageSky = React.memo(function PageSky() {
  const { mode, isDark } = useAppTheme().palette;
  const { width, height } = useWindowDimensions();
  if (!isOpenAir(mode)) return null;
  const place = meadowPlace(width, height);
  const horizon = 100 * (1 - (place.shown - place.height * MEADOW_HORIZON) / height);
  const sky = daySky(10);
  const scale = Math.max(1, Math.min(1.9, width / 390));
  return (
    <View {...HIDDEN} testID="air-page-sky" style={[StyleSheet.absoluteFill, styles.clip, isDark ? null : lightLayer(skyLayer(sky, horizon))]}>
      {isDark ? (
        <Image source={ART.aurora} resizeMode="stretch" style={[styles.free, { left: -20, top: 0, width: width + 40, height: Math.max(height * 0.86, (width + 40) * 0.8) }]} />
      ) : (
        <>
          <View style={[styles.free, { left: width * 0.2, top: -210, width: 440, height: 440 }, lightLayer(sunLayer(sky))]} />
          <Image source={ART.cloudA} resizeMode="stretch" style={[styles.free, { left: width - 370 * scale, top: height * 0.1, width: 470 * scale, height: 219 * scale }]} />
          <Image source={ART.cloudB} resizeMode="stretch" style={[styles.free, { left: -120 * scale, top: height * 0.4, width: 300 * scale, height: 129 * scale }]} />
        </>
      )}
      <Image source={isDark ? ART.meadowNight : ART.meadow} resizeMode="stretch"
        style={[styles.free, { left: place.left, bottom: place.bottom, width: place.width, height: place.height }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  free: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  aurora: { left: 0, right: 0, top: 0, width: '100%', opacity: 0.55 },
});
