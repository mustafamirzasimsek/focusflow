import React, { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { PALETTES } from '@/theme/tokens';
import { useMotionPreference } from '@/theme/motion';

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);
const DEFAULT_ICON_COLOR = PALETTES.klasik.ink;

interface IconProps {
  size?: number;
  color?: string;
}

export function TileMergeIcon({
  size = 18,
  color = DEFAULT_ICON_COLOR,
  accentColor = color,
  accentInk = '#FFFFFF',
}: IconProps & { accentColor?: string; accentInk?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Rect x={2.25} y={2.25} width={6} height={6} rx={1.2} fill="none" stroke={color} strokeWidth={1.45} />
      <Rect x={11.75} y={2.25} width={6} height={6} rx={1.2} fill="none" stroke={color} strokeWidth={1.45} />
      <Rect x={2.25} y={11.75} width={6} height={6} rx={1.2} fill="none" stroke={color} strokeWidth={1.45} />
      <Rect x={11} y={11} width={7.5} height={7.5} rx={1.55} fill={accentColor} />
      <Path d="M13.15 14.75H16.35 M14.75 13.15V16.35" fill="none" stroke={accentInk}
        strokeWidth={1.2} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Düşük poligonlu dönen kristal amblemi.
 * Merkez sırtı UI thread üzerinde sinüs eğrisiyle kaydırarak 3D dönüş illüzyonu verir.
 * Sistem "Hareketi Azalt" (Reduced Motion) tercihine saygı gösterir.
 */
export function LowPolyCrystal({
  size = 34,
  motionActive = true,
  primaryColor,
  lightColor,
  darkColor,
}: {
  size?: number;
  motionActive?: boolean;
  primaryColor: string;
  lightColor: string;
  darkColor: string;
}) {
  const { reducedMotion: preferenceReduced } = useMotionPreference();
  const reducedMotion = preferenceReduced || !motionActive;
  const phase = useSharedValue(0);
  const floatY = useSharedValue(0.5);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(phase);
      cancelAnimation(floatY);
      phase.set(0.35);
      floatY.set(0.5);
      return;
    }

    phase.set(
      withRepeat(withTiming(Math.PI * 2, { duration: 4200, easing: Easing.linear }), -1, false)
    );
    floatY.set(
      withRepeat(
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        -1,
        true
      )
    );

    return () => {
      cancelAnimation(phase);
      cancelAnimation(floatY);
    };
  }, [reducedMotion, phase, floatY]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reducedMotion ? 0 : (floatY.value - 0.5) * 2.5 }],
  }));

  const topLeftFace = useAnimatedProps(() => {
    const ridgeX = 12 + Math.sin(phase.value) * 4.8;
    return { points: `12,2 4,12 ${ridgeX.toFixed(2)},12` };
  });

  const topRightFace = useAnimatedProps(() => {
    const ridgeX = 12 + Math.sin(phase.value) * 4.8;
    return { points: `12,2 ${ridgeX.toFixed(2)},12 20,12` };
  });

  const bottomLeftFace = useAnimatedProps(() => {
    const ridgeX = 12 + Math.sin(phase.value) * 4.8;
    return { points: `4,12 ${ridgeX.toFixed(2)},12 12,22` };
  });

  const bottomRightFace = useAnimatedProps(() => {
    const ridgeX = 12 + Math.sin(phase.value) * 4.8;
    return { points: `${ridgeX.toFixed(2)},12 20,12 12,22` };
  });

  return (
    <Animated.View style={containerStyle}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <AnimatedPolygon animatedProps={topLeftFace} fill={lightColor} />
        <AnimatedPolygon animatedProps={topRightFace} fill={primaryColor} />
        <AnimatedPolygon animatedProps={bottomLeftFace} fill={primaryColor} />
        <AnimatedPolygon animatedProps={bottomRightFace} fill={darkColor} />
        <Polygon
          points="12,2 20,12 12,22 4,12"
          fill="none"
          stroke={darkColor}
          strokeWidth={1.1}
          strokeOpacity={0.85}
          strokeLinejoin="miter"
        />
      </Svg>
    </Animated.View>
  );
}

