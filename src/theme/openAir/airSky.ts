interface SkyKey { hour: number; stops: readonly [string, string, string, string]; sun: string; light: number }

/**
 * Günün gökyüzü, tepeden ufka dört renk. Gün batınca mod gündüzde kalmışsa okul sabahına döner; hava hiç kararmaz,
 * gece ayrı bir görünümdür.
 */
const DAY: readonly SkyKey[] = [
  { hour: 0, stops: ['#3BA5EF', '#66C1F7', '#A4DFFB', '#DDF6FE'], sun: '#FFFBE6', light: 0.9 },
  { hour: 4.5, stops: ['#3BA5EF', '#66C1F7', '#A4DFFB', '#DDF6FE'], sun: '#FFFBE6', light: 0.9 },
  { hour: 6, stops: ['#4C9FE8', '#8CC8F6', '#FFE0C2', '#FFF2DC'], sun: '#FFE9B8', light: 1 },
  { hour: 8.5, stops: ['#3BA5EF', '#66C1F7', '#A4DFFB', '#DDF6FE'], sun: '#FFFBE6', light: 0.95 },
  { hour: 13, stops: ['#2797EA', '#57B9F5', '#9ADBFB', '#D6F4FE'], sun: '#FFFFFF', light: 0.86 },
  { hour: 17, stops: ['#3A9FE8', '#7CC5F5', '#CBE6F2', '#FFF0D2'], sun: '#FFF0BE', light: 0.95 },
  { hour: 19, stops: ['#5A9FE0', '#A5CCEE', '#FFD9AC', '#FFE8C4'], sun: '#FFD88E', light: 1 },
  { hour: 21.5, stops: ['#3BA5EF', '#66C1F7', '#A4DFFB', '#DDF6FE'], sun: '#FFFBE6', light: 0.9 },
  { hour: 24, stops: ['#3BA5EF', '#66C1F7', '#A4DFFB', '#DDF6FE'], sun: '#FFFBE6', light: 0.9 },
];

const parts = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
const blend = (from: string, to: string, ratio: number) => {
  const b = parts(to);
  return '#' + parts(from).map((part, index) => Math.round(part + (b[index] - part) * ratio).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const tint = (hex: string, alpha: number) => `rgba(${parts(hex).join(', ')}, ${alpha})`;

export interface Sky { stops: readonly string[]; sun: string; light: number }

export function daySky(hour: number): Sky {
  const time = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 9;
  const next = DAY.findIndex((key) => key.hour > time);
  const from = DAY[next - 1];
  const to = DAY[next];
  const ratio = (time - from.hour) / (to.hour - from.hour);
  return {
    stops: from.stops.map((stop, index) => blend(stop, to.stops[index], ratio)),
    sun: blend(from.sun, to.sun, ratio),
    light: from.light + (to.light - from.light) * ratio,
  };
}

/** Gökyüzünün katmanı. Ufuk, çayırın başladığı yerdedir (`horizon`, yüzde). */
export function skyLayer(sky: Sky, horizon: number): string {
  const at = [0, 0.38, 0.74, 1].map((share) => Math.round(share * horizon));
  return `linear-gradient(180deg, ${sky.stops.map((stop, index) => `${stop} ${at[index]}%`).join(', ')})`;
}

/** Güneşin çevresindeki ışık: ortası neredeyse beyaz, kenarı gökyüzüne karışır. */
export function sunLayer(sky: Sky): string {
  const { sun, light } = sky;
  return `radial-gradient(circle at 50% 50%, ${tint('#FFFFFF', light)} 0%, ${tint(sun, light * 0.72)} 13%, ${tint(sun, light * 0.34)} 30%, ${tint(sun, light * 0.12)} 48%, ${tint(sun, 0)} 70%)`;
}

/** Suyun altı: yukarıda ışık, aşağıda derinlik. */
export const DEEP = {
  day: 'linear-gradient(180deg, #A6F1F8 0%, #62DAF0 14%, #2BB6E4 42%, #0F8ACB 74%, #0A6CAF 100%)',
  night: 'linear-gradient(180deg, #2C8FA6 0%, #15698F 16%, #0D4C7C 44%, #093562 76%, #06264C 100%)',
} as const;

/** Yükselen suyun önünden geçen ışıklı şerit: ekranın önündeki su çizgisi. */
export const MENISCUS = {
  day: 'linear-gradient(180deg, rgba(214, 252, 255, 0.78) 0%, rgba(110, 226, 246, 0.5) 7%, rgba(56, 194, 236, 0.3) 38%, rgba(56, 194, 236, 0) 100%)',
  night: 'linear-gradient(180deg, rgba(178, 255, 240, 0.6) 0%, rgba(70, 198, 206, 0.4) 7%, rgba(20, 112, 158, 0.28) 38%, rgba(20, 112, 158, 0) 100%)',
} as const;
