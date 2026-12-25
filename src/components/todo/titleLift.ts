import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';

/*
 * Düzenlenen görevin başlığı satırdan kalkar, açılan pencerede yazı kutusuna oturur; pencere kapanınca satırına
 * döner. Aynı yazı iki yerde birden görünmez. Hareketi tarayıcı çizer, pencere kurulurken takılmaz.
 * Yerel uygulamada ve uygun olmayan durumda (iki satırlık başlık, ekran dışındaki satır) pencere eskisi gibi açılır.
 */

interface Place { x: number; middle: number; size: number }

let lifted: { id: string; words: HTMLElement; from: Place; look: Partial<CSSStyleDeclaration>; height: number } | null = null;
let flying: { ghost: HTMLElement; end: () => void } | null = null;

/** Satırda başlığı taşıyan en içteki kutu. */
function wordsOf(id: string, title: string): HTMLElement | null {
  const row = document.querySelector(`[data-todo-row="${CSS.escape(id)}"]:not([data-todo-ghost])`);
  for (const box of row?.querySelectorAll<HTMLElement>('*') ?? []) {
    if (box.childElementCount === 0 && box.textContent === title) return box;
  }
  return null;
}

/** Arkadaki ekran pencere açıkken biraz küçüktür; satırın asıl yeri buna göre bulunur. */
function placeInRow(words: HTMLElement): Place | null {
  const lines = words.getClientRects();
  if (lines.length !== 1) return null;
  const canvas = document.querySelector<HTMLElement>('[data-testid="butino-canvas"]');
  const frame = canvas?.getBoundingClientRect();
  const shrunk = canvas && frame && canvas.offsetWidth > 0 ? frame.width / canvas.offsetWidth : 1;
  const [middleX, middleY] = [window.innerWidth / 2, frame ? frame.top + frame.height / 2 : window.innerHeight / 2];
  const line = lines[0];
  const middle = middleY + (line.top + line.height / 2 - middleY) / shrunk;
  if (middle < 60 || middle > window.innerHeight - 60) return null;
  return { x: middleX + (line.left - middleX) / shrunk, middle, size: parseFloat(getComputedStyle(words).fontSize) };
}

/** Kutunun, pencere yerine oturunca duracağı yer. Yoldaki kayma sayılmaz. */
function placeInField(field: HTMLElement): Place {
  let x = 0, y = 0;
  for (let node: HTMLElement | null = field; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft + (node === field ? 0 : node.clientLeft - node.scrollLeft);
    y += node.offsetTop + (node === field ? 0 : node.clientTop - node.scrollTop);
  }
  const style = getComputedStyle(field);
  return { x: x + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth), middle: y + field.offsetHeight / 2, size: parseFloat(style.fontSize) };
}

function fly(title: string, look: Partial<CSSStyleDeclaration>, height: number, from: Place, to: Place, landed: () => void) {
  flying?.end();
  const ghost = document.createElement('span');
  ghost.textContent = title;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, look, {
    position: 'fixed', left: '0', top: '0', zIndex: '10001', whiteSpace: 'pre', pointerEvents: 'none',
    lineHeight: `${height}px`, transformOrigin: '0 50%', willChange: 'transform',
  });
  const at = (place: Place) => `translate(${place.x}px, ${place.middle - height / 2}px) scale(${place.size / from.size})`;
  document.body.appendChild(ghost);
  const end = () => {
    if (flying?.ghost !== ghost) return;
    flying = null;
    landed();
    ghost.remove();
  };
  flying = { ghost, end };
  const flight = ghost.animate([{ transform: at(from) }, { transform: at(to) }],
    { duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES_CSS.glide, fill: 'both' });
  flight.onfinish = flight.oncancel = end;
}

const veil = (field: HTMLElement, hidden: boolean) => field.style.setProperty('-webkit-text-fill-color', hidden ? 'transparent' : '');

/** Satıra dokunuldu: başlık yerinden kalkmaya hazır. */
export function liftTitle(id: string, title: string): void {
  dropTitle();
  if (Platform.OS !== 'web' || !document.body.animate) return;
  const words = wordsOf(id, title);
  const from = words && placeInRow(words);
  if (!words || !from) return;
  const { fontFamily, fontWeight, letterSpacing, color } = getComputedStyle(words);
  lifted = { id, words, from, height: words.getClientRects()[0].height, look: { fontFamily, fontWeight, letterSpacing, color, fontSize: `${from.size}px` } };
}

/** Pencere kuruldu: başlık yazı kutusuna gider. */
export function seatTitle(field: unknown): void {
  if (!lifted || !(field instanceof HTMLInputElement)) return;
  const { words, from, look, height } = lifted;
  const to = placeInField(field);
  const title = words.textContent ?? '';
  // Kutuya sığmayan başlık yolda satırdan taşardı.
  if (words.getBoundingClientRect().width * (to.size / from.size) > field.clientWidth) { lifted = null; return; }
  words.style.visibility = 'hidden';
  veil(field, true);
  fly(title, look, height, from, to, () => veil(field, false));
}

/** Pencere çekilmeye başladı: başlık satırına döner. Kaydedilen yeni başlık da aynı yoldan gider. */
export function returnTitle(field: unknown, title: string): void {
  if (!lifted) return;
  const { id, words: before, look, height } = lifted;
  dropTitle();
  if (!(field instanceof HTMLInputElement)) return;
  const words = wordsOf(id, title) ?? (before.isConnected ? before : null);
  const to = words && !words.closest('[data-todo-row]')?.getAnimations?.().some((motion) => motion.playState === 'running') ? placeInRow(words) : null;
  const box = field.getBoundingClientRect();
  if (!words || !to || box.top < 0 || box.top > window.innerHeight) return;
  const style = getComputedStyle(field);
  const from = { x: box.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth), middle: box.top + box.height / 2, size: parseFloat(style.fontSize) };
  words.style.visibility = 'hidden';
  veil(field, true);
  fly(words.textContent ?? title, { ...look, fontSize: `${from.size}px` }, height * (from.size / to.size), from, to, () => { words.style.visibility = ''; });
}

/** Pencere parmakla indirildi: satır yeniden görünür. Satırına dönmekte olan başlığa dokunmaz. */
export function releaseTitle(): void {
  if (lifted) dropTitle();
}

function dropTitle(): void {
  flying?.end();
  if (lifted) lifted.words.style.visibility = '';
  lifted = null;
}
