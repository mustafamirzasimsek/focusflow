import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ScreenTexture } from '@/components/pomodoro/ScreenTexture';
import { spectrum } from '@/components/pomodoro/SegmentDial';
import { AMBIENCE_ALPHA, ambienceLayers, ultraRoom } from '@/theme/ambienceField';
import { lightLayer, materialFor } from '@/theme/material';
import { glassPalette, type Finish } from '@/theme/surfaceRecipes';
import { insetRadius, PALETTES, RADIUS } from '@/theme/tokens';
import type { ThemeMode } from '@/types/todo';

const BATONS = 12;
const LIT = 5;
const baton = (index: number) => {
  const angle = (index / BATONS) * Math.PI * 2;
  const point = (radius: number) => `${(18 + Math.sin(angle) * radius).toFixed(2)} ${(18 - Math.cos(angle) * radius).toFixed(2)}`;
  return `M${point(11)}L${point(15.6)}`;
};
const IDLE_PATH = Array.from({ length: BATONS - LIT }, (_, index) => baton(index + LIT)).join('');

/** Temanın küçük hali: kendi zemini, gövdesi, kadranı ve ana tuşu. Gerçek ekranla aynı malzemeden yapılır. */
export const ThemeSwatch = React.memo(function ThemeSwatch({ mode, finish }: { mode: ThemeMode; finish: Finish }) {
  const base = PALETTES[mode];
  const palette = finish === 'matte' ? base : glassPalette(base);
  const material = materialFor(base, finish);
  const { isDark } = base;
  const room = finish === 'matte' ? null : lightLayer(finish === 'ultra' ? ultraRoom(isDark ? 19 : 9, isDark)
    : ambienceLayers(base.ambient, isDark, AMBIENCE_ALPHA.glass[isDark ? 'dark' : 'light']));
  const lit = finish === 'ultra' ? spectrum(isDark) : null;
  return (
    <View aria-hidden style={[styles.canvas, { backgroundColor: base.bg, borderColor: base.borderSubtle }, room]}>
      <View style={[styles.card, material.card, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
        <View style={[styles.well, material.well, { backgroundColor: base.display.face }]}>
          <ScreenTexture display={base.display} radius={insetRadius('sm', 4)} />
          <Svg width={36} height={36} viewBox="0 0 36 36">
            <Path d={IDLE_PATH} stroke={base.display.idle} strokeWidth={2} strokeLinecap="round" opacity={0.34} />
            {Array.from({ length: LIT }, (_, index) => (
              <Path key={index} d={baton(index)} stroke={lit ? lit[index * 4] : base.brand.primary} strokeWidth={2.4} strokeLinecap="round" />
            ))}
          </Svg>
        </View>
        <View style={styles.side}>
          <View style={[styles.line, { backgroundColor: base.ink, opacity: 0.82 }]} />
          <View style={[styles.line, styles.short, { backgroundColor: base.inkMuted, opacity: 0.6 }]} />
          <View style={[styles.key, material.accent, { backgroundColor: base.brand.primary }]} />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  canvas: { height: 74, borderWidth: 1, borderRadius: RADIUS.sm, padding: 7, overflow: 'hidden' },
  card: { flex: 1, borderWidth: 1, borderRadius: insetRadius('sm', 2), flexDirection: 'row', alignItems: 'center', gap: 8, padding: 5 },
  well: { width: 46, height: '100%', borderRadius: insetRadius('sm', 4), alignItems: 'center', justifyContent: 'center' },
  side: { flex: 1, minWidth: 0, gap: 5 },
  line: { height: 3, borderRadius: 2, width: '82%' },
  short: { width: '52%' },
  key: { height: 13, borderRadius: insetRadius('sm', 4), marginTop: 2 },
});
