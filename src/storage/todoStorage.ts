import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStoredList } from './guardedJson.ts';
import { salvageTodos } from './todoRecords.ts';
import { isValidLanguage, type AppLanguage } from '@/i18n/core';
import {
  normalizeHomeTheme,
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
import { readReceiptMarks } from '@/utils/receiptMarks';
import { createStarterTodos } from '@/utils/todoHelpers';

export const TODOS_STORAGE_KEY = '@ps1_gorev_karti/todos_v1';
const todoList = createStoredList(AsyncStorage, TODOS_STORAGE_KEY, salvageTodos);
const SEEDED_STORAGE_KEY = '@ps1_gorev_karti/seeded_v1';
const SETTINGS_STORAGE_KEY = '@ps1_gorev_karti/settings_v1';
const POMODORO_STATS_KEY = '@ps1_gorev_karti/pomodoro_stats_v1';

export const DEFAULT_SETTINGS: SystemSettings = {
  themeMode: 'klasik',
  liquidGlass: false,
  crtEnabled: true,
  hapticsEnabled: true,
  soundEnabled: true,
  touchSoundsEnabled: true,
  keepScreenOn: false,
  motionMode: 'smooth',
  language: 'en',
};

async function readStoredTodos(lang?: AppLanguage): Promise<TodoItem[]> {
  // An existing snapshot is authoritative, including an intentionally empty list.
  const stored = await todoList.open();
  if (stored) return stored;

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

/** The user's way out of a list that cannot be opened. Its text stays on the device. */
export async function startOverTodos(): Promise<TodoItem[]> {
  return await todoList.open({ startOver: true }) ?? loadTodos();
}

/** What another tab of the same browser saved since this one last looked, or null. */
export const changedTodos = todoList.changed;

export async function saveTodos(todos: TodoItem[]): Promise<void> {
  await todoList.save(todos);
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
      ...(parsed.homeTheme === undefined ? {} : { homeTheme: normalizeHomeTheme(parsed.homeTheme) }),
      crtEnabled: typeof parsed.crtEnabled === 'boolean' ? parsed.crtEnabled : true,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      touchSoundsEnabled: parsed.touchSoundsEnabled !== false,
      keepScreenOn: parsed.keepScreenOn === true,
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
      ...readReceiptMarks(parsed),
      completedSessions:
        typeof parsed.completedSessions === 'number' ? parsed.completedSessions : 0,
      totalFocusMinutes:
        typeof parsed.totalFocusMinutes === 'number' ? parsed.totalFocusMinutes : 0,
    };
  } catch {
    return empty;
  }
}
