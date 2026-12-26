/** Sayfanın HTML’inde bekleyen açılış görüntüsü; yayında `scripts/add-launch-shell.mjs` kayıtlı temanın renkleriyle ekler. */
export const LAUNCH_SHELL_ID = 'butino-launch';
export const LAUNCH_FADE_MS = 120;

/** Uygulamanın ilk ekranı açıldığı karede çağrılır. Telefonda ve geliştirme sayfasında görüntü yoktur, bir şey yapmaz. */
export function dismissLaunchShell(still: boolean, page: Document | undefined = globalThis.document): void {
  const shell = page?.getElementById(LAUNCH_SHELL_ID);
  if (!shell || shell.dataset.leaving) return;
  if (still || typeof shell.animate !== 'function') {
    shell.remove();
    return;
  }
  shell.dataset.leaving = 'true';
  shell.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LAUNCH_FADE_MS, fill: 'forwards' });
  // Gizli sekmede animasyonun bitişi bildirilmez; görüntüyü sayaç kaldırır.
  setTimeout(() => shell.remove(), LAUNCH_FADE_MS + 40);
}
