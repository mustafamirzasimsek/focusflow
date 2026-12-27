import { GLASS_FINISH_ALPHA } from './glassTokens';
import { prismRimPoint } from './prismField';
import { LENS_TARGETS } from './prismLens';

const PRISM_SURFACES = `:is(${LENS_TARGETS})`;
const MAGNETIC_BUTTONS = ':is([data-testid="crystal-dock"] [role="button"], [data-testid="crystal-fab"], [data-testid="crystal-task-header"] [role="button"])';

/** Cam görünüm. Kartların malzemesi `surfaceRecipes` içindedir; burada yalnız altından içerik geçen yüzeyler var. */
export const LIQUID_WEB_CSS = `
  html[data-butino-material="liquid"] {
    --glass-center-opacity: ${GLASS_FINISH_ALPHA.light.center};
    --glass-dock-opacity: ${GLASS_FINISH_ALPHA.light.dock};
    --glass-glint: ${GLASS_FINISH_ALPHA.light.glint};
    --glass-top: .92;
    --glass-sheen: .5;
    --glass-rim: linear-gradient(168deg, #fff 0%, rgb(255 255 255 / .42) 30%, rgb(255 255 255 / .16) 62%, rgb(255 255 255 / .78) 100%);
  }
  html[data-butino-glass-palette="liquid"] {
    --glass-center-opacity: ${GLASS_FINISH_ALPHA.crystal.center};
    --glass-dock-opacity: ${GLASS_FINISH_ALPHA.crystal.dock};
  }
  html[data-butino-glass-dark="true"] {
    --glass-center-opacity: ${GLASS_FINISH_ALPHA.dark.center};
    --glass-dock-opacity: ${GLASS_FINISH_ALPHA.dark.dock};
    --glass-glint: ${GLASS_FINISH_ALPHA.dark.glint};
    --glass-top: .2;
    --glass-sheen: .07;
    --glass-rim: linear-gradient(168deg, rgb(255 255 255 / .46) 0%, rgb(255 255 255 / .12) 34%, rgb(255 255 255 / .05) 64%, rgb(255 255 255 / .22) 100%);
  }
  [data-testid="crystal-dock"], [data-testid="crystal-dock-solid"] {
    position: absolute !important;
    bottom: max(10px, env(safe-area-inset-bottom, 0px)) !important;
    align-self: center;
    max-width: min(calc(100% - 24px), 520px);
    z-index: 70;
    border-radius: 9999px;
  }
  [data-testid="crystal-dock-solid"] {
    background-color: var(--butino-glass-solid, #f7fbff) !important;
    border: 1px solid var(--butino-glass-line, #acbfd9);
    box-shadow: 0 12px 24px -12px rgb(var(--butino-shade, 20 46 84) / .5);
  }
  ${PRISM_SURFACES} {
    --prism-center: rgb(var(--butino-glass-face, 255 255 255) / var(--glass-center-opacity, .62));
    --prism-fallback: blur(22px) saturate(165%);
    background-color: var(--prism-center) !important;
    background-image:
      radial-gradient(ellipse 110px 70px at var(--mouse-x, 24%) var(--mouse-y, 0%), rgb(255 255 255 / var(--glass-glint, .3)), transparent 85%),
      linear-gradient(176deg, rgb(255 255 255 / var(--glass-sheen, .5)) 0%, transparent 34%);
    -webkit-backdrop-filter: var(--prism-fallback);
    backdrop-filter: var(--prism-fallback);
    border-color: transparent !important;
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / var(--glass-top, .9)),
      0 1px 2px rgb(var(--butino-shade, 20 46 84) / .08),
      0 20px 34px -18px rgb(var(--butino-shade, 20 46 84) / .55);
  }
  ${PRISM_SURFACES}[style*="--butino-optical-lens"] {
    backdrop-filter: var(--butino-optical-lens) blur(1.35px) saturate(150%);
  }
  /* Alt çubuğun altından liste geçer: kenarda kırılır, ortada seçilir harf bırakmayacak kadar bulanıktır. */
  [data-testid="crystal-dock"][style*="--butino-optical-lens"] {
    backdrop-filter: var(--butino-optical-lens) blur(9px) saturate(150%);
  }
  /* Açılan pencere kalın camdır: arkadaki yazı form alanlarına karışmaz, ışık yalnız kenarda kırılır. */
  [data-testid="crystal-settings"], [data-testid="crystal-sheet"] {
    --prism-center: rgb(var(--butino-glass-face, 255 255 255) / ${GLASS_FINISH_ALPHA.sheet});
  }
  [data-testid="crystal-dock"] { --prism-center: rgb(var(--butino-glass-face, 255 255 255) / var(--glass-dock-opacity, .58)); }
  /* Only the foreground glass samples the backdrop while a translucent panel is open. */
  html:has(:is([data-testid="crystal-settings"], [data-testid="crystal-sheet"])) [data-testid="crystal-dock"] {
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }
  /* One live pass while moving; keep the same refractive rim and tint.
     Modal occlusion and accessibility overrides continue to take precedence. */
  html[data-butino-glass-motion="moving"] ${PRISM_SURFACES} {
    -webkit-backdrop-filter: blur(6px) saturate(130%);
    backdrop-filter: var(--butino-optical-lens, blur(6px) saturate(130%));
  }
  html[data-butino-glass-motion="moving"] [data-testid="crystal-dock"][style*="--butino-optical-lens"] {
    backdrop-filter: var(--butino-optical-lens) blur(9px) saturate(150%);
  }
  ${PRISM_SURFACES}::before {
    content: "";
    pointer-events: none;
    position: absolute;
    inset: 0;
    border-radius: inherit;
    z-index: 2;
    padding: 1px;
    background:
      radial-gradient(ellipse 82px 48px at var(--rim-x, 20%) var(--rim-y, 0%), rgb(255 255 255 / var(--glass-top, .9)), transparent 100%),
      var(--glass-rim);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
  }
  [data-testid="crystal-dock"] [data-testid="dock-selection-pill"] {
    background-color: rgb(var(--butino-glass-soft, 250 252 255) / .8) !important;
    border-color: transparent !important;
  }
  [data-testid="crystal-dock"] [role="button"]:focus-visible {
    box-shadow: inset 2px 0 0 var(--butino-glass-ink, #365b95), inset -2px 0 0 var(--butino-glass-ink, #365b95);
  }
  @media (prefers-reduced-motion: no-preference) {
    ${MAGNETIC_BUTTONS} > div {
      translate: var(--prism-move-x, 0px) var(--prism-move-y, 0px);
      transition: translate 250ms cubic-bezier(.22,1,.36,1);
    }
    [data-testid="crystal-settings"] > div:first-child,
    [data-testid="crystal-sheet"] > div:first-child {
      animation: butino-prism-reveal 140ms cubic-bezier(.2,.8,.2,1) both;
    }
    [data-testid="crystal-settings"] > div:nth-child(2),
    [data-testid="crystal-sheet"] > div:nth-child(2) {
      animation: butino-prism-reveal 150ms 14ms cubic-bezier(.2,.8,.2,1) both;
    }
    @keyframes butino-prism-reveal {
      from { opacity: 0; translate: 0 3px; }
      to { opacity: 1; translate: none; }
    }
  }
  @media (prefers-reduced-transparency: reduce), (forced-colors: active), (prefers-contrast: more) {
    [data-testid="butino-ambience"] { background-image: none !important; }
    html ${PRISM_SURFACES}, html[data-butino-glass-motion="moving"] ${PRISM_SURFACES} {
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
      background-color: var(--butino-glass-solid, #f7fbff) !important;
      background-image: none;
      border-color: var(--butino-glass-line, #8DAACF) !important;
    }
    ${PRISM_SURFACES}::before { display: none; }
  }
`;

