import { ultraSurface } from '@/theme/ultraMaterial';
import React, { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  ClosePixelIcon,
  EditPixelIcon,
  PlusPixelIcon,
} from '@/components/icons/RetroIcons';
import { BevelButton } from '@/components/ui/BevelBox';
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { releaseTitle, returnTitle, seatTitle } from '@/components/todo/titleLift';
import { InteractiveBottomSheet } from '@/components/ui/InteractiveBottomSheet';
import { SelectChip } from '@/components/ui/SelectChip';
import { StampCheck } from '@/components/ui/StampCheck';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { getCategoryLabel, getPriorityLabel, getScheduleLabel } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, insetRadius, MIN_TOUCH_TARGET, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import {
  CATEGORY_LIST,
  PRIORITY_LIST,
  SCHEDULE_LIST,
  type CategoryId,
  type PriorityLevel,
  type TodoItem,
  type TodoSchedule,
  type TodoSubtask,
} from '@/types/todo';
import { type FlightNode, readFlightRect } from '@/components/nav/FocusTaskFlight';
import { attempt } from '@/utils/attempt';
import { triggerSelectHaptic } from '@/utils/haptics';

export interface TaskPayload {
  title: string;
  note?: string;
  category: CategoryId;
  priority: PriorityLevel;
  schedule?: TodoSchedule;
  subtasks?: TodoSubtask[];
}

interface TaskModalProps {
  visible: boolean;
  editingTodo: TodoItem | null;
  /** Görevin listedeki güncel başlığı; pencere kapanırken yazı o satıra döner. */
  titleOf: (id: string) => string | undefined;
  onClose: () => void;
  /** `fromY`, başlık kutusunun ekrandaki yüksekliği: yeni görevin satırı oradan yola çıkar. */
  onSave: (payload: TaskPayload, fromY: number | null) => Promise<boolean>;
}

const newSubtaskId = (count: number) => `sub-${Date.now()}-${count + 1}`;

