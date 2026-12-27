import { flushSync } from 'react-dom';
import type { StageLook } from './themeStage';

interface StagedView {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
}
type StageDocument = Document & { startViewTransition?: (update: () => void) => StagedView };

const BEAM = 'butino-theme-beam';
const LAPSE = { scan: 440, bloom: 620, bubble: 1150, pop: 820 } as const;
/** Yeni dünya kurulurken parmağın altında şişen küçük baloncuk: süresi ve 660 px'lik zara oranı. */
const SWELL = { lapse: 520, size: 0.15 } as const;

/**
 * Eski ekranın fotoğrafı üstte beklerken yeni tema altta kurulur; geçiş ancak her yüzey boyandıktan sonra
 * başlar (`data-theme-stage="run"`). Böylece hiçbir karede iki temanın karışımı görünmez.
 * Kenar ve kenardaki ışık tek bir sayaçtan (`--stage-p`) okunur; ışık kenarın önüne geçemez.
 */
export const THEME_STAGE_CSS = `
  @property --stage-p { syntax: '<number>'; inherits: true; initial-value: 0; }
  @keyframes butino-stage { from { --stage-p: 0; } to { --stage-p: 1; } }
  @keyframes butino-swell { from { transform: scale(0); } to { transform: scale(${SWELL.size}); } }
  @keyframes butino-stage-stay { from { opacity: 1; } to { opacity: 1; } }
  html[data-theme-stage]::view-transition { pointer-events: none; animation-play-state: paused !important; }
  html[data-theme-stage="run"]::view-transition { animation-play-state: running !important; }
  html[data-theme-look="scan"]::view-transition { animation: butino-stage ${LAPSE.scan}ms steps(40, end) both; }
  html[data-theme-look="bloom"]::view-transition { animation: butino-stage ${LAPSE.bloom}ms cubic-bezier(.32,.04,.18,1) both; }
  html[data-theme-look="bubble"]::view-transition { animation: butino-stage ${LAPSE.bubble}ms cubic-bezier(.5,.03,.16,1) both; }
  html[data-theme-look="pop"]::view-transition { animation: butino-stage ${LAPSE.pop}ms cubic-bezier(.5,.02,.2,1) both; }
  html[data-theme-stage]::view-transition-group(root) { animation: none; }
  html[data-theme-stage]::view-transition-old(root) { animation: none; mix-blend-mode: normal; }
  html[data-theme-stage]::view-transition-new(root) { mix-blend-mode: normal; animation: butino-stage-stay ${LAPSE.scan}ms linear both; animation-play-state: paused; }
  html[data-theme-stage="run"]::view-transition-new(root) { animation-play-state: running; }
  html[data-theme-look="scan"]::view-transition-new(root) { clip-path: inset(0 0 calc((1 - var(--stage-p)) * 100%) 0); }
  html[data-theme-look="bloom"]::view-transition-new(root) { clip-path: circle(calc(var(--stage-r) * var(--stage-p)) at var(--stage-x) var(--stage-y)); }
  html[data-theme-look="bubble"]::view-transition-new(root) { clip-path: circle(calc(var(--stage-r) * var(--stage-p)) at var(--stage-x) var(--stage-y)); }
  html[data-theme-look="bubble"]::view-transition-old(root) { scale: calc(1 + .035 * var(--stage-p)); transform-origin: var(--stage-x) var(--stage-y); }
  /* Dönüşte üstte kalan eski ekrandır: dünya, çıktığı düğmeye bir baloncuk gibi küçülür. */
  html[data-theme-look="pop"]::view-transition-old(root) { z-index: 1; clip-path: circle(calc(var(--stage-r) * (1 - var(--stage-p))) at var(--stage-x) var(--stage-y)); }
  #${BEAM} { position: fixed; pointer-events: none; view-transition-name: ${BEAM}; contain: strict; }
  #${BEAM}[data-look="scan"] { inset: 0 0 auto 0; height: 34px;
    background: linear-gradient(180deg, transparent, var(--stage-glow) 78%, var(--stage-line) 78%, var(--stage-line) 86%, transparent 86%); }
  #${BEAM}[data-look="bloom"] { left: calc(var(--stage-x) - 150px); top: calc(var(--stage-y) - 150px); width: 300px; height: 300px;
    border-radius: 50%; background: radial-gradient(circle closest-side, transparent 91%, var(--stage-glow) 96%, var(--stage-line) 98%, transparent 100%); }
  /* Baloncuğun zarı: ışığa bakan yanda parlak bir hilal, karşı yanda sabun renkleri. */
  #${BEAM}:is([data-look="bubble"],[data-look="pop"]) { left: calc(var(--stage-x) - 330px); top: calc(var(--stage-y) - 330px); width: 660px; height: 660px; border-radius: 50%;
    background:
      radial-gradient(circle closest-side at 47.5% 46.5%, transparent 92%, rgba(255,255,255,.0) 93%, rgba(255,255,255,.95) 100%, transparent 100%),
      radial-gradient(circle closest-side, transparent 80%, rgba(160,240,255,.20) 88%, rgba(255,190,240,.34) 94%, rgba(190,255,214,.55) 97%, rgba(255,255,255,.95) 98.6%, transparent 100%),
      conic-gradient(from 210deg, rgba(120,226,255,.34), rgba(255,170,236,.34), rgba(255,240,150,.30), rgba(140,255,196,.34), rgba(120,226,255,.34));
    -webkit-mask: radial-gradient(circle closest-side, transparent 78%, #000 95%); mask: radial-gradient(circle closest-side, transparent 78%, #000 95%); }
  html[data-theme-stage]::view-transition-group(${BEAM}) { animation: none; z-index: 2; }
  html[data-theme-stage]::view-transition-new(${BEAM}) { animation: none; mix-blend-mode: normal; }
  html[data-theme-look="scan"]::view-transition-new(${BEAM}) { opacity: clamp(0, (1 - var(--stage-p)) * 8, 1); translate: 0 calc(100vh * var(--stage-p) - 29px); }
  html[data-theme-look="bloom"]::view-transition-new(${BEAM}) { opacity: clamp(0, (1 - var(--stage-p)) * 2.2, .95); scale: calc(var(--stage-scale) * var(--stage-p)); }
  html[data-theme-look="bubble"]::view-transition-new(${BEAM}) { scale: max(var(--stage-swell, 0), calc(var(--stage-film) * var(--stage-p))); }
  /* Kurulum ana işi meşgul ederken de yürür: yalnız `transform` oynar, onu ekran kartı taşır. */
  html[data-theme-stage="hold"][data-theme-look="bubble"]::view-transition-new(${BEAM}) { scale: none; animation: butino-swell ${SWELL.lapse}ms cubic-bezier(.33,1,.68,1) both; }
  html[data-theme-look="pop"]::view-transition-new(${BEAM}) { opacity: clamp(0, (1 - var(--stage-p)) * 9, 1); scale: calc(var(--stage-film) * (1 - var(--stage-p))); }
`;