export function MemoryCardIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 3H16L19 6V21H5V3ZM7 5V19H17V7H15V5H7Z" fill={color} />
      <Rect x="8" y="10" width="8" height="7" fill={color} opacity={0.3} />
      <Rect x="9" y="5" width="2" height="3" fill={color} />
      <Rect x="12" y="5" width="2" height="3" fill={color} />
    </Svg>
  );
}

export function CheckPixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="4" y="12" width="3" height="3" fill={color} />
      <Rect x="7" y="15" width="3" height="3" fill={color} />
      <Rect x="10" y="12" width="3" height="3" fill={color} />
      <Rect x="13" y="9" width="3" height="3" fill={color} />
      <Rect x="16" y="6" width="3" height="3" fill={color} />
    </Svg>
  );
}

export function PlusPixelIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="10" y="4" width="4" height="16" fill={color} />
      <Rect x="4" y="10" width="16" height="4" fill={color} />
    </Svg>
  );
}

export function EditPixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="15" y="4" width="4" height="4" fill={color} />
      <Rect x="12" y="7" width="4" height="4" fill={color} />
      <Rect x="9" y="10" width="4" height="4" fill={color} />
      <Rect x="6" y="13" width="4" height="4" fill={color} />
      <Rect x="4" y="16" width="4" height="4" fill={color} />
      <Rect x="4" y="19" width="16" height="2" fill={color} opacity={0.4} />
    </Svg>
  );
}

export function TrashPixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="9" y="3" width="6" height="2" fill={color} />
      <Rect x="4" y="6" width="16" height="2" fill={color} />
      <Rect x="6" y="9" width="12" height="12" fill="none" stroke={color} strokeWidth="2" />
      <Rect x="9" y="11" width="2" height="7" fill={color} />
      <Rect x="13" y="11" width="2" height="7" fill={color} />
    </Svg>
  );
}

export function SearchPixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="4" width="8" height="2" fill={color} />
      <Rect x="4" y="6" width="2" height="8" fill={color} />
      <Rect x="14" y="6" width="2" height="8" fill={color} />
      <Rect x="6" y="14" width="8" height="2" fill={color} />
      <Rect x="14" y="14" width="3" height="3" fill={color} />
      <Rect x="17" y="17" width="3" height="3" fill={color} />
    </Svg>
  );
}

export function SettingsPixelIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="10" y="3" width="4" height="3" fill={color} />
      <Rect x="10" y="18" width="4" height="3" fill={color} />
      <Rect x="3" y="10" width="3" height="4" fill={color} />
      <Rect x="18" y="10" width="3" height="4" fill={color} />
      <Rect x="6" y="6" width="12" height="12" fill="none" stroke={color} strokeWidth="2" />
      <Rect x="10" y="10" width="4" height="4" fill={color} />
    </Svg>
  );
}

export function ThemeConsoleIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="4" y="5" width="16" height="14" fill="none" stroke={color} strokeWidth="2" />
      <Rect x="6" y="7" width="6" height="10" fill={color} />
      <Rect x="14" y="9" width="4" height="2" fill={color} />
      <Rect x="14" y="13" width="4" height="2" fill={color} />
    </Svg>
  );
}

export function ClosePixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="5" y="5" width="3" height="3" fill={color} />
      <Rect x="8" y="8" width="3" height="3" fill={color} />
      <Rect x="11" y="11" width="2" height="2" fill={color} />
      <Rect x="13" y="8" width="3" height="3" fill={color} />
      <Rect x="16" y="5" width="3" height="3" fill={color} />
      <Rect x="8" y="13" width="3" height="3" fill={color} />
      <Rect x="5" y="16" width="3" height="3" fill={color} />
      <Rect x="13" y="13" width="3" height="3" fill={color} />
      <Rect x="16" y="16" width="3" height="3" fill={color} />
    </Svg>
  );
}

