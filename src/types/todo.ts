export type CategoryId = 'genel' | 'is' | 'kisisel' | 'acil';

export type PriorityLevel = 'dusuk' | 'orta' | 'yuksek';

export type StatusFilter = 'tumu' | 'aktif' | 'tamamlanan';

export type SortOrder = 'oncelik' | 'tarih';

export const THEME_MODES = ['klasik', 'bios', 'amber', 'sage', 'lilac', 'peach', 'rose', 'liquid', 'ultra-liquid', 'ultra-liquid-light', 'open-air', 'open-air-night'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const ULTRA_THEME_MODES = ['ultra-liquid', 'ultra-liquid-light'] as const;

export function isUltraTheme(mode: ThemeMode): mode is (typeof ULTRA_THEME_MODES)[number] {
  return mode === 'ultra-liquid' || mode === 'ultra-liquid-light';
}

export const OPEN_AIR_MODES = ['open-air', 'open-air-night'] as const;

/** Açık Hava: ayarlardaki kendi kapısından girilen ayrı dünya. Gündüzü ve gecesi vardır, öbür temaların rafında durmaz. */
export function isOpenAir(mode: ThemeMode): mode is (typeof OPEN_AIR_MODES)[number] {
  return mode === 'open-air' || mode === 'open-air-night';
}

/** Tek bir yüzeyle gelen temalar: mat ya da cam diye ikiye ayrılmazlar ve zeminleri hep görünür. */
export function hasOwnFinish(mode: ThemeMode): boolean {
  return isUltraTheme(mode) || isOpenAir(mode);
}

export const PRO_THEME_MODES: readonly ThemeMode[] = ['amber', 'sage'] as const;

export function isProThemeMode(mode: ThemeMode): boolean {
  return PRO_THEME_MODES.includes(mode);
}

export type PomodoroPhase = 'odak' | 'kisa_mola' | 'uzun_mola';

export type TodoSchedule = 'today' | 'tomorrow' | 'someday';

export interface TodoSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  title: string;
  note?: string;
  /** Odak bitince yazılan "nerede kaldın" satırı. */
  resumeNote?: string;
  starterTextCustomized?: true;
  category: CategoryId;
  priority: PriorityLevel;
  completed: boolean;
  createdAt: number;
  completedAt?: number;
  pomodoroCount?: number;
  lastPomodoroReceiptId?: string;
  /** Son sayılan oturumlar; biri iki kez sayılmasın diye. */
  receiptIds?: string[];
  subtasks?: TodoSubtask[];
  schedule?: TodoSchedule;
  /** The day "tomorrow" was chosen on. */
  plannedOn?: string;
}

export const SCHEDULE_LIST: { id: TodoSchedule; label: string }[] = [
  { id: 'today', label: 'Bugün' },
  { id: 'tomorrow', label: 'Yarın' },
  { id: 'someday', label: 'Sonra' },
];

export type MotionMode = 'smooth' | 'system';

export function normalizeMotionMode(value: unknown): MotionMode {
  return value === 'system' ? 'system' : 'smooth';
}

export function shouldReduceMotion(mode: MotionMode, systemReduced: boolean): boolean {
  return mode === 'system' && systemReduced;
}

/** Preserve the look of existing Crystal installs without enabling optics for other saved palettes. */
export function normalizeGlassFinish(value: unknown, mode: ThemeMode): boolean {
  return typeof value === 'boolean' ? value : mode === 'liquid';
}

export type ThemeFinishHistory = Partial<Record<ThemeMode, boolean>>;

export function normalizeThemeFinishHistory(value: unknown, mode: ThemeMode, finish: boolean): ThemeFinishHistory {
  const result: ThemeFinishHistory = {};
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const stored = value as Record<string, unknown>;
    for (const key of THEME_MODES) {
      if (!hasOwnFinish(key) && Object.prototype.hasOwnProperty.call(stored, key) && typeof stored[key] === 'boolean') {
        result[key] = stored[key];
      }
    }
  }
  if (!hasOwnFinish(mode)) result[mode] = finish;
  return result;
}

