import { hasOwnFinish, isOpenAir } from '@/types/todo';
import { SOFT_DOCK, SOFT_FOOT } from '@/theme/openAir/softFoot';
import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';
import { ModuleBadge } from '@/components/icons/ModuleBadge';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckPixelIcon, ChronoHourglassIcon, ClosePixelIcon, EditPixelIcon, PlusPixelIcon, TrashPixelIcon } from '@/components/icons/RetroIcons';
import { CountdownCalendar, type DateSummaryRef } from '@/components/countdown/CountdownCalendar';
import { attempt } from '@/utils/attempt';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { useCountdownAlerts } from '@/components/countdown/useCountdownAlerts';
import { BevelButton } from '@/components/ui/BevelBox';
import { Collapsible } from '@/components/ui/Collapsible';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { countdownPart, liftCountdown, seatCountdown } from '@/components/countdown/pickFlight';
import { ScreenTexture } from '@/components/pomodoro/ScreenTexture';
import { RollingText } from '@/components/ui/RollingText';
import { SelectChip } from '@/components/ui/SelectChip';
import { SuccessSignal } from '@/components/ui/SuccessSignal';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { useAppData } from '@/context/AppDataContext';
import { countdownList, COUNTDOWNS_KEY } from '@/storage/countdownStorage';
import { useI18n } from '@/i18n/useI18n';
import { useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, insetRadius, NUMERIC_TEXT_STYLE, RADIUS, type Palette, tracking } from '@/theme/tokens';
import {
  clockFieldsFor, countdownMinuteParts, COUNTDOWN_KINDS, dateShortcut, sortCountdowns, to24Hour, validateCountdownSchedule,
  type CountdownEvent, type CountdownKind,
} from '@/utils/countdown';

import { COUNTDOWN_EDITOR_KEY, type CountdownDraft, createCountdownEditorWriter, restoreCountdownEditor } from '@/utils/countdownDraft';

type TimeField = 'hour' | 'minute';
const timeOrder: readonly TimeField[] = ['hour', 'minute'];
const kindNames: Record<CountdownKind, [string, string]> = {
  exam: ['Sınav', 'Exam'], deadline: ['Teslim', 'Deadline'], event: ['Etkinlik', 'Event'],
  special_day: ['Özel gün', 'Special day'], other: ['Diğer', 'Other'],
};
const names: Record<TimeField, [string, string]> = { hour: ['Saat', 'Hour'], minute: ['Dakika', 'Minute'] };
function to12(hour: string): string {
  return /^(?:[01]?\d|2[0-3])$/.test(hour) ? String(Number(hour) % 12 || 12).padStart(2, '0') : '';
}
const panel = (p: Palette) => ({ backgroundColor: p.surface, borderColor: p.borderSubtle });

const MINUTE_MS = 60_000;
const CLOCK_CHECK_MS = 15_000;
/** Sağ alttaki ekleme düğmesinin son satırı örtmemesi için bırakılan boşluk. */
const ADD_CLEARANCE = 72;
const CONFIRM_GUARD_MS = 450;

function useCountdownClock(targetMs: number, active: boolean) {
  const [snapshot, setSnapshot] = useState(() => ({
    targetMs,
    values: countdownMinuteParts(targetMs, Date.now()),
  }));

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let appActive = AppState.currentState == null || AppState.currentState === 'active';
    const web = Platform.OS === 'web' && typeof document !== 'undefined' && typeof window !== 'undefined';
    const refresh = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      if ((web && document.hidden) || (!web && !appActive)) return;

      const now = Date.now();
      const values = countdownMinuteParts(targetMs, now);
      setSnapshot((previous) =>
        previous.targetMs === targetMs &&
        previous.values.days === values.days &&
        previous.values.hours === values.hours &&
        previous.values.minutes === values.minutes &&
        previous.values.ended === values.ended
          ? previous
          : { targetMs, values }
      );

      const remainingMs = targetMs - now;
      if (remainingMs > 0) {
        // ceil(remaining / minute) changes at the next target-relative minute boundary.
        // The bounded check also catches OS clock adjustments without a visible re-render.
        const untilBoundary = ((remainingMs - 1) % MINUTE_MS) + 1;
        timer = setTimeout(refresh, Math.min(CLOCK_CHECK_MS, untilBoundary));
      }
    };

    const subscription = AppState.addEventListener('change', (state) => {
      appActive = state === 'active';
      refresh();
    });
    if (web) {
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('focus', refresh);
    }
    refresh();

    return () => {
      if (timer !== undefined) clearTimeout(timer);
      subscription.remove();
      if (web) {
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('focus', refresh);
      }
    };
  }, [active, targetMs]);

  return snapshot.values;
}