export function UndoPixelIcon({ size = 15, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="7" y="5" width="3" height="3" fill={color} />
      <Rect x="4" y="8" width="3" height="3" fill={color} />
      <Rect x="7" y="11" width="3" height="3" fill={color} />
      <Rect x="7" y="8" width="10" height="3" fill={color} />
      <Rect x="16" y="11" width="3" height="6" fill={color} />
      <Rect x="10" y="16" width="7" height="3" fill={color} />
    </Svg>
  );
}

export function CursorTriangleIcon({ size = 10, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12">
      <Polygon points="2,1 11,6 2,11" fill={color} />
    </Svg>
  );
}

export function TimerPixelIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="8" y="3" width="8" height="2" fill={color} />
      <Rect x="6" y="6" width="12" height="2" fill={color} />
      <Rect x="4" y="8" width="2" height="9" fill={color} />
      <Rect x="18" y="8" width="2" height="9" fill={color} />
      <Rect x="6" y="17" width="12" height="2" fill={color} />
      <Rect x="8" y="19" width="8" height="2" fill={color} />
      <Rect x="11" y="9" width="2" height="5" fill={color} />
      <Rect x="13" y="12" width="3" height="2" fill={color} />
    </Svg>
  );
}

export function PlayPixelIcon({ size = 15, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="4" width="3" height="16" fill={color} />
      <Rect x="9" y="6" width="3" height="12" fill={color} />
      <Rect x="12" y="8" width="3" height="8" fill={color} />
      <Rect x="15" y="10" width="3" height="4" fill={color} />
    </Svg>
  );
}

export function PausePixelIcon({ size = 15, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="5" width="4" height="14" fill={color} />
      <Rect x="14" y="5" width="4" height="14" fill={color} />
    </Svg>
  );
}

export function ResetPixelIcon({ size = 15, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="5" width="3" height="3" fill={color} />
      <Rect x="3" y="8" width="3" height="3" fill={color} />
      <Rect x="6" y="11" width="3" height="3" fill={color} />
      <Rect x="6" y="8" width="10" height="2" fill={color} />
      <Rect x="16" y="8" width="2" height="8" fill={color} />
      <Rect x="6" y="16" width="12" height="2" fill={color} />
      <Rect x="6" y="14" width="2" height="2" fill={color} />
    </Svg>
  );
}

export function SkipPixelIcon({ size = 15, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="4" y="6" width="3" height="12" fill={color} />
      <Rect x="7" y="8" width="3" height="8" fill={color} />
      <Rect x="10" y="10" width="3" height="4" fill={color} />
      <Rect x="16" y="6" width="3" height="12" fill={color} />
    </Svg>
  );
}

/**
 * Odak ekranı başlığı için çalışan durumda hafif nefes alan hassas kum saati ikonu.
 */
export function ChronoHourglassIcon({
  size = 28,
  primaryColor,
  accentColor,
  running,
}: {
  size?: number;
  primaryColor: string;
  accentColor: string;
  running: boolean;
}) {
  const { reducedMotion } = useMotionPreference();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (running && !reducedMotion) {
      pulse.set(
        withRepeat(
          withTiming(1.06, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
    } else {
      cancelAnimation(pulse);
      pulse.set(withTiming(1, { duration: 200 }));
    }

    return () => {
      cancelAnimation(pulse);
    };
  }, [running, reducedMotion, pulse]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect x="5" y="3" width="14" height="2" fill={primaryColor} />
        <Rect x="5" y="19" width="14" height="2" fill={primaryColor} />
        <Polygon points="6,5 18,5 13,12 11,12" fill={accentColor} />
        <Polygon points="11,12 13,12 18,19 6,19" fill={primaryColor} opacity={0.85} />
        <Rect x="11" y="14" width="2" height="3" fill={accentColor} />
      </Svg>
    </Animated.View>
  );
}

export function ProfilePixelIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="9" y="4" width="6" height="2" fill={color} />
      <Rect x="8" y="6" width="8" height="5" fill={color} />
      <Rect x="9" y="11" width="6" height="1" fill={color} />
      <Rect x="6" y="14" width="12" height="2" fill={color} />
      <Rect x="4" y="16" width="16" height="4" fill={color} />
    </Svg>
  );
}

