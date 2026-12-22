import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { lightLayer } from '@/theme/material';
import { withAlpha } from '@/theme/surfaceRecipes';
import type { Palette } from '@/theme/tokens';

const TILE = { scan: 3, dots: 6, grid: 7, grain: 72 } as const;

/** Kâğıt greni: her çizimde aynı yere düşen, gelişigüzel görünen noktalar. */
const GRAIN = Array.from({ length: 96 }, (_, index) => ({
  x: (index * 47.3 + (index % 7) * 11.9) % TILE.grain,
  y: (index * 29.7 + (index % 5) * 17.3) % TILE.grain,
  r: 0.4 + (index % 4) * 0.12,
  light: index % 3 === 0,
}));

function Tile({ texture, ink }: { texture: keyof typeof TILE; ink: string }) {
  if (texture === 'scan') return <Rect width={3} height={1} fill={ink} opacity={0.075} />;
  if (texture === 'dots') return <Circle cx={3} cy={3} r={1.05} fill={ink} opacity={0.1} />;
  if (texture === 'grid') return <Path d="M0 .5H7M.5 0V7" stroke={ink} strokeWidth={0.8} opacity={0.075} />;
  return GRAIN.map(({ x, y, r, light }, index) => (
    <Circle key={index} cx={x} cy={y} r={r} fill={light ? '#FFFFFF' : ink} opacity={light ? 0.62 : 0.17} />
  ));
}

/**
 * Temanın ekranı: kehribar tüpün tarama çizgileri, adaçayının nokta matrisi, leylağın piksel ızgarası,
 * şeftalinin kâğıt greni, pudranın saten yansıması. Durağandır, rakamların altında kalır.
 */
export const ScreenTexture = React.memo(function ScreenTexture({ display, radius }: {
  display: Palette['display'];
  /** Ekranın köşesi; doku kenardan taşmaz. */
  radius: number;
}) {
  const id = `screen-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const { texture, ink } = display;
  if (texture === 'none' || texture === 'ghost') return null;
  if (texture === 'satin') {
    return <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { borderRadius: radius }, lightLayer(
      `linear-gradient(122deg, ${withAlpha('#FFFFFF', 0)} 8%, ${withAlpha('#FFFFFF', 0.5)} 27%, ${withAlpha('#FFFFFF', 0)} 45%, ${withAlpha(ink, 0.05)} 60%, ${withAlpha('#FFFFFF', 0.34)} 80%, ${withAlpha('#FFFFFF', 0)} 96%)`,
    )]} />;
  }
  const tile = TILE[texture];
  return (
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={tile} height={tile} patternUnits="userSpaceOnUse">
            <Tile texture={texture} ink={ink} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
});
