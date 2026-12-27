import { hasOwnFinish, isOpenAir } from '@/types/todo';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConsoleHeader } from '@/components/hud/ConsoleHeader';
import type { FlightNode } from '@/components/nav/FocusTaskFlight';
import { SlotFilterBar } from '@/components/hud/SlotFilterBar';
import { PlusPixelIcon } from '@/components/icons/RetroIcons';
import { TaskModal, type TaskPayload } from '@/components/todo/TaskModal';
import { COMPLETE_HOLD_MS, ListMotion } from '@/components/todo/ListMotion';
import { useCompletionHold } from '@/components/todo/useCompletionHold';
import { TodoItemCard } from '@/components/todo/TodoItemCard';
import { liftTitle } from '@/components/todo/titleLift';
import { BevelButton } from '@/components/ui/BevelBox';
import { EmptyStateCard } from '@/components/ui/EmptyStateCard';
import { useAppData } from '@/context/AppDataContext';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { SOFT_DOCK } from '@/theme/openAir/softFoot';
import { FONTS, RADIUS, SPACING } from '@/theme/tokens';
import type { CategoryId, SortOrder, StatusFilter, TodoItem } from '@/types/todo';
import { FLIGHT_CONTACT_MS } from '@/utils/arrivals';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { filterTodos, sortTodos } from '@/utils/todoHelpers';


/** Ekle tuşunun artısı: pencere açılırken çarpıya döner, pencere inerken geri gelir. */
function PlusTurn({ open, color }: { open: boolean; color: string }) {
  const { reducedMotion } = useMotionPreference();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withTiming(open && !reducedMotion ? 1 : 0, { duration: MOTION_DURATIONS.select, easing: MOTION_CURVES.glide }));
  }, [open, reducedMotion, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotateZ: `${45 * turn.get()}deg` }] }));
  return <Animated.View style={spin}><PlusPixelIcon size={22} color={color} /></Animated.View>;
}

