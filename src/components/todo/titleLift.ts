import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';
import { flyWords, plateUnder, type WordsPlace } from '@/utils/flyingWords';

/*
 * Düzenlenen görevin başlığı satırdan kalkar, açılan pencerede yazı kutusuna oturur; pencere kapanınca satırına
 * döner. Pencerenin yol üstündeki yazıları (başlığı ve etiketi) o geçince belirir. Satır, başlığı oturunca bir kez basılır.
 * Yerel uygulamada ve uygun olmayan durumda (iki satırlık başlık, ekran dışındaki satır) pencere eskisi gibi açılır.
 */

interface Look { text: Partial<CSSStyleDeclaration>; /** Etiketin dolgusu: kalktığı ve oturduğu yüzeyin rengi. */ plate: string }

let lifted: { id: string; words: HTMLElement; from: WordsPlace; look: Look; height: number } | null = null;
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
function placeInRow(words: HTMLElement): WordsPlace | null {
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
function placeInField(field: HTMLElement): WordsPlace {
  let x = 0, y = 0;
  for (let node: HTMLElement | null = field; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft + (node === field ? 0 : node.clientLeft - node.scrollLeft);
    y += node.offsetTop + (node === field ? 0 : node.clientTop - node.scrollTop);
  }
  const style = getComputedStyle(field);
  return { x: x + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth), middle: y + field.offsetHeight / 2, size: parseFloat(style.fontSize) };
}

function fly(title: string, look: Look, height: number, from: WordsPlace, to: WordsPlace, landing: string, landed: () => void) {
  flying?.end();
  const { ghost, flight } = flyWords({ words: title, look: look.text, height, size: from.size, from, to,
    plates: [look.plate, landing], duration: MOTION_DURATIONS.reorder });
  const end = () => {
    if (flying?.ghost !== ghost) return;
    flying = null;
    landed();
    ghost.remove();
  };
  flying = { ghost, end };
  flight.onfinish = flight.oncancel = end;
}

const veil = (field: HTMLElement, hidden: boolean) => {
  field.style.setProperty('-webkit-text-fill-color', hidden ? 'transparent' : '');
  field.style.caretColor = hidden ? 'transparent' : '';
};

/** Yazı kutusunun üstünde kalan yazılar başlığın yolu üstündedir: gelirken geç belirir, giderken önce söner. */
function clearPath(field: HTMLElement, arriving: boolean): void {
  const top = field.getBoundingClientRect().top;
  for (const text of field.closest('[aria-modal="true"]')?.querySelectorAll<HTMLElement>('[dir="auto"]') ?? []) {
    if (!text.textContent || text === field || text.getBoundingClientRect().bottom > top + 2) continue;
    text.animate(arriving ? [{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.15 }, { opacity: 0 }],
      { duration: MOTION_DURATIONS.reorder });
  }
}

/** Satıra dokunuldu: başlık yerinden kalkmaya hazır. */
export function liftTitle(id: string, title: string): void {
  dropTitle();
  if (Platform.OS !== 'web' || !document.body.animate) return;
  const words = wordsOf(id, title);
  const from = words && placeInRow(words);
  if (!words || !from) return;
  const { fontFamily, fontWeight, letterSpacing, color } = getComputedStyle(words);
  lifted = { id, words, from, height: words.getClientRects()[0].height,
    look: { text: { fontFamily, fontWeight, letterSpacing, color, fontSize: `${from.size}px` }, plate: plateUnder(words) } };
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
  clearPath(field, true);
  fly(title, look, height, from, to, plateUnder(field), () => veil(field, false));
}

/** Başlığı yerine oturan satır bir kez hafifçe basılır. */
function settleRow(words: HTMLElement, delay: number): void {
  words.closest('[data-todo-row]')?.animate([
    { transform: 'none', easing: MOTION_CURVES_CSS.enter }, { transform: 'scale(0.985)', offset: 0.4, easing: MOTION_CURVES_CSS.move }, { transform: 'none' },
  ], { duration: MOTION_DURATIONS.fast, delay });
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
  if (!words) return;
  if (!to || box.top < 0 || box.top > window.innerHeight) {
    settleRow(words, MOTION_DURATIONS.dismiss);
    return;
  }
  const style = getComputedStyle(field);
  const from = { x: box.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth), middle: box.top + box.height / 2, size: parseFloat(style.fontSize) };
  words.style.visibility = 'hidden';
  veil(field, true);
  clearPath(field, false);
  fly(words.textContent ?? title, { text: { ...look.text, fontSize: `${from.size}px` }, plate: plateUnder(field) }, height * (from.size / to.size), from, to,
    plateUnder(words), () => { words.style.visibility = ''; settleRow(words, 0); });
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
