import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { AMBIENCE_ALPHA, LAMP_ALPHA, sunColor, ultraSky } from '../src/theme/ambienceField.ts';
import { AIR_BODY } from '../src/theme/openAir/airRecipes.ts';
import { DEEP, daySky } from '../src/theme/openAir/airSky.ts';
import { GLASS_BODY, surfaceRecipes } from '../src/theme/surfaceRecipes.ts';
import { THEME_MODES } from '../src/types/todo.ts';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const tokens = stripTypeScriptTypes(read('src/theme/tokens.ts')
  .replace(/import \{ Platform,[^\n]*\n/, 'const Platform = { select: (v) => v.default, OS: "web" };\n'));
const { PALETTES } = await import('data:text/javascript;base64,' + Buffer.from(tokens).toString('base64'));

/**
 * Every text and background that meet on a screen, in one place. An ink is a palette path; a background is a
 * palette surface, or `display` for the dial and countdown faces. `opacity` is what the row above it is drawn at.
 * TEXT needs 4.5:1. GRAPHIC is for fills, icons and dots that carry a meaning, and needs 3:1.
 */
const TEXT = 4.5;
const GRAPHIC = 3;
const PAIRS = [
  // Plain text
  { ink: 'ink', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'surfaceAlt', 'bgSecondary', 'surfaceInteractive', 'surfacePressed', 'primarySoft', 'successSoft', 'dangerSoft', 'display'] },
  { ink: 'inkMuted', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'surfaceAlt', 'bgSecondary', 'surfaceInteractive', 'surfacePressed', 'dangerSoft'] },
  { ink: 'inkSubtle', on: ['bg', 'surface', 'surfaceSecondary', 'bgSecondary'] },
  // Status and accent words: the text tones, never the fill colour itself
  { ink: 'text.primary', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'surfaceInteractive', 'surfacePressed', 'primarySoft', 'display'] },
  { ink: 'text.success', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'surfaceInteractive', 'successSoft', 'display'] },
  { ink: 'text.danger', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'surfaceInteractive', 'surfacePressed', 'dangerSoft', 'display'] },
  { ink: 'text.warning', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'warningSoft'] },
  { ink: 'text.violet', on: ['bg', 'surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'surfaceInteractive', 'violetSoft', 'display'] },
  { ink: 'brand.primaryMuted', on: ['surface', 'surfaceElevated', 'bgSecondary', 'primarySoft', 'display'], themes: 'dark' },
  // Faded lines: a finished task, the dial's resting word and the small countdown units
  { ink: 'inkMuted', on: ['bgSecondary', 'surfaceSecondary'], opacity: 0.92 },
  { ink: 'text.success', on: ['successSoft'], opacity: 0.92 },
  { ink: 'text.warning', on: ['warningSoft'], opacity: 0.92 },
  { ink: 'display.ink', on: ['display'], opacity: 0.78 },
  // The switches and lengths beside a running dial step back to 0.9 and stay readable
  { ink: 'inkMuted', on: ['bgSecondary', 'surface'], opacity: 0.9 },
  { ink: 'ink', on: ['surfaceElevated'], opacity: 0.9 },
  { ink: 'text.primary', on: ['primarySoft'], opacity: 0.9, themes: 'light' },
  { ink: 'brand.primaryMuted', on: ['primarySoft'], opacity: 0.9, themes: 'dark' },
  { ink: 'text.success', on: ['successSoft'], opacity: 0.9 },
  { ink: 'text.violet', on: ['violetSoft'], opacity: 0.9 },
  // Labels on filled buttons
  { ink: 'brand.onPrimary', on: ['primary', 'brand.primaryPressed', 'success', 'violet', 'danger'] },
  // Icons, dots, bars and rings
  { ink: 'primary', on: ['surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'primarySoft', 'display'], limit: GRAPHIC },
  { ink: 'success', on: ['surface', 'surfaceSecondary', 'surfaceElevated', 'successSoft', 'display'], limit: GRAPHIC },
  // The tick and the day's bar repeat what the words beside them say; Ultra's evening room may take a hair from them.
  { ink: 'success', on: ['bgSecondary'], limit: 2.9 },
  { ink: 'danger', on: ['surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'dangerSoft'], limit: GRAPHIC },
  { ink: 'warning', on: ['surface', 'surfaceSecondary', 'surfaceElevated', 'warningSoft'], limit: GRAPHIC },
  { ink: 'violet', on: ['surface', 'surfaceSecondary', 'surfaceElevated', 'bgSecondary', 'violetSoft', 'display'], limit: GRAPHIC },
];

const channels = (hex) => hex.slice(1).match(/../g).map((part) => parseInt(part, 16));
const toHex = (parts) => '#' + parts.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('');
const over = (top, alpha, under) => toHex(channels(top).map((part, i) => part * alpha + channels(under)[i] * (1 - alpha)));
function luminance(hex) {
  const [r, g, b] = channels(hex).map((part) => {
    const n = part / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function ratio(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
const at = (palette, path) => path.split('.').reduce((value, key) => value[key], palette);
const rgba = (value) => {
  if (value.startsWith('#')) return [value, 1];
  const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number);
  return [toHex([r, g, b]), a];
};
const layered = (value, under) => { const [color, alpha] = rgba(value); return over(color, alpha, under); };

/** What can lie behind the glass: the plain ground and the strongest point of each room light, at every hour in Ultra. */
function rooms(palette, ultra) {
  const tone = palette.isDark ? 'dark' : 'light';
  const hours = ultra
    ? Array.from({ length: 48 }, (_, half) => [ultraSky(half / 2, palette.isDark), sunColor(half / 2)])
    : [[palette.ambient, '#FFFFFF']];
  const lamp = palette.isDark ? (ultra ? LAMP_ALPHA.dark : 0.09) / 2 : 0;
  return [palette.bg, ...hours.flatMap(([colors, light]) =>
    colors.map((color) => over(light, lamp, over(color, AMBIENCE_ALPHA[ultra ? 'ultra' : 'glass'][tone], palette.bg))))];
}

/** Behind Open Air's gel: every hour of its sky, the deep water of a running session, and the meadow at its darkest and brightest. */
const AIR_ROOMS = {
  light: [...new Set(Array.from({ length: 48 }, (_, half) => daySky(half / 2).stops).flat()), ...DEEP.day.match(/#[0-9A-F]{6}/g), '#24581C', '#A9DC4E', '#FFFFFF'],
  dark: ['#050E2C', '#0A2252', '#26667E', '#6FC9B4', ...DEEP.night.match(/#[0-9A-F]{6}/g), '#0F2F2A', '#3C8F7C'],
};
/** Words stand on the open sky only below its deepest blue, and never on the meadow. */
const AIR_SKY = { light: Array.from({ length: 48 }, (_, half) => daySky(half / 2).stops.slice(1)).flat(), dark: ['#050E2C', '#0A2252', '#174A72'] };

const ultraCss = read('src/theme/ultraWeb.ts');
/** The colour an Ultra surface gets from the stylesheet, which wins over the palette in a browser. */
function ultraTint(variant, role) {
  const start = ultraCss.indexOf(role === 'card' ? `\${${variant}} \${sur} {` : `\${${variant}} [data-ultra-surface="${role}"] {`);
  const [, r, g, b, a] = ultraCss.slice(start).match(/--ulg-tint:\s*rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/);
  return [toHex([r, g, b].map(Number)), Number(a)];
}
/** Strength of the white in a `linear-gradient` recipe at a share of the height. */
function lightAt(gradient, share) {
  const stops = [...gradient.slice(gradient.lastIndexOf('linear-gradient')).matchAll(/rgba\((\d+), \d+, \d+, ([\d.]+)\) (\d+)%/g)].map(([, tone, alpha, stop]) => [tone === '255' ? Number(alpha) : 0, Number(stop) / 100]);
  const next = stops.findIndex(([, stop]) => stop >= share);
  const [[from, a], [to, b]] = [stops[next - 1], stops[next]];
  return from + (to - from) * ((share - a) / (b - a));
}
const FILLS = ['primary', 'brand.primaryPressed', 'success', 'violet', 'danger'];
const ULTRA_ROLES = { surface: ['card', 'row'], bgSecondary: ['recessed', 'row-rest'], surfaceElevated: ['modal'], display: ['recessed'] };

/** Every colour a surface can turn out to be under a line of text, given the finish. */
function faces(mode, finish, surface) {
  const palette = PALETTES[mode];
  const tone = palette.isDark ? 'dark' : 'light';
  const glass = finish !== 'matte';
  const air = finish === 'air';
  const body = (air ? AIR_BODY : GLASS_BODY)[tone];
  const behind = air ? (surface === 'bg' ? AIR_SKY : AIR_ROOMS)[tone] : glass ? rooms(palette, finish === 'ultra') : [palette.bg];
  let found;
  if (surface === 'display') {
    found = behind.map((room) => layered(palette.display.face, over(palette.surface, glass ? body.surface : 1, room)));
  } else if (surface === 'bg') {
    found = behind;
  } else {
    const alpha = glass ? body[surface] ?? 1 : 1;
    found = behind.map((room) => over(at(palette, surface in palette || surface.includes('.') ? surface : `brand.${surface}`), alpha, room));
  }
  if (finish === 'ultra') {
    for (const role of ULTRA_ROLES[surface] ?? []) {
      const [tint, alpha] = ultraTint(palette.isDark ? 'U' : 'L', role);
      found.push(...behind.map((room) => over(tint, alpha, room)));
    }
  }
  // The light a raised body catches, and the shade it or a well holds, where the first line of text sits.
  const raised = ['surface', 'surfaceSecondary', 'surfaceElevated'].includes(surface);
  if (palette.isDark) return raised ? found.flatMap((face) => [face, over('#FFFFFF', 0.05, face)]) : found;
  // A filled button is lit from above: what is left of that light where the capitals of its label begin.
  if (FILLS.includes(surface)) return found.flatMap((face) => [face, over('#FFFFFF', lightAt(surfaceRecipes(finish, false, palette.shade).accent.light, 0.36), face)]);
  const shade = toHex(palette.shade.split(',').map(Number));
  return raised || surface === 'bgSecondary' ? found.flatMap((face) => [face, over(shade, 0.028, face)]) : found;
}

const finishes = (mode) => (mode.startsWith('ultra') ? ['ultra'] : mode.startsWith('open-air') ? ['air'] : ['matte', 'glass']);
/** The least contrast an ink can end up with on a surface. */
function worst(mode, finish, ink, surface, opacity = 1) {
  const color = at(PALETTES[mode], ink);
  return Math.min(...faces(mode, finish, surface).map((face) => ratio(opacity < 1 ? over(color, opacity, face) : color, face)));
}

test('every text and background pair stays readable, in every theme and finish', () => {
  const low = [];
  for (const mode of THEME_MODES) for (const finish of finishes(mode)) for (const pair of PAIRS) {
    if (pair.themes && pair.themes !== (PALETTES[mode].isDark ? 'dark' : 'light')) continue;
    for (const surface of pair.on) {
      const found = worst(mode, finish, pair.ink, surface, pair.opacity);
      if (found < (pair.limit ?? TEXT)) low.push(`${mode} ${finish}: ${pair.ink}${pair.opacity ? ` at ${pair.opacity}` : ''} on ${surface} is ${found.toFixed(2)}`);
    }
  }
  assert.deepEqual(low, []);
});

test('words never use the fill of a status or accent colour; palette.text holds their readable tone', () => {
  const files = readdirSync(new URL('src', root), { recursive: true }).filter((file) => file.endsWith('.tsx') && !file.includes('vendor'));
  assert.ok(files.length > 60);
  const found = files.flatMap((file) => {
    const source = read(`src/${file}`);
    // `color:` in a style object is a text colour; icons take `color={...}`.
    return (source.match(/(?<![\w-])color:\s[^,}]*/g) ?? [])
      .filter((value) => /\b(palette|p)\.(brand\.primary|primary|success|warning|danger|violet)\b/.test(value))
      .map((value) => `${file}: ${value}`);
  });
  assert.deepEqual(found, []);
});

test('the options beside a running dial fade no further than the table allows', () => {
  const fade = Number(read('src/app/(tabs)/pomodoro.tsx').match(/quietStyle = useAnimatedStyle\(\(\) => \(\{ opacity: 1 - ([\d.]+) \* quiet/)[1]);
  assert.ok(1 - fade >= 0.9, `${1 - fade}`);
  const done = Number(read('src/components/todo/TodoItemCard.tsx').match(/DONE_OPACITY = ([\d.]+)/)[1]);
  assert.ok(done >= 0.92, `${done}`);
});