/** A palette recalls its own finish; an unused palette inherits the last ordinary finish. */
export function applyThemeFinish(previous: SystemSettings, mode: ThemeMode, requested?: boolean): SystemSettings {
  const from = previous.themeMode;
  const existing = previous.themeFinishHistory;
  const history = hasOwnFinish(from) || existing?.[from] === previous.liquidGlass
    ? existing : { ...existing, [from]: previous.liquidGlass };
  if (isOpenAir(mode)) {
    return { ...previous, themeMode: mode, themeFinishHistory: history, homeTheme: isOpenAir(from) ? previous.homeTheme : from };
  }
  if (isUltraTheme(mode)) return { ...previous, themeMode: mode, themeFinishHistory: history };
  const liquidGlass = requested ?? history?.[mode] ?? previous.liquidGlass;
  return {
    ...previous, themeMode: mode, liquidGlass,
    themeFinishHistory: { ...history, [mode]: liquidGlass },
  };
}

/** Açık Hava'dan dönülecek tema. Kayıt bozuksa ya da yoksa Fildişi. */
export function normalizeHomeTheme(value: unknown): ThemeMode {
  const known = THEME_MODES.find((mode) => mode === value);
  return known && !isOpenAir(known) ? known : 'klasik';
}

export interface SystemSettings {
  liquidGlass: boolean;
  themeMode: ThemeMode;
  themeFinishHistory?: ThemeFinishHistory;
  /** Açık Hava'ya çıkmadan önceki tema; dönüşte buraya gelinir. */
  homeTheme?: ThemeMode;
  crtEnabled: boolean;
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  /** Tuş ve kadran sesleri. Eski kayıtta yoktur; yoksa açıktır. */
  touchSoundsEnabled?: boolean;
  /** Sayaç işlerken ekran kararmaz. Eski kayıtta yoktur; yoksa kapalıdır. */
  keepScreenOn?: boolean;
  motionMode: MotionMode;
  language: 'tr' | 'en';
}

export interface TodoFilterState {
  status: StatusFilter;
  category: CategoryId | 'hepsi';
  query: string;
  schedule?: TodoSchedule | 'hepsi';
}

export interface PomodoroPreset {
  id: string;
  label: string;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
}

export interface PomodoroDailyStats {
  lastPomodoroReceiptId?: string;
  receiptIds?: string[];
  dateKey: string;
  completedSessions: number;
  totalFocusMinutes: number;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  slotCode: string;
  colorKey: 'primary' | 'violet' | 'success' | 'danger';
}

export interface PriorityMeta {
  id: PriorityLevel;
  label: string;
  bars: 1 | 2 | 3;
  colorKey: 'inkMuted' | 'warning' | 'danger';
}

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: 'genel', label: 'Genel', slotCode: 'S1', colorKey: 'primary' },
  { id: 'is', label: 'İş', slotCode: 'S2', colorKey: 'violet' },
  { id: 'kisisel', label: 'Kişisel', slotCode: 'S3', colorKey: 'success' },
  { id: 'acil', label: 'Acil', slotCode: 'S4', colorKey: 'danger' },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = {
  genel: CATEGORY_LIST[0],
  is: CATEGORY_LIST[1],
  kisisel: CATEGORY_LIST[2],
  acil: CATEGORY_LIST[3],
};

export const PRIORITY_LIST: PriorityMeta[] = [
  { id: 'dusuk', label: 'Düşük', bars: 1, colorKey: 'inkMuted' },
  { id: 'orta', label: 'Orta', bars: 2, colorKey: 'warning' },
  { id: 'yuksek', label: 'Yüksek', bars: 3, colorKey: 'danger' },
];

export const PRIORITY_MAP: Record<PriorityLevel, PriorityMeta> = {
  dusuk: PRIORITY_LIST[0],
  orta: PRIORITY_LIST[1],
  yuksek: PRIORITY_LIST[2],
};

export const POMODORO_PRESETS: PomodoroPreset[] = [
  { id: 'klasik', label: '25 / 5', focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 },
  { id: 'derin', label: '50 / 10', focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 20 },
  { id: 'hizli', label: '15 / 3', focusMinutes: 15, shortBreakMinutes: 3, longBreakMinutes: 10 },
];

export const POMODORO_PHASE_LIST: {
  id: PomodoroPhase;
  label: string;
  statusIdle: string;
  statusRunning: string;
}[] = [
  {
    id: 'odak',
    label: 'ODAK',
    statusIdle: 'HAZIR // ODAK SLOTU',
    statusRunning: 'ODAKLANILIYOR...',
  },
  {
    id: 'kisa_mola',
    label: 'KISA MOLA',
    statusIdle: 'HAZIR // KISA MOLA',
    statusRunning: 'KISA MOLA SÜRÜYOR...',
  },
  {
    id: 'uzun_mola',
    label: 'UZUN MOLA',
    statusIdle: 'HAZIR // UZUN MOLA',
    statusRunning: 'UZUN MOLA SÜRÜYOR...',
  },
];
