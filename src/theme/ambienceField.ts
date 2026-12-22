export type AmbientColors = readonly [string, string, string];

const tint = (hex: string, alpha: number) => {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/** Zemindeki renklerin en yoğun olduğu yer. Yazı doğrudan zemine yazılabildiği için sınırlıdır. */
export const AMBIENCE_ALPHA = {
  glass: { light: 0.92, dark: 0.7 },
  ultra: { light: 0.9, dark: 0.62 },
} as const;

/**
 * Camın arkasındaki oda: yukarıdan bir ışık, üç köşede yumuşak renk. Hareket etmez; cam yüzeyler
 * rengini buradan alır. `sun` ışığın soldan sağa yeridir (yüzde).
 */
export function ambienceLayers(colors: AmbientColors, dark: boolean, alpha: number, sun = 50): string {
  const spot = (shape: string, color: string, strength: number, reach: number) =>
    `radial-gradient(ellipse ${shape}, ${tint(color, Math.round(alpha * strength * 1000) / 1000)} 0%, ${tint(color, 0)} ${reach}%)`;
  const lamp = dark ? 0.09 : 0.86;
  return [
    `radial-gradient(ellipse 118% 40% at ${Math.round(sun)}% -8%, rgba(255, 255, 255, ${lamp}) 0%, rgba(255, 255, 255, 0) 72%)`,
    spot('88% 42% at 104% 24%', colors[0], 1, 74),
    spot('94% 46% at -6% 56%', colors[1], 0.94, 74),
    spot('112% 40% at 64% 104%', colors[2], 1, 76),
  ].join(', ');
}

interface SkyKey { hour: number; dark: AmbientColors; light: AmbientColors }

/** Ultra'nın gökyüzü: günün saatiyle değişen üç renk. Aradaki saatler iki komşusunun karışımıdır. */
const SKY: readonly SkyKey[] = [
  { hour: 0, dark: ['#2E3F9E', '#155E7D', '#4B348F'], light: ['#B9C6FA', '#A9E2F0', '#D9C8F6'] },
  { hour: 5, dark: ['#34419E', '#2A5F86', '#6A3F86'], light: ['#BECAFA', '#B9DFF2', '#EBCBEC'] },
  { hour: 7, dark: ['#3F58A8', '#9A4E63', '#A5683C'], light: ['#C2D2FB', '#FBCFCB', '#FCE2BF'] },
  { hour: 11, dark: ['#2C68B4', '#177F96', '#5057B4'], light: ['#AED5FB', '#AEEBEC', '#D2D6FA'] },
  { hour: 15, dark: ['#2F62B2', '#23828C', '#7A55A6'], light: ['#B4D3FB', '#BDEBE4', '#E2D2F8'] },
  { hour: 18, dark: ['#4C4FA6', '#A0582F', '#93436F'], light: ['#C3CBFA', '#FBD9AF', '#F4C6DA'] },
  { hour: 21, dark: ['#3B419F', '#5B3A92', '#1F6480'], light: ['#BCC5FA', '#DAC6F6', '#B4E0F0'] },
  { hour: 24, dark: ['#2E3F9E', '#155E7D', '#4B348F'], light: ['#B9C6FA', '#A9E2F0', '#D9C8F6'] },
];

const blend = (from: string, to: string, ratio: number) => '#' + [1, 3, 5].map((at) => {
  const a = Number.parseInt(from.slice(at, at + 2), 16);
  const b = Number.parseInt(to.slice(at, at + 2), 16);
  return Math.round(a + (b - a) * ratio).toString(16).padStart(2, '0');
}).join('').toUpperCase();

export function ultraSky(hour: number, dark: boolean): AmbientColors {
  const time = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12;
  const next = SKY.findIndex((key) => key.hour > time);
  const from = SKY[next - 1];
  const to = SKY[next];
  const ratio = (time - from.hour) / (to.hour - from.hour);
  const a = dark ? from.dark : from.light;
  const b = dark ? to.dark : to.light;
  return [blend(a[0], b[0], ratio), blend(a[1], b[1], ratio), blend(a[2], b[2], ratio)];
}

/** Işığın soldan sağa yeri (yüzde): sabah solda, öğlen tepede, akşam sağda; gece ortanın solunda durur. */
export function sunPosition(hour: number): number {
  const time = ((hour % 24) + 24) % 24;
  if (time < 6 || time > 20) return 34;
  return Math.round(14 + ((time - 6) / 14) * 72);
}
