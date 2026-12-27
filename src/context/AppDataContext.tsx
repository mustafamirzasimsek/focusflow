import React, {
  createContext,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CompletedSessionSummary } from '@/components/pomodoro/FocusCompleteModal';
import { LAP_MS, PRISM_LAP_MS } from '@/components/pomodoro/FocusDial';
import type { ToastState } from '@/components/ui/SaveToast';
import { translateText } from '@/i18n/core';
import {
  computeStreakDays,
  loadFocusHistory,
  type FocusHistoryMap,
} from '@/storage/focusHistoryStorage';
import { countdownList, COUNTDOWNS_KEY } from '@/storage/countdownStorage';
import { CORRUPT_BACKUP_SUFFIX } from '@/storage/guardedJson';
import { loadSessionLog, type FocusSessionLogEntry } from '@/storage/sessionLogStorage';
import { timerStorage } from '@/storage/timerStorage';
import {
  changedTodos, loadPomodoroStats, loadTodos, saveTodos, startOverTodos, TODOS_STORAGE_KEY,
} from '@/storage/todoStorage';
import { useAppTheme } from '@/theme/ThemeContext';
import type { SyncStatus } from '@/types/auth';
import {
  POMODORO_PRESETS,
  type CategoryId,
  type PomodoroDailyStats,
  type PomodoroPhase,
  type PomodoroPreset,
  type PriorityLevel,
  type TodoItem,
  type TodoSchedule,
  type TodoSubtask,
  hasOwnFinish,
  isUltraTheme,
} from '@/types/todo';
import { createBackup } from '@/utils/backup';
import { salvageCountdowns } from '@/utils/countdown';
import {
  triggerSelectHaptic,
  triggerSuccessHaptic,
} from '@/utils/haptics';
import {
  advancePomodoroCheckpoint,
  clampCustomMinutes,
  computeRemainingSeconds,
  elapsedFocusMinutes,
  followClock,
  getLocalDateKey,
  msUntilNextLocalMidnight,
  msUntilNextSecond,
  pauseDeadline,
  resumeDeadline,
  rollDailyStatsToToday,
  getNextPomodoroPhase,
  getPhaseDurationSeconds,
  restorePomodoroTimer,
  skipPomodoroPhase,
  withPhaseMinutes,
  type PomodoroTimerSnapshot,
} from '@/utils/pomodoroHelpers';
import { announceArrival, type Arrival } from '@/utils/arrivals';
import { contactMs, feel } from '@/utils/feel';
import { withResumeNote } from '@/utils/finishWindow';
import { playSoundEffect, playWebPomodoroAlarm } from '@/utils/soundEffects';
import {
  offerNativePomodoroAlerts, settleNativePomodoroFinish, syncNativePomodoroAlert,
} from '@/utils/nativePomodoroAlert';
import {
  primeWebPomodoroNotification, showWebPomodoroNotification,
} from '@/utils/webPomodoroAlert';
import { formatPomodoroTabTitle, isRecentPomodoroDeadline } from '@/utils/pomodoroAlarmPolicy';
import { createPomodoroDisplayClock } from '@/utils/pomodoroDisplayClock';
import { pomodoroCompletionId, NATIVE_POMODORO_KEY } from '@/utils/pomodoroCheckpoint';
import { createFocusJournal } from '@/utils/focusJournal';
import { createFocusReceipt, markPomodoroTodo, readPendingReceipts, type NativePomodoroReceipt } from '@/utils/pomodoroReceipt';
import { createToastDeck, type ToastAction } from '@/utils/toastDeck';
import { shortTitle } from '@/utils/toastLayout';
import {
  arrivedSchedule,
  computeMemoryStats,
  hasCustomizedStarterText,
  localizeStarterTodo,
  toggleSubtaskInList,
  type MemoryStats,
} from '@/utils/todoHelpers';
import { addMissing, mergeTodos, type Backup, type RestorePart } from '@/utils/restoreBackup';
import { createTodoWriteQueue, createUndoLog } from '@/utils/todoWriteQueue';
import { useKeepScreenOn } from '@/utils/useKeepScreenOn';
import { generateUuid } from '@/utils/uuid';

interface TaskPayload {
  title: string;
  note?: string;
  category: CategoryId;
  priority: PriorityLevel;
  subtasks?: TodoSubtask[];
  schedule?: TodoSchedule;
}

interface TotalPomodoroStats {
  totalSessions: number;
  totalMinutes: number;
}

interface AppDataContextValue {
  // Todo state
  todos: TodoItem[];
  todosLoading: boolean;
  todosReadFailed: boolean;
  retryTodoLoad: () => Promise<boolean>;
  /** Set an unreadable list aside and begin a new one. A readable list simply opens. */
  startOverTodoList: () => Promise<boolean>;
  stats: MemoryStats;
  appDataSyncEnabled: boolean;
  syncStatus: SyncStatus;
  syncNow: () => Promise<void>;
  addTodo: (payload: TaskPayload, shown?: Arrival | 'tab') => Promise<boolean>;
  /** First launch: save this task, link it and start its focus in one step. False when nothing was started. */
  startFocusOn: (title: string, preset: PomodoroPreset) => Promise<boolean>;
  updateTodo: (id: string, payload: TaskPayload) => Promise<boolean>;
  toggleTodo: (id: string, inlineFeedback?: boolean) => Promise<boolean>;
  toggleSubtask: (todoId: string, subtaskId: string) => void;
  deleteTodo: (id: string) => Promise<boolean>;
  clearCompleted: () => Promise<boolean>;
  undoLastDelete: () => void;
  exportBackupJson: () => Promise<string>;
  /** Adds what a backup holds, never removes. Resolves with the parts that could not be added. */
  restoreBackup: (backup: Backup) => Promise<RestorePart[]>;

  // Toast & Settings modal (the toast itself lives in ToastStateContext)
  /** `button`: `true` silinenleri geri alır, `ToastAction` kendi işini yapar. Düğmeli bildirim daha uzun kalır. */
  showToast: (message: string, button?: boolean | ToastAction) => void;
  showPassiveToast: (message: string) => void;
  dismissToast: () => void;
  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;

  // Pomodoro state
  timerReady: boolean;
  timerStorageWarning: boolean;
  preset: PomodoroPreset;
  phase: PomodoroPhase;
  customDurationMinutes: number | null;
  isRunning: boolean;
  totalPhaseSeconds: number;
  cycleCount: number;
  focusedTodoId: string | null;
  focusedTodo: TodoItem | null;
  dailyStats: PomodoroDailyStats;
  totalPomodoroStats: TotalPomodoroStats;
  focusHistory: FocusHistoryMap;
  sessionLog: FocusSessionLogEntry[];
  completedSessionPrompt: CompletedSessionSummary | null;
  dismissCompletedSessionPrompt: () => void;
  startBreakFromPrompt: () => void;
  /** Bitiş penceresi kapanırken bir kez: süre dolduktan sonra eklenen dakikalar ve "nerede kaldın" yazısı. */
  keepFromPrompt: (extraMinutes: number, resumeNote: string) => void;
  hasActiveTimerProgress: boolean;
  startOrPause: () => void;
  /** Bu dördü yarım kalan odağı bırakır; tam bir dakikası varsa bildirim onu kaydetmeyi önerir. */
  resetTimer: () => void;
  selectPhase: (phase: PomodoroPhase) => void;
  selectPreset: (preset: PomodoroPreset, quiet?: boolean) => void;
  /** `quiet`: süre zaten ekranda çevrilerek kuruldu, ayrıca bildirim gösterilmez. */
  setCustomPhaseDuration: (minutes: number, quiet?: boolean) => void;
  /** Sonraki aşamaya geçer; odağın tam dakikaları kaydedilir. Geçilemediyse `false`. */
  skipPhase: () => boolean;
  logManualFocusMinutes: (minutes: number) => boolean;
  setFocusedTodoId: (id: string | null) => void;
  /** Listeden odağa gönderilen görev. Süren bir odak varsa bütünü bu göreve yazılır; bildirim söyler ve geri alır. */
  switchFocusTask: (id: string) => void;
}

