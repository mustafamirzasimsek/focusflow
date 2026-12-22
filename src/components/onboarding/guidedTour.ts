import type { AppLanguage } from '@/i18n/core';

export const TOUR_ROUTES = ['/(tabs)', '/(tabs)/pomodoro', '/(tabs)/countdown', '/(tabs)/profile'] as const;
export const TOUR_PATHS = ['/', '/pomodoro', '/countdown', '/profile'] as const;
const TAB_LABELS = { tr: ['Liste', 'Odak', 'Geri Sayım', 'Profil'], en: ['List', 'Focus', 'Countdown', 'Profile'] } as const;
const content = [
  [0, 'task-add', 'list-header', 'Yeni bir görev ekle', 'Yeni görev düğmesine dokun. Bir ad yeter; not, öncelik ve alt görevler isteğe bağlı.', 'Add a task', 'Tap the new-task button. A name is enough; notes, priority and subtasks are optional.'],
  [0, 'search', 'list-header', 'Arama ve sıralama', 'Sağ üstteki büyüteçle bir görevi bulabilir veya listenin sırasını değiştirebilirsin.', 'Search and sort', 'Use the magnifier at the top to find a task or change the list order.'],
  [0, 'filters', 'list-header', 'Listeyi filtrele', 'Yapılacaklar için Aktif’i, tamamladıkların için Biten’i seç. Bugün ve kategoriyle listeyi daraltabilirsin.', 'Filter your list', 'Choose Active for what’s left or Completed for what’s done. Narrow the list by Today or category.'],
  [0, 'mascot', 'list-header', 'Yol arkadaşını değiştir', 'Sol üstteki maskota dokununca dört karakteri de yeniden deneyebilirsin.', 'Change your sidekick', 'Tap your mascot in the top left to try the four characters again.'],
  [0, 'theme', 'list-header', 'Gece görünümüne geç', 'Tema simgesi açık ve koyu görünüm arasında geçiş yapar. İstersen şimdi dene.', 'Switch to night colors', 'The theme button switches between light and dark. Try it right here.'],
  [0, 'settings', 'list-header', 'Ayarlar burada', 'Dişli simgesinden dili, Mat veya Cam görünümü, animasyonu ve sesleri ayarlayabilirsin.', 'Find your settings', 'Use the gear to change language, Matte or Glass, animation and sounds.'],
  [1, 'focus-dial', 'focus-mode', 'Kadranı çevir, süreyi kur', 'Kenardaki kolu parmağınla çevir; bir tur bir saattir. Sayaç işlerken 24 dilim ne kadar ilerlediğini gösterir.', 'Turn the dial to set the time', 'Turn the knob on the rim with your finger; one lap is one hour. While the timer runs, the 24 segments show your progress.'],
  [1, 'focus-start', 'focus-dial', 'Başlat, duraklat, devam et', 'Hazır bir süre de seçebilirsin. Başlat düğmesi, sayaç çalışırken duraklatma düğmesine dönüşür.', 'Start, pause and resume', 'You can also pick a preset. Start turns into Pause once the timer is running.'],
  [1, 'focus-task', 'focus-mode', 'Bir göreve odaklan', 'Odak ekranından görev bağlayabilirsin. Liste’deki görev kartından da bu ekrana gelebilirsin.', 'Link a focus task', 'Link a task here, or come straight to this screen from a task card in List.'],
  [1, 'stopwatch', 'focus-mode', 'Kronometreyle süre tut', 'Kronometre geçen süreyi ölçer; Tur düğmesi süreleri ayrı ayrı kaydeder.', 'Track time with Stopwatch', 'Stopwatch measures elapsed time. Use Lap to record individual times.'],
  [1, '2048', 'focus-mode', '2048 ile kısa bir ara', 'Sağ üstteki oyun simgesinden 2048’i açabilirsin. Çalışan odak sayacı durmaz.', 'Take a quick 2048 break', 'Open 2048 from the game icon at the top. A running focus timer keeps going.'],
  [2, 'countdown-add', 'countdown-header', 'Geri sayım oluştur', 'Sınav, teslim veya etkinlik için bir ad yaz; takvimden günü, ardından saati seç.', 'Create a countdown', 'Name an exam, deadline or event, then pick a day and time.'],
  [2, 'countdown-remaining', 'countdown-header', 'Ne kadar kaldığını gör', 'Kaydettiğin tarihe kalan gün, saat ve dakika kartta görünür; internet gerekmez.', 'See how much time is left', 'Your countdown card shows days, hours and minutes left. No internet needed.'],
  [3, 'weekly', 'profile-header', 'Son yedi günün nasıl geçti?', 'Haftalık grafikte hangi gün ne kadar odaklandığını gör. Hesap açmadan da istatistiklerini takip edebilirsin.', 'How did your last seven days go?', 'See how long you focused each day. You can track your progress without an account.'],
  [3, 'account', 'profile-header', 'Hesap açmak isteğe bağlı', 'Hesap seçeneklerini Profil’de bulursun. Giriş yapmak cihazındaki görevleri otomatik yüklemez.', 'An account is optional', 'Find account options in Profile. Signing in doesn’t automatically upload tasks from this device.'],
] as const;

export function getGuidedTourSteps(language: AppLanguage) {
  return content.map(([pane, target, fallback, titleTr, bodyTr, titleEn, bodyEn]) => ({
    pane, target, fallback, tab: TAB_LABELS[language][pane], route: TOUR_ROUTES[pane], path: TOUR_PATHS[pane],
    title: language === 'tr' ? titleTr : titleEn,
    body: language === 'tr' ? bodyTr : bodyEn,
  }));
}

export type TourAnchorId = typeof content[number][1 | 2];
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

export type TourSpot = { stage: number; id: TourAnchorId; rect: TourRect };
export function stableTourSpot(previous: TourSpot | null, candidate: TourSpot): TourSpot {
  if (!previous || previous.stage !== candidate.stage || previous.id !== candidate.id) return candidate;
  const a = previous.rect;
  const b = candidate.rect;
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5 ? previous : candidate;
}
