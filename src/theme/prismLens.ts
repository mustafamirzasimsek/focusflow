import { fillPrismTexture, PRISM_SCALE } from './prismField';

const SVG = 'http://www.w3.org/2000/svg';
export const LENS_TARGETS = '[data-testid="crystal-dock"], [data-testid="crystal-settings"], [data-testid="crystal-sheet"]';
let lensSerial = 0;

function define<T extends keyof SVGElementTagNameMap>(name: T, attrs: Record<string, string>) {
  const el = document.createElementNS(SVG, name);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}

/** One fixed texture per shape, generated at a bounded resolution and never per pointer frame. */
function makeBevelTexture(width: number, height: number, radius: number) {
  const canvas = document.createElement('canvas');
  const downsample = Math.min(1, 300 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * downsample));
  canvas.height = Math.max(1, Math.round(height * downsample));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(canvas.width, canvas.height);
  const s = {
    width, height, radius, strength: 13.5,
    bevel: Math.min(20, Math.max(7, Math.min(width, height) * .17)),
  };
  fillPrismTexture(img.data, canvas.width, canvas.height, s);
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export function bindPrismLenses() {
  // A parse check alone is not sufficient: only use the inline backdrop path on
  // Chromium-family engines. Other browsers keep the safe CSS treatment.
  if (typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined' || typeof CSS === 'undefined'
      || typeof window.matchMedia !== 'function'
      || !/Chrome\/|Edg\/|SamsungBrowser\//.test(navigator.userAgent)
      || !CSS.supports('backdrop-filter', 'url("#butino-prism-probe")')) return;

  const preferences = ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)']
    .map((query) => window.matchMedia(query));
  const svg = define('svg', { width: '0', height: '0', 'aria-hidden': 'true', focusable: 'false' });
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;';
  const defs = define('defs', {});
  svg.append(defs);
  document.body.append(svg);
  const lenses = new Map<HTMLElement, { filter: SVGFilterElement; image: SVGFEImageElement; size?: string }>();
  const cache = new Map<string, string>();
  function unmount(node: HTMLElement) {
    const entry = lenses.get(node);
    if (!entry) return;
    entry.filter.remove();
    observer.unobserve(node);
    node.style.removeProperty('--butino-optical-lens');
    lenses.delete(node);
  }

  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const node = target as HTMLElement;
      const entry = lenses.get(node);
      if (!entry) continue;
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      if (width < 24 || height < 18) continue;
      const name = node.dataset.testid;
      const compact = name === 'crystal-dock';
      const radius = compact ? height * .5 : 22;
      const key = `${width}x${height}:${Math.round(radius)}`;
      if (entry.size === key) continue;
      let texture = cache.get(key);
      if (texture) {
        // A recently reopened panel remains in the bounded cache through resizes.
        cache.delete(key);
        cache.set(key, texture);
      } else {
        try { texture = makeBevelTexture(width, height, radius); } catch { /* no canvas: use plain backdrop */ }
        if (!texture) continue;
        if (cache.size >= 10) cache.delete(cache.keys().next().value!);
        cache.set(key, texture);
      }
      entry.image.setAttribute('width', String(width));
      entry.image.setAttribute('height', String(height));
      entry.image.setAttribute('href', texture);
      entry.size = key;
      node.style.setProperty('--butino-optical-lens', `url("#${entry.filter.id}")`);
    }
  });

  const reconcile = () => {
    const enabled = preferences.every((mode) => !mode.matches);
    for (const node of lenses.keys()) {
      if (!enabled || !node.isConnected || !node.matches(LENS_TARGETS)) unmount(node);
    }
    if (!enabled) return;
    for (const node of document.querySelectorAll<HTMLElement>(LENS_TARGETS)) {
      if (lenses.has(node)) continue;
      const filter = define('filter', {
        id: `butino-prism-${++lensSerial}`, x: '0%', y: '0%', width: '100%', height: '100%',
        filterUnits: 'objectBoundingBox', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB',
      });
      const image = define('feImage', { x: '0', y: '0', preserveAspectRatio: 'none', result: 'bevel' });
      const shift = define('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'bevel', scale: String(PRISM_SCALE), xChannelSelector: 'R', yChannelSelector: 'G',
      });
      filter.append(image, shift);
      defs.append(filter);
      lenses.set(node, { filter, image });
      observer.observe(node);
    }
  };
  const relevant = (n: Node) => n instanceof Element && (n.matches(LENS_TARGETS) || n.querySelector(LENS_TARGETS));
  const mutations = new MutationObserver((records) => {
    if (records.some((record) => record.type === 'attributes'
      ? lenses.has(record.target as HTMLElement) || relevant(record.target)
      : [...record.addedNodes, ...record.removedNodes].some(relevant))) reconcile();
  });
  mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-testid'] });
  const subscribe = (m: MediaQueryList) => m.addEventListener ? m.addEventListener('change', reconcile) : m.addListener?.(reconcile);
  const unsubscribe = (m: MediaQueryList) => m.removeEventListener ? m.removeEventListener('change', reconcile) : m.removeListener?.(reconcile);
  preferences.forEach(subscribe);
  reconcile();
  return () => {
    preferences.forEach(unsubscribe);
    mutations.disconnect();
    for (const node of lenses.keys()) unmount(node);
    observer.disconnect();
    svg.remove();
  };
}