// One delegated RAF; clear old variables before a new target can inherit the light.
const coordinates = ['--mouse-x', '--mouse-y', '--rim-x', '--rim-y'];
const magnetic = ['--prism-move-x', '--prism-move-y'];
export function bindLiquidPointer() {
  let target: HTMLElement | null = null;
  let button: HTMLElement | null = null;
  let sample: { surface: HTMLElement | null; control: HTMLElement | null; x: number; y: number } | undefined;
  let frame = 0;
  const writeChanged = (node: HTMLElement | null, key: string, value: string) => {
    if (node && node.style.getPropertyValue(key) !== value) node.style.setProperty(key, value);
  };
  const clear = (node: HTMLElement | null, keys: string[]) => {
    keys.forEach((key) => node?.style.removeProperty(key));
  };
  const render = () => {
    frame = 0;
    const nextTarget = sample?.surface?.isConnected ? sample.surface : null;
    const nextControl = sample?.control?.isConnected ? sample.control : null;
    const bounds = nextTarget?.getBoundingClientRect();
    const controlBounds = nextControl?.getBoundingClientRect();
    if (target !== nextTarget) clear(target, coordinates);
    if (button !== nextControl) clear(button, magnetic);
    target = nextTarget;
    button = nextControl;
    if (target && sample && bounds?.width && bounds.height) {
      const x = Math.min(bounds.width, Math.max(0, sample.x - bounds.left));
      const y = Math.min(bounds.height, Math.max(0, sample.y - bounds.top));
      const r = target.matches('[data-testid="crystal-dock"]') ? bounds.height / 2 : 22;
      const [edgeX, edgeY] = prismRimPoint(x, y, bounds.width, bounds.height, r);
      [x, y, edgeX, edgeY].forEach((n, i) => writeChanged(target, coordinates[i], `${Math.round(n)}px`));
    }
    if (button && sample && controlBounds?.width && controlBounds.height) {
      const dx = (sample.x - controlBounds.left) / controlBounds.width - .5;
      const dy = (sample.y - controlBounds.top) / controlBounds.height - .5;
      [dx, dy].forEach((n, i) => writeChanged(button, magnetic[i], `${Math.max(-3, Math.min(3, n * 6)).toFixed(2)}px`));
    }
  };
  const read = (event: PointerEvent) => {
    if (document.documentElement.dataset.butinoGlassMotion === 'moving') {
      if (sample || target || button) reset();
      return;
    }
    const el = event.target instanceof Element ? event.target : null;
    const pointerHover = event.pointerType === 'mouse' || (event.pointerType === 'pen' && event.buttons === 0);
    const surface = el?.closest<HTMLElement>(LENS_TARGETS) ?? null;
    const control = pointerHover ? el?.closest<HTMLElement>(MAGNETIC_BUTTONS) ?? null : null;
    if (!surface && !control && !target && !button && !frame) return;
    sample = { surface, control, x: event.clientX, y: event.clientY };
    if (!frame && (surface || control || target || button)) frame = requestAnimationFrame(render);
  };
  const reset = () => {
    sample = undefined;
    clear(target, coordinates);
    clear(button, magnetic);
    target = button = null;
  };
  const release = (event: PointerEvent) => { if (event.pointerType !== 'mouse') reset(); };
  const leave = (event: PointerEvent) => { if (!event.relatedTarget) reset(); };
  document.addEventListener('pointermove', read, { passive: true });
  document.addEventListener('pointerdown', read, { passive: true });
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointerout', leave, { passive: true });
  document.addEventListener('pointercancel', reset, { passive: true });
  window.addEventListener('blur', reset);
  return () => {
    cancelAnimationFrame(frame);
    reset();
    document.removeEventListener('pointermove', read);
    document.removeEventListener('pointerdown', read);
    document.removeEventListener('pointerup', release);
    document.removeEventListener('pointerout', leave);
    document.removeEventListener('pointercancel', reset);
    window.removeEventListener('blur', reset);
  };
}