const PLATFORM = Platform.OS === 'web' ? 'web' : 'native';
/** Bildirim sorusu, Başlat'ın ışığı söndükten bu kadar sonra gelir. */
const ALERT_OFFER_MS = 400;
const TIMER_STORAGE_KEY = Platform.OS === 'web' ? '@butino/pomodoro_timer_v1' : NATIVE_POMODORO_KEY;
// Account authentication does not grant permission to transfer app data.
export const appDataSyncEnabled: boolean = false;
const syncNow: () => Promise<void> = () => Promise.resolve();

const AppDataContext = createContext<AppDataContextValue | null>(null);
// A changing toast must not re-render every screen that reads app data.
const ToastStateContext = createContext<ToastState | null>(null);
const PomodoroDisplayContext = createContext<ReturnType<typeof createPomodoroDisplayClock> | null>(null);
const subscribeWhileHidden = () => () => undefined;
const initialPomodoroSeconds = getPhaseDurationSeconds('odak', POMODORO_PRESETS[0]);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useAppTheme();

  // --- Todo state ---
  const [dailyStats, setDailyStats] = useState<PomodoroDailyStats>(() => ({
    dateKey: getLocalDateKey(),
    completedSessions: 0,
    totalFocusMinutes: 0,
  }));
  const [storedTodos, setTodos] = useState<TodoItem[]>([]);
  const todos = useMemo(
    () => storedTodos.map((todo) => arrivedSchedule(localizeStarterTodo(todo, settings.language), dailyStats.dateKey)),
    [storedTodos, settings.language, dailyStats.dateKey]
  );
  const [todosLoading, setTodosLoading] = useState(true);
  const [todosReadFailed, setTodosReadFailed] = useState(false);
  const todosReady = useRef(false);
  const todoRead = useRef<Promise<boolean> | null>(null);
  const [todoWriter] = useState(() => createTodoWriteQueue<TodoItem>(saveTodos, [], changedTodos));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [undoLog] = useState(() => createUndoLog<TodoItem>());
  const [toasts] = useState(() => createToastDeck({
    undoGone: undoLog.clear,
    // Aynı milisaniyede gelen ikinci bildirim de yenidir; ekran onu numarasından tanır.
    show: (news) => setToast((last) => news && {
      id: Math.max(Date.now(), (last?.id ?? 0) + 1), message: news.message,
      ...(typeof news.button === 'object' ? { action: news.button } : { canUndo: news.button }),
    }),
  }));

  // --- Pomodoro state ---
  const [preset, setPreset] = useState<PomodoroPreset>(POMODORO_PRESETS[0]);
  const [phase, setPhase] = useState<PomodoroPhase>('odak');
  const [customPhaseDurations, setCustomPhaseDurations] = useState<
    Partial<Record<PomodoroPhase, number>>
  >({});
  const [isRunning, setIsRunning] = useState(false);
  useKeepScreenOn(isRunning && settings.keepScreenOn === true);
  const [remainingSeconds, setStoredSeconds] = useState(initialPomodoroSeconds);
  const [displayClock] = useState(() => createPomodoroDisplayClock(initialPomodoroSeconds));
  const setRemainingSeconds = useCallback((seconds: number) => {
    // Store user actions (start, pause, reset), not the display’s ticking seconds.
    setStoredSeconds(seconds);
    displayClock.publish(seconds);
  }, [displayClock]);
  const [cycleCount, setCycleCount] = useState(0);
  const [focusedTodoId, setFocusedTodo] = useState<string | null>(null);
  const [totalPomodoroStats, setTotalPomodoroStats] = useState<TotalPomodoroStats>({
    totalSessions: 0,
    totalMinutes: 0,
  });
  const [focusHistory, setFocusHistory] = useState<FocusHistoryMap>({});
  const [sessionLog, setSessionLog] = useState<FocusSessionLogEntry[]>([]);
  const [completedSessionPrompt, setCompletedSessionPrompt] =
    useState<CompletedSessionSummary | null>(null);

  const endTimestampRef = useRef<number | null>(null);
  const spareMs = useRef<number | null>(null);
  const [clockMoves, setClockMoves] = useState(0);
  const [timerReady, setTimerReady] = useState(false);
  const [focusRecordsReady, setFocusRecordsReady] = useState(false);
  const [timerUnsaved, setTimerUnsaved] = useState(false);
  const [sessionsWaiting, setSessionsWaiting] = useState(false);
  const [journal] = useState(() => createFocusJournal({
    todayKey: getLocalDateKey,
    storage: AsyncStorage,
    writeTimer: (raw) => timerStorage.setItem(TIMER_STORAGE_KEY, raw),
    countOnTask: async (receipt) => {
      // The session itself must not wait for a task list that cannot be opened.
      if (!todoWriter.isReady()) return;
      const { next } = await todoWriter.commit((items) => markPomodoroTodo(items, receipt));
      setTodos(next);
    },
  }));
  const showFocusRecords = useCallback(() => {
    const { history, daily, log } = journal.view();
    setFocusHistory(history);
    setDailyStats(daily);
    setSessionLog(log);
    return history;
  }, [journal]);
  const setFocusedTodoId = useCallback((id: string | null) => {
    if (timerReady) setFocusedTodo(id);
  }, [timerReady]);

  const customDurationMinutes = customPhaseDurations[phase] ?? null;

  const latestRef = useRef({
    todos,
    phase,
    preset,
    customPhaseDurations,
    cycleCount,
    focusedTodoId,
    language: settings.language,
    hapticsEnabled: settings.hapticsEnabled,
    soundEnabled: settings.soundEnabled,
  });

  useEffect(() => {
    latestRef.current = {
      todos,
      phase,
      preset,
      customPhaseDurations,
      cycleCount,
      focusedTodoId,
      language: settings.language,
      hapticsEnabled: settings.hapticsEnabled,
      soundEnabled: settings.soundEnabled,
    };
  }, [
    todos,
    phase,
    preset,
    customPhaseDurations,
    cycleCount,
    focusedTodoId,
    settings.language,
    settings.hapticsEnabled,
    settings.soundEnabled,
  ]);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const raw = await timerStorage.getItem(TIMER_STORAGE_KEY);
        if (!active) return;
        const timer = restorePomodoroTimer(raw, POMODORO_PRESETS);
        journal.restore(readPendingReceipts(raw));
        setSessionsWaiting(journal.waiting().length > 0);
        // A record this version cannot use is set aside; the next timer must still be saved.
        if (raw && !timer) await timerStorage.setItem(TIMER_STORAGE_KEY + CORRUPT_BACKUP_SUFFIX, raw).catch(() => undefined);
        if (!active) return;
        journal.allowTimerWrites();
        if (timer) {
          setPhase(timer.phase);
          setPreset(timer.preset);
          setCustomPhaseDurations(timer.customDurations);
          setCycleCount(timer.cycleCount);
          setFocusedTodo(timer.focusedTodoId);
          endTimestampRef.current = timer.endTimestamp;
          setRemainingSeconds(timer.remainingSeconds);
          setIsRunning(timer.endTimestamp !== null);
        }
      } catch {
        // A record that could not be read might still hold a session, so it is not overwritten.
        if (active) setTimerUnsaved(true);
      } finally {
        if (active) setTimerReady(true);
      }
    };
    // Start after mount so the first web render still matches its exported markup.
    queueMicrotask(() => { if (active) void restore(); });
    return () => { active = false; };
  }, [journal, setRemainingSeconds]);

  // While running, only the deadline is persistent; there is no write per tick.
  const pausedSeconds = isRunning ? null : remainingSeconds;

  useEffect(() => {
    if (Platform.OS === 'web' || !timerReady) return;
    const updateAlarm = (returned = false) => {
      const deadline = endTimestampRef.current;
      if (!isRunning || deadline === null) {
        syncNativePomodoroAlert(null, returned);
        return;
      }
      const focus = phase === 'odak';
      syncNativePomodoroAlert({
        deadline, focus,
        sound: settings.soundEnabled,
        vibration: settings.hapticsEnabled,
        label: focus ? translateText(settings.language, 'Odaklanılıyor', 'Focusing')
          : translateText(settings.language, 'Mola', 'Break'),
        // Kilit ekranında başkası da okuyabilir: görevin adı yazılmaz.
        message: focus ? translateText(settings.language, 'Odak bitti. Mola zamanı.', 'Focus done. Time for a break.')
          : translateText(settings.language, 'Mola bitti. Hazırsan devam.', "Break's over. Ready when you are."),
      }, returned);
    };
    updateAlarm();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') updateAlarm(true);
    });
    return () => subscription.remove();
  }, [isRunning, phase, timerReady, clockMoves, settings.language, settings.soundEnabled, settings.hapticsEnabled]);

  useEffect(() => {
    if (!timerReady) return;
    const snapshot: PomodoroTimerSnapshot = {
      phase,
      presetId: preset.id,
      customDurations: customPhaseDurations,
      cycleCount,
      focusedTodoId,
      endTimestamp: isRunning ? endTimestampRef.current : null,
      pausedSeconds,
    };
    let active = true;
    const persist = () => {
      void journal.saveTimer(snapshot).then(
        (saved) => { if (active) setTimerUnsaved(!saved); },
        () => { if (active) setTimerUnsaved(true); }
      );
    };
    persist();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') persist();
    });
    return () => { active = false; listener.remove(); };
  }, [timerReady, phase, preset.id, customPhaseDurations, cycleCount, focusedTodoId, isRunning, pausedSeconds, clockMoves, journal]);

  useEffect(() => {
    // Gece yarısı uygulama açıkken "bugün" sayaçları dünden kalmasın.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const roll = () => {
      setDailyStats((prev) => rollDailyStatsToToday(prev, getLocalDateKey()));
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { roll(); schedule(); }, msUntilNextLocalMidnight());
    };
    schedule();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') { roll(); schedule(); }
    });
    return () => { if (timer) clearTimeout(timer); listener.remove(); };
  }, []);

  const openTodoList = useCallback((load: () => Promise<TodoItem[]>): Promise<boolean> => {
    if (todosReady.current) return Promise.resolve(true);
    if (todoRead.current) return todoRead.current;
    setTodosLoading(true);
    const attempt = load().then((loaded) => {
      todoWriter.hydrate(loaded);
      todosReady.current = true;
      setTodos(loaded);
      setTodosReadFailed(false);
      return true;
    }, () => {
      setTodosReadFailed(true);
      return false;
    }).finally(() => {
      todoRead.current = null;
      setTodosLoading(false);
    });
    todoRead.current = attempt;
    return attempt;
  }, [todoWriter]);
  const retryTodoLoad = useCallback(() => openTodoList(loadTodos), [openTodoList]);
  const startOverTodoList = useCallback(() => openTodoList(startOverTodos), [openTodoList]);

  useEffect(() => {
    void retryTodoLoad();
  }, [retryTodoLoad]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Another tab of this browser saved the list: show it here too.
    const follow = (event: StorageEvent) => {
      if (event.key !== TODOS_STORAGE_KEY || !todosReady.current) return;
      void todoWriter.commit((items) => items).then(({ next }) => setTodos(next), () => undefined);
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, [todoWriter]);

  useEffect(() => {
    let active = true;
    Promise.all([loadPomodoroStats(), loadFocusHistory(), loadSessionLog()])
      .then(([loadedStats, loadedHistory, loadedSessionLog]) => {
        if (!active) return;
        journal.hydrate({ history: loadedHistory, daily: loadedStats, log: loadedSessionLog });
        showFocusRecords();
        setTotalPomodoroStats({
          totalSessions: loadedStats.completedSessions,
          totalMinutes: loadedStats.totalFocusMinutes,
        });
        setFocusRecordsReady(true);
      });
    return () => {
      active = false;
      toasts.stop();
    };
  }, [journal, showFocusRecords, toasts]);

  const openSettings = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    setSettingsOpen(true);
  }, [settings.hapticsEnabled]);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const { say: showToast, later: showPassiveToast, finish: finishToast } = toasts;

  const commitTodos = useCallback(async (
    updater: (prev: TodoItem[]) => TodoItem[],
    onSaved?: (previous: TodoItem[], next: TodoItem[]) => void,
    inlineFeedback = false
  ): Promise<boolean> => {
    if (!todosReady.current) {
      if (!inlineFeedback) showToast(translateText(settings.language, 'Görevler henüz açılmadı. Birazdan tekrar dene.', 'Your tasks haven’t loaded yet. Try again in a moment.'));
      return false;
    }
    try {
      const { previous, next } = await todoWriter.commit(updater);
      setTodos(next);
      if (previous !== next) onSaved?.(previous, next);
      return true;
    } catch {
      if (!inlineFeedback) showToast(translateText(settings.language, 'Görev kaydedilemedi. Tekrar dene.', 'Task could not be saved. Try again.'));
      return false;
    }
  }, [settings.language, showToast, todoWriter]);

  // Only report success after local storage confirms the write.
  const confirmTodoSaved = useCallback((message: string) => {
    void triggerSuccessHaptic(settings.hapticsEnabled);
    showToast(message, false, true);
  }, [settings.hapticsEnabled, showToast]);

  // `shown` verilirse kaydın kendisi ekranda görünür (görev satırına ya da sekmeye uçar); ayrıca bildirim çıkmaz.
  const addTodo = useCallback((payload: TaskPayload, shown?: Arrival | 'tab') => {
    const newTodo: TodoItem = {
      id: generateUuid(),
      title: payload.title,
      note: payload.note,
      category: payload.category,
      priority: payload.priority,
      subtasks: payload.subtasks,
      schedule: payload.schedule ?? 'today',
      plannedOn: payload.schedule === 'tomorrow' ? getLocalDateKey() : undefined,
      completed: false,
      createdAt: Date.now(),
      pomodoroCount: 0,
    };
    if (shown && shown !== 'tab') announceArrival([newTodo.id], shown);
    return commitTodos((prev) => [newTodo, ...prev], () => {
      if (!shown) confirmTodoSaved(translateText(settings.language, 'Görev kaydedildi', 'Task saved'));
    });
  }, [commitTodos, confirmTodoSaved, settings.language]);

  const updateTodo = useCallback((id: string, payload: TaskPayload) => {
    return commitTodos((prev) => {
      if (!prev.some((item) => item.id === id)) return prev;
      return prev.map((item) => item.id !== id ? item : {
        ...item,
        ...(hasCustomizedStarterText(item, payload, settings.language) ? { starterTextCustomized: true } : {}),
        title: payload.title,
        note: payload.note,
        category: payload.category,
        priority: payload.priority,
        subtasks: payload.subtasks,
        schedule: payload.schedule,
        plannedOn: payload.schedule === 'tomorrow' ? getLocalDateKey() : undefined,
      });
    }, () => confirmTodoSaved(translateText(settings.language, 'Görev güncellendi', 'Task updated')));
  }, [commitTodos, confirmTodoSaved, settings.language]);

  const toggleTodo = useCallback((id: string, inlineFeedback = false) => {
    return commitTodos((prev) => {
      if (!prev.some((item) => item.id === id)) return prev;
      return prev.map((item) => item.id !== id ? item : {
        ...item,
        completed: !item.completed,
        completedAt: item.completed ? undefined : Date.now(),
      });
    }, (_, next) => {
      if (inlineFeedback) {
        if (next.find((item) => item.id === id)?.completed) feel('stamp', settings);
        return;
      }
      if (next.find((item) => item.id === id)?.completed) {
        feel('stamp', settings);
        showToast(translateText(settings.language, 'Görev tamamlandı', 'Task completed'), false, true);
      } else {
        feel('unstamp', settings);
      }
    }, inlineFeedback);
  }, [commitTodos, settings, showToast]);

  const toggleSubtask = useCallback((todoId: string, subtaskId: string) => {
    void commitTodos((prev) => {
      if (!prev.some((item) => item.id === todoId && item.subtasks?.some((subtask) => subtask.id === subtaskId))) return prev;
      return prev.map((item) => item.id !== todoId ? item : {
        ...item,
        subtasks: toggleSubtaskInList(item.subtasks ?? [], subtaskId),
      });
    }, (_, next) => {
      // Her biten alt adım bir basamak yukarıdan ses verir.
      const steps = next.find((item) => item.id === todoId)?.subtasks ?? [];
      const done = steps.filter((subtask) => subtask.done).length;
      if (steps.find((subtask) => subtask.id === subtaskId)?.done) feel('step', settings, done - 1);
      else feel('unstamp', settings);
    });
  }, [commitTodos, settings]);

  const announceDeletion = useCallback((previous: TodoItem[], next: TodoItem[], message: string, linked: string | null = null) => {
    const more = undoLog.count() > 0;
    undoLog.add(previous, next, linked);
    const count = undoLog.count();
    showToast(more ? translateText(settings.language, `${count} görev silindi`, `${count} tasks deleted`) : message, true);
  }, [settings.language, showToast, undoLog]);

  const deleteTodo = useCallback((id: string) => {
    return commitTodos((prev) => prev.some((item) => item.id === id) ? prev.filter((item) => item.id !== id) : prev,
      (previous, next) => {
        const linked = latestRef.current.focusedTodoId === id ? id : null;
        setFocusedTodo((prevId) => prevId === id ? null : prevId);
        announceDeletion(previous, next, translateText(settings.language, 'Görev silindi', 'Task deleted'), linked);
      });
  }, [announceDeletion, commitTodos, settings.language]);

  const clearCompleted = useCallback(() => {
    return commitTodos((prev) => prev.some((item) => item.completed) ? prev.filter((item) => !item.completed) : prev,
      (previous, next) => {
        // Tek görevin sesi kart kayarken başlar; toplu temizlik kaydedilince duyulur.
        feel('remove', settings);
        announceDeletion(previous, next, translateText(settings.language, 'Tamamlananlar temizlendi', 'Completed tasks cleared'));
      });
  }, [announceDeletion, commitTodos, settings]);

  const undoLastDelete = useCallback(() => {
    const count = undoLog.count();
    if (!count) return;
    const linked = undoLog.linked();
    announceArrival(undoLog.restore([]).map(({ id }) => id), { from: 'left' });
    void commitTodos(undoLog.restore, () => {
      if (linked) setFocusedTodo((current) => current ?? linked);
      if (undoLog.count() === count) finishToast();
      feel('restore', settings);
    }, true).then((saved) => {
      if (!saved && undoLog.count() === count) {
        showToast(translateText(settings.language, 'Geri alınamadı. Tekrar dene.', 'Could not undo. Try again.'), true);
      }
    });
  }, [commitTodos, finishToast, settings, showToast, undoLog]);

  // --- Pomodoro Completion & Tick ---
  /** Görev değişikliğini geri alan düğme; odak bitince ya da bırakılınca geri alınacak bir şey kalmaz. */
  const switchOffer = useRef<ToastAction | null>(null);
  /** Bitiş penceresi açık: yeni gelen mola o sırada atlanmaz. */
  const promptUp = useRef(false);
  /** Sayacı yeni aşamanın başında durdurur. Aynı anda gelen ikinci dokunuş da eski aşamayı görmez. */
  const enterPhase = useCallback((nextPhase: PomodoroPhase, nextCycleCount: number) => {
    const { preset: curPreset, customPhaseDurations: curCustomDurations } = latestRef.current;
    latestRef.current = { ...latestRef.current, phase: nextPhase, cycleCount: nextCycleCount };
    endTimestampRef.current = null;
    toasts.withdraw(switchOffer.current);
    switchOffer.current = null;
    setIsRunning(false);
    setPhase(nextPhase);
    setCycleCount(nextCycleCount);
    setRemainingSeconds(getPhaseDurationSeconds(nextPhase, curPreset, curCustomDurations[nextPhase]));
  }, [setRemainingSeconds, toasts]);

  const applyPhaseCompletion = useCallback(
    (expectedDeadline: number, receipt?: NativePomodoroReceipt) => {
      // A foreground event and the timer tick can observe the same deadline.
      // Claim this active run before writing any of its completion records.
      if (endTimestampRef.current !== expectedDeadline) return;
      const {
        todos: curTodos,
        phase: curPhase,
        preset: curPreset,
        customPhaseDurations: curCustomDurations,
        cycleCount: curCycle,
        language: curLang,
        hapticsEnabled,
      } = latestRef.current;

      const { nextPhase, nextCycleCount } = getNextPomodoroPhase(curPhase, curCycle);

      if (curPhase !== 'odak' || receipt) {
        void triggerSuccessHaptic(hapticsEnabled);
        if (Platform.OS !== 'web') {
          settleNativePomodoroFinish(expectedDeadline, () => {
            void playSoundEffect(curPhase === 'odak' ? 'pomodoroDone' : 'breakDone', latestRef.current.soundEnabled);
          });
        }

        if (receipt) {
          const history = showFocusRecords();
          setTotalPomodoroStats((prev) => ({
            totalSessions: prev.totalSessions + 1,
            totalMinutes: prev.totalMinutes + receipt.minutes,
          }));
          const linkedTodo = curTodos.find((t) => t.id === receipt.taskId);
          const breakSeconds = getPhaseDurationSeconds(nextPhase, curPreset, curCustomDurations[nextPhase]);
          promptUp.current = true;
          setCompletedSessionPrompt({
            minutes: receipt.minutes,
            endedAt: receipt.completedAt,
            completedPhase: 'odak',
            nextPhase: nextPhase === 'uzun_mola' ? 'uzun_mola' : 'kisa_mola',
            nextBreakMinutes: Math.max(1, Math.round(breakSeconds / 60)),
            todoId: receipt.taskId,
            todoTitle: receipt.todoTitle,
            todoAlreadyCompleted: Boolean(linkedTodo?.completed),
            resumeNote: linkedTodo?.resumeNote ?? '',
            streakDays: computeStreakDays(history, getLocalDateKey()),
          });
        }
      }

      enterPhase(nextPhase, nextCycleCount);

      // The focus summary is already the visible acknowledgement. Keep the
      // lighter toast only for a finished break.
      if (curPhase !== 'odak') {
        showToast(translateText(curLang, 'Mola bitti', 'Break finished'));
      }
    },
    [enterPhase, showFocusRecords, showToast]
  );

  /** Finished sessions show at once; the device catches up here, now or on a later try. */
  const settleSessions = useCallback((attempt: Promise<unknown>) => {
    void attempt.then((problem) => {
      showFocusRecords();
      setSessionsWaiting(problem !== null);
    });
  }, [showFocusRecords]);

  const completeCurrentPhase = useCallback((deadline: number) => {
    if (!timerReady || !focusRecordsReady || todosLoading || endTimestampRef.current !== deadline) return;
    const { phase: currentPhase, cycleCount: cycle, preset: currentPreset, customPhaseDurations: durations, focusedTodoId: task } = latestRef.current;
    if (currentPhase !== 'odak' || journal.knows(pomodoroCompletionId(deadline, PLATFORM))) {
      applyPhaseCompletion(deadline);
      return;
    }
    const receipt = createFocusReceipt({
      platform: PLATFORM,
      completedAt: deadline,
      minutes: durations.odak ?? currentPreset.focusMinutes,
      taskId: task,
      todos: latestRef.current.todos,
    });
    settleSessions(journal.record(receipt, advancePomodoroCheckpoint({
      phase: currentPhase,
      presetId: currentPreset.id,
      customDurations: durations,
      cycleCount: cycle,
      focusedTodoId: task,
      endTimestamp: deadline,
      pausedSeconds: null,
    }, currentPreset)));
    applyPhaseCompletion(deadline, receipt);
  }, [applyPhaseCompletion, focusRecordsReady, journal, settleSessions, timerReady, todosLoading]);

  /** Süre dolmuşsa dokunuşun istediği değil, turun kendi bitişi geçerlidir. */
  const finishIfDue = useCallback((): boolean => {
    const deadline = endTimestampRef.current;
    if (deadline === null || computeRemainingSeconds(deadline) > 0) return false;
    completeCurrentPhase(deadline);
    return true;
  }, [completeCurrentPhase]);

  // --- Yarıda bırakılan odağın dakikaları ---
  /** Odak şu an bırakılsa kaydedilecek dakikalar; tam bir dakika olmadıysa `null`. */
  const earlyReceipt = useCallback((): NativePomodoroReceipt | null => {
    const { phase: curPhase, preset: curPreset, customPhaseDurations: durations, focusedTodoId: taskId, todos: curTodos } = latestRef.current;
    if (curPhase !== 'odak') return null;
    const now = Date.now();
    const deadline = endTimestampRef.current;
    const total = getPhaseDurationSeconds('odak', curPreset, durations.odak);
    // Saat az önce geri alındıysa bitiş anı henüz kaymamıştır; ekranda görünen süre doğrudur.
    const shown = displayClock.getSnapshot();
    const minutes = elapsedFocusMinutes(total, deadline === null ? shown : Math.min(shown, computeRemainingSeconds(deadline, now)));
    return minutes < 1 ? null : createFocusReceipt({
      platform: PLATFORM, completedAt: now, minutes, taskId, todos: curTodos, partial: true, plannedMinutes: Math.round(total / 60),
    });
  }, [displayClock]);

  /** Tam tur saymadan dakikaları ekler. Aynı kayıt ikinci kez gelirse hiçbir şey olmaz. */
  const recordPartial = useCallback((receipt: NativePomodoroReceipt, next?: PomodoroTimerSnapshot): boolean => {
    if (journal.knows(receipt.id)) return false;
    settleSessions(journal.record(receipt, next));
    showFocusRecords();
    setTotalPomodoroStats((prev) => ({ ...prev, totalMinutes: prev.totalMinutes + receipt.minutes }));
    return true;
  }, [journal, settleSessions, showFocusRecords]);

  const landingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (landingTimer.current) clearTimeout(landingTimer.current);
  }, []);
  /** Kadran geri kurulurken bekler; bildirim kol yerine değdiği anda çıkar. */
  const whenDialLands = useCallback((run: () => void) => {
    if (landingTimer.current) clearTimeout(landingTimer.current);
    landingTimer.current = setTimeout(run, contactMs('rewind'));
  }, []);

  const sayMinutesSaved = useCallback((minutes: number) => {
    showToast(translateText(latestRef.current.language, `${minutes} dk kaydedildi`, `${minutes} min saved`));
  }, [showToast]);

  /** Sayaç bırakıldıktan sonra çalışılan dakikalar hemen yok olmaz: bildirim onları kaydetmeyi önerir. */
  const offerMinutes = useCallback((receipt: NativePomodoroReceipt | null) => {
    if (!receipt || !focusRecordsReady) return;
    whenDialLands(() => {
      const { language } = latestRef.current;
      showToast(translateText(language, `${receipt.minutes} dk çalıştın`, `You focused ${receipt.minutes} min`), {
        label: translateText(language, 'Kaydet', 'Save'),
        keep: true,
        run: () => {
          if (!recordPartial(receipt)) return;
          feel('stamp', latestRef.current);
          sayMinutesSaved(receipt.minutes);
        },
      });
    });
  }, [focusRecordsReady, recordPartial, sayMinutesSaved, showToast, whenDialLands]);

  useEffect(() => {
    if (!sessionsWaiting || !timerReady || !focusRecordsReady || todosLoading) return;
    const retry = () => settleSessions(journal.flush());
    retry();
    const interval = setInterval(retry, 2000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') retry(); });
    return () => { clearInterval(interval); listener.remove(); };
  }, [focusRecordsReady, journal, sessionsWaiting, settleSessions, timerReady, todosLoading]);

  const webAlertDeadline = useRef<number | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !isRunning || typeof document === 'undefined') return;
    const original = document.title || 'Butino';
    let lastTitle = '';
    const update = () => {
      // Don't overwrite a title set by a different route/component.
      if (lastTitle && document.title !== lastTitle) return;
      lastTitle = formatPomodoroTabTitle(displayClock.getSnapshot(), original);
      document.title = lastTitle;
    };
    primeWebPomodoroNotification();
    update();
    const unsubscribe = displayClock.subscribe(update);
    return () => {
      unsubscribe();
      if (document.title === lastTitle) document.title = original;
    };
  }, [displayClock, isRunning]);

  useEffect(() => {
    if (!isRunning || !timerReady || !focusRecordsReady || todosLoading) return;

    let seenAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const syncTick = () => {
      clearTimeout(timer);
      if (!endTimestampRef.current) return;
      const now = Date.now();
      const target = followClock(endTimestampRef.current, seenAt, now);
      seenAt = now;
      if (target !== endTimestampRef.current) {
        endTimestampRef.current = target;
        setClockMoves((n) => n + 1); // The device must keep the moved deadline too.
      }
      const nextRemaining = computeRemainingSeconds(target, now);
      if (nextRemaining <= 0) {
        displayClock.publish(0);
        if (Platform.OS === 'web' && typeof document !== 'undefined' &&
          webAlertDeadline.current !== target && isRecentPomodoroDeadline(target)) {
          webAlertDeadline.current = target;
          const { phase: expiredPhase, language, soundEnabled } = latestRef.current;
          const focus = expiredPhase === 'odak';
          const cue = focus ? 'pomodoroDone' : 'breakDone';
          const notice = focus ? translateText(language, 'Odak süresi bitti.', 'Focus time is up.')
            : translateText(language, 'Mola bitti.', 'Break time is up.');
          if (document.hidden) {
            void showWebPomodoroNotification(notice, soundEnabled).then((shown) => {
              if (!shown && webAlertDeadline.current === target &&
                (endTimestampRef.current === null || endTimestampRef.current === target) &&
                isRecentPomodoroDeadline(target)) {
                void playWebPomodoroAlarm(cue, latestRef.current.soundEnabled);
              }
            });
          } else {
            void playWebPomodoroAlarm(cue, soundEnabled);
          }
        }
        completeCurrentPhase(target);
      } else {
        displayClock.publish(nextRemaining);
      }
      // The finish claims its deadline. Until then wake once per second, exactly when the digits change.
      if (endTimestampRef.current !== null) timer = setTimeout(syncTick, msUntilNextSecond(endTimestampRef.current, Date.now()));
    };

    syncTick();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncTick();
      }
    });

    const handleWebResume = () => {
      if (document.visibilityState === 'visible') syncTick();
    };
    const isBrowser = Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined';
    if (isBrowser) {
      document.addEventListener('visibilitychange', handleWebResume);
      window.addEventListener('pageshow', handleWebResume);
    }
    return () => {
      clearTimeout(timer);
      subscription.remove();
      if (isBrowser) {
        document.removeEventListener('visibilitychange', handleWebResume);
        window.removeEventListener('pageshow', handleWebResume);
      }
    };
  }, [isRunning, timerReady, focusRecordsReady, todosLoading, completeCurrentPhase, displayClock]);

  const alertOffer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (alertOffer.current) clearTimeout(alertOffer.current);
  }, []);
  /** Telefonda, kadranın ışığı turunu bitirince sorulur. Ekranda başka bildirim varsa sıra sonraki odaktadır. */
  const offerAlerts = useCallback(() => {
    if (Platform.OS === 'web') return;
    const deadline = endTimestampRef.current;
    if (alertOffer.current) clearTimeout(alertOffer.current);
    alertOffer.current = setTimeout(() => {
      if (endTimestampRef.current !== deadline || toasts.busy()) return;
      void offerNativePomodoroAlerts((accept) => {
        const { language } = latestRef.current;
        showToast(translateText(language, 'Süre bitince haber vereyim mi?', "Ping you when time's up?"), {
          label: translateText(language, 'Olur', 'Sure'),
          run: () => { feel('toggleOn', latestRef.current); accept(); },
        });
      });
    }, (isUltraTheme(settings.themeMode) ? PRISM_LAP_MS : LAP_MS) + ALERT_OFFER_MS);
  }, [settings.themeMode, showToast, toasts]);

  const startOrPause = useCallback(() => {
    if (!timerReady) return;
    const deadline = endTimestampRef.current;
    // If the timeout elapsed before this press, count the work rather than
    // replacing the deadline with a paused 00:00.
    if (isRunning && deadline === null) return;
    const now = Date.now();
    if (isRunning && deadline !== null && computeRemainingSeconds(deadline, now) === 0) {
      completeCurrentPhase(deadline);
      return;
    }

    if (isRunning && deadline !== null) {
      feel('pause', settings);
      const { seconds, spare } = pauseDeadline(deadline, now);
      spareMs.current = spare;
      setRemainingSeconds(seconds);
      endTimestampRef.current = null;
      setIsRunning(false);
    } else {
      const safeRemaining =
        remainingSeconds > 0
          ? remainingSeconds
          : getPhaseDurationSeconds(phase, preset, customDurationMinutes);
      const fresh = safeRemaining >= getPhaseDurationSeconds(phase, preset, customDurationMinutes);
      feel(!fresh ? 'resume' : hasOwnFinish(settings.themeMode) ? 'startGlass' : 'start', settings);
      endTimestampRef.current = resumeDeadline(safeRemaining, spareMs.current, now);
      spareMs.current = null;
      setRemainingSeconds(safeRemaining);
      setIsRunning(true);
      if (fresh && phase === 'odak') offerAlerts();
    }
  }, [
    completeCurrentPhase,
    isRunning,
    offerAlerts,
    remainingSeconds,
    phase,
    preset,
    customDurationMinutes,
    settings,
    timerReady,
    setRemainingSeconds,
  ]);

  const startFocusOn = useCallback(async (title: string, nextPreset: PomodoroPreset) => {
    if (!timerReady || isRunning) return false;
    const id = generateUuid();
    const saved = await commitTodos((prev) => [{
      id, title, category: 'genel', priority: 'orta', schedule: 'today', completed: false, createdAt: Date.now(), pomodoroCount: 0,
    }, ...prev]);
    if (!saved || endTimestampRef.current !== null) return false;
    const seconds = getPhaseDurationSeconds('odak', nextPreset);
    setFocusedTodo(id);
    setPhase('odak');
    setPreset(nextPreset);
    setCustomPhaseDurations({});
    spareMs.current = null;
    endTimestampRef.current = Date.now() + seconds * 1000;
    setRemainingSeconds(seconds);
    setIsRunning(true);
    feel(hasOwnFinish(settings.themeMode) ? 'startGlass' : 'start', settings);
    offerAlerts();
    return true;
  }, [commitTodos, isRunning, offerAlerts, settings, timerReady, setRemainingSeconds]);

  const resetTimer = useCallback(() => {
    if (!timerReady || finishIfDue()) return;
    const left = earlyReceipt();
    // Geri sarılacak bir şey varsa kadran, rakamlar ve ses birlikte geri kurulur.
    const full = getPhaseDurationSeconds(phase, preset, customDurationMinutes);
    if (isRunning || remainingSeconds < full) feel('rewind', settings);
    else void triggerSelectHaptic(settings.hapticsEnabled);
    endTimestampRef.current = null;
    setIsRunning(false);
    setRemainingSeconds(full);
    offerMinutes(left);
  }, [phase, preset, customDurationMinutes, earlyReceipt, finishIfDue, isRunning, offerMinutes, remainingSeconds, settings, timerReady, setRemainingSeconds]);

  const savedSkipAt = useRef(0);
  const skipPhase = useCallback((): boolean => {
    if (!timerReady || promptUp.current || finishIfDue()) return false;
    // Onaylayan parmak bir kez daha değerse yeni gelen mola da atlanmasın.
    if (Math.abs(Date.now() - savedSkipAt.current) < contactMs('rewind')) return false;
    const { phase: curPhase, preset: curPreset, customPhaseDurations: durations, cycleCount: cycle, focusedTodoId: task } = latestRef.current;
    const next = skipPomodoroPhase(curPhase, cycle);
    const receipt = earlyReceipt();
    if (receipt) {
      if (!focusRecordsReady || todosLoading) return false;
      savedSkipAt.current = receipt.completedAt;
      // Dakikalar ve sayacın yeni hâli tek yazıyla saklanır; arada kapanan uygulama ikisini de kaybetmez.
      recordPartial(receipt, advancePomodoroCheckpoint({
        phase: curPhase,
        presetId: curPreset.id,
        customDurations: durations,
        cycleCount: cycle,
        focusedTodoId: task,
        endTimestamp: null,
        pausedSeconds: null,
      }, curPreset, next));
      feel('rewind', settings);
      whenDialLands(() => sayMinutesSaved(receipt.minutes));
    } else {
      void triggerSelectHaptic(settings.hapticsEnabled);
    }
    enterPhase(next.nextPhase, next.nextCycleCount);
    return true;
  }, [earlyReceipt, enterPhase, finishIfDue, focusRecordsReady, recordPartial, sayMinutesSaved, settings, timerReady, todosLoading, whenDialLands]);

  const selectPhase = useCallback(
    (nextPhase: PomodoroPhase) => {
      if (!timerReady || finishIfDue()) return;
      const left = earlyReceipt();
      void triggerSelectHaptic(settings.hapticsEnabled);
      enterPhase(nextPhase, latestRef.current.cycleCount);
      offerMinutes(left);
    },
    [earlyReceipt, enterPhase, finishIfDue, offerMinutes, settings.hapticsEnabled, timerReady]
  );

  const selectPreset = useCallback(
    (nextPreset: PomodoroPreset, quiet = false) => {
      if (!timerReady || finishIfDue()) return;
      const left = earlyReceipt();
      if (!quiet) void triggerSelectHaptic(settings.hapticsEnabled);
      latestRef.current = { ...latestRef.current, preset: nextPreset, customPhaseDurations: {} };
      endTimestampRef.current = null;
      setIsRunning(false);
      setCustomPhaseDurations({});
      setPreset(nextPreset);
      setRemainingSeconds(getPhaseDurationSeconds(phase, nextPreset));
      offerMinutes(left);
    },
    [earlyReceipt, finishIfDue, offerMinutes, phase, settings.hapticsEnabled, timerReady, setRemainingSeconds]
  );

  const setCustomPhaseDuration = useCallback(
    (minutes: number, quiet = false) => {
      if (!timerReady) return;
      const validMinutes = clampCustomMinutes(minutes);
      if (validMinutes === null || finishIfDue()) return;
      const left = earlyReceipt();
      if (!quiet) void triggerSelectHaptic(settings.hapticsEnabled);
      const durations = withPhaseMinutes(latestRef.current.customPhaseDurations, phase, validMinutes, preset);
      latestRef.current = { ...latestRef.current, customPhaseDurations: durations };
      endTimestampRef.current = null;
      setIsRunning(false);
      setCustomPhaseDurations(durations);
      setRemainingSeconds(validMinutes * 60);
      offerMinutes(left);
    },
    [earlyReceipt, finishIfDue, offerMinutes, phase, preset, settings.hapticsEnabled, timerReady, setRemainingSeconds]
  );

  const switchFocusTask = useCallback((id: string) => {
    if (!timerReady) return;
    const { phase: curPhase, preset: curPreset, customPhaseDurations: durations, focusedTodoId: previous, todos: curTodos, language } = latestRef.current;
    const underWay = curPhase === 'odak' && (endTimestampRef.current !== null ||
      displayClock.getSnapshot() < getPhaseDurationSeconds('odak', curPreset, durations.odak));
    const title = shortTitle(curTodos.find((item) => item.id === id)?.title ?? '');
    setFocusedTodo(id);
    if (!underWay || previous === id || !title) return;
    const takeBack: ToastAction = {
      label: translateText(language, 'Geri al', 'Undo'),
      undo: true,
      run: () => {
        // Eski görev bu arada silindiyse odak görevsiz kalır; başka görev seçildiyse o seçime dokunulmaz.
        const kept = latestRef.current.todos.some((item) => item.id === previous) ? previous : null;
        setFocusedTodo((current) => current === id ? kept : current);
        feel('restore', latestRef.current);
      },
    };
    switchOffer.current = takeBack;
    showToast(translateText(language, `Bu odak artık şu göreve yazılacak: ${title}`, `This focus now counts for: ${title}`), takeBack);
  }, [displayClock, showToast, timerReady]);

  const logManualFocusMinutes = useCallback(
    (minutes: number) => {
      if (!focusRecordsReady || !Number.isFinite(minutes) || minutes <= 0) return false;
      const safeMinutes = Math.max(1, Math.round(minutes));
      const {
        focusedTodoId: curFocusedId,
        language: curLang,
        hapticsEnabled,
        soundEnabled,
      } = latestRef.current;

      const linkedTodo = latestRef.current.todos.find((item) => item.id === curFocusedId);
      feel('stamp', { hapticsEnabled, soundEnabled });

      settleSessions(journal.record({
        id: `stopwatch-${generateUuid()}`,
        mode: 'stopwatch',
        completedAt: Date.now(),
        dateKey: getLocalDateKey(),
        minutes: safeMinutes,
        taskId: curFocusedId,
        todoTitle: linkedTodo?.title ?? null,
        ...(linkedTodo ? { category: linkedTodo.category } : {}),
      }));
      showFocusRecords();
      setTotalPomodoroStats((prev) => ({
        totalSessions: prev.totalSessions + 1,
        totalMinutes: prev.totalMinutes + safeMinutes,
      }));

      showToast(
        translateText(
          curLang,
          `Kronometre kaydedildi · ${safeMinutes} dk`,
          `Stopwatch logged · ${safeMinutes} min`
        )
      );
      return true;
    },
    [focusRecordsReady, journal, settleSessions, showFocusRecords, showToast]
  );

  const dismissCompletedSessionPrompt = useCallback(() => {
    promptUp.current = false;
    setCompletedSessionPrompt(null);
  }, []);

  const keepFromPrompt = useCallback((extraMinutes: number, resumeNote: string) => {
    if (!completedSessionPrompt) return;
    const { endedAt, todoId } = completedSessionPrompt;
    if (extraMinutes > 0) {
      recordPartial(createFocusReceipt({
        platform: PLATFORM,
        completedAt: endedAt + extraMinutes * 60_000,
        minutes: extraMinutes,
        taskId: todoId,
        todos: latestRef.current.todos,
        partial: true,
      }));
    }
    if (!todoId) return;
    const saveNote = async () => {
      if (await commitTodos((prev) => withResumeNote(prev, todoId, resumeNote), undefined, true)) return;
      // Pencere kapanmış olabilir; yazı kaybolmasın diye bildirimde bekler.
      const { language } = latestRef.current;
      showToast(translateText(language, 'Kaldığın yer kaydedilemedi.', 'Your note could not be saved.'), {
        label: translateText(language, 'Tekrar dene', 'Try again'), keep: true, run: () => { void saveNote(); },
      });
    };
    void saveNote();
  }, [commitTodos, completedSessionPrompt, recordPartial, showToast]);

  const startBreakFromPrompt = useCallback(() => {
    if (!timerReady || !completedSessionPrompt || endTimestampRef.current !== null) return;
    const {
      phase: curPhase,
      preset: curPreset,
      customPhaseDurations: curCustomDurations,
    } = latestRef.current;
    // A stale card must never start an unrelated phase or replace a running timer.
    promptUp.current = false;
    setCompletedSessionPrompt(null);
    if (curPhase !== completedSessionPrompt.nextPhase) return;

    const duration = getPhaseDurationSeconds(
      curPhase,
      curPreset,
      curCustomDurations[curPhase] ?? null
    );
    endTimestampRef.current = Date.now() + duration * 1000;
    setRemainingSeconds(duration);
    setIsRunning(true);
    feel(hasOwnFinish(settings.themeMode) ? 'startGlass' : 'start', settings);
  }, [completedSessionPrompt, settings, timerReady, setRemainingSeconds]);

  const exportBackupJson = useCallback(async () => {
    if (!todosReady.current) throw new Error('Task storage is not available');
    const countdowns = salvageCountdowns(await AsyncStorage.getItem(COUNTDOWNS_KEY))?.items ?? [];
    return createBackup({ todos, countdowns, dailyStats, focusHistory, sessionLog });
  }, [todos, dailyStats, focusHistory, sessionLog]);

  const restoreBackup = useCallback(async (backup: Backup) => {
    const failed: RestorePart[] = [];
    if (backup.todos.length && !await commitTodos((prev) => mergeTodos(prev, backup.todos), undefined, true)) failed.push('todos');
    if (backup.countdowns.length) {
      await countdownList.update((prev) => addMissing(prev, backup.countdowns)).catch(() => { failed.push('countdowns'); });
    }
    if (!focusRecordsReady || await journal.absorb(backup) !== null) failed.push('focus');
    showFocusRecords();
    return failed;
  }, [commitTodos, focusRecordsReady, journal, showFocusRecords]);

  const stats = useMemo(() => computeMemoryStats(todos), [todos]);
  const totalPhaseSeconds = useMemo(
    () => getPhaseDurationSeconds(phase, preset, customDurationMinutes),
    [phase, preset, customDurationMinutes]
  );
  const focusedTodo = useMemo(
    () => (focusedTodoId ? todos.find((t) => t.id === focusedTodoId) ?? null : null),
    [todos, focusedTodoId]
  );
  const hasActiveTimerProgress = isRunning || remainingSeconds < totalPhaseSeconds;

  const value = useMemo<AppDataContextValue>(
    () => ({
      todos,
      todosLoading,
      todosReadFailed,
      retryTodoLoad,
      startOverTodoList,
      stats,
      appDataSyncEnabled,
      syncStatus: 'local',
      syncNow,
      addTodo,
      startFocusOn,
      updateTodo,
      toggleTodo,
      toggleSubtask,
      deleteTodo,
      clearCompleted,
      undoLastDelete,
      exportBackupJson,
      restoreBackup,
      showToast,
      showPassiveToast,
      dismissToast: finishToast,
      settingsOpen,
      openSettings,
      closeSettings,
      timerReady,
      timerStorageWarning: timerUnsaved || sessionsWaiting,
      preset,
      phase,
      customDurationMinutes,
      isRunning,
      totalPhaseSeconds,
      cycleCount,
      focusedTodoId,
      focusedTodo,
      dailyStats,
      totalPomodoroStats,
      focusHistory,
      sessionLog,
      completedSessionPrompt,
      dismissCompletedSessionPrompt,
      startBreakFromPrompt,
      keepFromPrompt,
      hasActiveTimerProgress,
      startOrPause,
      resetTimer,
      skipPhase,
      selectPhase,
      selectPreset,
      setCustomPhaseDuration,
      logManualFocusMinutes,
      setFocusedTodoId,
      switchFocusTask,
    }),
    [
      todos,
      todosLoading,
      todosReadFailed,
      retryTodoLoad,
      startOverTodoList,
      stats,
      addTodo,
      startFocusOn,
      updateTodo,
      toggleTodo,
      toggleSubtask,
      deleteTodo,
      clearCompleted,
      undoLastDelete,
      exportBackupJson,
      restoreBackup,
      showToast,
      showPassiveToast,
      finishToast,
      settingsOpen,
      openSettings,
      closeSettings,
      timerReady,
      timerUnsaved,
      sessionsWaiting,
      preset,
      phase,
      customDurationMinutes,
      isRunning,
      totalPhaseSeconds,
      cycleCount,
      focusedTodoId,
      focusedTodo,
      dailyStats,
      totalPomodoroStats,
      focusHistory,
      sessionLog,
      completedSessionPrompt,
      dismissCompletedSessionPrompt,
      startBreakFromPrompt,
      keepFromPrompt,
      hasActiveTimerProgress,
      startOrPause,
      resetTimer,
      skipPhase,
      selectPhase,
      selectPreset,
      setCustomPhaseDuration,
      logManualFocusMinutes,
      setFocusedTodoId,
      switchFocusTask,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>
      <PomodoroDisplayContext.Provider value={displayClock}>
        <ToastStateContext.Provider value={toast}>
          {children}
        </ToastStateContext.Provider>
      </PomodoroDisplayContext.Provider>
    </AppDataContext.Provider>
  );
}

