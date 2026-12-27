import { Asset } from 'expo-asset';
import { PUF_ART } from '@/components/openAir/pufArt';
import { ART } from './art';

const A = 'html[data-theme="open-air"]';
const N = `${A}[data-air="night"]`;
const role = (names: string) => ':is(' + names.split(' ').map((name) => `[data-ultra-surface="${name}"]`).join(',') + ')';

const FONT_FILES = {
  regular: require('../../../assets/open-air/butino-air-regular.ttf') as number,
  bold: require('../../../assets/open-air/butino-air-bold.ttf') as number,
} as const;

/** Humanist, yuvarlak ve sakin bir yazı. Yalnız bu mod kullanır; tarayıcı dosyayı ilk harfte indirir. */
function fontFaces(): string {
  const face = (family: string, weights: string, file: number) =>
    `@font-face { font-family: "${family}"; font-weight: ${weights}; font-display: swap; size-adjust: 111%; src: url("${Asset.fromModule(file).uri}") format("truetype"); }`;
  return [
    face('Butino Air', '100 550', FONT_FILES.regular),
    face('Butino Air', '551 900', FONT_FILES.bold),
    // Başlık ve sayılar kalın çizilir; kendi kalınlığını söylemeyen yazılar da bu adla kalın gelir.
    face('Butino Air Bold', '100 900', FONT_FILES.bold),
  ].join('\n');
}

const FALLBACK = '"Segoe UI", "Noto Sans", Roboto, -apple-system, BlinkMacSystemFont, sans-serif';

/**
 * Açık Hava'nın tarayıcıya özgü işçiliği: yazı tipi, kapsül köşeler, yüzen alt çubuk ve tuşların üstündeki parlak
 * şerit. Renk ve ışık her yerde ortak olan `airRecipes` içindedir.
 */
