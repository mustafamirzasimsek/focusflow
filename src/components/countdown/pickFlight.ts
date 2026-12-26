import { Platform } from 'react-native';
import { MOTION_CURVES_CSS, MOTION_DURATIONS } from '@/theme/motion';
import { flyWords, plateUnder } from '@/utils/flyingWords';
import { fadeCopy, takeCopy, type LeavingCopy } from '@/utils/leavingCopy';

/*
 * Alttan seçilen geri sayım büyük karta taşınır (yalnız web): adı satırından kalkıp kartın başlığına oturur,
 * eski başlık söner, kalan satırlar yeni yerlerine kayar. Yerel uygulamada bölümler MotionReveal ile gelir.
 */

/** Bulunacak parçaların işaretleri. */
export const countdownPart = (part: 'row' | 'name' | 'hero' | 'title', id = ''): object =>
  Platform.OS === 'web' ? { dataSet: { countdown: part, countdownId: id } } : {};

const find = (part: string, inside: ParentNode = document) => inside.querySelector<HTMLElement>(`[data-countdown="${part}"]`);
const rowsNow = () => new Map(Array.from(document.querySelectorAll<HTMLElement>('[data-countdown="row"]'))
  .map((row) => [row.dataset.countdownId ?? '', row] as const));

interface Picked {
  tops: Map<string, number>;
  /** Adın satırdaki yeri. İki satıra taşan ad uçmaz. */
  name: { x: number; middle: number; size: number; plate: string } | null;
  leaving: LeavingCopy[];
}

let picked: Picked | null = null;
let landing: (() => void) | null = null;

/** Satıra dokunuldu: ekran değişmeden önceki yerler. */
export function liftCountdown(id: string, reducedMotion: boolean): void {
  picked = null;
  landing?.();
  if (Platform.OS !== 'web' || reducedMotion || !document.body.animate) return;
  const rows = rowsNow();
  const row = rows.get(id);
  const words = row && find('name', row);
  const lines = words?.getClientRects();
  const line = lines?.length === 1 ? lines[0] : null;
  const name = words && line ? { x: line.left, middle: line.top + line.height / 2, size: parseFloat(getComputedStyle(words).fontSize), plate: plateUnder(words) } : null;
  const leaving = [takeCopy(find('hero')), takeCopy(row)].filter((copy) => copy !== null);
  // Uçan ad satırın sönen görüntüsünde ikinci kez okunmaz.
  const left = leaving.length > 1 ? find('name', leaving[1].copy) : null;
  if (left && name) left.style.visibility = 'hidden';
  picked = { tops: new Map(Array.from(rows, ([key, node]) => [key, node.getBoundingClientRect().top])), name, leaving };
}

/** Seçilen geri sayım artık büyük kartta. */
export function seatCountdown(): void {
  const before = picked;
  picked = null;
  if (!before) return;
  for (const copy of before.leaving) fadeCopy(copy, MOTION_DURATIONS.instant);
  rowsNow().forEach((row, id) => {
    const top = before.tops.get(id);
    if (top === undefined) {
      row.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { duration: MOTION_DURATIONS.reveal, delay: MOTION_DURATIONS.instant, easing: MOTION_CURVES_CSS.glide, fill: 'backwards' });
      return;
    }
    const shift = top - row.getBoundingClientRect().top;
    if (Math.abs(shift) < 1) return;
    row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: MOTION_DURATIONS.reorder, easing: MOTION_CURVES_CSS.glide });
  });

  const hero = find('hero');
  const title = find('title');
  if (!hero || !title) return;
  const lines = title.getClientRects();
  const flies = before.name !== null && lines.length === 1;
  for (const part of hero.children) {
    if (part === title && flies) continue;
    part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION_DURATIONS.normal, delay: MOTION_DURATIONS.instant, easing: 'ease-out', fill: 'backwards' });
  }
  // Kartın da satırların da içinde durduğu kaydırılan içerik.
  const host = hero.parentElement?.parentElement;
  if (!before.name || !flies || !host) return;
  // Kart ekranın dışındaysa liste yukarı kayar; etiket de listeyle birlikte gider.
  const base = host.getBoundingClientRect();
  const style = getComputedStyle(title);
  const size = parseFloat(style.fontSize);
  const { ghost, flight } = flyWords({
    words: title.textContent ?? '',
    look: { fontFamily: style.fontFamily, fontWeight: style.fontWeight, letterSpacing: style.letterSpacing, color: style.color },
    height: lines[0].height, size,
    from: { x: before.name.x - base.left, middle: before.name.middle - base.top, size: before.name.size },
    to: { x: lines[0].left - base.left, middle: lines[0].top + lines[0].height / 2 - base.top, size },
    plates: [before.name.plate, plateUnder(title)], duration: MOTION_DURATIONS.reveal, host,
  });
  title.style.visibility = 'hidden';
  const end = () => {
    if (landing !== end) return;
    landing = null;
    title.style.visibility = '';
    ghost.remove();
  };
  landing = end;
  flight.onfinish = flight.oncancel = end;
}
