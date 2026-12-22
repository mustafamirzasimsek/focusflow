import { flushSync } from 'react-dom';
import type { StageLook } from './themeStage';

interface StagedView {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
}
type StageDocument = Document & { startViewTransition?: (update: () => void) => StagedView };

const BEAM = 'butino-theme-beam';
const LAPSE = { scan: 440, bloom: 620 } as const;

/**
 * Eski ekranın fotoğrafı üstte beklerken yeni tema altta kurulur; geçiş ancak her yüzey boyandıktan sonra
 * başlar (`data-theme-stage="run"`). Böylece hiçbir karede iki temanın karışımı görünmez.
 */
export const THEME_STAGE_CSS = `
  html[data-theme-stage]::view-transition { pointer-events: none; }
  html[data-theme-stage]::view-transition-group(root) { animation: none; }
  html[data-theme-stage]::view-transition-old(root) { animation: none; mix-blend-mode: normal; }
  html[data-theme-stage]::view-transition-new(root) { mix-blend-mode: normal; animation-play-state: paused !important; }
  html[data-theme-stage="run"]::view-transition-new(root) { animation-play-state: running !important; }
  html[data-theme-look="scan"]::view-transition-new(root) { animation: butino-stage-scan ${LAPSE.scan}ms steps(40, end) both; }
  html[data-theme-look="bloom"]::view-transition-new(root) { animation: butino-stage-bloom ${LAPSE.bloom}ms cubic-bezier(.32,.04,.18,1) both; }
  @keyframes butino-stage-scan { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
  @keyframes butino-stage-bloom {
    from { clip-path: circle(0px at var(--stage-x) var(--stage-y)); }
    to { clip-path: circle(var(--stage-r) at var(--stage-x) var(--stage-y)); }
  }
  #${BEAM} { position: fixed; pointer-events: none; view-transition-name: ${BEAM}; contain: strict; }
  #${BEAM}[data-look="scan"] { inset: 0 0 auto 0; height: 34px;
    background: linear-gradient(180deg, transparent, var(--stage-glow) 78%, var(--stage-line) 78%, var(--stage-line) 86%, transparent 86%); }
  #${BEAM}[data-look="bloom"] { left: calc(var(--stage-x) - 150px); top: calc(var(--stage-y) - 150px); width: 300px; height: 300px;
    border-radius: 50%; background: radial-gradient(circle closest-side, transparent 91%, var(--stage-glow) 96%, var(--stage-line) 98%, transparent 100%); }
  html[data-theme-stage]::view-transition-group(${BEAM}) { animation: none; }
  html[data-theme-stage]::view-transition-new(${BEAM}) { mix-blend-mode: normal; animation-play-state: paused !important; }
  html[data-theme-stage="run"]::view-transition-new(${BEAM}) { animation-play-state: running !important; }
  html[data-theme-look="scan"]::view-transition-new(${BEAM}) { animation: butino-beam-scan ${LAPSE.scan}ms steps(40, end) both; }
  html[data-theme-look="bloom"]::view-transition-new(${BEAM}) { animation: butino-beam-bloom ${LAPSE.bloom}ms cubic-bezier(.32,.04,.18,1) both; }
  /* clip-path ışığı kenarla aynı iş parçacığında tutar; yoksa ışık kenarın önünden gider. */
  @keyframes butino-beam-scan { from { opacity: 1; translate: 0 -29px; clip-path: inset(0 0 0 0); } 88% { opacity: 1; }
    to { opacity: 0; translate: 0 calc(100vh - 29px); clip-path: inset(0 0 0 1px); } }
  @keyframes butino-beam-bloom { from { opacity: .95; scale: 0; clip-path: inset(0 0 0 0); } 62% { opacity: .8; }
    to { opacity: 0; scale: var(--stage-scale); clip-path: inset(0 0 0 1px); } }
`;

let pointer: { x: number; y: number; at: number } | null = null;
let running: { commit: () => void; stop: () => void } | null = null;

/** Cam geçişi parmağın değdiği yerden açılır; klavyeyle değişirse odaktaki düğmeden. */
export function trackStageOrigin(): (() => void) | undefined {
  const note = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY, at: performance.now() }; };
  document.addEventListener('pointerdown', note, { capture: true, passive: true });
  return () => document.removeEventListener('pointerdown', note, true);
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
    commit();
    await nextFrame();
    await nextFrame();
    if (running === stage) root.dataset.themeStage = 'run';
  }).catch(() => commit());
  view.finished.then(clean, clean);
}