export const airWebCss = (): string => `
${fontFaces()}
${A} {
  --butino-face-title: "Butino Air Bold", ${FALLBACK};
  --butino-face-digits: "Butino Air Bold", ${FALLBACK};
  --butino-face-strong: "Butino Air Bold", ${FALLBACK};
  --butino-face-text: "Butino Air", ${FALLBACK};
  --butino-face-ui: "Butino Air", ${FALLBACK};
  --butino-track: normal;
  --air-line: rgba(26, 110, 176, .42);
  --air-dock: linear-gradient(180deg, rgba(255,255,255,.90) 0%, rgba(255,255,255,.58) 47%, rgba(178,226,250,.46) 51%, rgba(236,250,255,.78) 100%);
  --air-dock-shadow: inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.55), inset 0 -14px 20px -14px rgba(96,206,255,.75), 0 0 0 1px rgba(16,96,160,.26), 0 16px 28px -14px rgba(6,60,120,.72);
  --air-lit: radial-gradient(ellipse 84% 92% at 50% 118%, rgba(112,234,255,.95), rgba(112,234,255,0) 100%), linear-gradient(180deg, rgba(255,255,255,.98) 0%, rgba(226,246,255,.72) 48%, rgba(158,218,250,.66) 52%, rgba(230,250,255,.92) 100%);
  --air-lit-shadow: 0 0 0 1px rgba(26,110,176,.42), inset 0 1px 0 #fff, 0 2px 6px -1px rgba(4,50,100,.4);
  --air-gloss: linear-gradient(180deg, rgba(255,255,255,.80), rgba(255,255,255,.12));
  --air-hover: rgba(255,255,255,.30);
  --air-focus: #0A4E9C;
}
${N} {
  --air-line: rgba(150, 215, 245, .40);
  --air-dock: linear-gradient(180deg, rgba(150,206,240,.50) 0%, rgba(70,130,180,.34) 47%, rgba(6,32,74,.42) 51%, rgba(40,130,160,.44) 100%);
  --air-dock-shadow: inset 0 1px 0 rgba(226,248,255,.78), inset 0 -14px 20px -14px rgba(100,255,224,.55), 0 0 0 1px rgba(2,14,40,.6), 0 16px 28px -14px rgba(0,6,24,1);
  --air-lit: radial-gradient(ellipse 84% 92% at 50% 118%, rgba(110,255,226,.85), rgba(110,255,226,0) 100%), linear-gradient(180deg, rgba(176,220,246,.72) 0%, rgba(84,144,190,.52) 48%, rgba(24,78,128,.62) 52%, rgba(50,154,172,.70) 100%);
  --air-lit-shadow: 0 0 0 1px rgba(2,14,40,.6), inset 0 1px 0 rgba(236,250,255,.85), 0 2px 8px -1px rgba(0,6,24,.8);
  --air-gloss: linear-gradient(180deg, rgba(255,255,255,.62), rgba(255,255,255,.08));
  --air-hover: rgba(170,226,255,.14);
  --air-focus: #D8FFF4;
}
${A} body { -webkit-font-smoothing: antialiased; }

/* Alt çubuk: suyun üstünde yüzen ıslak cam. Ekranda arkasını bulanıklaştıran tek yüzey budur. */
${A} [data-ultra-surface="dock"] {
  position: absolute !important; z-index: 70;
  bottom: max(10px, env(safe-area-inset-bottom, 0px)) !important; align-self: center;
  max-width: min(calc(100% - 24px), 520px);
  border: 0 !important; border-radius: 9999px !important;
  background-color: transparent !important; background-image: var(--air-dock) !important; box-shadow: var(--air-dock-shadow) !important;
  -webkit-backdrop-filter: blur(13px) saturate(1.5); backdrop-filter: blur(13px) saturate(1.5);
}
${A}:has([data-ultra-surface="modal"]) [data-ultra-surface="dock"], ${A}[data-theme-stage] [data-ultra-surface="dock"] {
  -webkit-backdrop-filter: none; backdrop-filter: none;
}
${A} [data-ultra-surface="indicator"] {
  border: 0 !important; border-radius: 9999px !important;
  background-color: transparent !important; background-image: var(--air-lit) !important; box-shadow: var(--air-lit-shadow) !important;
}
${A} ${role('pill hero-pill')} { border-radius: 9999px !important; border-color: var(--air-line) !important; }
${A} ${role('pill hero-pill')} > div { border-radius: 9999px !important; }

/* Ana tuşun üstündeki pencere ışığı: tuşun içinde ayrı bir kapsül. */
${A} [data-ultra-surface="hero-pill"]::before {
  content: ""; position: absolute; left: 11px; right: 11px; top: 2px; height: 29%; z-index: 1; pointer-events: none;
  border-radius: 9999px; background: var(--air-gloss);
}
${A} [data-ultra-surface="hero-pill"] > div { z-index: 2; }

${A} [data-ultra-surface="modal"] { border-color: var(--air-line) !important; }
@media (hover: hover) {
  ${A} ${role('row pill')}:hover { filter: brightness(1.035) saturate(1.05); }
}
${A} [data-ultra-surface="recessed"]:focus-within { outline: 2px solid var(--air-focus) !important; outline-offset: -2px !important; }
${A} #root :is(a[href], button, input, select, textarea, [tabindex], [role="button"]):focus-visible { outline-color: var(--air-focus) !important; }

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  ${A} [data-ultra-surface="dock"] { background-color: rgba(226, 245, 255, .82) !important; }
  ${N} [data-ultra-surface="dock"] { background-color: rgba(18, 56, 100, .86) !important; }
}
/* Saydamlığı ya da kalabalığı istemeyene düz bir gökyüzü kalır. */
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  ${A} [data-testid="air-world"] > *, ${A} [data-testid="air-dive"] { display: none !important; }
  ${A} [data-ultra-surface="dock"] { background-color: #E9F7FF !important; background-image: none !important; -webkit-backdrop-filter: none; backdrop-filter: none; }
  ${N} [data-ultra-surface="dock"] { background-color: #143A66 !important; }
}
@media (forced-colors: active) {
  ${A} [data-ultra-surface] { background-color: Canvas !important; background-image: none !important; border: 1px solid CanvasText !important; }
}
`;

let warmed = '';
/**
 * Dünyanın resimleri ve yazısı, kapı ekrandayken arkada iner; basınca hiçbir şey sonradan belirmez. Veri tasarrufu
 * açıksa beklenir.
 */
export function preloadOpenAir(dark: boolean): void {
  const key = dark ? 'night' : 'day';
  if (warmed === key) return;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  warmed = key;
  const puf = Object.values(PUF_ART[key]).map(({ source }) => source);
  for (const source of [...(dark ? [ART.meadowNight, ART.aurora] : [ART.meadow, ART.cloudA, ART.cloudB]), ...puf]) {
    const picture = new window.Image();
    picture.src = Asset.fromModule(source as number).uri;
    void picture.decode?.().catch(() => undefined);
  }
  for (const face of ['16px "Butino Air"', '700 16px "Butino Air"', '16px "Butino Air Bold"']) void document.fonts?.load(face).catch(() => undefined);
}