function TimerFace({ targetMs, compact, stacked, active }: {
  targetMs: number;
  compact: boolean;
  stacked: boolean;
  active: boolean;
}) {
  const values = useCountdownClock(targetMs, active);
  const { palette: p, settings } = useAppTheme();
  const material = useMaterial();
  const { t } = useI18n();
  const units = [
    ['days', t('Gün', 'Days'), t('gün', 'day')],
    ['hours', t('Saat', 'Hours'), t('saat', 'hour')],
    ['minutes', t('Dakika', 'Minutes'), t('dakika', 'minute')],
  ] as const;
  return (
    <>
      <View role="group" accessibilityLabel={t('Kalan süre', 'Time remaining')}
        style={[styles.digits, stacked && styles.digitsStacked]}>
        {units.map(([unit, label, singular]) => {
          const value = values[unit];
          const number = String(value).padStart(2, '0');
          const size = stacked ? 28 : number.length > 4 ? (compact ? 15 : 24)
            : number.length > 3 ? (compact ? 20 : 30) : (compact ? 27 : 39);
          return (
            <View key={unit} role="group" accessible={Platform.OS !== 'web'}
              accessibilityLabel={`${value} ${value === 1 ? singular : label.toLowerCase()}`}
              style={[styles.digitPad, stacked && styles.digitPadStacked, material.well, { backgroundColor: p.display.face }]}>
              {settings.crtEnabled && <ScreenTexture display={p.display} radius={insetRadius('lg', 5)} />}
              <View testID={`countdown-${unit}`} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <RollingText value={number} height={Math.round(size * 1.18)}
                  ghost={settings.crtEnabled && p.display.texture === 'ghost'}
                  textStyle={[NUMERIC_TEXT_STYLE, material.digits, { color: p.display.ink, fontSize: size, fontFamily: FONTS.numericBold }]} />
              </View>
              <Text aria-hidden importantForAccessibility="no" style={[styles.unit, stacked && styles.unitStacked, { color: p.display.ink }]}>{label}</Text>
            </View>
          );
        })}
      </View>
      {values.ended && <Text testID="countdown-ended" accessibilityLiveRegion="polite" style={[styles.note, { color: p.text.success }]}>
        {t('Hedef zamana ulaşıldı.', 'Target time reached.')}
      </Text>}
    </>
  );
}

type ActionProps = { tourAnchor?: import('@/components/onboarding/guidedTour').TourAnchorId; label: string; busy?: boolean; pendingWidth?: number; onPress: () => void; primary?: boolean; disabled?: boolean; icon?: 'add' | 'edit' | 'delete'; placement?: 'center' | 'fill'; ownSound?: boolean };
function Action({ label, onPress, primary, disabled, icon, busy, pendingWidth, tourAnchor, placement, ownSound }: ActionProps) {
  const { palette: p } = useAppTheme();
  const color = primary ? p.brand.onPrimary : icon === 'delete' ? p.danger : p.ink;
  return (
    <BevelButton tourAnchor={tourAnchor} accessibilityRole="button" accessibilityState={{ disabled: !!disabled, busy: !!busy }} aria-busy={!!busy} disabled={disabled}
      ownSound={ownSound} onPress={onPress} variant={primary ? 'raised' : 'flat'}
      backgroundColor={primary ? p.brand.primary : p.surface}
      pressedBackgroundColor={primary ? p.brand.primaryPressed : p.surfacePressed}
      style={[styles.actionFrame, placement === 'center' && styles.actionCenter, placement === 'fill' && styles.actionFill, disabled && styles.actionDisabled, pendingWidth ? { minWidth: pendingWidth } : null]}
      contentStyle={styles.action}>
      {icon === 'add' && <PlusPixelIcon size={15} color={color} />}
      {icon === 'edit' && <EditPixelIcon size={15} color={color} />}
      {icon === 'delete' && <TrashPixelIcon size={15} color={color} />}
      <Text style={[styles.actionText, { color: icon === 'delete' ? p.text.danger : color }]}>{label}</Text>
    </BevelButton>
  );
}

/** Büyük karttaki başlık. Web'de seçilen satırdan taşınır, yerel uygulamada yerinde belirir. */
function PickedCopy({ id, children }: { id: string; children: React.ReactNode }) {
  return Platform.OS === 'web' ? <View {...countdownPart('hero')} style={styles.heroCopy}>{children}</View>
    : <MotionReveal key={id} duration={420} travel={16} from={0.2} style={styles.heroCopy}>{children}</MotionReveal>;
}

function WaitingRow({ id, children }: { id: string; children: React.ReactNode }) {
  return Platform.OS === 'web' ? <View {...countdownPart('row', id)}>{children}</View>
    : <MotionReveal duration={420} travel={-20} from={0.2}>{children}</MotionReveal>;
}