export default function TodoTabScreen({ isActive = true, awayId, onFocusHandoff }: {
  /** Odak ekranına uçan görev. */
  awayId?: string;
  isActive?: boolean;
  onFocusHandoff?: (item: TodoItem, source: FlightNode | null, navigate: () => void) => void;
} = {}) {
  const router = useRouter();
  const { palette, settings } = useAppTheme();
  const isWeb = Platform.OS === 'web';
  const ultra = hasOwnFinish(settings.themeMode);
  const liquidWeb = isWeb && (settings.liquidGlass || ultra);
  const seeThrough = settings.liquidGlass || ultra;
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const {
    todos,
    todosLoading,
    todosReadFailed,
    retryTodoLoad,
    startOverTodoList,
    stats,
    addTodo,
    updateTodo,
    toggleTodo,
    toggleSubtask,
    deleteTodo,
    openSettings,
    switchFocusTask,
    focusedTodoId,
    showToast,
  } = useAppData();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedSchedule, setSelectedSchedule] = useState<'hepsi' | 'today'>('hepsi');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'hepsi'>('hepsi');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('tumu');
  const [sortOrder, setSortOrder] = useState<SortOrder>('oncelik');
  const [refreshing, setRefreshing] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  const material = useMaterial();
  const scrollY = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = Math.max(0, event.contentOffset.y);
    },
  });

  const visibleTodos = useMemo(() => {
    const filtered = filterTodos(todos, {
      status: selectedStatus,
      category: selectedCategory,
      schedule: selectedSchedule,
      query,
    });
    return sortTodos(filtered, sortOrder);
  }, [todos, selectedStatus, selectedCategory, selectedSchedule, query, sortOrder]);

  // Web'de bu bekleyişi ListMotion yapar; yerelde satırlar yeni sıraya damga görüldükten sonra geçer.
  const shownTodos = useCompletionHold(visibleTodos, COMPLETE_HOLD_MS, !isWeb && isActive && !reducedMotion);

  const unseen = useRef(false);
  const handleUnseen = useCallback(() => { unseen.current = true; }, []);
  // Yeni görev kutusundan satırına iner. Süzgeç onu gizliyorsa ya da satır ekranın dışındaysa bildirim çıkar.
  const handleAdd = useCallback(async (payload: TaskPayload, fromY: number | null) => {
    const draft: TodoItem = { ...payload, id: 'yeni', completed: false, createdAt: 0, schedule: payload.schedule ?? 'today' };
    const listed = filterTodos([draft], { status: selectedStatus, category: selectedCategory, schedule: selectedSchedule, query }).length > 0;
    const flies = listed && fromY !== null && isActive && !reducedMotion && (isWeb || todos.length < 7);
    unseen.current = false;
    const saved = await addTodo(payload, flies ? { from: 'sheet', y: fromY } : undefined);
    if (!saved) return false;
    // Uçmadan gelen görevin titreşimini kayıt bildirimi verir.
    if (!flies) feel('land', { ...settings, hapticsEnabled: false });
    else setTimeout(() => {
      feel('land', settings);
      if (unseen.current) showToast(t('Görev kaydedildi', 'Task saved'));
    }, FLIGHT_CONTACT_MS);
    return true;
  }, [addTodo, isActive, isWeb, query, reducedMotion, selectedCategory, selectedSchedule, selectedStatus, settings, showToast, t, todos.length]);

  useEffect(() => {
    if (visibleTodos.length === 0) {
      scrollY.value = withTiming(0, { duration: MOTION_DURATIONS.fast });
    }
  }, [visibleTodos.length, scrollY]);

  const statusCounts = useMemo(() => {
    const byCategoryAndQuery = filterTodos(todos, {
      status: 'tumu',
      category: selectedCategory,
      schedule: selectedSchedule,
      query,
    });
    const aktif = byCategoryAndQuery.filter((t) => !t.completed).length;
    const tamamlanan = byCategoryAndQuery.length - aktif;
    return {
      tumu: byCategoryAndQuery.length,
      aktif,
      tamamlanan,
    };
  }, [todos, selectedCategory, selectedSchedule, query]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    selectedSchedule !== 'hepsi' ||
    selectedCategory !== 'hepsi' ||
    selectedStatus !== 'tumu';

  const handleFocusOnTodo = useCallback(
    (item: TodoItem, source: FlightNode | null) => {
      void triggerSelectHaptic(settings.hapticsEnabled);
      const navigate = () => {
        switchFocusTask(item.id);
        router.navigate('/pomodoro');
      };
      if (onFocusHandoff) onFocusHandoff(item, source, navigate);
      else navigate();
    },
    [onFocusHandoff, settings.hapticsEnabled, switchFocusTask, router]
  );

  const handleEditTodo = useCallback((todo: TodoItem) => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (!reducedMotion && !todo.completed) liftTitle(todo.id, todo.title);
    setEditingTodo(todo);
    setTaskModalOpen(true);
  }, [reducedMotion, settings.hapticsEnabled]);

  const renderTodo = useCallback(({ item }: { item: TodoItem }) => (
    <TodoItemCard
      item={item}
      motionActive={isActive}
      isFocusLinked={item.id === focusedTodoId}
      away={item.id === awayId}
      onToggle={toggleTodo}
      onToggleSubtask={toggleSubtask}
      onFocus={handleFocusOnTodo}
      onEdit={handleEditTodo}
      onDelete={deleteTodo}
    />
  ), [awayId, deleteTodo, focusedTodoId, handleEditTodo, handleFocusOnTodo, isActive, toggleSubtask, toggleTodo]);

  // Yan yatırılmış telefonda başlık ve süzgeçler sola geçer, liste ekranın bütün yüksekliğini alır.
  const window = useWindowDimensions();
  const side = window.width >= 640 && window.height < 480;
  const Rail = side ? ScrollView : View;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    void triggerSelectHaptic(settings.hapticsEnabled);
    showToast(t('Görevler bu cihazda', 'Tasks are on this device'));
    setRefreshing(false);
  }, [settings.hapticsEnabled, showToast, t]);


  return (
    <View style={[styles.safeArea, !seeThrough && { backgroundColor: palette.bg }]}>
      <SafeAreaView style={styles.safeArea} edges={side ? ['top', 'left', 'right'] : ['top']}>
        <View style={[styles.container, side && styles.containerSide]}>
          <Rail style={side && styles.rail} {...(side ? { showsVerticalScrollIndicator: false, keyboardShouldPersistTaps: 'handled' as const } : {})}>
          <ConsoleHeader
            isActive={isActive}
            narrow={side}
            stats={stats}
            searchOpen={searchOpen}
            scrollY={isWeb ? undefined : scrollY}
            onToggleSearch={() => {
              void triggerSelectHaptic(settings.hapticsEnabled);
              setSearchOpen((prev) => {
                if (prev) setQuery('');
                return !prev;
              });
            }}
            onOpenSettings={openSettings}
          />

          {!todosReadFailed ? <SlotFilterBar
            narrow={side}
            searchOpen={searchOpen}
            query={query}
            onChangeQuery={setQuery}
            selectedSchedule={selectedSchedule}
            onToggleTodaySchedule={() =>
              setSelectedSchedule((prev) => (prev === 'today' ? 'hepsi' : 'today'))
            }
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            selectedStatus={selectedStatus}
            onSelectStatus={setSelectedStatus}
            sortOrder={sortOrder}
            onToggleSortOrder={() =>
              setSortOrder((prev) => (prev === 'oncelik' ? 'tarih' : 'oncelik'))
            }
            counts={statusCounts}
          /> : null}
          </Rail>

          <View style={styles.main}>
          {todosLoading ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="small" color={palette.brand.primary} />
            </View>
          ) : todosReadFailed ? (
            <View style={styles.storageState}>
              <View style={[styles.storageBox, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
                <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
                  style={[styles.storageTitle, { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>
                  {t('Görevler okunamadı', 'Tasks could not be read')}
                </Text>
                <Text style={[styles.storageBody, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                  {t('Mevcut kayıtların değiştirilmedi. Liste açılana kadar yeni kayıt yapılmayacak. Tekrar denemek işe yaramazsa boş bir listeyle başlayabilirsin; eski kayıt cihazda ayrıca saklanır.',
                    'Your existing records were not changed. No new tasks will be saved until the list can be read. If trying again does not help, you can start with an empty list; the old record is kept on this device.')}
                </Text>
                <BevelButton accessibilityRole="button" accessibilityLabel={t('Tekrar dene', 'Try again')}
                  onPress={() => { void retryTodoLoad(); }} backgroundColor={palette.brand.primary}
                  pressedBackgroundColor={palette.brand.primaryPressed} contentStyle={styles.storageRetry}>
                  <Text style={{ color: palette.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700' }}>{t('Tekrar dene', 'Try again')}</Text>
                </BevelButton>
                <BevelButton accessibilityRole="button" accessibilityLabel={t('Boş listeyle başla', 'Start with an empty list')}
                  onPress={() => { void startOverTodoList(); }} backgroundColor={palette.surfaceSecondary}
                  pressedBackgroundColor={palette.surfaceInteractive} contentStyle={styles.storageRetry}>
                  <Text style={{ color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }}>{t('Boş listeyle başla', 'Start with an empty list')}</Text>
                </BevelButton>
              </View>
            </View>
          ) : (
            <ListMotion items={visibleTodos} enabled={isActive && !reducedMotion} onUnseen={handleUnseen}>
            <Animated.FlatList
              testID="todo-list"
              style={isOpenAir(settings.themeMode) && liquidWeb ? SOFT_DOCK : undefined}
              data={shownTodos}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              onScroll={isWeb ? undefined : scrollHandler}
              scrollEventThrottle={isWeb ? undefined : 16}
              {...(isWeb ? { windowSize: 7, maxToRenderPerBatch: 8, updateCellsBatchingPeriod: 24 } : {})}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    void handleRefresh();
                  }}
                  tintColor={palette.brand.primary}
                  colors={[palette.brand.primary]}
                  progressBackgroundColor={palette.surface}
                />
              }
              contentContainerStyle={[styles.listContent, liquidWeb && { paddingBottom: 92 + LIQUID_DOCK_CLEARANCE }, side && styles.listSide]}
              renderItem={renderTodo}
              ListEmptyComponent={
                todos.length === 0 ? (
                  <EmptyStateCard
                    variant="empty"
                    isActive={isActive}
                    actionLabel={t('İlk görevi ekle', 'Add first task')}
                    onAction={() => {
                      void triggerSelectHaptic(settings.hapticsEnabled);
                      setEditingTodo(null);
                      setTaskModalOpen(true);
                    }}
                  />
                ) : hasActiveFilters ? (
                  <EmptyStateCard
                    variant="search_empty"
                    isActive={isActive}
                    actionLabel={t('Filtreleri temizle', 'Clear filters')}
                    onAction={() => {
                      void triggerSelectHaptic(settings.hapticsEnabled);
                      setQuery('');
                      setSelectedSchedule('hepsi');
                      setSelectedCategory('hepsi');
                      setSelectedStatus('tumu');
                      setSearchOpen(false);
                    }}
                  />
                ) : (
                  <EmptyStateCard
                    variant="all_done"
                    isActive={isActive}
                    actionLabel={t('Yeni görev ekle', 'Add new task')}
                    onAction={() => {
                      void triggerSelectHaptic(settings.hapticsEnabled);
                      setEditingTodo(null);
                      setTaskModalOpen(true);
                    }}
                  />
                )
              }
            />
            </ListMotion>
          )}
          </View>

          {/* Başparmak bölgesi tekil Cobalt marka aksiyon tuşu */}
          {!todosLoading && !todosReadFailed && todos.length > 0 ? <View pointerEvents="box-none" style={[styles.fabWrapper, liquidWeb && { bottom: 16 + LIQUID_DOCK_CLEARANCE }]}>
            <BevelButton
              tourAnchor="task-add"
              accessibilityLabel={t('Yeni görev ekle', 'Add new task')}
              testID={ultra ? 'ultra-add-task' : settings.liquidGlass ? 'crystal-fab' : undefined}
              onPress={() => {
                void triggerSelectHaptic(settings.hapticsEnabled);
                setEditingTodo(null);
                setTaskModalOpen(true);
              }}
              backgroundColor={palette.brand.primary}
              pressedBackgroundColor={palette.brand.primaryPressed}
              style={material.float}
              contentStyle={styles.fabContent}
            >
              <PlusTurn open={taskModalOpen && !editingTodo} color={palette.brand.onPrimary} />
            </BevelButton>
          </View> : null}

          <TaskModal
            visible={taskModalOpen}
            editingTodo={editingTodo}
            titleOf={(id) => todos.find((item) => item.id === id)?.title}
            onClose={() => {
              setTaskModalOpen(false);
              setEditingTodo(null);
            }}
            onSave={(payload, fromY) => editingTodo ? updateTodo(editingTodo.id, payload) : handleAdd(payload, fromY)}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    overflow: 'hidden',
  },
  containerSide: { flexDirection: 'row', maxWidth: 980, columnGap: SPACING.lg },
  rail: { flexGrow: 0, flexShrink: 0, width: '39%', maxWidth: 340 },
  main: { flex: 1, minWidth: 0 },
  // Ekle düğmesi satırların sağında kendi boşluğunda durur.
  listSide: { paddingRight: 56 + SPACING.md },
  listContent: {
    paddingTop: 2,
    paddingBottom: 92,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storageState: { flex: 1, justifyContent: 'center', paddingBottom: 16 },
  storageBox: { borderWidth: 1, borderRadius: RADIUS.lg, padding: 18, gap: 9 },
  storageTitle: { fontSize: 18, lineHeight: 23 },
  storageBody: { fontSize: 14, lineHeight: 21 },
  storageRetry: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  fabWrapper: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: 16,
    zIndex: 50,
  },
  fabContent: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
