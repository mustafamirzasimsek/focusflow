import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CompletedSessionSummary } from '@/components/pomodoro/FocusCompleteModal';
import type { ToastState } from '@/components/ui/SaveToast';
import { translateText } from '@/i18n/core';
import {
  computeStreakDays,
  loadFocusHistory,
  recordFocusHistoryEntry,
  saveFocusHistory,
  type FocusHistoryMap,
} from '@/storage/focusHistoryStorage';
import {
  appendSessionLogEntry,
  loadSessionLog,
  saveSessionLog,
  type FocusSessionLogEntry,
} from '@/storage/sessionLogStorage';
import {
  loadPomodoroStats,
  loadTodos,
  savePomodoroStats,
  saveTodos,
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
} from '@/types/todo';
import {
  triggerImpactHaptic,
  triggerSelectHaptic,
  triggerSuccessHaptic,
} from '@/utils/haptics';
import {
  advancePomodoroCheckpoint,
  clampCustomMinutes,
  computeRemainingSeconds,
  getLocalDateKey,
  msUntilNextLocalMidnight,
  rollDailyStatsToToday,
  getNextPomodoroPhase,
  getPhaseDurationSeconds,
  restorePomodoroTimer,
  type PomodoroTimerSnapshot,
} from '@/utils/pomodoroHelpers';
import { playSoundEffect, playWebPomodoroAlarm } from '@/utils/soundEffects';
import { syncNativePomodoroAlert, wasNativePomodoroAlertPresented } from '@/utils/nativePomodoroAlert';
import {
  primeWebPomodoroNotification, showWebPomodoroNotification,
} from '@/utils/webPomodoroAlert';
import { formatPomodoroTabTitle, isRecentPomodoroDeadline } from '@/utils/pomodoroAlarmPolicy';
import { createPomodoroDisplayClock } from '@/utils/pomodoroDisplayClock';
import { createPomodoroCheckpointQueue, pomodoroCompletionId, NATIVE_POMODORO_KEY } from '@/utils/pomodoroCheckpoint';
import {
  markPomodoroTodo, persistNativePomodoroReceipt, readPendingPomodoro,
  type NativeCompletionCheckpoint, type NativePomodoroRecords,
} from '@/utils/pomodoroReceipt';
import {
  computeMemoryStats,
  hasCustomizedStarterText,
  localizeStarterTodo,
  toggleSubtaskInList,
  type MemoryStats,
} from '@/utils/todoHelpers';
import { createTodoWriteQueue, restoreMissingById } from '@/utils/todoWriteQueue';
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
  stats: MemoryStats;
  appDataSyncEnabled: boolean;
  syncStatus: SyncStatus;
  syncNow: () => Promise<void>;
  addTodo: (payload: TaskPayload) => Promise<boolean>;
  updateTodo: (id: string, payload: TaskPayload) => Promise<boolean>;
  toggleTodo: (id: string, inlineFeedback?: boolean) => Promise<boolean>;
  toggleSubtask: (todoId: string, subtaskId: string) => void;
  deleteTodo: (id: string) => void;
  clearCompleted: () => Promise<boolean>;
  undoLastDelete: () => void;
  exportBackupJson: () => string;

  // Toast & Settings modal (the toast itself lives in ToastStateContext)
  showToast: (message: string, canUndo?: boolean) => void;
  showPassiveToast: (message: string) => void;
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
  hasActiveTimerProgress: boolean;
  startOrPause: () => void;
  resetTimer: () => void;
  skipPhase: () => void;
  selectPhase: (phase: PomodoroPhase) => void;
  selectPreset: (preset: PomodoroPreset) => void;
  setCustomPhaseDuration: (minutes: number) => void;
  logManualFocusMinutes: (minutes: number) => boolean;
  setFocusedTodoId: (id: string | null) => void;
}

