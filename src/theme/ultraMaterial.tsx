import { isUltraTheme } from '@/types/todo';
import React, { useId } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { ThemeMode } from '@/types/todo';

export type UltraRole = 'dock' | 'hero' | 'card' | 'pill' | 'hero-pill' | 'recessed' | 'modal' | 'row' | 'indicator';

export function ultraSurface(mode: ThemeMode, role: UltraRole, accent = false) {
  if (Platform.OS !== 'web' || !isUltraTheme(mode)) return {};
  return { dataSet: { ultraSurface: role, ...(accent ? { ultraAccent: 'yes' } : {}) } };
}

export function UltraJewel({ size = 34, light = false }: { size?: number; light?: boolean }) {
  const id = 'ultraJewel-' + useId().replace(/[^a-z0-9_-]/gi, '');
  return <View pointerEvents="none" aria-hidden testID="ultra-liquid-jewel">
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="90%" y2="100%">
        <Stop stopColor="#FAFCFF" /><Stop offset=".28" stopColor="#94DFF6" />
        <Stop offset=".68" stopColor={light ? "#8FA9DD" : "#526DAD"} /><Stop offset="1" stopColor="#F2BFFF" />
      </LinearGradient></Defs>
      <Path d="M18 2 31 11 31 24 18 34 5 24 5 11Z" fill={`url(#${id})`} stroke="#D5EEFF" strokeWidth="1.05" />
      <Path d="M18 2 12 13 18 32 24 13 18 2Z" fill="#E4FAFF" opacity=".7" />
      <Path d="M5 11 12 13 24 13 31 11M5 24l13 8 13-8" fill="none" stroke="#F7E9FF" strokeWidth=".9" opacity=".78" />
      <Path d="m26 4 1.2 3.8L31 9l-3.8 1.2L26 14l-1.2-3.8L21 9l3.8-1.2Z" fill="#FCFFFF" />
    </Svg>
  </View>;
}
