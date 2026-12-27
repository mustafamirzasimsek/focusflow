import { Buffer } from 'node:buffer';
import { GLASS_FINISH_ALPHA } from '../src/theme/glassTokens.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { THEME_MODES, isProThemeMode } from '../src/types/todo.ts';

const src = readFileSync(new URL('../src/theme/tokens.ts', import.meta.url), 'utf8');
const transformed = stripTypeScriptTypes(src.replace(/import \{ Platform,[^\n]*\n/, 'const Platform = { select: (v) => v.default, OS: "web" };\n'));
const { PALETTES, THEME_SHADOWS } = await import('data:text/javascript;base64,' + Buffer.from(transformed).toString('base64'));

function lum(h) {
  const rgb = h.slice(1).match(/../g).map((x) => {
    const n = parseInt(x, 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function ratio(a, b) {
  const [light, dark] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test('theme IDs have a palette and shadow preset; new pastels are freely selectable', () => {
  assert.deepEqual(Object.keys(PALETTES), THEME_MODES);
  assert.deepEqual(Object.keys(THEME_SHADOWS), THEME_MODES);
  for (const m of THEME_MODES) {
    assert.equal(PALETTES[m].mode, m);
    assert.ok(THEME_SHADOWS[m]?.card);
  }
  for (const m of ['lilac', 'peach', 'rose', 'liquid']) {
    assert.equal(PALETTES[m].isDark, false);
    assert.equal(isProThemeMode(m), false);
  }
});

test('updated themes keep regular and secondary text, buttons, and dock highlights readable', () => {
  for (const m of ['lilac', 'peach', 'rose', 'liquid', 'amber', 'sage']) {
    const p = PALETTES[m];
    for (const surface of ['bg', 'surface', 'surfaceSecondary', 'surfacePressed']) {
      for (const ink of ['ink', 'inkMuted', 'inkSubtle']) {
        assert.ok(ratio(p[ink], p[surface]) >= 4.5, `${m}: ${ink} against ${surface}: ${ratio(p[ink], p[surface])}`);
      }
    }
    for (const bg of ['primary', 'primaryHover', 'primaryPressed']) {
      assert.ok(ratio(p.primaryText, p.brand[bg]) >= 4.5, `${m} button ${bg}`);
    }
    assert.ok(ratio(p.brand.primary, p.bgSecondary) >= 3, `${m} dock outline`);
    assert.ok(ratio(p.brand.primary, p.brand.primarySoft) >= 4.5, `${m} selected label`);
  }
});

test('Liquid Glass body text clears AA even over the darkest possible backdrop', async () => {
  const { LIQUID_GLASS_FILL } = await import('../src/theme/glassTokens.ts');
  const alpha = Number(LIQUID_GLASS_FILL.match(/([\d.]+)\)$/)[1]);
  const channel = Math.floor(255 * alpha).toString(16).padStart(2, '0');
  const minimum = '#' + channel.repeat(3);
  for (const color of ['ink', 'inkMuted', 'inkSubtle']) {
    assert.ok(ratio(PALETTES.liquid[color], minimum) >= 4.5, `${color}: ${ratio(PALETTES.liquid[color], minimum)}`);
  }
  assert.ok(ratio(PALETTES.liquid.brand.primary, minimum) >= 3, 'dock icon on dark backdrop');
});

test('glass dock text and focused icons remain legible over an opposite-tone backdrop', () => {
  const blend = (foreground, background, a) => '#' + foreground.slice(1).match(/../g).map((hex, i) => {
    const other = Number.parseInt(background.slice(1 + 2 * i, 3 + 2 * i), 16);
    return Math.round(Number.parseInt(hex,16) * a + other * (1-a)).toString(16).padStart(2,'0');
  }).join('');
  for (const mode of THEME_MODES) {
    const p = PALETTES[mode];
    const tint = mode === 'liquid' ? '#FFFFFF' : p.surfaceElevated;
    const dockBase = blend(tint, p.isDark ? '#FFFFFF' : '#000000', p.isDark ? GLASS_FINISH_ALPHA.dark.dock : mode === 'liquid' ? GLASS_FINISH_ALPHA.crystal.dock : GLASS_FINISH_ALPHA.light.dock);
    const worstTextBg = p.isDark ? blend('#FFFFFF',dockBase,GLASS_FINISH_ALPHA.dark.glint) : dockBase;
    const pill = blend(p.primarySoft,p.isDark ? '#FFFFFF' : '#000000',.91);
    assert.ok(ratio(p.ink,worstTextBg) >= 4.5, `${mode} dock text: ${ratio(p.ink,worstTextBg)}`);
    assert.ok(ratio(p.primary,pill) >= 3, `${mode} current icon: ${ratio(p.primary,pill)}`);
  }
});

test('Ultra is separately selectable and text remains legible on its brightest composed reading surface', () => {
  const p = PALETTES['ultra-liquid'];
  assert.equal(p.bg, '#05060A');
  assert.equal(isProThemeMode('ultra-liquid'), false);
  assert.notDeepEqual(p, PALETTES.liquid);
  // Use a fully white source behind the lowest-opacity reading layer, then
  // add the highest white fill opacity, and a 16% over-text glint.
  const mix = (a,b,w) => a.map((k,i)=>Math.round(k*w+b[i]*(1-w)));
  const hex = (rgb)=>'#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join('');
  const white=[255,255,255];const base=mix([12,21,43],white,.82);
  const maxAtText=hex(mix([8,16,29],mix(white,mix(white,base,.20),.16),.43));
  for (const key of ['ink','inkMuted','inkSubtle']) {
    assert.ok(ratio(p[key],maxAtText)>=4.5,`${key} against ${maxAtText}: ${ratio(p[key],maxAtText)}`);
  }
  assert.ok(ratio(p.primaryText,p.primary)>=4.5);
  assert.ok(ratio(p.primary,p.bgSecondary)>=3);
});

test('Ultra Day and Night are distinct; Day remains readable on the dimmest glass fill', () => {
  const day = PALETTES['ultra-liquid-light'];
  const night = PALETTES['ultra-liquid'];
  assert.equal(day.isDark, false);
  assert.equal(night.isDark, true);
  assert.equal(isProThemeMode(day.mode), false);
  // A fully black backdrop under the most translucent row tint (79%).
  for (const ink of ['ink','inkMuted','inkSubtle']) {
    for (const backdrop of ['#BEC3C9',day.bg,day.surfacePressed]) {
      assert.ok(ratio(day[ink],backdrop)>=4.5, `${ink} vs ${backdrop}`);
    }
  }
  // Allow the faint white meniscus above the deepest branded action tint.
  assert.ok(ratio(day.primaryText,'#456398')>=4.5);
  assert.ok(ratio(day.primary,day.primarySoft)>=4.5);
});

const rgb = (hex) => hex.slice(1).match(/../g).map((part) => parseInt(part, 16));
const toHex = (parts) => '#' + parts.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('');
const over = (top, alpha, under) => toHex(rgb(top).map((part, i) => part * alpha + rgb(under)[i] * (1 - alpha)));

test('klasik and bios keep the same reading contrast as the coloured themes', () => {
  for (const m of ['klasik', 'bios']) for (const surface of ['bg', 'surface', 'surfaceSecondary', 'bgSecondary']) for (const ink of ['ink', 'inkMuted']) {
    assert.ok(ratio(PALETTES[m][ink], PALETTES[m][surface]) >= 4.5, `${m}: ${ink} on ${surface}: ${ratio(PALETTES[m][ink], PALETTES[m][surface])}`);
  }
});

test('the timer reads clearly on every display face; dial marks stay visible', () => {
  for (const m of THEME_MODES) {
    const { display, bg, brand } = PALETTES[m];
    const face = display.face.startsWith('#') ? display.face
      : (() => { const [r, g, b, a] = display.face.match(/[\d.]+/g).map(Number); return over(toHex([r, g, b]), a, bg); })();
    assert.ok(ratio(display.ink, face) >= 7, `${m} digits: ${ratio(display.ink, face)}`);
    assert.ok(ratio(display.idle, face) >= 3, `${m} dial marks: ${ratio(display.idle, face)}`);
    assert.ok(ratio(brand.primary, face) >= 3, `${m} lit segment: ${ratio(brand.primary, face)}`);
  }
});

test('text stays readable on glass over the strongest room colour, at every hour in Ultra', async () => {
  const { AMBIENCE_ALPHA, LAMP_ALPHA, sunColor, ultraSky } = await import('../src/theme/ambienceField.ts');
  const { GLASS_BODY } = await import('../src/theme/surfaceRecipes.ts');
  for (const m of THEME_MODES) {
    const p = PALETTES[m], tone = p.isDark ? 'dark' : 'light', ultra = m.startsWith('ultra');
    const rooms = ultra ? Array.from({ length: 48 }, (_, half) => [ultraSky(half / 2, p.isDark), sunColor(half / 2)]) : [[p.ambient, '#FFFFFF']];
    for (const [colors, lamp] of rooms) for (const color of colors) {
      // En kötü yer: lambanın yarı gücü, köşe renginin tam ortasına düşerse.
      const lit = p.isDark ? (ultra ? LAMP_ALPHA.dark : 0.09) / 2 : 0;
      const room = over(lamp, lit, over(color, AMBIENCE_ALPHA[ultra ? 'ultra' : 'glass'][tone], p.bg));
      for (const ink of ['ink', 'inkMuted']) {
        assert.ok(ratio(p[ink], room) >= 4.5, `${m}: ${ink} straight on the room ${color}: ${ratio(p[ink], room)}`);
        assert.ok(ratio(p[ink], over(p.surface, GLASS_BODY[tone].surface, room)) >= 4.5, `${m}: ${ink} on glass over ${color}`);
      }
    }
  }
});

test('the Ultra sky moves without jumps and repeats every day', async () => {
  const { sunPosition, ultraSky } = await import('../src/theme/ambienceField.ts');
  assert.deepEqual(ultraSky(0, true), ultraSky(24, true));
  assert.deepEqual(ultraSky(Number.NaN, false), ultraSky(12, false));
  for (const dark of [true, false]) for (let minute = 0; minute < 1440; minute += 5) {
    const a = ultraSky(minute / 60, dark), b = ultraSky((minute + 5) / 60, dark);
    a.forEach((color, i) => rgb(color).forEach((part, j) => assert.ok(Math.abs(part - rgb(b[i])[j]) <= 6, `${minute}`)));
  }
  assert.ok(sunPosition(7) < sunPosition(12) && sunPosition(12) < sunPosition(18));
});

test('Ultra mornings and evenings are lit from opposite sides, in clearly different colours', async () => {
  const { sunColor, sunPosition, ultraSky } = await import('../src/theme/ambienceField.ts');
  const gap = (a, b) => rgb(a).reduce((sum, part, i) => sum + Math.abs(part - rgb(b)[i]), 0) / 3;
  const warmth = (color) => rgb(color)[0] - rgb(color)[2];
  for (const dark of [true, false]) {
    const [morning, noon, evening] = [7, 12, 18.5].map((hour) => ultraSky(hour, dark));
    for (const [a, b] of [[morning, evening], [morning, noon], [noon, evening]]) {
      assert.ok(a.reduce((sum, color, i) => sum + gap(color, b[i]), 0) / 3 >= 12, `${a} and ${b} look alike`);
    }
    assert.ok(warmth(morning[1]) > 0 && warmth(morning[0]) < 0, 'morning warmth comes from the left');
    assert.ok(warmth(evening[0]) > 0 && warmth(evening[1]) < 0, 'evening warmth comes from the right');
  }
  assert.ok(sunPosition(18.5) - sunPosition(7) > 40);
  assert.ok(warmth(sunColor(18)) > 60 && Math.abs(warmth(sunColor(12))) < 12);
});

test('the main Ultra button stays readable under its own light band', () => {
  const css = readFileSync(new URL('../src/theme/ultraWeb.ts', import.meta.url), 'utf8');
  const block = css.match(/\$\{L\} \$\{sur\}\[data-ultra-accent\] \{([^}]*)\}/)[1];
  const tint = block.match(/--ulg-tint:(#[0-9a-f]{6})/i)[1];
  const [r, g, b, a] = block.match(/--ulg-fill:linear-gradient\(176deg,rgba\(([\d.,]+)\)/)[1].split(',').map(Number);
  const glint = Number(block.match(/--ulg-glint:rgba\(255,255,255,([\d.]+)\)/)[1]);
  // Işık bandı ile dokunuş ışığı aynı yere düşebilir.
  const brightest = over('#FFFFFF', glint, over('#FFFFFF', glint, over(toHex([r, g, b]), a, tint)));
  const ratioNow = ratio(PALETTES['ultra-liquid-light'].primaryText, brightest);
  assert.ok(ratioNow >= 4.5, `label on ${brightest}: ${ratioNow}`);
});

test('forms on glass sheets read as if the sheet were solid', () => {
  for (const m of THEME_MODES.filter((mode) => !mode.startsWith('ultra'))) {
    const p = PALETTES[m];
    const face = m === 'liquid' ? '#FFFFFF' : p.surfaceElevated;
    const sheet = over(face, GLASS_FINISH_ALPHA.sheet, p.isDark ? '#FFFFFF' : '#000000');
    for (const ink of ['ink', 'inkMuted']) assert.ok(ratio(p[ink], sheet) >= 4.5, `${m}: ${ink} on the sheet: ${ratio(p[ink], sheet)}`);
  }
});

test('selected chips in dark themes use the lighter brand tone', () => {
  for (const m of THEME_MODES.filter((mode) => PALETTES[mode].isDark)) {
    const { brand } = PALETTES[m];
    assert.ok(ratio(brand.primaryMuted, brand.primarySoft) >= 6, `${m}: ${ratio(brand.primaryMuted, brand.primarySoft)}`);
  }
});

test('each theme has a display texture of its own', () => {
  const textures = THEME_MODES.map((m) => PALETTES[m].display.texture).filter((kind) => kind !== 'none');
  assert.equal(new Set(textures).size, textures.length);
  assert.equal(textures.length, 6);
});
