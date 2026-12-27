import React, { useEffect, useState } from 'react';
import Svg, { Rect } from 'react-native-svg';
import { AirGlyph } from '@/components/openAir/AirGlyph';
import { useMotionPreference } from '@/theme/motion';
import { useOpenAir } from '@/theme/openAir/useOpenAir';

type Block = readonly [x: number, y: number, width: number, height: number];
/** Aynı dört blok üç kısa adımda yeniden dizilir: üçgenin basamakları iki çubuğa toplanır. */
const POSES: readonly (readonly Block[])[] = [
  [[6, 4, 3, 16], [9, 6, 3, 12], [12, 8, 3, 8], [15, 10, 3, 4]],
  [[6, 4, 3, 16], [9, 5, 2, 14], [12, 7, 3, 10], [15, 8, 3, 8]],
  [[6, 5, 3, 14], [9, 5, 1, 14], [13, 5, 2, 14], [15, 6, 3, 12]],
  [[6, 5, 3, 14], [9, 5, 1, 14], [14, 5, 1, 14], [15, 5, 3, 14]],
];
const STEP_MS = 40;

export function PlayPauseIcon({ playing, size, color }: { playing: boolean; size: number; color: string }) {
  const { reducedMotion } = useMotionPreference();
  const air = useOpenAir();
  const target = playing ? POSES.length - 1 : 0;
  const [pose, setPose] = useState(target);
  const shown = reducedMotion ? target : pose;
  useEffect(() => {
    if (pose === target) return;
    const timer = setTimeout(() => setPose((now) => now + Math.sign(target - now)), reducedMotion ? 0 : STEP_MS);
    return () => clearTimeout(timer);
  }, [pose, reducedMotion, target]);
  if (air) return <AirGlyph name={playing ? 'pause' : 'play'} size={size + 3} color={color} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {POSES[shown].map(([x, y, width, height], index) => <Rect key={index} x={x} y={y} width={width} height={height} fill={color} />)}
    </Svg>
  );
}