export default function CountdownScreen({
  isActive = true,
  onFocusFromCountdown,
}: { isActive?: boolean; onFocusFromCountdown?: () => void }) {
  const { palette: p, settings, settingsLoaded } = useAppTheme();
  const material = useMaterial();
  const ultra = hasOwnFinish(settings.themeMode);
  const air = isOpenAir(settings.themeMode);
  const liquidWeb = Platform.OS === 'web' && (settings.liquidGlass || ultra);
  const { isRunning, hasActiveTimerProgress, showPassiveToast } = useAppData();
  const hasCurrentFocus = isRunning || hasActiveTimerProgress;
  const { lang, t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { width, fontScale } = useWindowDimensions();
  // React Native fontScale covers system text sizing; the width fallback covers web zoom.
  const availableTextWidth = Math.min(width, 640) / Math.max(1, fontScale);
  const reflowHeader = availableTextWidth < 350;
  const reflowTime = availableTextWidth < 300;
  const stackDigits = availableTextWidth < 280;
  const [events, setEvents] = useState<CountdownEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [opening, setOpening] = useState({ startOver: false });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<'saved' | 'deleted' | null>(null);
  const titleField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const hourField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const minuteField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const dateField = useRef<DateSummaryRef>(null);
  const busy = useRef(false);
  const askedAt = useRef(0);
  const [draft, setDraft] = useState<CountdownDraft | null>(null);
  const [is12h, setIs12h] = useState(false);
  const [draftWriteError, setDraftWriteError] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const writer = useMemo(() => createCountdownEditorWriter(
    (json) => AsyncStorage.setItem(COUNTDOWN_EDITOR_KEY, json)
  ), []);
  const [period, setPeriod] = useState<'AM' | 'PM'>('AM');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<'title' | TimeField | 'date' | 'past' | 'storage' | null>(null);
  const [sortTime, setSortTime] = useState(Date.now);

  useCountdownAlerts(events, loaded && !loadError && settingsLoaded, settings.soundEnabled, settings.hapticsEnabled, (titles) => {
    if (titles.length === 1) {
      showPassiveToast(t(`Geri sayım bitti: ${titles[0]}`, `Countdown finished: ${titles[0]}`));
    } else {
      showPassiveToast(t(`${titles.length} geri sayım bitti.`, `${titles.length} countdowns finished.`));
    }
  });

  useEffect(() => {
    let alive = true;
    void Promise.all([
      countdownList.open(opening),
      AsyncStorage.getItem(COUNTDOWN_EDITOR_KEY).then((raw) => ({ raw, ok: true }), () => ({ raw: null, ok: false })),
    ]).then(([, editor]) => {
      if (!alive) return;
      const decoded = countdownList.current();
      const restored = restoreCountdownEditor(editor.raw, decoded);
      setEvents(decoded);
      setDraft(restored.draft);
      setIs12h(restored.is12h);
      setPeriod(restored.period);
      setDraftRestored(Boolean(restored.draft));
      setDraftWriteError(!editor.ok);
      setLoaded(true);
      setLoadError(false);
    }).catch(() => {
      if (alive) { setLoaded(true); setLoadError(true); }
    });
    return () => { alive = false; };
  }, [opening]);
  // Restoring a backup changes the list while this screen has it open.
  useEffect(() => countdownList.subscribe(setEvents), []);
  useEffect(() => {
    if (Platform.OS !== 'web' || !loaded || loadError) return;
    const follow = (event: StorageEvent) => {
      if (event.key !== COUNTDOWNS_KEY || busy.current) return;
      void countdownList.changed().catch(() => undefined);
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, [loaded, loadError]);
  useEffect(() => {
    if (!loaded || loadError || !draft || saving) return;
    let active = true;
    void writer({ draft, is12h, period }).then(
      () => { if (active) setDraftWriteError(false); },
      () => { if (active) setDraftWriteError(true); },
    );
    return () => { active = false; };
  }, [draft, is12h, loaded, loadError, period, saving, writer]);
  useEffect(() => {
    const next = events.reduce((earliest, item) => item.targetMs > sortTime ? Math.min(earliest, item.targetMs) : earliest, Infinity);
    if (!Number.isFinite(next)) return;
    const timeout = setTimeout(() => setSortTime(Date.now()), Math.min(60000, Math.max(60, next - Date.now())));
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') setSortTime(Date.now());
    });
    const resume = () => { if (!document.hidden) setSortTime(Date.now()); };
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', resume);
    return () => {
      clearTimeout(timeout);
      appState.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', resume);
    };
  }, [events, sortTime]);

  const ordered = useMemo(() => sortCountdowns(events, sortTime), [events, sortTime]);
  const active = events.find((item) => item.id === selectedId) ?? ordered[0];
  const fmt = (ms: number) => new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: is12h,
  }).format(ms);

  const openNew = () => {
    setDraftRestored(false);
    setFeedback(null);
    setError(null);
    setDeleteId(null);
    setPeriod('AM');
    setDraft({ title: '', kind: 'exam', clock: { ...dateShortcut(Date.now(), 1), hour: '09', minute: '00', second: '00' } });
  };
  const openEdit = (item: CountdownEvent) => {
    setDraftRestored(false);
    setFeedback(null);
    setError(null);
    setDeleteId(null);
    const clock = clockFieldsFor(item.targetMs);
    setPeriod(Number(clock.hour) >= 12 ? 'PM' : 'AM');
    setDraft({ id: item.id, title: item.title, kind: item.kind, clock: is12h ? { ...clock, hour: to12(clock.hour) } : clock });
  };
  const cancel = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    await attempt(async () => {
      await writer({ draft: null, is12h, period });
      setDraft(null);
      setDraftRestored(false);
      setError(null);
      setDraftWriteError(false);
    }, () => {
      busy.current = false;
      setSaving(false);
    }, () => setError('storage'));
  };
  const changeFormat = (use12h: boolean) => {
    if (use12h === is12h || !draft) return;
    if (use12h) setPeriod(Number(draft.clock.hour) >= 12 ? 'PM' : 'AM');
    const hour = use12h ? to12(draft.clock.hour) : to24Hour(draft.clock.hour, period) ?? '';
    setError(null);
    setDraft({ ...draft, clock: { ...draft.clock, hour } });
    setIs12h(use12h);
  };

  const persist = async (change: (saved: CountdownEvent[]) => CountdownEvent[], after: () => void, pending?: CountdownEvent) => {
    if (busy.current || loadError) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    await attempt(async () => {
      if (pending && draft) await writer({ draft, is12h, period, pending });
      // Another tab, or a restored backup, may have changed the list since this screen opened it.
      await countdownList.update(change);
      setSortTime(Date.now());
      after();
      if (pending) {
        // If clearing fails, the pending item matches the newly saved event on next launch.
        await writer({ draft: null, is12h, period }).catch(() => {});
      }
    }, () => {
      busy.current = false;
      setSaving(false);
    }, () => setError('storage'));
  };
  const save = () => {
    if (!draft) return;
    const title = draft.title.trim();
    if (!title) { void triggerSelectHaptic(settings.hapticsEnabled); setError('title'); titleField.current?.focus(); return; }
    const before = events.find((it) => it.id === draft.id)?.targetMs;
    const result = validateCountdownSchedule(draft.clock, is12h ? period : null, Date.now(), before);
    if (!result.ok) {
      void triggerSelectHaptic(settings.hapticsEnabled);
      setError(result.field);
      const field = result.field === 'hour' ? hourField
        : result.field === 'minute' ? minuteField : dateField;
      field.current?.focus?.();
      return;
    }
    const { targetMs } = result;
    const id = draft.id ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const item: CountdownEvent = { id, title, kind: draft.kind, targetMs };
    void persist((saved) => [...saved.filter((it) => it.id !== id), item], () => {
      setSelectedId(id); setDraft(null); setDraftRestored(false); setDraftWriteError(false); setFeedback('saved');
      if (isActive) feel('saved', settings);
    }, item);
  };
  const showError = error === 'title' ? t('Önce geri sayımına bir ad ver.', 'Give your countdown a name first.')
    : error === 'hour' ? is12h
      ? t('Saati 1–12 arasında gir.', 'Enter an hour from 1 to 12.')
      : t('Saati 0–23 arasında gir.', 'Enter an hour from 0 to 23.')
    : error === 'minute' ? t('Dakikayı 0–59 arasında gir.', 'Enter a minute from 0 to 59.')
    : error === 'date' ? t('Bu tarih ve saat takvimde yok. Başka bir saat seç.', 'That date and time doesn’t exist. Pick another time.')
    : error === 'past' ? t('Gelecekte bir tarih ve saat seç.', 'Choose a date and time in the future.')
    : error === 'storage' ? t('Değişiklik kaydedilemedi. Tekrar dene.', 'The change could not be saved. Please try again.') : null;
  const toggleChip = (label: string, chosen: boolean, onPress: () => void) => (
    <SelectChip key={label} label={label} selected={chosen} aria-pressed={chosen} disabled={saving} onPress={onPress} />
  );
  const renderFields = (order: readonly TimeField[]) => (
    <View style={[styles.fields, reflowTime && styles.fieldsStacked]}>
      {order.map((key) => (
        <View key={key} style={[styles.field, reflowTime && styles.stackedField]}>
          <Text style={[styles.fieldLabel, { color: p.inkMuted }]}>{t(...names[key])}</Text>
          <TextInput {...ultraSurface(p.mode, 'recessed')} ref={key === 'hour' ? hourField : minuteField} testID={`countdown-input-${key}`}
            accessibilityLabel={t(...names[key])} aria-invalid={error === key}
            accessibilityHint={error === key ? showError ?? undefined : undefined}
            returnKeyType={key === 'hour' ? 'next' : 'done'}
            submitBehavior={key === 'hour' ? 'submit' : 'blurAndSubmit'}
            onSubmitEditing={key === 'hour' ? () => minuteField.current?.focus() : undefined}
            value={draft?.clock[key] ?? ''} maxLength={2}
            editable={!saving} inputMode="numeric" keyboardType="number-pad" selectTextOnFocus
            onChangeText={(value) => { setError(null); setDraft((old) => old && ({ ...old, clock: { ...old.clock, [key]: value.replace(/\D/g, '') } })); }}
            placeholder={key === 'hour' ? '09' : '00'} placeholderTextColor={p.inkMuted}
            style={[styles.input, styles.timeInput, NUMERIC_TEXT_STYLE, { color: p.ink, fontFamily: FONTS.numericBold, ...panel(p) },
              error === key && { borderColor: p.danger }]} />
          {error === key && <Text accessibilityRole="alert" style={[styles.note, { color: p.text.danger }]}>{showError}</Text>}
        </View>
      ))}
    </View>
  );

  // Mesaj kapanırken yazısı değişmesin diye son geri bildirim tutulur.
  const [shownFeedback, setShownFeedback] = useState(feedback);
  if (feedback && feedback !== shownFeedback) setShownFeedback(feedback);
  const shownId = active?.id;
  useLayoutEffect(() => seatCountdown(), [shownId]);
  const showAdd = !draft && loaded && !loadError && Boolean(active);
  const countdownHeaderAnchor = useTourAnchor('countdown-header');
  const countdownRemainingAnchor = useTourAnchor('countdown-remaining');
  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: settings.liquidGlass || ultra ? 'transparent' : p.bg }]}>
      <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" style={air ? draft ? SOFT_FOOT : SOFT_DOCK : null} contentContainerStyle={[styles.scroll,
        { paddingBottom: (showAdd ? 28 + ADD_CLEARANCE : 28) + (liquidWeb && !draft ? LIQUID_DOCK_CLEARANCE : 0) }]}>
        <View ref={countdownHeaderAnchor} collapsable={false} style={[styles.top, air && styles.airTop, reflowHeader && styles.topStacked, { borderBottomColor: air ? 'transparent' : p.borderSubtle }]}>
          <View style={[styles.headerMain, air && styles.airBrand, reflowHeader && styles.headerMainStacked]}>
            <ModuleBadge kind="countdown" palette={p} />
            <View style={styles.titleCopy}>
              <Text style={[styles.kicker, { color: p.inkMuted }]}>{t('TARİHLERİN', 'YOUR DATES')}</Text>
              <Text accessibilityRole="header" style={[styles.title, reflowHeader && styles.titleCompact, { color: p.ink }]}>
                {t('Geri Sayım', 'Countdowns')}
              </Text>
            </View>
          </View>
          {draft && <View style={[styles.headerAction, reflowHeader && styles.headerActionStacked]}>
            <TactilePressable accessibilityRole="button" accessibilityLabel={t('Düzenleyiciyi kapat', 'Close editor')}
              onPress={cancel} disabled={saving} sink={0.08} backgroundColor={p.surface} pressedBackgroundColor={p.surfaceInteractive}
              style={[styles.close, material.key, { borderColor: p.borderSubtle }]}>
              <ClosePixelIcon size={17} color={p.ink} />
            </TactilePressable>
          </View>}
        </View>

        {!loaded ? <Text style={[styles.note, { color: p.inkMuted }]}>{t('Geri sayımlar açılıyor…', 'Loading countdowns…')}</Text>
          : loadError ? <View style={styles.state}>
            <Text accessibilityRole="alert" style={[styles.note, { color: p.text.danger }]}>{t('Kayıtlar açılamadı. Var olan verilerine dokunulmadı.', 'Could not open countdowns. Your existing data was not changed.')}</Text>
            <Action label={t('Tekrar dene', 'Try again')} primary onPress={() => setOpening({ startOver: false })} />
            <Text style={[styles.note, { color: p.inkMuted }]}>{t('Tekrar denemek işe yaramazsa boş bir listeyle başlayabilirsin. Eski kayıt cihazda ayrıca saklanır.', 'If trying again does not help, you can start with an empty list. The old record is kept on this device.')}</Text>
            <Action label={t('Boş listeyle başla', 'Start with an empty list')} onPress={() => setOpening({ startOver: true })} />
          </View> : draft ? (
            <MotionReveal key={draft.id ?? 'new'} duration={180} travel={5} ultraRole="card" style={[styles.form, panel(p), material.card]}>
              <Text accessibilityRole="header" style={[styles.formTitle, { color: p.ink }]}>
                {draft.id ? t('Geri sayımı düzenle', 'Edit countdown') : t('Yeni geri sayım', 'New countdown')}
              </Text>
              {draftRestored && (
                <Text accessibilityRole="status" style={[styles.note, { color: p.inkMuted }]}>
                  {t('Yarım kalan taslağın açıldı.', 'Your unfinished draft was restored.')}
                </Text>
              )}
              {draftWriteError && (
                <Text accessibilityRole="status" style={[styles.note, { color: p.text.danger }]}>
                  {t('Taslak cihaza yazılamadı. Sayfayı kapatma.', 'Could not save the draft on this device. Keep this page open.')}
                </Text>
              )}
              <Text style={[styles.fieldLabel, { color: p.inkMuted }]}>{t('Etkinliğin adı', 'Event name')}</Text>
              <TextInput {...ultraSurface(p.mode, 'recessed')} ref={titleField} aria-invalid={error === 'title'} testID="countdown-input-title" accessibilityLabel={t('Etkinliğin adı', 'Event name')}
                value={draft.title} maxLength={64} editable={!saving}
                placeholder={t('Örn. Matematik finali', 'E.g. Maths final')} placeholderTextColor={p.inkMuted}
                onChangeText={(title) => { setError(null); setDraft((old) => old && ({ ...old, title })); }}
                style={[styles.input, panel(p), material.well, { backgroundColor: p.bgSecondary, color: p.ink, fontFamily: FONTS.ui }]} />
              {error === 'title' && <Text accessibilityRole="alert" style={[styles.note, { color: p.text.danger }]}>{showError}</Text>}
              <Text style={[styles.fieldLabel, { color: p.inkMuted }]}>{t('Etkinlik türü', 'Event type')}</Text>
              <View style={[styles.wrap, styles.kinds]}>
                {COUNTDOWN_KINDS.map((kind) => {
                  const chosen = kind === draft.kind;
                  return <SelectChip key={kind} label={t(...kindNames[kind])} selected={chosen} aria-pressed={chosen} disabled={saving} style={styles.kindChip}
                    onPress={() => setDraft((old) => old && ({ ...old, kind }))} />;
                })}
              </View>
              <View style={[styles.rule, { backgroundColor: p.divider }]} />
              <Text style={[styles.fieldLabel, { color: p.ink }]}>{t('Hedef tarih', 'Target date')}</Text>
              <CountdownCalendar selected={draft.clock} disabled={saving} summaryRef={dateField}
                invalid={error === 'date' || error === 'past'}
                errorHint={error === 'date' || error === 'past' ? showError ?? undefined : undefined}
                onSelect={(date) => { setError(null); setDraft((old) => old && ({ ...old, clock: { ...old.clock, ...date } })); }} />
              {(error === 'date' || error === 'past') && <Text accessibilityRole="alert" style={[styles.note, { color: p.text.danger }]}>{showError}</Text>}
              <View style={[styles.timeHeader, reflowTime && styles.timeHeaderStacked]}>
                <Text style={[styles.fieldLabel, { color: p.ink }]}>{t('Hedef saat', 'Target time')}</Text>
                <View style={styles.wrap}>
                  {toggleChip(t('24 saat', '24 hour'), !is12h, () => changeFormat(false))}
                  {toggleChip('AM/PM', is12h, () => changeFormat(true))}
                </View>
              </View>
              {renderFields(timeOrder)}
              {is12h && <View style={styles.wrap}>{(['AM', 'PM'] as const).map((value) =>
                toggleChip(value, period === value, () => { setPeriod(value); setError(null); }))}</View>}
            </MotionReveal>
          ) : active ? (
            <>
              <MotionReveal duration={180} travel={5} ultraRole="hero" style={[styles.hero, panel(p), material.card]}>
                {/* Alttan seçilen sayaç yukarı çıkar, yerini bıraktığı kart aşağı iner; rakamlar yeni süreye döner. */}
                <PickedCopy id={active.id}>
                <View style={styles.wrap}>
                  <View style={[styles.kindBadge, { backgroundColor: p.brand.primarySoft }]}>
                    <ChronoHourglassIcon size={15} primaryColor={p.brand.primary} accentColor={p.brand.primary} running={false} />
                    <Text style={[styles.kicker, { color: p.text.primary }]}>{air ? t(...kindNames[active.kind]) : t(...kindNames[active.kind]).toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-GB')}</Text>
                  </View>
                  <Text style={[styles.small, { color: p.inkMuted }]}>{fmt(active.targetMs)}</Text>
                </View>
                <Text {...countdownPart('title')} accessibilityRole="header" style={[styles.eventTitle, { color: p.ink }]}>{active.title}</Text>
                </PickedCopy>
                <View ref={countdownRemainingAnchor} collapsable={false}><TimerFace targetMs={active.targetMs} compact={width < 400} stacked={stackDigits} active={isActive} /></View>
                <View>
                {onFocusFromCountdown && active.targetMs > sortTime ? (
                  // Silme sorulurken de yerinde kalır: altındaki tuşlar kaymaz, onay parmağın altına gelmez.
                  <View style={[styles.focusLink, styles.focusLinkWrap, { borderBottomColor: p.divider }]}>
                    <View style={styles.focusLinkCopy}>
                      <Text style={[styles.focusLinkLabel, { color: p.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
                        {hasCurrentFocus ? t('Mevcut oturum', 'Current session') : t('Bu tarihe hazırlan', 'Prepare for this date')}
                      </Text>
                      <Text style={[styles.note, { color: p.inkMuted }]}>
                        {hasCurrentFocus
                          ? t('Sayaç ve seçili görev değişmez.', 'Your timer and selected task stay as they are.')
                          : t('Bir görev seç. Sayaç sen başlatınca çalışır.', 'Pick a task. The timer waits for you to start it.')}
                      </Text>
                    </View>
                    <Action label={hasCurrentFocus ? t('Odak’a dön', 'Return to Focus') : t('Odaklan', 'Focus')}
                      primary onPress={onFocusFromCountdown} disabled={saving} />
                  </View>
                ) : null}
                <View style={[styles.wrap, air && styles.airActions]}>
                  <Action label={t('Düzenle', 'Edit')} icon="edit" onPress={() => openEdit(active)} disabled={saving} />
                  <Action label={t('Sil', 'Delete')} icon="delete" onPress={() => { askedAt.current = Date.now(); setFeedback(null); setError(null); setDeleteId(active.id); }} disabled={saving} />
                </View>
                <Collapsible open={feedback !== null} style={styles.feedback}>
                  {shownFeedback === 'saved' && <SuccessSignal tint={p.success}>
                    <View style={{ padding: 5, borderRadius: 12, backgroundColor: p.successSoft }}>
                      <CheckPixelIcon size={14} color={p.success} />
                    </View>
                  </SuccessSignal>}
                  <Text accessibilityRole="status" accessibilityLiveRegion="polite" style={[styles.note, { color: p.text.success }]}>
                    {shownFeedback === 'saved' ? t('Geri sayım kaydedildi.', 'Countdown saved.') : t('Geri sayım silindi.', 'Countdown deleted.')}
                  </Text>
                </Collapsible>
                <Collapsible open={deleteId === active.id} style={styles.confirmWrap}>
                <View style={[styles.confirm, { borderColor: p.borderSubtle }]}>
                  <Text style={[styles.note, { color: p.ink }]}>{t('Bu geri sayımı silmek istiyor musun?', 'Delete this countdown?')}</Text>
                  <View style={styles.wrap}>
                    <Action label={t('Vazgeç', 'Cancel')} onPress={() => { setDeleteId(null); setError(null); }} disabled={saving} />
                    <Action label={saving ? t('Siliniyor…', 'Deleting…') : t('Geri sayımı sil', 'Delete countdown')} icon="delete" disabled={saving} busy={saving} pendingWidth={156}
                      onPress={() => {
                        // Sil'e çift dokunuş onay düğmesine denk gelebilir; onay ancak okunacak kadar bekleyince geçerlidir.
                        if (Date.now() - askedAt.current < CONFIRM_GUARD_MS) return;
                        void persist((saved) => saved.filter((it) => it.id !== deleteId), () => { setDeleteId(null); setSelectedId(null); setFeedback('deleted'); });
                      }} />
                  </View>
                  {showError && <Text accessibilityRole="alert" style={[styles.note, { color: p.text.danger }]}>{showError}</Text>}
                </View>
                </Collapsible>
                </View>
              </MotionReveal>
              {ordered.length > 1 && <View style={styles.state}>
                <Text style={[styles.kicker, { color: p.inkMuted }]}>{t('DİĞER GERİ SAYIMLAR', 'OTHER COUNTDOWNS')}</Text>
                {ordered.filter((item) => item.id !== active.id).map((item) => (
                  <WaitingRow key={item.id} id={item.id}>
                  <TactilePressable {...ultraSurface(p.mode, 'row')} accessibilityRole="button" accessibilityLabel={item.title}
                    accessibilityHint={`${fmt(item.targetMs)} · ${item.targetMs <= sortTime ? t('Bitti', 'Ended') : t(...kindNames[item.kind])}`}
                    disabled={saving} onPress={() => {
                      liftCountdown(item.id, reducedMotion);
                      setFeedback(null); setSelectedId(item.id); setDeleteId(null); setError(null);
                      // Alttan seçilen sayaç yukarıdaki kartta açılır; kart ekranın dışında kalmasın.
                      scroller.current?.scrollTo({ y: 0, animated: !reducedMotion });
                    }}
                    sink={0.015} backgroundColor={p.surface} pressedBackgroundColor={p.surfaceInteractive}
                    style={[styles.row, material.row, { borderColor: p.borderSubtle }]}>
                    <View style={[styles.rowIcon, { backgroundColor: p.bgSecondary }]}><ChronoHourglassIcon size={19} primaryColor={p.brand.primary} accentColor={p.brand.primary} running={false} /></View>
                    <View style={styles.titleCopy}>
                      <Text {...countdownPart('name')} numberOfLines={reflowTime ? undefined : 2} style={[styles.actionText, { color: p.ink }]}>{item.title}</Text>
                      <Text style={[styles.small, { color: p.inkMuted }]}>
                        {fmt(item.targetMs)} · {item.targetMs <= sortTime ? t('Bitti', 'Ended') : t(...kindNames[item.kind])}
                      </Text>
                    </View>
                  </TactilePressable>
                  </WaitingRow>
                ))}
              </View>}
            </>
          ) : (
            <MotionReveal duration={180} travel={5} ultraRole="hero" style={[styles.empty, panel(p), material.card]}>
              <View style={[styles.emptyIcon, { backgroundColor: p.brand.primarySoft, borderColor: p.brand.primaryBorder }]}>
                <ChronoHourglassIcon size={33} primaryColor={p.brand.primary} accentColor={p.brand.primary} running={false} />
              </View>
              <Text style={[styles.eventTitle, { color: p.ink, textAlign: 'center' }]}>{t('Sırada ne var?', 'What’s coming up?')}</Text>
              <Text style={[styles.note, { color: p.inkMuted, textAlign: 'center', maxWidth: 300 }]}>{t('Bir ad ve hedef zaman seç. Kalan gün, saat ve dakikayı gör.', 'Give it a name and pick a time. See the days, hours, and minutes left.')}</Text>
              {feedback === 'deleted' && <Text accessibilityRole="status" accessibilityLiveRegion="polite" style={[styles.note, { color: p.text.success }]}>
                {t('Geri sayım silindi.', 'Countdown deleted.')}
              </Text>}
              <Action tourAnchor="countdown-add" label={t('İlk geri sayımı ekle', 'Add your first countdown')} icon="add" primary placement="center" onPress={openNew} />
            </MotionReveal>
          )}
        {/* Açık Hava'da bu satır gölün üstünü örter; aynı bilgi Profil'de durur. */}
        {air ? null : <Text style={[styles.footer, { color: p.inkMuted }, showAdd && styles.footerClear]}>{t('Cihaz saatiyle çalışır · Yalnızca bu cihazda saklanır', 'Uses your device clock · Saved only on this device')}</Text>}
      </ScrollView>
      {draft && loaded && !loadError ? (
        <View style={[styles.deck, { borderTopColor: p.borderSubtle, backgroundColor: settings.liquidGlass || ultra ? 'transparent' : p.bg },
          liquidWeb && { paddingBottom: 10 + LIQUID_DOCK_CLEARANCE }]}>
          {error === 'storage' && <Text accessibilityRole="alert" style={[styles.note, { color: p.text.danger }]}>{showError}</Text>}
          <View style={styles.deckRow}>
            <Action label={t('Vazgeç', 'Cancel')} placement="fill" onPress={cancel} disabled={saving} />
            <Action label={saving ? t('Kaydediliyor…', 'Saving…') : t('Kaydet', 'Save')} placement="fill" primary ownSound busy={saving} onPress={save} disabled={saving} />
          </View>
        </View>
      ) : null}
      {showAdd ? (
        <View pointerEvents="box-none" style={[styles.addWrap, liquidWeb && { bottom: 16 + LIQUID_DOCK_CLEARANCE }]}>
          <BevelButton tourAnchor="countdown-add" accessibilityRole="button" accessibilityLabel={t('Yeni geri sayım ekle', 'Add a new countdown')}
            testID={ultra ? 'ultra-add-task' : settings.liquidGlass ? 'crystal-fab' : undefined} disabled={saving} onPress={openNew}
            backgroundColor={p.brand.primary} pressedBackgroundColor={p.brand.primaryPressed}
            style={material.float} contentStyle={styles.addContent}>
            <PlusPixelIcon size={22} color={p.brand.onPrimary} />
          </BevelButton>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 16, paddingBottom: 28 },
  top: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1 },
  // Açık Hava: tuşların ortası ve başlığın solu bütün sekmelerde aynı yerdedir.
  airTop: { minHeight: 54, marginTop: 8, borderBottomWidth: 0 },
  airBrand: { gap: 10 },
  topStacked: { alignItems: 'flex-start', flexDirection: 'column', paddingVertical: 8 },
  headerMain: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', minWidth: 0, alignSelf: 'stretch' },
  headerMainStacked: { flex: 0 },
  focusLink: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9, paddingVertical: 9, borderBottomWidth: 1 },
  focusLinkWrap: { paddingBottom: 14 },
  focusLinkCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 130, minWidth: 0, gap: 3 },
  focusLinkLabel: { fontSize: 13.5, lineHeight: 18 },
  headerAction: { maxWidth: '45%', alignItems: 'flex-end' },
  headerActionStacked: { alignItems: 'flex-start', maxWidth: '100%' },
  close: { width: 44, height: 44, borderWidth: 1, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  titleCopy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: FONTS.displayBold, fontSize: 27, lineHeight: 32 },
  titleCompact: { fontSize: 23, lineHeight: 28 },
  formTitle: { fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 20, lineHeight: 25 },
  kicker: { fontFamily: FONTS.monoSemiBold, fontSize: 12, letterSpacing: tracking(0.6) },
  small: { fontFamily: FONTS.ui, fontSize: 13, lineHeight: 18 },
  note: { fontFamily: FONTS.ui, fontSize: 14, lineHeight: 20 },
  eventTitle: { fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 26, lineHeight: 31 },
  hero: { borderWidth: 1, borderRadius: RADIUS.lg, overflow: 'hidden', padding: 12, paddingTop: 14, gap: 14 },
  kindBadge: { borderRadius: airRadius('key'), paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 5 },
  digits: { flexDirection: 'row', gap: 5 },
  digitsStacked: { flexDirection: 'column' },
  digitPad: { flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 2, minHeight: 76, borderRadius: insetRadius('lg', 5), alignItems: 'center', justifyContent: 'center', gap: 5 },
  digitPadStacked: { flex: 0, paddingHorizontal: 8, minHeight: 64 },
  unit: { fontFamily: FONTS.ui, fontSize: 12, textAlign: 'center', opacity: 0.78 },
  unitStacked: { fontSize: 13 },
  state: { gap: 10 },
  airActions: { paddingTop: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  actionFrame: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, minWidth: 44 },
  actionCenter: { alignSelf: 'center' },
  actionFill: { flex: 1, alignSelf: 'stretch' },
  actionDisabled: { opacity: 0.58 },
  action: { minHeight: 44, paddingHorizontal: 11, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionText: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 14, flexShrink: 1 },
  form: { borderWidth: 1, borderRadius: RADIUS.lg, padding: 13, gap: 11 },
  fieldLabel: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 14 },
  field: { flex: 1, minWidth: 0, gap: 5 },
  fields: { flexDirection: 'row', gap: 7 },
  fieldsStacked: { flexDirection: 'column' },
  stackedField: { flex: 0 },
  timeHeader: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' },
  timeHeaderStacked: { alignItems: 'flex-start', flexDirection: 'column' },
  timeInput: { fontSize: 22, minHeight: 48 },
  input: { minHeight: 46, borderRadius: RADIUS.md, borderWidth: 1, paddingHorizontal: 9, fontSize: 16 },
  rule: { height: 1 },
  // Beş tür telefonda tek satıra sığar.
  kinds: { gap: 6 },
  kindChip: { paddingHorizontal: 8 },
  heroCopy: { gap: 14 },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12 },
  confirmWrap: { paddingTop: 12 },
  confirm: { borderTopWidth: 1, paddingTop: 10, gap: 8, paddingBottom: 4 },
  deck: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, borderTopWidth: 1 },
  deckRow: { flexDirection: 'row', gap: 10 },
  addWrap: { position: 'absolute', right: 16, bottom: 16, zIndex: 50 },
  addContent: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 58, padding: 8, gap: 9, borderWidth: 1, borderRadius: RADIUS.md, flexDirection: 'row', alignItems: 'center' },
  rowIcon: { width: 36, height: 36, borderRadius: airRadius('key'), alignItems: 'center', justifyContent: 'center' },
  empty: { minHeight: 255, borderWidth: 1, borderRadius: RADIUS.lg, padding: 20, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyIcon: { width: 63, height: 63, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.lg, borderWidth: 1 },
  // Ekle düğmesi yazının üstüne binmez.
  footerClear: { paddingHorizontal: 64 },
  footer: { fontSize: 12, lineHeight: 18, fontFamily: FONTS.ui, textAlign: 'center' },
});