/**
 * Yan yana duran dört ekrandan yalnız görüneni veriyi o anda alır. Öbürleri aynı veriyi hemen arkasından,
 * tarayıcı boş kaldıkça parça parça işler; görünen ekrandaki dokunuş onları beklemez.
 */
export function AppDataPane({ live, children }: { live: boolean; children: React.ReactNode }) {
  const value = useContext(AppDataContext);
  const later = useDeferredValue(value);
  return <AppDataContext.Provider value={live ? value : later}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}

/** Only the toast host subscribes to toast changes. */
export function useToastState(): ToastState | null {
  return useContext(ToastStateContext);
}

/** Hidden or inactive visuals read fresh on return without subscribing to every tick. */
export function usePomodoroSeconds(visible = true): number {
  const clock = useContext(PomodoroDisplayContext);
  if (!clock) throw new Error('usePomodoroSeconds must be used inside AppDataProvider');
  return useSyncExternalStore(
    visible ? clock.subscribe : subscribeWhileHidden,
    clock.getSnapshot,
    clock.getSnapshot
  );
}

/** Reads the painted second at the moment of a tap, without subscribing to any tick. */
export function usePomodoroSecondsReader(): () => number {
  const clock = useContext(PomodoroDisplayContext);
  if (!clock) throw new Error('usePomodoroSecondsReader must be used inside AppDataProvider');
  return clock.getSnapshot;
}

/** A value worked out from the running second. The screen is redrawn only when the value itself changes. */
export function usePomodoroSecondsValue<T extends string | number | boolean>(visible: boolean, read: (seconds: number) => T): T {
  const clock = useContext(PomodoroDisplayContext);
  if (!clock) throw new Error('usePomodoroSecondsValue must be used inside AppDataProvider');
  const value = () => read(clock.getSnapshot());
  return useSyncExternalStore(visible ? clock.subscribe : subscribeWhileHidden, value, value);
}