let pointer: { x: number; y: number; at: number } | null = null;
let running: { commit: () => void; stop: () => void } | null = null;

const PRESSABLE = 'button, a, input, [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"]';

/**
 * Cam geçişi parmağın değdiği yerden açılır; klavyeyle değişirse odaktaki düğmeden.
 * Geçiş sürerken tarayıcı dokunuşu sayfanın fotoğrafına verir ve düğme duymaz. O dokunuş geçişi hemen
 * bitirir ve parmağın altındaki düğmeye iletilir; tema düğmesine üst üste basmak da işler.
 */
export function trackStageOrigin(): (() => void) | undefined {
  let missed = false;
  const press = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY, at: performance.now() };
    missed = running !== null && event.target === document.documentElement;
    if (!missed) return;
    running?.commit();
    running?.stop();
    running = null;
  };
  const click = (event: MouseEvent) => {
    if (!missed || event.target !== document.documentElement) return;
    missed = false;
    document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(PRESSABLE)?.click();
  };
  document.addEventListener('pointerdown', press, { capture: true, passive: true });
  document.addEventListener('click', click, true);
  return () => {
    document.removeEventListener('pointerdown', press, true);
    document.removeEventListener('click', click, true);
  };
}

function stageOrigin(width: number, height: number) {
  if (pointer && performance.now() - pointer.at < 1200) return pointer;
  const box = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
    ? document.activeElement.getBoundingClientRect() : null;
  return box?.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: width / 2, y: height / 3 };
}

const nextFrame = () => new Promise<void>((resolve) => {
  // Arka plana alınan sekme kare çizmez; geçiş orada da takılıp kalmaz.
  const timer = setTimeout(resolve, 120);
  requestAnimationFrame(() => { clearTimeout(timer); resolve(); });
});

export function stageTheme(apply: () => void, look: StageLook, still: boolean): void {
  // Hızlı ikinci dokunuş: ilk değişim yerine oturur, geçiş yeni hedeften başlar.
  running?.commit();
  running?.stop();
  running = null;

  let applied = false;
  const commit = () => {
    if (applied) return;
    applied = true;
    // Tek seferde işlenir: renkleri sonradan boyayan yüzeyler de aynı kareye yetişir.
    flushSync(apply);
  };
  const start = (document as StageDocument).startViewTransition;
  if (still || document.hidden || typeof start !== 'function') {
    commit();
    return;
  }

  const root = document.documentElement;
  const width = window.innerWidth, height = window.innerHeight;
  const { x, y } = stageOrigin(width, height);
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  root.style.setProperty('--stage-x', `${Math.round(x)}px`);
  root.style.setProperty('--stage-y', `${Math.round(y)}px`);
  root.style.setProperty('--stage-r', `${Math.ceil(reach)}px`);
  root.style.setProperty('--stage-scale', (reach / 147).toFixed(3));
  root.style.setProperty('--stage-film', (reach / 325).toFixed(3));
  root.dataset.themeLook = look;
  root.dataset.themeStage = 'hold';
  const beam = document.createElement('div');
  beam.id = BEAM;
  beam.dataset.look = look;
  beam.setAttribute('aria-hidden', 'true');

  const view = start.call(document, () => { document.body.append(beam); });
  // Aynı adı iki ışık taşırsa tarayıcı geçişi iptal eder; eskisi hemen kalkar.
  const stage = { commit, stop: () => { beam.remove(); view.skipTransition(); } };
  running = stage;
  const clean = () => {
    commit();
    beam.remove();
    if (running !== stage && running !== null) return;
    running = null;
    delete root.dataset.themeStage;
    delete root.dataset.themeLook;
  };
  view.ready.then(async () => {
    const swelling = look === 'bubble' ? performance.now() : 0;
    // Baloncuk önce ekrana çıkar, ağır iş ondan sonra başlar; basış yavaş telefonda da karşılıksız kalmaz.
    if (swelling) {
      await nextFrame();
      await nextFrame();
    }
    commit();
    await nextFrame();
    await nextFrame();
    if (running !== stage) return;
    const left = 1 - Math.min(1, (performance.now() - swelling) / SWELL.lapse);
    root.style.setProperty('--stage-swell', swelling ? (SWELL.size * (1 - left ** 3)).toFixed(3) : '0');
    root.dataset.themeStage = 'run';
  }).catch(() => commit());
  view.finished.then(clean, clean);
}
