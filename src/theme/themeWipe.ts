import { Platform } from 'react-native';

interface WipeDocument {
  startViewTransition?: (update: () => Promise<void>) => { ready: Promise<void>; finished: Promise<void> };
}

/** Yeni tema yukarıdan aşağı satır satır gelir; ekranın her noktası ya eski ya yeni temadadır. */
export const THEME_WIPE_CSS = `
      ::view-transition-old(root) { animation: none; }
      ::view-transition-new(root) { mix-blend-mode: normal; animation: butino-theme-wipe 360ms steps(18, end) both; }
      @keyframes butino-theme-wipe { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
`;

export function canWipeTheme(): boolean {
  return Platform.OS === 'web' && typeof document !== 'undefined' && !document.hidden
    && typeof (document as unknown as WipeDocument).startViewTransition === 'function';
}

/** `update` temayı değiştirir ve yeni tema ekrana işlenince biter. Tarayıcı aradaki iki görüntüyü kendisi alır. */
export function wipeTheme(update: () => Promise<void>): void {
  const transition = (document as unknown as WipeDocument).startViewTransition?.(update);
  // Hızlı ikinci değişim ilkini atlar; atlanan geçiş hata sayılmaz.
  transition?.ready.catch(() => {});
  transition?.finished.catch(() => {});
}
