import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { LowPolyCrystal } from '@/components/icons/RetroIcons';
import { AirObject } from '@/components/openAir/AirObject';
import type { Palette } from '@/theme/tokens';
import { isOpenAir } from '@/types/todo';

type ModuleKind = 'tasks' | 'focus' | 'countdown' | 'profile';

interface ModuleBadgeProps {
  kind: ModuleKind;
  palette: Palette;
  motionActive?: boolean;
  accent?: string;
  running?: boolean;
}

const Plate = memo(function Plate({ palette }: { palette: Palette }) {
  return (
    <Svg width={36} height={36} viewBox="0 0 36 36" style={StyleSheet.absoluteFill}>
      <Rect x={1} y={2.5} width={34} height={32.5} rx={9} fill={palette.bevelOutline} />
      <Rect x={1} y={0.8} width={33.5} height={32} rx={9}
        fill={palette.surfaceSecondary} stroke={palette.borderSubtle} strokeWidth={1.1} />
      <Path d="M5 11V9a5.5 5.5 0 0 1 5.5-5.5H26" fill="none"
        stroke={palette.bevelLight} strokeWidth={1.25} strokeLinecap="round" opacity={0.86} />
      <Path d="M8.5 30.25h19.25" fill="none" stroke={palette.bevelDark} strokeWidth={1}
        strokeLinecap="round" opacity={0.55} />
    </Svg>
  );
});

const Instrument = memo(function Instrument({
  kind, palette: p, accent, running,
}: Pick<ModuleBadgeProps, 'palette' | 'accent' | 'running'> & { kind: Exclude<ModuleKind, 'tasks'> }) {
  const tone = accent ?? p.brand.primary;
  return (
    <Svg width={26} height={26} viewBox="0 0 26 26">
      {kind === 'focus' ? (
        <>
          <Rect x={10.1} y={2.3} width={5.8} height={4.3} rx={1.1} fill={tone} />
          <Path d="m19 5.4 2 2" stroke={p.inkMuted} strokeWidth={1.5} strokeLinecap="round" />
          <Circle cx={13.9} cy={15} r={8.3} fill={p.bevelOutline} />
          <Circle cx={13} cy={13.9} r={8.1} fill={p.surfaceElevated} stroke={tone} strokeWidth={1.35} />
          <Path d="M7 10.4c.9-1.55 2.15-2.6 3.8-3.05" stroke={p.bevelLight} strokeWidth={1.25} fill="none" strokeLinecap="round" />
          <Path d="M13 8.1v1.35m0 8.95v1.2M7.2 13.9h1.28m9.04 0h1.25" stroke={p.inkMuted} strokeWidth={1.05} strokeLinecap="round" />
          <Path d="M13 10.9v3.12l2.65 1.5" stroke={p.ink} strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={13} cy={14} r={1.15} fill={running ? tone : p.ink} />
        </>
      ) : kind === 'countdown' ? (
        <>
          <Rect x={5.8} y={6.8} width={16.9} height={15.2} rx={3.1} fill={p.bevelOutline} />
          <Rect x={4} y={5.5} width={17.4} height={15} rx={3}
            fill={p.surfaceElevated} stroke={p.brand.primaryMuted} strokeWidth={1.05} />
          <Path d="M4.6 9.8h16.1" stroke={p.brand.primaryMuted} strokeWidth={1} />
          <Path d="M8.5 3.8v3.25m8.5-3.25v3.25" stroke={p.inkMuted} strokeWidth={1.7} strokeLinecap="round" />
          <Rect x={13} y={12.5} width={5.1} height={5.1} rx={1} fill={tone} />
          <Path d="M7.4 13.1h2.3m-2.3 3.6h2.3" stroke={p.inkMuted} strokeWidth={1.25} strokeLinecap="round" />
          <Path d="m14.1 15.1 1.12 1.02 1.68-1.93" stroke={p.brand.onPrimary} strokeWidth={0.93}
            strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      ) : (
        <>
          <Rect x={4.8} y={8} width={18.1} height={13.5} rx={3} fill={p.bevelOutline} />
          <Rect x={3.5} y={6.7} width={18.4} height={13.1} rx={2.8}
            fill={p.surfaceElevated} stroke={p.brand.primaryMuted} strokeWidth={1.15} />
          <Rect x={10.2} y={4.5} width={5.3} height={3.8} rx={1} fill={tone} />
          <Rect x={5.9} y={9.7} width={7.1} height={7.7} rx={1.65}
            fill={p.brand.primarySoft} />
          <Circle cx={9.45} cy={12.45} r={1.25} fill={tone} />
          <Path d="M7.2 16.1a2.32 2.32 0 0 1 4.57 0" fill={tone} />
          <Path d="M15 12h4.1m-4.1 3.1h3.25" stroke={p.inkMuted}
            strokeWidth={1.15} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
});

export const ModuleBadge = memo(function ModuleBadge({
  kind, palette, motionActive = true, accent, running,
}: ModuleBadgeProps) {
  if (isOpenAir(palette.mode)) {
    return (
      <View testID={`module-badge-${kind}`} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        pointerEvents="none" style={styles.frame}>
        <AirObject name={AIR_NAMES[kind]} size={36} />
      </View>
    );
  }
  return (
    <View
      testID={`module-badge-${kind}`}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.frame}
    >
      <Plate palette={palette} />
      <View style={styles.glyph}>
      {kind === 'tasks' ? (
        <LowPolyCrystal size={24} motionActive={motionActive} primaryColor={palette.brand.primary}
          lightColor={palette.isDark ? palette.brand.primaryMuted : palette.brand.primaryBorder}
          darkColor={palette.isDark ? palette.brand.primaryBorder : palette.brand.primaryPressed} />
      ) : <Instrument kind={kind} palette={palette} accent={accent} running={running} />}
      </View>
    </View>
  );
});

const AIR_NAMES = { tasks: 'index', focus: 'pomodoro', countdown: 'countdown', profile: 'profile' } as const;

const styles = StyleSheet.create({
  frame: { width: 36, height: 36, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  glyph: { zIndex: 1, position: 'relative', alignItems: 'center', justifyContent: 'center' },
});