function TaskForm({
  titleFieldRef,
  visible,
  editingTodo,
  onClose,
  onSave,
}: {
  /** Başlık kutusu: düzenlenen görevin başlığı buraya oturur ve buradan döner. */
  titleFieldRef: RefObject<ComponentRef<typeof TextInput> | null>;
  visible: boolean;
  editingTodo: TodoItem | null;
  onClose: () => void;
  /** `fromY`, başlık kutusunun ekrandaki yüksekliği: yeni görevin satırı oradan yola çıkar. */
  onSave: (payload: TaskPayload, fromY: number | null) => Promise<boolean>;
}) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const { lang, t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const { width, fontScale } = useWindowDimensions();
  const availableTextWidth = (Math.min(460, width) - SPACING.lg * 2) / Math.max(1, fontScale);
  const stackOptions = availableTextWidth < 240;
  const titleInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const autofocusHandled = useRef(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  // Yeni satır açılırken liste uzar; alan alttaki düğmelerin arkasına kaymasın.
  const followEnd = useRef(false);
  const detailsRef = useRef<ComponentRef<typeof View>>(null);
  const [title, setTitle] = useState(editingTodo?.title ?? '');
  const [note, setNote] = useState(editingTodo?.note ?? '');
  const [category, setCategory] = useState<CategoryId>(editingTodo?.category ?? 'genel');
  const [priority, setPriority] = useState<PriorityLevel>(editingTodo?.priority ?? 'orta');
  const [schedule, setSchedule] = useState<TodoSchedule>(editingTodo?.schedule ?? 'today');
  const [subtasks, setSubtasks] = useState<TodoSubtask[]>(editingTodo?.subtasks ?? []);
  // Silinen satır kapanırken ekranda kalır; sayıma ve kayda girmez.
  const [leavingSubtasks, setLeavingSubtasks] = useState<string[]>([]);
  const keptSubtasks = subtasks.filter((sub) => !leavingSubtasks.includes(sub.id));
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [error, setError] = useState<'title' | 'storage' | null>(null);
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = visible;
    return () => { active.current = false; };
  }, [visible]);
  useLayoutEffect(() => {
    titleFieldRef.current = titleInputRef.current;
    seatTitle(titleInputRef.current);
    return () => { titleFieldRef.current = null; };
  }, [titleFieldRef]);
  const [detailsOpen, setDetailsOpen] = useState(Boolean(editingTodo));
  const [focusedField, setFocusedField] = useState<'title' | 'note' | 'subtask' | null>(null);

  const keepCurrentFocus = () => { autofocusHandled.current = true; };

  useEffect(() => {
    if (!visible || autofocusHandled.current) return;
    const web = Platform.OS === 'web' && typeof document !== 'undefined';
    // The web Modal's focus trap may initially focus its Close button. A
    // subsequent key or pointer event means the user is choosing their own target.
    const cancelAutofocus = () => { autofocusHandled.current = true; };
    const keepFocusedControl = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('[data-testid="task-form-scroll"]')) {
        cancelAutofocus();
      }
    };
    if (web) {
      document.addEventListener('keydown', cancelAutofocus, true);
      document.addEventListener('pointerdown', cancelAutofocus, true);
      document.addEventListener('focusin', keepFocusedControl, true);
    }

    const timer = setTimeout(() => {
      if (autofocusHandled.current) return;
      const node = titleInputRef.current as
        | (ComponentRef<typeof TextInput> & {
            focus?: (options?: { preventScroll?: boolean }) => void;
          })
        | null;
      if (!node) return;
      autofocusHandled.current = true;
      if (web) {
        node.focus?.({ preventScroll: true });
      } else {
        node.focus();
      }
    }, reducedMotion ? 60 : 280);

    return () => {
      clearTimeout(timer);
      if (web) {
        document.removeEventListener('keydown', cancelAutofocus, true);
        document.removeEventListener('pointerdown', cancelAutofocus, true);
        document.removeEventListener('focusin', keepFocusedControl, true);
      }
    };
  }, [reducedMotion, visible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || !detailsOpen) return;
    const details = detailsRef.current as unknown as HTMLElement | null;
    if (!details) return;
    // Pressable's radio role supports Enter on web, but not the radio-specific
    // Space and arrow keys. Keep these keys in their own option group.
    const handleRadioKey = (event: KeyboardEvent) => {
      if (!(event.target instanceof HTMLElement)) return;
      const checkbox = event.target.closest<HTMLElement>('[role="checkbox"]');
      if (event.key === ' ' && checkbox && checkbox.getAttribute('aria-disabled') !== 'true') {
        event.preventDefault();
        event.stopPropagation();
        checkbox.click();
        return;
      }
      const radio = event.target.closest<HTMLElement>('[role="radio"]');
      const group = radio?.closest('[role="radiogroup"]');
      if (!radio || !group || !details.contains(group)) return;
      const options = [...group.querySelectorAll<HTMLElement>('[role="radio"]:not([aria-disabled="true"])')];
      const current = options.indexOf(radio);
      if (!options.length || current < 0) return;
      const key = event.key;
      const step = key === 'ArrowDown' || key === 'ArrowRight' ? 1
        : key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 0;
      if (!step && key !== ' ' && key !== 'Home' && key !== 'End') return;
      event.preventDefault();
      event.stopPropagation();
      const index = key === 'Home' ? 0 : key === 'End' ? options.length - 1
        : (current + step + options.length) % options.length;
      const target = options[index];
      target.focus();
      target.click();
    };
    details.addEventListener('keydown', handleRadioKey, true);
    return () => details.removeEventListener('keydown', handleRadioKey, true);
  }, [detailsOpen, visible]);

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    void triggerSelectHaptic(settings.hapticsEnabled);
    followEnd.current = true;
    setSubtasks((prev) => [
      ...prev,
      {
        id: newSubtaskId(prev.length),
        title: trimmed,
        done: false,
      },
    ]);
    setNewSubtaskTitle('');
  };

  const handleToggleDraftSubtask = (subId: string) => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    setSubtasks((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, done: !s.done } : s))
    );
  };

  const handleRemoveSubtask = (subId: string) => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    if (reducedMotion) setSubtasks((prev) => prev.filter((s) => s.id !== subId));
    else setLeavingSubtasks((prev) => [...prev, subId]);
  };

  const handleSubmit = async () => {
    if (writing.current) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError('title');
      titleInputRef.current?.focus();
      return;
    }

    const pendingSub = newSubtaskTitle.trim();
    const finalSubtasks = pendingSub
      ? [
          ...keptSubtasks,
          {
            id: newSubtaskId(subtasks.length),
            title: pendingSub,
            done: false,
          },
        ]
      : keptSubtasks;

    writing.current = true;
    setSaving(true);
    setError(null);
    let saved = false;
    let fromY: number | null = null;
    readFlightRect(titleInputRef.current as unknown as FlightNode | null, (rect) => { fromY = rect?.y ?? null; });
    await attempt(async () => {
      saved = await onSave({
        title: trimmed,
        note: note.trim() ? note.trim() : undefined,
        category,
        priority,
        schedule,
        subtasks: finalSubtasks.length > 0 ? finalSubtasks : undefined,
      }, fromY);
    }, () => {
      writing.current = false;
      if (!active.current) return;
      setSaving(false);
      if (saved) onClose();
      else setError('storage');
    }, () => { saved = false; });
  };

  const titleBorderColor = error === 'title'
    ? palette.danger
    : focusedField === 'title'
    ? palette.brand.primary
    : palette.borderSubtle;

  const noteBorderColor =
    focusedField === 'note' ? palette.brand.primary : palette.borderSubtle;

  const subtaskBorderColor =
    focusedField === 'subtask' ? palette.brand.primary : palette.borderSubtle;

  const completedSubtaskCount = keptSubtasks.filter((s) => s.done).length;

  const detailsSummary = [
    getCategoryLabel(category, lang),
    t(`${getPriorityLabel(priority, lang)} öncelik`, `${getPriorityLabel(priority, lang)} priority`),
    getScheduleLabel(schedule, lang),
    keptSubtasks.length > 0
      ? t(`${keptSubtasks.length} alt adım`, `${keptSubtasks.length} subtask${keptSubtasks.length === 1 ? '' : 's'}`)
      : null,
  ].filter(Boolean).join(' · ');

  return (
    <View style={styles.form}>
    <ScrollView
      testID="task-form-scroll"
      bounces={false}
      keyboardShouldPersistTaps="handled"
      ref={scroller}
      onTouchStart={() => { followEnd.current = false; keepCurrentFocus(); }}
      onContentSizeChange={() => { if (followEnd.current) scroller.current?.scrollToEnd({ animated: false }); }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.formBody}
    >
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>
          {t('Görev başlığı', 'Task title')}
        </Text>
        <View
          style={[
            styles.inputShell,
            material.well,
            {
              backgroundColor: palette.bgSecondary,
              borderColor: titleBorderColor,
            },
          ]}
        >
          <TextInput {...ultraSurface(palette.mode, 'recessed')}
            ref={titleInputRef}
            value={title}
            editable={!saving}
            onChangeText={(text) => {
              setTitle(text);
              if (error) setError(null);
            }}
            onFocus={() => { keepCurrentFocus(); setFocusedField('title'); }}
            onBlur={() => setFocusedField((prev) => (prev === 'title' ? null : prev))}
            placeholder={t('Ne yapılacak?', 'What needs to be done?')}
            placeholderTextColor={palette.inkSubtle}
            maxLength={120}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            accessibilityLabel={t('Görev başlığı', 'Task title')}
            accessibilityHint={error === 'title' ? t('Göreve bir başlık yaz.', 'Give the task a title.') : undefined}
            aria-invalid={error === 'title'}
            style={[
              styles.input,
              Platform.OS === 'web' && styles.webInput,
              { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
            ]}
          />
        </View>
        {error === 'title' ? (
          <Text accessibilityRole="alert" style={[styles.errorText, { color: palette.text.danger, fontFamily: FONTS.uiMedium }]}>
            {t('Göreve bir başlık yaz.', 'Give the task a title.')}
          </Text>
        ) : null}
      </View>

      <View
        style={[
          styles.inputShell,
          material.well,
          {
            backgroundColor: palette.bgSecondary,
            borderColor: noteBorderColor,
          },
        ]}
      >
        <TextInput {...ultraSurface(palette.mode, 'recessed')}
          value={note}
          editable={!saving}
          onChangeText={setNote}
          onFocus={() => { keepCurrentFocus(); setFocusedField('note'); }}
          onBlur={() => setFocusedField((prev) => (prev === 'note' ? null : prev))}
          placeholder={t('Not (isteğe bağlı)', 'Note (optional)')}
          placeholderTextColor={palette.inkSubtle}
          multiline
          numberOfLines={2}
          maxLength={240}
          accessibilityLabel={t('Görev notu', 'Task note')}
          style={[
            styles.input,
            styles.noteInput,
            Platform.OS === 'web' && styles.webInput,
            { color: palette.ink, fontFamily: FONTS.ui },
          ]}
        />
      </View>

      <View>
      <TactilePressable
        accessibilityRole="button"
        accessibilityState={{ expanded: detailsOpen, disabled: saving }}
        disabled={saving}
        aria-expanded={detailsOpen}
        accessibilityLabel={t('Görev ayrıntıları', 'Task details')}
        onPress={() => {
          void triggerSelectHaptic(settings.hapticsEnabled);
          setDetailsOpen((value) => !value);
        }}
        sink={0.012}
        backgroundColor={palette.surface}
        pressedBackgroundColor={palette.surfaceInteractive}
        style={[styles.detailsToggle, { borderColor: palette.borderSubtle }]}
      >
        <View style={styles.detailsCopy}>
          <Text style={[styles.detailsTitle, { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
            {t('Görev ayrıntıları', 'Task details')}
          </Text>
          <Text numberOfLines={1} style={[styles.detailsHint, { color: palette.inkMuted }]}>
            {detailsSummary}
          </Text>
        </View>
        <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[styles.detailsGlyph, { backgroundColor: palette.bgSecondary }]}>
          <DisclosureGlyph open={detailsOpen} color={palette.brand.primary} />
        </View>
      </TactilePressable>

      <Collapsible open={detailsOpen}>
      <View ref={detailsRef} pointerEvents={saving ? 'none' : 'auto'} style={styles.detailsBody}>
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
          {t('Kategori', 'Category')}
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('Kategori', 'Category')} style={[styles.optionGrid, stackOptions && styles.optionColumn]}>
          {CATEGORY_LIST.map((cat) => {
            const selected = category === cat.id;
            const accent = palette[cat.colorKey];
            const softBg = palette[`${cat.colorKey}Soft` as keyof typeof palette] as string;
            const catLabel = getCategoryLabel(cat.id, lang);
            return (
              <SelectChip
                key={cat.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled: saving }}
                aria-checked={selected}
                disabled={saving}
                accessibilityLabel={t(`Kategori: ${catLabel}`, `Category: ${catLabel}`)}
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  setCategory(cat.id);
                }}
                label={catLabel}
                selected={selected}
                accent={palette.text[cat.colorKey]}
                accentSoft={softBg}
                accentBorder={accent}
                restBackground={palette.surfaceSecondary}
                dotColor={accent}
                style={stackOptions && styles.optionStacked}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
          {t('Öncelik', 'Priority')}
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('Öncelik', 'Priority')} style={[styles.priorityRow, stackOptions && styles.optionColumn]}>
          {PRIORITY_LIST.map((prio) => {
            const selected = priority === prio.id;
            const accent = palette[prio.colorKey];
            const prioLabel = getPriorityLabel(prio.id, lang);
            return (
              <SelectChip
                key={prio.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled: saving }}
                aria-checked={selected}
                disabled={saving}
                accessibilityLabel={t(`Öncelik: ${prioLabel}`, `Priority: ${prioLabel}`)}
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  setPriority(prio.id);
                }}
                label={prioLabel}
                selected={selected}
                accent={palette.ink}
                accentSoft={palette.surfaceInteractive}
                accentBorder={accent}
                restBackground={palette.surfaceSecondary}
                dotColor={accent}
                style={[styles.equalChip, stackOptions && styles.optionStacked]}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
          {t('Ne zaman', 'When')}
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('Ne zaman', 'When')} style={[styles.priorityRow, stackOptions && styles.optionColumn]}>
          {SCHEDULE_LIST.map((item) => {
            const selected = schedule === item.id;
            const schedLabel = getScheduleLabel(item.id, lang);
            return (
              <SelectChip
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled: saving }}
                aria-checked={selected}
                disabled={saving}
                accessibilityLabel={t(`Ne zaman: ${schedLabel}`, `When: ${schedLabel}`)}
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  setSchedule(item.id);
                }}
                label={schedLabel}
                selected={selected}
                restBackground={palette.surfaceSecondary}
                style={[styles.equalChip, stackOptions && styles.optionStacked]}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <View style={styles.subtaskHeaderRow}>
          <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
            {t('Alt adımlar', 'Subtasks')}
          </Text>
          {keptSubtasks.length > 0 ? (
            <Text
              style={[
                styles.subtaskCountLabel,
                NUMERIC_TEXT_STYLE,
                { color: palette.inkSubtle, fontFamily: FONTS.numeric },
              ]}
            >
              {`${completedSubtaskCount}/${keptSubtasks.length}`}
            </Text>
          ) : null}
        </View>

        {subtasks.length > 0 ? (
          <View
            style={[
              styles.subtaskListBox,
              material.well,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            {subtasks.map((sub, idx) => (
              <Collapsible
                key={sub.id}
                open={!leavingSubtasks.includes(sub.id)}
                appear={!editingTodo?.subtasks?.some((saved) => saved.id === sub.id)}
                onClosed={() => {
                  setSubtasks((prev) => prev.filter((s) => s.id !== sub.id));
                  setLeavingSubtasks((prev) => prev.filter((id) => id !== sub.id));
                }}
              >
              <View
                style={[
                  styles.subtaskRow,
                  idx > 0
                    ? { borderTopWidth: 1, borderTopColor: palette.divider }
                    : undefined,
                ]}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: sub.done, disabled: saving }}
                  aria-checked={sub.done}
                  disabled={saving}
                  accessibilityLabel={sub.title}
                  onPress={() => handleToggleDraftSubtask(sub.id)}
                  style={styles.subtaskCheckHit}
                >
                  <StampCheck checked={sub.done} size={20} restBackground={palette.surface} />
                  <Text
                    style={[
                      styles.subtaskRowTitle,
                      {
                        color: sub.done ? palette.inkMuted : palette.ink,
                        fontFamily: FONTS.uiMedium,
                        textDecorationLine: sub.done ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {sub.title}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`Alt adımı sil: ${sub.title}`, `Remove subtask: ${sub.title}`)}
                  disabled={saving}
                  onPress={() => handleRemoveSubtask(sub.id)}
                  style={styles.subtaskRemoveBtn}
                >
                  <ClosePixelIcon size={11} color={palette.inkSubtle} />
                </Pressable>
              </View>
              </Collapsible>
            ))}
          </View>
        ) : null}

        <View style={styles.subtaskAddRow}>
          <View
            style={[
              styles.inputShell,
              styles.subtaskInputShell,
              material.well,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: subtaskBorderColor,
              },
            ]}
          >
            <TextInput {...ultraSurface(palette.mode, 'recessed')}
              value={newSubtaskTitle}
              editable={!saving}
              onChangeText={setNewSubtaskTitle}
              onFocus={() => { keepCurrentFocus(); setFocusedField('subtask'); }}
              onBlur={() =>
                setFocusedField((prev) => (prev === 'subtask' ? null : prev))
              }
              placeholder={t('Alt adım ekle', 'Add a subtask')}
              placeholderTextColor={palette.inkSubtle}
              maxLength={80}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={handleAddSubtask}
              accessibilityLabel={t('Yeni alt adım', 'New subtask')}
              style={[
                styles.subtaskInput,
                Platform.OS === 'web' && styles.webInput,
                { color: palette.ink, fontFamily: FONTS.ui },
              ]}
            />
          </View>

          <TactilePressable
            accessibilityRole="button"
            accessibilityLabel={t('Alt adım ekle', 'Add subtask')}
            disabled={saving || !newSubtaskTitle.trim()}
            onPress={handleAddSubtask}
            sink={0.08}
            style={[
              styles.subtaskAddBtn,
              {
                backgroundColor: newSubtaskTitle.trim()
                  ? palette.brand.primarySoft
                  : palette.surfaceSecondary,
                borderColor: newSubtaskTitle.trim()
                  ? palette.brand.primaryBorder
                  : palette.borderSubtle,
              },
            ]}
          >
            <PlusPixelIcon
              size={14}
              color={
                newSubtaskTitle.trim() ? palette.brand.primary : palette.inkMuted
              }
            />
          </TactilePressable>
        </View>
      </View>

      </View>
      </Collapsible>
      </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: palette.borderSubtle }]}>
      {error === 'storage' && (
        <Text accessibilityRole="alert" style={[styles.errorText, { color: palette.text.danger, fontFamily: FONTS.uiMedium }]}>
          {t('Görev kaydedilemedi. Tekrar dene.', 'Task could not be saved. Try again.')}
        </Text>
      )}

      <View style={[styles.footerButtons, stackOptions && styles.optionColumn]}>
        <BevelButton
          accessibilityRole="button"
          accessibilityLabel={t('Vazgeç', 'Cancel')}
          onPress={onClose}
          backgroundColor={palette.surfaceSecondary}
          pressedBackgroundColor={palette.surfaceInteractive}
          style={[styles.flexBtn, stackOptions && styles.stackedButton]}
          contentStyle={styles.actionBtnContent}
        >
          <Text
            style={[styles.btnText, { color: palette.inkMuted, fontFamily: FONTS.uiBold }]}
          >
            {t('Vazgeç', 'Cancel')}
          </Text>
        </BevelButton>

        <BevelButton
          accessibilityRole="button"
          accessibilityLabel={t('Görevi kaydet', 'Save task')}
          accessibilityState={{ busy: saving }} aria-busy={saving}
          disabled={saving}
          onPress={handleSubmit}
          backgroundColor={palette.brand.primary}
          pressedBackgroundColor={palette.brand.primaryPressed}
          style={[styles.flexBtn, stackOptions && styles.stackedButton]}
          contentStyle={styles.actionBtnContent}
        >
          <Text
            style={[
              styles.btnText,
              { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
            ]}
          >
            {saving ? t('Kaydediliyor…', 'Saving…') : t('Görevi kaydet', 'Save task')}
          </Text>
        </BevelButton>
      </View>
      </View>
    </View>
  );
}

