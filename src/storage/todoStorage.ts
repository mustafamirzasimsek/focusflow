import AsyncStorage from '@react-native-async-storage/async-storage';
import { isValidLanguage, type AppLanguage } from '@/i18n/core';
import {
  CATEGORY_MAP,
  PRIORITY_MAP,
  THEME_MODES,
  normalizeMotionMode,
  normalizeGlassFinish,
  normalizeThemeFinishHistory,
  type PomodoroDailyStats,
  type SystemSettings,
  type ThemeMode,
  type TodoItem,
} from '@/types/todo';
import { getLocalDateKey } from '@/utils/pomodoroHelpers';
import { createStarterTodos } from '@/utils/todoHelpers';

const TODOS_STORAGE_KEY = '@ps1_gorev_karti/todos_v1';
const SEEDED_STORAGE_KEY = '@ps1_gorev_karti/seeded_v1';
const SETTINGS_STORAGE_KEY = '@ps1_gorev_karti/settings_v1';
const POMODORO_STATS_KEY = '@ps1_gorev_karti/pomodoro_stats_v1';

export const DEFAULT_SETTINGS: SystemSettings = {
  themeMode: 'klasik',
  liquidGlass: false,
  crtEnabled: true,
  hapticsEnabled: true,
  soundEnabled: true,
  motionMode: 'smooth',
  language: 'en',
};

function isStoredTodo(value: unknown): value is TodoItem {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const todo = value as Partial<TodoItem>;
  return (
    typeof todo.id === 'string' &&
    todo.id.length > 0 &&
    typeof todo.title === 'string' &&
    typeof todo.completed === 'boolean' &&
    typeof todo.createdAt === 'number' &&
    Number.isFinite(todo.createdAt) &&
    typeof todo.category === 'string' &&
    Object.prototype.hasOwnProperty.call(CATEGORY_MAP, todo.category) &&
    typeof todo.priority === 'string' &&
    Object.prototype.hasOwnProperty.call(PRIORITY_MAP, todo.priority) &&
    (todo.note == null || typeof todo.note === 'string') &&
    (todo.subtasks == null || (Array.isArray(todo.subtasks) && todo.subtasks.every((item) =>
      item != null && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.done === 'boolean'
    )))
  );
}

async function readStoredTodos(lang?: AppLanguage): Promise<TodoItem[]> {
  const raw = await AsyncStorage.getItem(TODOS_STORAGE_KEY);
  if (raw !== null) {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isStoredTodo)) {
      throw new Error('Local tasks could not be read');
    }
    // Existing snapshot is authoritative, including an intentionally empty list.
    return parsed;
  }

  const seeded = await AsyncStorage.getItem(SEEDED_STORAGE_KEY);
  if (seeded !== null) return [];

  const starter = createStarterTodos(Date.now(), lang ?? 'en');
  await saveTodos(starter);
  // The task snapshot is already durable; a marker failure cannot undo it.
  try {
    await AsyncStorage.setItem(SEEDED_STORAGE_KEY, '1');
  } catch {
    // Next load will still use the saved snapshot instead of reseeding.
  }
  return starter;
}

let todosLoadInFlight: Promise<TodoItem[]> | null = null;

/** Absence permits initial seeding; unreadable data is never treated as empty. */
export function loadTodos(lang?: AppLanguage): Promise<TodoItem[]> {
  if (!todosLoadInFlight) {
    todosLoadInFlight = readStoredTodos(lang).finally(() => {
      todosLoadInFlight = null;
    });
  }
  return todosLoadInFlight;
}

export async function saveTodos(todos: TodoItem[]): Promise<void> {
  await AsyncStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify(todos));
}


export async function loadSettings(): Promise<SystemSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SystemSettings>;
    const themeMode =
      typeof parsed.themeMode === 'string' &&
      THEME_MODES.includes(parsed.themeMode as ThemeMode)
        ? (parsed.themeMode as ThemeMode)
        : 'klasik';
    const liquidGlass = normalizeGlassFinish(parsed.liquidGlass, themeMode);
    return {
      themeMode,
      liquidGlass,
      themeFinishHistory: normalizeThemeFinishHistory(parsed.themeFinishHistory, themeMode, liquidGlass),
      crtEnabled: typeof parsed.crtEnabled === 'boolean' ? parsed.crtEnabled : true,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      motionMode: normalizeMotionMode(parsed.motionMode),
      language: isValidLanguage(parsed.language) ? parsed.language : 'en',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: SystemSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Depolama hatası durumunda uygulama akışını kesme
  }
}

/**
 * Bugünün Pomodoro oturum sayacını yükler; gün değişmişse sıfırlar.
 */
export async function loadPomodoroStats(): Promise<PomodoroDailyStats> {
  const todayKey = getLocalDateKey();
  const empty: PomodoroDailyStats = {
    dateKey: todayKey,
    completedSessions: 0,
    totalFocusMinutes: 0,
  };

  try {
    const raw = await AsyncStorage.getItem(POMODORO_STATS_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PomodoroDailyStats>;
    if (parsed.dateKey !== todayKey) {
      return empty;
    }
    return {
      dateKey: todayKey,
      ...(typeof parsed.lastPomodoroReceiptId === 'string' ? { lastPomodoroReceiptId: parsed.lastPomodoroReceiptId } : {}),
      completedSessions:
        typeof parsed.completedSessions === 'number' ? parsed.completedSessions : 0,
      totalFocusMinutes:
        typeof parsed.totalFocusMinutes === 'number' ? parsed.totalFocusMinutes : 0,
    };
  } catch {
    return empty;
  }
}
