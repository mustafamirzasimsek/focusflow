import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/** Çizgi simgeler: tek kalınlık, yuvarlak uç. `fill` olanlar doludur. 24 birimlik ızgara. */
const GLYPHS = {
  check: { d: 'M4.8 12.7l4.7 4.6L19.4 7', width: 3.7 },
  plus: { d: 'M12 5v14M5 12h14', width: 3.1 },
  edit: { d: 'M4.5 19.5l1-4.3L16.3 4.5a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.7 18.5ZM14.2 6.7l3.1 3.1', width: 2.1 },
  trash: { d: 'M4.8 7h14.4M9.5 7V5.3A1.3 1.3 0 0 1 10.8 4h2.4a1.3 1.3 0 0 1 1.3 1.3V7M6.7 7l.8 11.2a2 2 0 0 0 2 1.8h5a2 2 0 0 0 2-1.8L17.3 7M10.3 11v5M13.7 11v5', width: 2 },
  search: { d: 'M16.5 10.5a6 6 0 1 1-12 0a6 6 0 0 1 12 0ZM15.2 15.2L20 20', width: 2.4 },
  close: { d: 'M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4', width: 2.9 },
  undo: { d: 'M5.2 9.5h9a4.8 4.8 0 0 1 0 9.6H8.6M9 5.3L4.8 9.5 9 13.7', width: 2.5 },
  timer: { d: 'M19.4 13.4a7.4 7.4 0 1 1-14.8 0a7.4 7.4 0 0 1 14.8 0ZM9.5 3h5M12 13.4V9.2', width: 2.2 },
  reset: { d: 'M5 10a7.5 7.5 0 1 1 .6 6M5 4.5V10h5.5', width: 2.4 },
  shield: { d: 'M12 3.2l7 2.6v5.4c0 4.6-3 8-7 9.6-4-1.6-7-5-7-9.6V5.8ZM8.8 11.8l2.3 2.3 4.2-4.4', width: 2 },
  eye: { d: 'M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12ZM14.9 12a2.9 2.9 0 1 1-5.8 0a2.9 2.9 0 0 1 5.8 0Z', width: 2 },
  eyeShut: { d: 'M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12ZM4.5 4.5l15 15', width: 2 },
  sync: { d: 'M5 11a7.2 7.2 0 0 1 12.7-3.6L19.5 9.5M19.5 4.5v5h-5M19 13a7.2 7.2 0 0 1-12.7 3.6L4.5 14.5M4.5 19.5v-5h5', width: 2.2 },
  logout: { d: 'M10.5 4H7a2.5 2.5 0 0 0-2.5 2.5v11A2.5 2.5 0 0 0 7 20h3.5M14.8 8l4.2 4-4.2 4M19 12H9.8', width: 2.2 },
  hourglass: { d: 'M7 3.5h10M7 20.5h10M8 3.5c0 4.8 4 5.2 4 8.5s-4 3.7-4 8.5M16 3.5c0 4.8-4 5.2-4 8.5s4 3.7 4 8.5M9.8 17.8h4.4', width: 2 },
  tasks: { d: 'M8 4.5h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM9.3 9h5.4M9.3 12.5h5.4M9.3 16h3', width: 2 },
  play: { d: 'M7 5.2c0-1.2 1.3-1.9 2.3-1.3l10 6.5c.9.6.9 2 0 2.6l-10 6.5C8.3 20.2 7 19.5 7 18.3Z', width: 0 },
  pause: { d: 'M7.3 4h1.5a1.8 1.8 0 0 1 1.8 1.8v12.4A1.8 1.8 0 0 1 8.8 20H7.3a1.8 1.8 0 0 1-1.8-1.8V5.8A1.8 1.8 0 0 1 7.3 4ZM15.2 4h1.5a1.8 1.8 0 0 1 1.8 1.8v12.4a1.8 1.8 0 0 1-1.8 1.8h-1.5a1.8 1.8 0 0 1-1.8-1.8V5.8A1.8 1.8 0 0 1 15.2 4Z', width: 0 },
  skip: { d: 'M5.2 6.3c0-1.1 1.2-1.7 2.1-1.1l7.6 5.6c.8.6.8 1.8 0 2.4l-7.6 5.6c-.9.6-2.1 0-2.1-1.1ZM17.9 5a1.4 1.4 0 0 1 1.4 1.4v11.2a1.4 1.4 0 0 1-2.8 0V6.4A1.4 1.4 0 0 1 17.9 5Z', width: 0 },
  profile: { d: 'M16.2 8a4.2 4.2 0 1 1-8.4 0a4.2 4.2 0 0 1 8.4 0ZM4.5 19.8c0-4 3.3-6.3 7.5-6.3s7.5 2.3 7.5 6.3c0 .5-.4.9-.9.9H5.4a.9.9 0 0 1-.9-.9Z', width: 0 },
  moon: { d: 'M20 14.6A8.5 8.5 0 0 1 9.4 4 8.5 8.5 0 1 0 20 14.6Z', width: 0 },
} as const;

/** Sekiz dişli çark; ortası gövdenin rengini gösterir. */
const GEAR = 'M10.15 5.04L10.33 2.24L13.67 2.24L13.85 5.04L15.61 5.77L17.72 3.92L20.08 6.28L18.23 8.39L18.96 10.15L21.76 10.33L21.76 13.67L18.96 13.85L18.23 15.61L20.08 17.72L17.72 20.08L15.61 18.23L13.85 18.96L13.67 21.76L10.33 21.76L10.15 18.96L8.39 18.23L6.28 20.08L3.92 17.72L5.77 15.61L5.04 13.85L2.24 13.67L2.24 10.33L5.04 10.15L5.77 8.39L3.92 6.28L6.28 3.92L8.39 5.77ZM8.7 12a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0Z';

export type AirGlyphName = keyof typeof GLYPHS | 'gear' | 'sun';

/** Açık Hava'nın simgesi: piksel simgelerin yumuşak karşılığı. */
export function AirGlyph({ name, size, color }: { name: AirGlyphName; size: number; color: string }) {
  if (name === 'gear') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={GEAR} fill={color} fillRule="evenodd" stroke={color} strokeWidth={1.2} strokeLinejoin="round" />
      </Svg>
    );
  }
  if (name === 'sun') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={4.7} fill={color} />
        <Path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.350 5.350l1.850 1.850M16.8 16.8l1.850 1.850M18.650 5.350L16.8 7.2M7.2 16.8l-1.850 1.850"
          stroke={color} strokeWidth={2.3} strokeLinecap="round" />
      </Svg>
    );
  }
  const { d, width } = GLYPHS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {width ? <Path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" /> : <Path d={d} fill={color} />}
    </Svg>
  );
}
