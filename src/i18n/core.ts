import type {
  CategoryId,
  PomodoroPhase,
  PriorityLevel,
  ThemeMode,
  TodoSchedule,
} from '../types/todo';

export type AppLanguage = 'tr' | 'en';

export const VALID_LANGUAGES: readonly AppLanguage[] = ['tr', 'en'] as const;

export function isValidLanguage(value: unknown): value is AppLanguage {
  return value === 'tr' || value === 'en';
}

/**
 * Verilen locale metnine göre varsayılan uygulama dilini belirler.
 * Türkçe locale ('tr', 'tr-TR') için 'tr', diğer bilinen locale'ler için 'en' döner.
 */
export function resolveDefaultLanguage(locale?: string | null): AppLanguage {
  if (!locale || typeof locale !== 'string') return 'tr';
  const normalized = locale.trim().toLowerCase();
  if (!normalized) return 'tr';
  if (normalized.startsWith('tr')) return 'tr';
  return 'en';
}

/**
 * Tarayıcı veya cihaz locale'inden ilk açılış dilini algılar.
 * Node test ortamında tutarlılık için varsayılan olarak 'tr' döner.
 */
export function detectDeviceLanguage(): AppLanguage {
  try {
    if (typeof navigator !== 'undefined') {
      const navLang =
        (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language;
      if (navLang) {
        return resolveDefaultLanguage(navLang);
      }
    }
    if (typeof window !== 'undefined' && typeof Intl !== 'undefined') {
      const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
      if (intlLocale) {
        return resolveDefaultLanguage(intlLocale);
      }
    }
  } catch {
    // Algılama hatasında varsayılan dile dön
  }
  return 'tr';
}

export function translateText(lang: AppLanguage, tr: string, en: string): string {
  return lang === 'en' ? en : tr;
}

const CATEGORY_LABELS: Record<AppLanguage, Record<CategoryId, string>> = {
  tr: { genel: 'Genel', is: 'İş', kisisel: 'Kişisel', acil: 'Acil' },
  en: { genel: 'General', is: 'Work', kisisel: 'Personal', acil: 'Urgent' },
};

const PRIORITY_LABELS: Record<AppLanguage, Record<PriorityLevel, string>> = {
  tr: { dusuk: 'Düşük', orta: 'Orta', yuksek: 'Yüksek' },
  en: { dusuk: 'Low', orta: 'Medium', yuksek: 'High' },
};

const SCHEDULE_LABELS: Record<AppLanguage, Record<TodoSchedule, string>> = {
  tr: { today: 'Bugün', tomorrow: 'Yarın', someday: 'Sonra' },
  en: { today: 'Today', tomorrow: 'Tomorrow', someday: 'Later' },
};

const PHASE_SHORT_LABELS: Record<AppLanguage, Record<PomodoroPhase, string>> = {
  tr: { odak: 'Odak', kisa_mola: 'Kısa', uzun_mola: 'Uzun' },
  en: { odak: 'Focus', kisa_mola: 'Short', uzun_mola: 'Long' },
};

const THEME_LABELS: Record<
  AppLanguage,
  Record<ThemeMode, { label: string; desc: string; badge: string }>
> = {
  tr: {
    klasik: { label: 'Fildişi Açık', desc: 'Sıcak nötr', badge: 'FİLDİŞİ' },
    bios: { label: 'Grafit Gece', desc: 'Mat grafit', badge: 'GRAFİT' },
    amber: { label: 'Obsidyen Kehribar', desc: 'Sıcak kehribar', badge: 'KEHRİBAR' },
    sage: { label: 'Stüdyo Adaçayı', desc: 'Derin orman yeşili', badge: 'ADAÇAYI' },
    lilac: { label: 'Leylak Bulutu', desc: 'Serin pastel', badge: 'LEYLAK' },
    peach: { label: 'Şeftali Kremi', desc: 'Sıcak pastel', badge: 'ŞEFTALİ' },
    rose: { label: 'Pudra Pembe', desc: 'Krem dokunuşlu gül tonları', badge: 'PUDRA' },
    liquid: { label: 'Kristal', desc: 'Soğuk kristal tonları', badge: 'KRİSTAL' },
    'ultra-liquid': { label: 'Ultra Liquid Glass · Koyu', desc: 'Obsidyen ve prizmatik kristal', badge: 'ULTRA CAM' },
    'ultra-liquid-light': { label: 'Ultra Liquid Glass · Açık', desc: 'İnci beyazı ve buz mavisi', badge: 'ULTRA CAM' },
    'open-air': { label: 'Açık Hava', desc: 'Gökyüzü, su ve çimen', badge: 'AÇIK HAVA' },
    'open-air-night': { label: 'Açık Hava · Gece', desc: 'Kuzey ışığı', badge: 'AÇIK HAVA' },
  },
  en: {
    klasik: { label: 'Warm Ivory', desc: 'Warm neutral', badge: 'IVORY' },
    bios: { label: 'Graphite Dark', desc: 'Matte graphite', badge: 'GRAPHITE' },
    amber: { label: 'Obsidian Amber', desc: 'Warm amber', badge: 'AMBER' },
    sage: { label: 'Studio Sage', desc: 'Deep woodland green', badge: 'SAGE' },
    lilac: { label: 'Lilac Cloud', desc: 'Cool pastel', badge: 'LILAC' },
    peach: { label: 'Peach Cream', desc: 'Warm pastel', badge: 'PEACH' },
    rose: { label: 'Powder Pink', desc: 'Soft rose with cream', badge: 'PINK' },
    liquid: { label: 'Crystal', desc: 'Cool crystal tones', badge: 'CRYSTAL' },
    'ultra-liquid': { label: 'Ultra Liquid Glass · Dark', desc: 'Obsidian and prismatic crystal', badge: 'ULTRA GLASS' },
    'ultra-liquid-light': { label: 'Ultra Liquid Glass · Light', desc: 'Pearl white and ice blue', badge: 'ULTRA GLASS' },
    'open-air': { label: 'Open Air', desc: 'Sky, water and grass', badge: 'OPEN AIR' },
    'open-air-night': { label: 'Open Air · Night', desc: 'Northern lights', badge: 'OPEN AIR' },
  },
};

export const DAY_SHORT_LABELS: Record<AppLanguage, readonly string[]> = {
  tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export function getCategoryLabel(id: CategoryId, lang: AppLanguage): string {
  return CATEGORY_LABELS[lang][id];
}

export function getPriorityLabel(id: PriorityLevel, lang: AppLanguage): string {
  return PRIORITY_LABELS[lang][id];
}

export function getScheduleLabel(id: TodoSchedule, lang: AppLanguage): string {
  return SCHEDULE_LABELS[lang][id];
}

export function getPhaseShortLabel(phase: PomodoroPhase, lang: AppLanguage): string {
  return PHASE_SHORT_LABELS[lang][phase];
}

export function getThemeDisplay(
  mode: ThemeMode,
  lang: AppLanguage
): { label: string; desc: string; badge: string } {
  return THEME_LABELS[lang][mode];
}