const WEB_TIMER_STORAGE_KEY = '@butino/pomodoro_timer_v1';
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
  const [storedTodos, setTodos] = useState<TodoItem[]>([]);
  const todos = useMemo(
    () => storedTodos.map((todo) => localizeStarterTodo(todo, settings.language)),
    [storedTodos, settings.language]
  );
  const [todosLoading, setTodosLoading] = useState(true);
  const [todosReadFailed, setTodosReadFailed] = useState(false);
  const todosReady = useRef(false);
  const todoRead = useRef<Promise<boolean> | null>(null);
  const [todoWriter] = useState(() => createTodoWriteQueue<TodoItem>(saveTodos));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const queuedPassiveToast = useRef<string | null>(null);
  const undoSnapshotRef = useRef<{ item: TodoItem; index: number }[] | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Pomodoro state ---
  const [preset, setPreset] = useState<PomodoroPreset>(POMODORO_PRESETS[0]);
  const [phase, setPhase] = useState<PomodoroPhase>('odak');
  const [customPhaseDurations, setCustomPhaseDurations] = useState<
    Partial<Record<PomodoroPhase, number>>
  >({});
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSeconds, setStoredSeconds] = useState(initialPomodoroSeconds);
  const [displayClock] = useState(() => createPomodoroDisplayClock(initialPomodoroSeconds));
  const setRemainingSeconds = useCallback((seconds: number) => {
    // Store user actions (start, pause, reset), not the display’s ticking seconds.
    setStoredSeconds(seconds);
    displayClock.publish(seconds);
  }, [displayClock]);
  const [cycleCount, setCycleCount] = useState(0);
  const [focusedTodoId, setFocusedTodo] = useState<string | null>(null);
  const [dailyStats, setDailyStats] = useState<PomodoroDailyStats>(() => ({
    dateKey: getLocalDateKey(),
    completedSessions: 0,
    totalFocusMinutes: 0,
  }));
  const [totalPomodoroStats, setTotalPomodoroStats] = useState<TotalPomodoroStats>({
    totalSessions: 0,
    totalMinutes: 0,
  });
  const [focusHistory, setFocusHistory] = useState<FocusHistoryMap>({});
  const [sessionLog, setSessionLog] = useState<FocusSessionLogEntry[]>([]);
  const [completedSessionPrompt, setCompletedSessionPrompt] =
    useState<CompletedSessionSummary | null>(null);

  const endTimestampRef = useRef<number | null>(null);
  const [timerReady, setTimerReady] = useState(false);
  const [focusRecordsReady, setFocusRecordsReady] = useState(false);
  const [timerStorageWarning, setTimerStorageWarning] = useState(false);
  const timerCheckpointWritable = useRef(false);
  const deadlineWritePending = useRef<number | null>(null);
  const [timerJournal, setTimerJournal] =
    useState<{ checkpoint: NativeCompletionCheckpoint; resumed: boolean } | null>(null);
  const journalInFlight = useRef(false);
  const loggedCompletions = useRef(new Set<string>());
  const retryDeadlineAfter = useRef(0);
  const [timerCheckpoint] = useState(() => createPomodoroCheckpointQueue(
    async (raw) => {
      if (Platform.OS === 'web') window.sessionStorage.setItem(WEB_TIMER_STORAGE_KEY, raw);
      else await AsyncStorage.setItem(NATIVE_POMODORO_KEY, raw);
    }
  ));
  const setFocusedTodoId = useCallback((id: string | null) => {
    if (timerReady && deadlineWritePending.current === null) setFocusedTodo(id);
  }, [timerReady]);

  const customDurationMinutes = customPhaseDurations[phase] ?? null;

  const latestRef = useRef({
    todos,
    phase,
    preset,
    customPhaseDurations,
    cycleCount,
    focusedTodoId,
    focusHistory,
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
      focusHistory,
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
    focusHistory,
    settings.language,
    settings.hapticsEnabled,
    settings.soundEnabled,
  ]);

  // Web keeps its existing tab-scoped checkpoint; native uses a device-local key.
  useEffect(() => {
    let active = true;
    const restore = async () => {
      const web = Platform.OS === 'web';
      try {
        const raw = web
          ? window.sessionStorage.getItem(WEB_TIMER_STORAGE_KEY)
          : await AsyncStorage.getItem(NATIVE_POMODORO_KEY);
        if (!active) return;
        const timer = restorePomodoroTimer(raw, POMODORO_PRESETS);
        // Distinguish first use from a failed or unreadable checkpoint. Don’t overwrite it.
        timerCheckpointWritable.current = raw === null || timer !== null;
        setTimerStorageWarning(!timerCheckpointWritable.current);
        const journal = timer ? readPendingPomodoro(raw) : null;
        if (journal) {
          deadlineWritePending.current = journal.pendingCompletion.completedAt;
          setTimerJournal({ checkpoint: journal, resumed: true });
        }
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
        if (active) {
          timerCheckpointWritable.current = false;
          setTimerStorageWarning(true);
        }
      } finally {
        if (active) setTimerReady(true);
      }
    };
    // Start after mount so the first web render still matches its exported markup.
    queueMicrotask(() => { if (active) void restore(); });
    return () => { active = false; };
  }, [setRemainingSeconds]);

  // While running, only the deadline is persistent; there is no write per tick.
  const pausedSeconds = isRunning ? null : remainingSeconds;

  useEffect(() => {
    if (Platform.OS === 'web' || !timerReady) return;
    const updateAlarm = () => {
      const deadline = endTimestampRef.current;
      if (!isRunning || deadline === null || deadline <= Date.now()) {
        syncNativePomodoroAlert(null);
        return;
      }
      const focus = phase === 'odak';
      syncNativePomodoroAlert({
        deadline, focus,
        sound: settings.soundEnabled,
        vibration: settings.hapticsEnabled,
        label: focus ? translateText(settings.language, 'Odaklanılıyor', 'Focusing')
          : translateText(settings.language, 'Mola', 'Break'),
        message: focus ? translateText(settings.language, 'Odak süresi bitti.', 'Focus time is up.')
          : translateText(settings.language, 'Mola bitti.', 'Break time is up.'),
      });
    };
    updateAlarm();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') updateAlarm();
    });
    return () => subscription.remove();
  }, [isRunning, phase, timerReady, settings.language, settings.soundEnabled, settings.hapticsEnabled]);
  useEffect(() => {
    if (!timerReady || deadlineWritePending.current !== null) return;
    const snapshot: PomodoroTimerSnapshot = {
      phase,
      presetId: preset.id,
      customDurations: customPhaseDurations,
      cycleCount,
      focusedTodoId,
      endTimestamp: isRunning ? endTimestampRef.current : null,
      pausedSeconds,
    };
    if (!timerCheckpointWritable.current) return;
    if (Platform.OS === 'web') {
      try {
        window.sessionStorage.setItem(WEB_TIMER_STORAGE_KEY, JSON.stringify(snapshot));
        setTimerStorageWarning(false);
      } catch { setTimerStorageWarning(true); }
      return;
    }
    let active = true;
    const persist = () => {
      if (deadlineWritePending.current !== null) return;
      void timerCheckpoint.checkpoint(snapshot).then(
        () => { if (active) setTimerStorageWarning(false); },
        () => { if (active) setTimerStorageWarning(true); }
      );
    };
    persist();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') persist();
    });
    return () => { active = false; listener.remove(); };
  }, [timerReady, phase, preset.id, customPhaseDurations, cycleCount, focusedTodoId, isRunning, pausedSeconds, timerCheckpoint]);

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

  const retryTodoLoad = useCallback((): Promise<boolean> => {
    if (todosReady.current) return Promise.resolve(true);
    if (todoRead.current) return todoRead.current;
    setTodosLoading(true);
    const attempt = loadTodos().then((loaded) => {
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

  useEffect(() => {
    void retryTodoLoad();
  }, [retryTodoLoad]);

  useEffect(() => {
    let active = true;
    Promise.all([loadPomodoroStats(), loadFocusHistory(), loadSessionLog()])
      .then(([loadedStats, loadedHistory, loadedSessionLog]) => {
        if (!active) return;
        setDailyStats(loadedStats);
        setTotalPomodoroStats({
          totalSessions: loadedStats.completedSessions,
          totalMinutes: loadedStats.totalFocusMinutes,
        });
        setFocusHistory(loadedHistory);
        setSessionLog(loadedSessionLog);
        loggedCompletions.current = new Set(loadedSessionLog.map(({ id }) => id));
        setFocusRecordsReady(true);
      });
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const openSettings = useCallback(() => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    setSettingsOpen(true);
  }, [settings.hapticsEnabled]);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const finishToast = useCallback(function advanceToast() {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = null;
    undoSnapshotRef.current = null;
    const pending = queuedPassiveToast.current;
    queuedPassiveToast.current = null;
    if (!pending) {
      setToast(null);
      return;
    }
    setToast({ id: Date.now(), message: pending });
    toastTimerRef.current = setTimeout(advanceToast, 3200);
  }, []);

  const showToast = useCallback((message: string, canUndo = false) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, canUndo });
    toastTimerRef.current = setTimeout(finishToast, 3200);
  }, [finishToast]);

  const showPassiveToast = useCallback((message: string) => {
    // A completed countdown must not replace a task’s actionable Undo.
    queuedPassiveToast.current = message;
    if (!toastTimerRef.current) finishToast();
  }, [finishToast]);

  const commitTodos = useCallback(async (
    updater: (prev: TodoItem[]) => TodoItem[],
    onSaved?: (previous: TodoItem[], next: TodoItem[]) => void,
    inlineFeedback = false
  ): Promise<boolean> => {
    if (!todosReady.current) {
      if (!inlineFeedback) showToast(translateText(settings.language, 'Önce görev listesi okunmalı.', 'Read the task list before making changes.'));
      return false;
    }
    try {
      const { previous, next } = await todoWriter.commit(updater);
      if (previous !== next) {
        setTodos(next);
        onSaved?.(previous, next);
      }
      return true;
    } catch {
      if (!inlineFeedback) showToast(translateText(settings.language, 'Görev kaydedilemedi. Tekrar dene.', 'Task could not be saved. Try again.'));
      return false;
    }
  }, [settings.language, showToast, todoWriter]);

  // Only report success after local storage confirms the write.
  const confirmTodoSaved = useCallback((message: string) => {
    void triggerSuccessHaptic(settings.hapticsEnabled);
    showToast(message);
  }, [settings.hapticsEnabled, showToast]);

  const addTodo = useCallback((payload: TaskPayload) => {
    const newTodo: TodoItem = {
      id: generateUuid(),
      title: payload.title,
      note: payload.note,
      category: payload.category,
      priority: payload.priority,
      subtasks: payload.subtasks,
      schedule: payload.schedule ?? 'today',
      completed: false,
      createdAt: Date.now(),
      pomodoroCount: 0,
    };
    return commitTodos((prev) => [newTodo, ...prev], () =>
      confirmTodoSaved(translateText(settings.language, 'Görev kaydedildi', 'Task saved')));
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
      if (inlineFeedback) return;
      if (next.find((item) => item.id === id)?.completed) {
        void playSoundEffect('complete', settings.soundEnabled);
        confirmTodoSaved(translateText(settings.language, 'Görev tamamlandı', 'Task completed'));
      } else {
        void triggerSelectHaptic(settings.hapticsEnabled);
      }
    }, inlineFeedback);
  }, [commitTodos, confirmTodoSaved, settings.hapticsEnabled, settings.language, settings.soundEnabled]);

  const toggleSubtask = useCallback((todoId: string, subtaskId: string) => {
    void commitTodos((prev) => {
      if (!prev.some((item) => item.id === todoId && item.subtasks?.some((subtask) => subtask.id === subtaskId))) return prev;
      return prev.map((item) => item.id !== todoId ? item : {
        ...item,
        subtasks: toggleSubtaskInList(item.subtasks ?? [], subtaskId),
      });
    }, () => {
      void triggerSelectHaptic(settings.hapticsEnabled);
    });
  }, [commitTodos, settings.hapticsEnabled]);

  const announceDeletion = useCallback((previous: TodoItem[], next: TodoItem[], message: string) => {
    const ids = new Set(next.map((item) => item.id));
    undoSnapshotRef.current = previous.map((item, index) => ({ item, index })).filter(({ item }) => !ids.has(item.id));
    void triggerImpactHaptic(settings.hapticsEnabled);
    showToast(message, true);
  }, [settings.hapticsEnabled, showToast]);

  const deleteTodo = useCallback((id: string) => {
    void commitTodos((prev) => prev.some((item) => item.id === id) ? prev.filter((item) => item.id !== id) : prev,
      (previous, next) => {
        setFocusedTodo((prevId) => prevId === id ? null : prevId);
        announceDeletion(previous, next, translateText(settings.language, 'Görev silindi', 'Task deleted'));
      });
  }, [announceDeletion, commitTodos, settings.language]);

  const clearCompleted = useCallback(() => {
    return commitTodos((prev) => prev.some((item) => item.completed) ? prev.filter((item) => !item.completed) : prev,
      (previous, next) => announceDeletion(previous, next,
        translateText(settings.language, 'Tamamlananlar temizlendi', 'Completed tasks cleared')));
  }, [announceDeletion, commitTodos, settings.language]);

  const undoLastDelete = useCallback(() => {
    const deleted = undoSnapshotRef.current;
    if (!deleted) return;
    void commitTodos((prev) => restoreMissingById(prev, deleted), () => {
      if (undoSnapshotRef.current === deleted) {
        finishToast();
      }
      void triggerSelectHaptic(settings.hapticsEnabled);
    }).then((saved) => {
      if (!saved && undoSnapshotRef.current === deleted) {
        showToast(translateText(settings.language, 'Geri alma kaydedilemedi.', 'Undo could not be saved.'), true);
      }
    });
  }, [commitTodos, finishToast, settings.hapticsEnabled, settings.language, showToast]);

  // --- Pomodoro Completion & Tick ---
  const applyPhaseCompletion = useCallback(
    (awardProgress: boolean, expectedDeadline?: number, recovered?: NativePomodoroRecords) => {
      // A foreground event and the timer tick can observe the same deadline.
      // Claim this active run before writing any of its completion records.
      if (awardProgress && (expectedDeadline === undefined || endTimestampRef.current !== expectedDeadline)) {
        return;
      }
      const {
        todos: curTodos,
        phase: curPhase,
        preset: curPreset,
        customPhaseDurations: curCustomDurations,
        cycleCount: curCycle,
        focusedTodoId: curFocusedId,
        focusHistory: curHistory,
        language: curLang,
        hapticsEnabled,
      } = latestRef.current;

      endTimestampRef.current = null;
      setIsRunning(false);

      const { nextPhase, nextCycleCount } = getNextPomodoroPhase(curPhase, curCycle);
      const nextPhaseSeconds = getPhaseDurationSeconds(
        nextPhase,
        curPreset,
        curCustomDurations[nextPhase] ?? null
      );

      const completionLogId = expectedDeadline !== undefined
        ? pomodoroCompletionId(expectedDeadline, Platform.OS === 'web' ? 'web' : 'native') : null;
      const alreadyLogged = completionLogId !== null && loggedCompletions.current.has(completionLogId);
      if (awardProgress && (!alreadyLogged || recovered)) {
        void triggerSuccessHaptic(hapticsEnabled);
        if (Platform.OS !== 'web' && expectedDeadline !== undefined && Date.now() - expectedDeadline < 2000) {
          void wasNativePomodoroAlertPresented(expectedDeadline).then((presented) => {
            if (!presented && Date.now() - expectedDeadline < 2000) {
              void playSoundEffect(curPhase === 'odak' ? 'pomodoroDone' : 'breakDone', latestRef.current.soundEnabled);
            }
          });
        }

        if (curPhase === 'odak') {
          if (completionLogId !== null) loggedCompletions.current.add(completionLogId);
          const completedFocusMinutes = curCustomDurations.odak ?? curPreset.focusMinutes;
          const todayKey = getLocalDateKey();
          const completedAt = expectedDeadline ?? Date.now();
          const completedDateKey = getLocalDateKey(new Date(completedAt));
          const linkedTodo = curFocusedId
            ? curTodos.find((t) => t.id === curFocusedId) ?? null
            : null;

          let nextHistory: FocusHistoryMap;
          if (recovered) {
            nextHistory = recovered.history;
            setDailyStats(recovered.daily);
            setFocusHistory(recovered.history);
            setSessionLog(recovered.log);
            setTotalPomodoroStats((prev) => ({
              totalSessions: prev.totalSessions + 1,
              totalMinutes: prev.totalMinutes + completedFocusMinutes,
            }));
          } else {
            setDailyStats((prev) => {
              const base =
                prev.dateKey === todayKey
                  ? prev
                  : { dateKey: todayKey, completedSessions: 0, totalFocusMinutes: 0 };
              const nextStats: PomodoroDailyStats = completedDateKey === todayKey
                ? {
                    dateKey: todayKey,
                    completedSessions: base.completedSessions + 1,
                    totalFocusMinutes: base.totalFocusMinutes + completedFocusMinutes,
                  }
                : base;
              if (nextStats !== prev) void savePomodoroStats(nextStats);
              return nextStats;
            });

            setTotalPomodoroStats((prev) => ({
              totalSessions: prev.totalSessions + 1,
              totalMinutes: prev.totalMinutes + completedFocusMinutes,
            }));

            nextHistory = recordFocusHistoryEntry(
              curHistory,
              completedDateKey,
              completedFocusMinutes,
              1
            );
            setFocusHistory(nextHistory);
            void saveFocusHistory(nextHistory);

            const logEntry: FocusSessionLogEntry = {
              id: completionLogId ?? generateUuid(),
              mode: 'pomodoro',
              minutes: completedFocusMinutes,
              todoTitle: linkedTodo?.title ?? null,
              completedAt,
            };
            setSessionLog((prev) => {
              const nextLog = appendSessionLogEntry(prev, logEntry);
              void saveSessionLog(nextLog);
              return nextLog;
            });

            if (curFocusedId) {
              void commitTodos((prev) =>
                prev.map((item) => {
                  if (item.id !== curFocusedId) return item;
                  return {
                    ...item,
                    pomodoroCount: (item.pomodoroCount ?? 0) + 1,
                  };
                })
              );
            }

          }

          const nextBreakPhase: 'kisa_mola' | 'uzun_mola' =
            nextPhase === 'uzun_mola' ? 'uzun_mola' : 'kisa_mola';

          setCompletedSessionPrompt({
            minutes: completedFocusMinutes,
            completedPhase: 'odak',
            nextPhase: nextBreakPhase,
            nextBreakMinutes: Math.max(1, Math.round(nextPhaseSeconds / 60)),
            todoId: curFocusedId,
            todoTitle: linkedTodo?.title ?? null,
            todoAlreadyCompleted: Boolean(linkedTodo?.completed),
            streakDays: computeStreakDays(nextHistory, todayKey),
          });
        }
      } else if (!awardProgress) {
        void triggerSelectHaptic(hapticsEnabled);
      }

      setPhase(nextPhase);
      setCycleCount(nextCycleCount);
      setRemainingSeconds(nextPhaseSeconds);

      // The focus summary is already the visible acknowledgement. Keep the
      // lighter toast only for a finished break.
      if (awardProgress && curPhase !== 'odak') {
        showToast(translateText(curLang, 'Mola bitti', 'Break finished'));
      }
    },
    [commitTodos, showToast, setRemainingSeconds]
  );

  const completeCurrentPhase = useCallback((awardProgress: boolean, deadline?: number) => {
    if (!timerReady || deadlineWritePending.current !== null) return;
    if (awardProgress && (!focusRecordsReady || todosLoading)) return;
    if (!awardProgress || !timerCheckpointWritable.current) {
      applyPhaseCompletion(awardProgress, deadline);
      return;
    }
    if (deadline === undefined || endTimestampRef.current !== deadline || Date.now() < retryDeadlineAfter.current) return;
    const { phase: currentPhase, cycleCount: cycle, preset: currentPreset, customPhaseDurations: durations, focusedTodoId: task } = latestRef.current;
    const advanced = advancePomodoroCheckpoint({
      phase: currentPhase,
      presetId: currentPreset.id,
      customDurations: durations,
      cycleCount: cycle,
      focusedTodoId: task,
      endTimestamp: deadline,
      pausedSeconds: null,
    }, currentPreset);
    const id = pomodoroCompletionId(deadline, Platform.OS === 'web' ? 'web' : 'native');
    const linked = task ? latestRef.current.todos.find((item) => item.id === task) : undefined;
    const completion: NativeCompletionCheckpoint | null = currentPhase === 'odak' && !loggedCompletions.current.has(id)
      ? {
          ...advanced,
          pendingCompletion: {
            id, completedAt: deadline, dateKey: getLocalDateKey(new Date(deadline)),
            minutes: durations.odak ?? currentPreset.focusMinutes,
            taskId: task, todoTitle: linked?.title ?? null,
          },
        }
      : null;

    deadlineWritePending.current = deadline;
    // Advance the timer AND record the pending focus receipt in one durable write.
    void timerCheckpoint.checkpoint(completion ?? advanced).then(() => {
      setTimerStorageWarning(false);
      retryDeadlineAfter.current = 0;
      if (completion) {
        setTimerJournal({ checkpoint: completion, resumed: false });
      } else {
        applyPhaseCompletion(true, deadline);
        deadlineWritePending.current = null;
      }
    }, () => {
      retryDeadlineAfter.current = Date.now() + 2000;
      setTimerStorageWarning(true);
      deadlineWritePending.current = null;
    });
  }, [applyPhaseCompletion, focusRecordsReady, timerCheckpoint, timerReady, todosLoading]);

  useEffect(() => {
    if (!timerJournal || !timerReady || !focusRecordsReady || todosLoading) return;
    const { checkpoint, resumed } = timerJournal;
    const { pendingCompletion: receipt, ...idleCheckpoint } = checkpoint;
    let active = true;

    const attempt = async () => {
      if (journalInFlight.current || !active) return;
      journalInFlight.current = true;
      try {
        const records = await persistNativePomodoroReceipt(receipt, getLocalDateKey(), AsyncStorage, async (candidate) => {
          if (!todosReady.current) throw new Error('Task storage has not loaded');
          const result = await todoWriter.commit((items) => markPomodoroTodo(items, candidate));
          if (active && result.previous !== result.next) setTodos(result.next);
        });
        // Unlink the journal only after all destination records are durable.
        await timerCheckpoint.checkpoint(idleCheckpoint);
        if (!active) return;

        if (resumed) {
          // The timer already restored its next phase. Don't play stale end sounds.
          setDailyStats(records.daily);
          setFocusHistory(records.history);
          setSessionLog(records.log);
          setTotalPomodoroStats({
            totalSessions: records.daily.completedSessions, totalMinutes: records.daily.totalFocusMinutes,
          });
          loggedCompletions.current.add(receipt.id);
        } else {
          applyPhaseCompletion(true, receipt.completedAt, records);
        }
        deadlineWritePending.current = null;
        setTimerStorageWarning(false);
        setTimerJournal(null);
      } catch {
        // Leave the durable receipt intact for a retry or for the next process.
        if (active) setTimerStorageWarning(true);
      } finally {
        journalInFlight.current = false;
      }
    };
    const retry = () => { void attempt(); };
    retry();
    const interval = setInterval(retry, 2000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') retry(); });
    return () => { active = false; clearInterval(interval); listener.remove(); };
  }, [applyPhaseCompletion, focusRecordsReady, timerCheckpoint, timerJournal, timerReady, todoWriter, todosLoading]);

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

    const syncTick = () => {
      const target = endTimestampRef.current;
      if (!target) return;
      const nextRemaining = computeRemainingSeconds(target);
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
        completeCurrentPhase(true, target);
      } else {
        displayClock.publish(nextRemaining);
      }
    };

    syncTick();
    const interval = setInterval(syncTick, 250);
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
      clearInterval(interval);
      subscription.remove();
      if (isBrowser) {
        document.removeEventListener('visibilitychange', handleWebResume);
        window.removeEventListener('pageshow', handleWebResume);
      }
    };
  }, [isRunning, timerReady, focusRecordsReady, todosLoading, completeCurrentPhase, displayClock]);

  const startOrPause = useCallback(() => {
    if (!timerReady || deadlineWritePending.current !== null) return;
    const deadline = endTimestampRef.current;
    // If the timeout elapsed before this press, count the work rather than
    // replacing the deadline with a paused 00:00.
    if (isRunning && deadline === null) return;
    const pausedRemaining = deadline === null ? null : computeRemainingSeconds(deadline);
    if (isRunning && deadline !== null && pausedRemaining === 0) {
      completeCurrentPhase(true, deadline);
      return;
    }

    void triggerSelectHaptic(settings.hapticsEnabled);

    if (isRunning && pausedRemaining !== null) {
      setRemainingSeconds(pausedRemaining);
      endTimestampRef.current = null;
      setIsRunning(false);
    } else {
      const safeRemaining =
        remainingSeconds > 0
          ? remainingSeconds
          : getPhaseDurationSeconds(phase, preset, customDurationMinutes);
      endTimestampRef.current = Date.now() + safeRemaining * 1000;
      setRemainingSeconds(safeRemaining);
      setIsRunning(true);
    }
  }, [
    completeCurrentPhase,
    isRunning,
    remainingSeconds,
    phase,
    preset,
    customDurationMinutes,
    settings.hapticsEnabled,
    timerReady,
    setRemainingSeconds,
  ]);

  const resetTimer = useCallback(() => {
    if (!timerReady || deadlineWritePending.current !== null) return;
    void triggerImpactHaptic(settings.hapticsEnabled);
    endTimestampRef.current = null;
    setIsRunning(false);
    setRemainingSeconds(getPhaseDurationSeconds(phase, preset, customDurationMinutes));
  }, [phase, preset, customDurationMinutes, settings.hapticsEnabled, timerReady, setRemainingSeconds]);

  const skipPhase = useCallback(() => {
    completeCurrentPhase(false);
  }, [completeCurrentPhase]);

  const selectPhase = useCallback(
    (nextPhase: PomodoroPhase) => {
      if (!timerReady || deadlineWritePending.current !== null) return;
      void triggerSelectHaptic(settings.hapticsEnabled);
      endTimestampRef.current = null;
      setIsRunning(false);
      setPhase(nextPhase);
      setRemainingSeconds(
        getPhaseDurationSeconds(nextPhase, preset, customPhaseDurations[nextPhase] ?? null)
      );
    },
    [preset, customPhaseDurations, settings.hapticsEnabled, timerReady, setRemainingSeconds]
  );

  const selectPreset = useCallback(
    (nextPreset: PomodoroPreset) => {
      if (!timerReady || deadlineWritePending.current !== null) return;
      void triggerSelectHaptic(settings.hapticsEnabled);
      endTimestampRef.current = null;
      setIsRunning(false);
      setCustomPhaseDurations({});
      setPreset(nextPreset);
      setRemainingSeconds(getPhaseDurationSeconds(phase, nextPreset));
    },
    [phase, settings.hapticsEnabled, timerReady, setRemainingSeconds]
  );

  const setCustomPhaseDuration = useCallback(
    (minutes: number) => {
      if (!timerReady || deadlineWritePending.current !== null) return;
      const validMinutes = clampCustomMinutes(minutes);
      if (validMinutes === null) return;
      void triggerSelectHaptic(settings.hapticsEnabled);
      endTimestampRef.current = null;
      setIsRunning(false);
      setCustomPhaseDurations((prev) => ({
        ...prev,
        [phase]: validMinutes,
      }));
      setRemainingSeconds(validMinutes * 60);
      showToast(
        translateText(
          settings.language,
          `Özel süre · ${validMinutes} dk`,
          `Custom duration · ${validMinutes} min`
        )
      );
    },
    [phase, settings.language, settings.hapticsEnabled, showToast, timerReady, setRemainingSeconds]
  );

  const logManualFocusMinutes = useCallback(
    (minutes: number) => {
      if (!focusRecordsReady || !Number.isFinite(minutes) || minutes <= 0) return false;
      if (deadlineWritePending.current !== null) {
        showPassiveToast(translateText(settings.language,
          'Önce biten Pomodoro kaydediliyor. Kronometreyi tekrar kaydetmeyi dene.',
          'The finished Pomodoro is being saved. Try saving the stopwatch again.'));
        return false;
      }
      const safeMinutes = Math.max(1, Math.round(minutes));
      const {
        focusedTodoId: curFocusedId,
        language: curLang,
        hapticsEnabled,
        soundEnabled,
      } = latestRef.current;

      void triggerSuccessHaptic(hapticsEnabled);
      void playSoundEffect('complete', soundEnabled);

      const todayKey = getLocalDateKey();
      setDailyStats((prev) => {
        const base =
          prev.dateKey === todayKey
            ? prev
            : { dateKey: todayKey, completedSessions: 0, totalFocusMinutes: 0 };
        const nextStats: PomodoroDailyStats = {
          ...base,
          dateKey: todayKey,
          completedSessions: base.completedSessions + 1,
          totalFocusMinutes: base.totalFocusMinutes + safeMinutes,
        };
        void savePomodoroStats(nextStats);
        return nextStats;
      });

      setTotalPomodoroStats((prev) => ({
        totalSessions: prev.totalSessions + 1,
        totalMinutes: prev.totalMinutes + safeMinutes,
      }));

      setFocusHistory((prev) => {
        const next = recordFocusHistoryEntry(prev, todayKey, safeMinutes, 1);
        void saveFocusHistory(next);
        return next;
      });

      const linkedTodo = curFocusedId
        ? latestRef.current.todos.find((t) => t.id === curFocusedId) ?? null
        : null;
      const logEntry: FocusSessionLogEntry = {
        id: generateUuid(),
        mode: 'stopwatch',
        minutes: safeMinutes,
        todoTitle: linkedTodo?.title ?? null,
        completedAt: Date.now(),
      };
      setSessionLog((prev) => {
        const nextLog = appendSessionLogEntry(prev, logEntry);
        void saveSessionLog(nextLog);
        return nextLog;
      });

      if (curFocusedId) {
        void commitTodos((prev) =>
          prev.map((item) => {
            if (item.id !== curFocusedId) return item;
            return {
              ...item,
              pomodoroCount: (item.pomodoroCount ?? 0) + 1,
            };
          })
        );
      }

      showToast(
        translateText(
          curLang,
          `Kronometre kaydedildi · ${safeMinutes} dk`,
          `Stopwatch logged · ${safeMinutes} min`
        )
      );
      return true;
    },
    [commitTodos, focusRecordsReady, settings.language, showPassiveToast, showToast]
  );

  const dismissCompletedSessionPrompt = useCallback(() => {
    setCompletedSessionPrompt(null);
  }, []);

  const startBreakFromPrompt = useCallback(() => {
    if (!timerReady || !completedSessionPrompt || endTimestampRef.current !== null || deadlineWritePending.current !== null) return;
    const {
      phase: curPhase,
      preset: curPreset,
      customPhaseDurations: curCustomDurations,
      hapticsEnabled,
    } = latestRef.current;
    // A stale card must never start an unrelated phase or replace a running timer.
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
    void triggerSelectHaptic(hapticsEnabled);
  }, [completedSessionPrompt, timerReady, setRemainingSeconds]);

  const exportBackupJson = useCallback(() => {
    if (!todosReady.current) throw new Error('Task storage is not available');
    return JSON.stringify(
      {
        app: 'Butino',
        version: '1.0',
        exportedAt: new Date().toISOString(),
        todos,
        dailyStats,
        focusHistory,
        sessionLog,
      },
      null,
      2
    );
  }, [todos, dailyStats, focusHistory, sessionLog]);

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
      stats,
      appDataSyncEnabled,
      syncStatus: 'local',
      syncNow,
      addTodo,
      updateTodo,
      toggleTodo,
      toggleSubtask,
      deleteTodo,
      clearCompleted,
      undoLastDelete,
      exportBackupJson,
      showToast,
      showPassiveToast,
      settingsOpen,
      openSettings,
      closeSettings,
      timerReady,
      timerStorageWarning,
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
      hasActiveTimerProgress,
      startOrPause,
      resetTimer,
      skipPhase,
      selectPhase,
      selectPreset,
      setCustomPhaseDuration,
      logManualFocusMinutes,
      setFocusedTodoId,
    }),
    [
      todos,
      todosLoading,
      todosReadFailed,
      retryTodoLoad,
      stats,
      addTodo,
      updateTodo,
      toggleTodo,
      toggleSubtask,
      deleteTodo,
      clearCompleted,
      undoLastDelete,
      exportBackupJson,
      showToast,
      showPassiveToast,
      settingsOpen,
      openSettings,
      closeSettings,
      timerReady,
      timerStorageWarning,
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
      hasActiveTimerProgress,
      startOrPause,
      resetTimer,
      skipPhase,
      selectPhase,
      selectPreset,
      setCustomPhaseDuration,
      logManualFocusMinutes,
      setFocusedTodoId,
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