export function ShieldPixelIcon({ size = 18, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="5" y="3" width="14" height="2" fill={color} />
      <Rect x="4" y="5" width="2" height="8" fill={color} />
      <Rect x="18" y="5" width="2" height="8" fill={color} />
      <Rect x="6" y="13" width="2" height="4" fill={color} />
      <Rect x="16" y="13" width="2" height="4" fill={color} />
      <Rect x="8" y="17" width="3" height="2" fill={color} />
      <Rect x="13" y="17" width="3" height="2" fill={color} />
      <Rect x="11" y="19" width="2" height="2" fill={color} />
      <Rect x="9" y="8" width="6" height="6" fill={color} opacity={0.35} />
    </Svg>
  );
}

export function EyePixelIcon({
  size = 16,
  color = DEFAULT_ICON_COLOR,
  hidden = false,
}: IconProps & { hidden?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="7" width="12" height="2" fill={color} />
      <Rect x="4" y="9" width="2" height="6" fill={color} />
      <Rect x="18" y="9" width="2" height="6" fill={color} />
      <Rect x="6" y="15" width="12" height="2" fill={color} />
      <Rect x="10" y="10" width="4" height="4" fill={color} />
      {hidden ? <Rect x="4" y="11" width="16" height="2" fill={color} /> : null}
    </Svg>
  );
}

export function SyncPixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="5" width="10" height="2" fill={color} />
      <Rect x="14" y="3" width="2" height="2" fill={color} />
      <Rect x="16" y="5" width="2" height="2" fill={color} />
      <Rect x="4" y="7" width="2" height="5" fill={color} />
      <Rect x="8" y="17" width="10" height="2" fill={color} />
      <Rect x="6" y="17" width="2" height="2" fill={color} />
      <Rect x="8" y="19" width="2" height="2" fill={color} />
      <Rect x="18" y="12" width="2" height="5" fill={color} />
    </Svg>
  );
}

export function LogoutPixelIcon({ size = 16, color = DEFAULT_ICON_COLOR }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="4" y="4" width="9" height="2" fill={color} />
      <Rect x="4" y="6" width="2" height="12" fill={color} />
      <Rect x="4" y="18" width="9" height="2" fill={color} />
      <Rect x="10" y="11" width="9" height="2" fill={color} />
      <Rect x="16" y="8" width="2" height="2" fill={color} />
      <Rect x="18" y="10" width="2" height="4" fill={color} />
      <Rect x="16" y="14" width="2" height="2" fill={color} />
    </Svg>
  );
}

/**
 * 4'lü mimari mat dikey ilerleme kuleleri (neon parıltısız, derinlik çizgili donanım göstergesi).
 */
