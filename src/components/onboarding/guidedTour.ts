import type { AppLanguage } from '@/i18n/core';
import { TAB_LABELS } from '../nav/tabLabels.ts';

export const TOUR_ROUTES = ['/(tabs)', '/(tabs)/pomodoro', '/(tabs)/countdown', '/(tabs)/profile'] as const;
export const TOUR_PATHS = ['/', '/pomodoro', '/countdown', '/profile'] as const;
/**
 * Ekranların tura gösterdiği yerler. Tur bunların beşini gezer, bulamadığında yedeğine bakar; ötekiler
 * ekranlarda adlarıyla durur, tura yeni bir adım eklenince ekranlara dokunmak gerekmez.
 */
export type TourAnchorId =
  | 'list-header' | 'task-add' | 'search' | 'filters' | 'mascot' | 'theme' | 'settings'
  | 'focus-mode' | 'focus-dial' | 'focus-start' | 'focus-task' | 'stopwatch' | '2048'
  | 'countdown-header' | 'countdown-add' | 'countdown-remaining'
  | 'profile-header' | 'weekly' | 'account';

type Pane = 0 | 1 | 2 | 3;
const content: readonly (readonly [
  pane: Pane, target: TourAnchorId, fallback: TourAnchorId, titleTr: string, bodyTr: string, titleEn: string, bodyEn: string,
])[] = [
  [0, 'task-add', 'list-header', 'İlk görevini yaz', 'Ad yeter. Yanındaki ▶ onu Odak’a taşır.', 'Write your first task', 'A name is enough. ▶ takes it to Focus.'],
  [1, 'focus-dial', 'focus-mode', 'Süreyi kur', 'Kolu çevir ya da hazır bir süre seç. Bir tam dönüş bir saattir.', 'Set the time', 'Turn the knob or pick a preset. One full turn is one hour.'],
  [1, 'focus-start', 'focus-dial', 'Başlat', 'İstediğinde duraklat. Erken bitirirsen çalıştığın süreyi kaydedebilirsin.', 'Press Start', 'Pause anytime. Stop early and you can still save your time.'],
  [2, 'countdown-add', 'countdown-header', 'Bir tarih ekle', 'Sınavını ya da teslimini yaz, kalan günü gör.', 'Add a date', 'Enter an exam or deadline and see the days left.'],
  [3, 'weekly', 'profile-header', 'Haftana bak', 'Hesap gerekmez, kayıtların bu cihazda kalır.', 'See your week', 'No account needed. Your records stay on this device.'],
];

export function getGuidedTourSteps(language: AppLanguage) {
  return content.map(([pane, target, fallback, titleTr, bodyTr, titleEn, bodyEn]) => ({
    pane, target, fallback, tab: TAB_LABELS[language][pane], route: TOUR_ROUTES[pane], path: TOUR_PATHS[pane],
    title: language === 'tr' ? titleTr : titleEn,
    body: language === 'tr' ? bodyTr : bodyEn,
  }));
}

export type TourRect = { x: number; y: number; width: number; height: number };
export function getTourSpotlight(anchor: TourRect, width: number, height: number): TourRect | null {
  const pad = 4;
  const x = Math.max(2, anchor.x - pad);
  const y = Math.max(2, anchor.y - pad);
  const w = Math.min(width - 2, anchor.x + anchor.width + pad) - x;
  const h = Math.min(height - 2, anchor.y + anchor.height + pad) - y;
  if (!Number.isFinite(x + y + w + h) || x >= width || y >= height || w < 18 || h < 18) return null;
  if (w < anchor.width * 0.45 || h < anchor.height * 0.43) return null;
  return { x, y, width: w, height: h };
}

/** Perdedeki yuvarlak köşeli delik, SVG yolu olarak. Küçük alanda köşe, kenarın yarısını geçmez. */
export function roundedHole({ x, y, width, height }: TourRect, radius: number): string {
  const r = Math.min(radius, width / 2, height / 2);
  const corner = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return `M${x + r} ${y}h${width - 2 * r}${corner(r, r)}v${height - 2 * r}${corner(-r, r)}h${2 * r - width}${corner(-r, -r)}v${2 * r - height}${corner(r, -r)}Z`;
}

export type TourSpot = { stage: number; id: TourAnchorId; rect: TourRect };
export function stableTourSpot(previous: TourSpot | null, candidate: TourSpot): TourSpot {
  if (!previous || previous.stage !== candidate.stage || previous.id !== candidate.id) return candidate;
  const a = previous.rect;
  const b = candidate.rect;
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5 ? previous : candidate;
}
