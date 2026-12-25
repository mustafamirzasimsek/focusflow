import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';

/*
 * Düzenlenen görevin başlığı satırdan kalkar, açılan pencerede yazı kutusuna oturur; pencere kapanınca satırına
 * döner. Yolda küçük bir etiket gibi durur: arkası doludur, üstünden geçtiği yazıyla karışmaz. Pencerenin yol
 * üstündeki yazıları (başlığı ve etiketi) o geçince belirir. Hareketi tarayıcı çizer, pencere kurulurken takılmaz.
 * Yerel uygulamada ve uygun olmayan durumda (iki satırlık başlık, ekran dışındaki satır) pencere eskisi gibi açılır.
 */

interface Place { x: number; middle: number; size: number }

interface Look { text: Partial<CSSStyleDeclaration>; /** Etiketin dolgusu: kalktığı ve oturduğu yüzeyin rengi. */ plate: string }

let lifted: { id: string; words: HTMLElement; from: Place; look: Look; height: number } | null = null;
let flying: { ghost: HTMLElement; end: () => void } | null = null;

/** Satırda başlığı taşıyan en içteki kutu. */
function wordsOf(id: string, title: string): HTMLElement | null {
  const row = document.querySelector(`[data-todo-row="${CSS.escape(id)}"]:not([data-todo-ghost])`);
  for (const box of row?.querySelectorAll<HTMLElement>('*') ?? []) {
    if (box.childElementCount === 0 && box.textContent === title) return box;
  }
  return null;
}

/** Yazının altındaki ilk dolu yüzey. Cam yarı saydamdır; etiket onun rengini dolu taşır. */
function plateUnder(node: HTMLElement): string {
  for (let box: HTMLElement | null = node; box; box = box.parentElement) {
    const parts = getComputedStyle(box).backgroundColor.match(/[\d.]+/g);
    if (parts && Number(parts[3] ?? 1) > 0.5) return `rgb(${parts.slice(0, 3).join(', ')})`;
  }
  return getComputedStyle(document.body).backgroundColor;
}

/** Etiketin yazının dışına taşan payı. */
const PAD_X = 9;
const PAD_Y = 5;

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

function fly(title: string, look: Look, height: number, from: Place, to: Place, landing: string, landed: () => void) {
  flying?.end();
  const ghost = document.createElement('span');
  ghost.textContent = title;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, look.text, {
    position: 'fixed', left: '0', top: '0', zIndex: '10001', whiteSpace: 'pre', pointerEvents: 'none',
    lineHeight: `${height}px`, transformOrigin: '0 50%', willChange: 'transform',
  });
  // İki plaka: kalktığı kartın rengi, yolun sonunda oturduğu yüzeyin rengine döner.
  const plates = [look.plate, landing].map((color) => {
    const plate = document.createElement('span');
    Object.assign(plate.style, {
      position: 'absolute', zIndex: '-1', left: `-${PAD_X}px`, right: `-${PAD_X}px`, top: `-${PAD_Y}px`, bottom: `-${PAD_Y}px`,
      borderRadius: '8px', background: color,
    });
    ghost.appendChild(plate);
    return plate;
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
  const timing = { duration: MOTION_DURATIONS.reorder, fill: 'both' as const };
  const lift = '0 8px 18px rgba(12, 16, 24, 0.22)';
  plates[0].animate([{ boxShadow: '0 0 0 rgba(12, 16, 24, 0)' }, { boxShadow: lift, offset: 0.25 }, { boxShadow: lift, offset: 0.55 }, { boxShadow: '0 0 0 rgba(12, 16, 24, 0)' }], timing);
  plates[1].animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.75 }, { opacity: 1 }], timing);
  const flight = ghost.animate([{ transform: at(from) }, { transform: at(to) }], { ...timing, easing: MOTION_CURVES_CSS.glide });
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
    text.animate(arriving ? [{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: 0.15 }, { opacity: 0 }],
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
  clearPath(field, false);
  fly(words.textContent ?? title, { text: { ...look.text, fontSize: `${from.size}px` }, plate: plateUnder(field) }, height * (from.size / to.size), from, to,
    plateUnder(words), () => { words.style.visibility = ''; });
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