export function Ps2CycleTowers({
  completed,
  total = 4,
  activeColor,
  idleColor,
  surfaceColor,
  highlightColor,
}: {
  completed: number;
  total?: number;
  activeColor: string;
  idleColor: string;
  glowColor?: string;
  surfaceColor?: string;
  highlightColor?: string;
}) {
  const heights = [11, 15, 19, 23];
  return (
    <Svg width={total * 12} height={26} viewBox={`0 0 ${total * 12} 26`}>
      {Array.from({ length: total }).map((_, idx) => {
        const h = heights[idx % heights.length];
        const y = 25 - h;
        const x = idx * 12 + 2;
        const lit = idx < completed;
        return (
          <React.Fragment key={idx}>
            <Rect
              x={x}
              y={y}
              width="8"
              height={h}
              rx="1.2"
              fill={lit ? activeColor : (surfaceColor ?? 'transparent')}
              stroke={lit ? activeColor : idleColor}
              strokeWidth="1.2"
              opacity={lit ? 1 : 0.55}
            />
            {lit && highlightColor ? (
              <Rect
                x={x + 1.4}
                y={y + 1.4}
                width="1.6"
                height={Math.max(2, h - 2.8)}
                rx="0.6"
                fill={highlightColor}
                opacity={0.28}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

/**
 * 24 segmentli mimari mat donanım kadranı (neon parıltısız, kardinal işaretli hassas saat halkası).
 */
export const Ps2SegmentDial = React.memo(function Ps2SegmentDial({
  size = 224,
  progressRatio,
  activeColor,
  idleColor,
  highlightColor,
  precisionFinish,
}: {
  size?: number;
  progressRatio: number;
  activeColor: string;
  idleColor: string;
  glowColor?: string;
  highlightColor?: string;
  precisionFinish?: { rim: string; tickEdge: string; dark: boolean };
}) {
  const segments = 24;
  const filledCount = Math.round(Math.max(0, Math.min(1, progressRatio)) * segments);
  const cx = 100;
  const cy = 100;
  const r = 83;
  const cardinalRadius = 94.5;
  const precision = !!precisionFinish;

  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" testID={precision ? 'precision-focus-dial' : undefined}>
      {precisionFinish && <>
        <Circle cx={cx} cy={cy} r={98} fill="none" stroke={precisionFinish.rim} strokeWidth={1.1} opacity={precisionFinish.dark ? .54 : .75} />
        <Circle cx={cx} cy={cy} r={96.75} fill="none" stroke={precisionFinish.tickEdge} strokeWidth={.8} opacity={precisionFinish.dark ? .48 : .65} />
      </>}
      {/* Hassas iç kılavuz halkası */}
      <Circle
        cx={cx}
        cy={cy}
        r={70}
        fill="none"
        stroke={idleColor}
        strokeWidth="0.75"
        opacity={precision ? .16 : .22}
      />

      {/* 12 / 3 / 6 / 9 yön mimari referans çentikleri */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        const tx = cx + Math.cos(rad) * cardinalRadius;
        const ty = cy + Math.sin(rad) * cardinalRadius;
        return (
          <Rect
            key={deg}
            testID={precision ? 'precision-dial-quarter' : undefined}
            x={tx - (precision ? 1.3 : 1)}
            y={ty - (precision ? 2.55 : 2.2)}
            width={precision ? 2.6 : 2}
            height={precision ? 5.1 : 4.4}
            rx="0.8"
            fill={idleColor}
            opacity={precision ? .66 : .42}
            transform={`rotate(${deg}, ${tx}, ${ty})`}
          />
        );
      })}

      {Array.from({ length: segments }).map((_, idx) => {
        const angleDeg = (idx / segments) * 360 - 90;
        const angleRad = (angleDeg * Math.PI) / 180;
        const x = cx + Math.cos(angleRad) * r;
        const y = cy + Math.sin(angleRad) * r;
        const lit = idx < filledCount;
        const isHead = lit && idx === filledCount - 1;
        const rot = angleDeg + 90;
        const major = idx % 6 === 0;
        const segHeight = precision ? (isHead ? 15.5 : major ? 14.7 : 12.6) : (isHead ? 16 : 14);
        const segWidth = precision ? (isHead ? 5.2 : major ? 4.8 : 4.1) : (isHead ? 6 : 5.4);

        return (
          <React.Fragment key={idx}>
            <Rect
              x={x - segWidth / 2}
              y={y - segHeight / 2}
              width={segWidth}
              height={segHeight}
              testID={precision ? (lit ? 'precision-dial-active' : 'precision-dial-inset') : undefined}
              rx={precision ? .95 : 1.3}
              fill={lit ? activeColor : idleColor}
              fillOpacity={lit ? 1 : precisionFinish ? (major ? .39 : precisionFinish.dark ? .24 : .20) : .28}
              stroke={precisionFinish && !lit ? precisionFinish.tickEdge : undefined}
              strokeOpacity={precisionFinish && !lit ? (major ? .68 : .45) : undefined}
              strokeWidth={precisionFinish && !lit ? .65 : undefined}
              transform={`rotate(${rot}, ${x}, ${y})`}
            />
            {lit && highlightColor && (!precision || isHead) ? (
              <Rect
                x={x - segWidth / 2 + 0.7}
                y={y - segHeight / 2 + 0.8}
                width={segWidth - 1.4}
                height="2.2"
                rx="0.7"
                fill={highlightColor}
                opacity={0.24}
                transform={`rotate(${rot}, ${x}, ${y})`}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </Svg>
  );
});