export function TaskModal({ visible, editingTodo, titleOf, onClose, onSave }: TaskModalProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();

  const [prevVisible, setPrevVisible] = useState(visible);
  const [sessionTodo, setSessionTodo] = useState<TodoItem | null>(editingTodo);
  const [sessionId, setSessionId] = useState(0);
  const titleFieldRef = useRef<ComponentRef<typeof TextInput> | null>(null);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setSessionTodo(editingTodo);
      setSessionId((n) => n + 1);
    }
  }

  const modalTitle = sessionTodo ? t('Görevi düzenle', 'Edit task') : t('Yeni görev', 'New task');

  return (
    <InteractiveBottomSheet
      visible={visible}
      onClose={() => { releaseTitle(); onClose(); }}
      onLeave={() => { if (sessionTodo) returnTitle(titleFieldRef.current, titleOf(sessionTodo.id) ?? sessionTodo.title); }}
      title={modalTitle}
      headerIcon={
        sessionTodo ? (
          <EditPixelIcon size={14} color={palette.inkMuted} />
        ) : (
          <PlusPixelIcon size={14} color={palette.inkMuted} />
        )
      }
      maxWidth={460}
    >
      <TaskForm
        titleFieldRef={titleFieldRef}
        key={`${sessionTodo?.id ?? 'new-task'}-${sessionId}`}
        visible={visible}
        editingTodo={sessionTodo}
        onClose={onClose}
        onSave={onSave}
      />
    </InteractiveBottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { flexShrink: 1 },
  footer: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: 8, borderTopWidth: 1 },
  formBody: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  detailsToggle: { minHeight: 52, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderRadius: RADIUS.md, flexDirection: 'row', alignItems: 'center', gap: 10 },
  detailsCopy: { flex: 1, minWidth: 0, gap: 3 },
  detailsTitle: { fontSize: 13.5 },
  detailsHint: { fontSize: 12, lineHeight: 17, fontFamily: FONTS.ui },
  detailsGlyph: { width: 25, height: 25, borderRadius: airRadius('key'), alignItems: 'center', justifyContent: 'center' },
  detailsBody: { gap: SPACING.md, paddingTop: SPACING.md },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  inputShell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  input: {
    // Odak halkası alanın köşesini izler; köşesiz bırakılınca çerçeve onu kesiyordu.
    borderRadius: insetRadius('md', 1),
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  webInput: {
    outlineWidth: 0,
    outlineColor: 'transparent',
  },
  noteInput: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 13,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionColumn: { flexDirection: 'column', alignItems: 'stretch' },
  optionStacked: { flex: 0, justifyContent: 'flex-start' },
  equalChip: { flex: 1 },
  subtaskHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subtaskCountLabel: {
    fontSize: 12,
  },
  subtaskListBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 10,
    paddingRight: 2,
    gap: 8,
  },
  subtaskCheckHit: {
    flex: 1,
    minWidth: 0,
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subtaskRowTitle: {
    fontSize: 13.5,
    flex: 1,
  },
  subtaskRemoveBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtaskAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subtaskInputShell: {
    flex: 1,
    minWidth: 0,
  },
  subtaskInput: {
    borderRadius: insetRadius('md', 1),
    paddingHorizontal: 11,
    paddingVertical: 11,
    fontSize: 14,
  },
  subtaskAddBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
  stackedButton: { flex: 0 },
  actionBtnContent: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 8,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
    flexShrink: 1,
  },
});
