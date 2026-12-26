import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions, type Pressable } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, NUMERIC_TEXT_STYLE } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';
import { calendarMonth, dateShortcut, type ClockFields } from '@/utils/countdown';

type LocalDate = Pick<ClockFields, 'day' | 'month' | 'year'>;
type Mode = 'days' | 'months' | 'years';
const MIN = 2000;
const MAX = 9999;
const pad = (n: number) => String(n).padStart(2, '0');

export type DateSummaryRef = React.ComponentRef<typeof Pressable>;

/** Takvim sayfası: ay ileri giderken sağdan, geri giderken soldan gelir. Seçim ekranları yerinde belirir. */
function CalendarPage({ page, direction, children }: { page: string; direction: number; children: ReactNode }) {
  const { reducedMotion } = useMotionPreference();
  const arrival = useSharedValue(1);
  const before = useRef(page);
  useEffect(() => {
    if (before.current === page) return;
    before.current = page;
    if (reducedMotion) { arrival.set(1); return; }
    arrival.set(0);
    arrival.set(withTiming(1, { duration: MOTION_DURATIONS.roll, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never }));
  }, [arrival, page, reducedMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * arrival.get(),
    transform: [{ translateX: direction * 26 * (1 - arrival.get()) }],
  }), [direction]);
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function CountdownCalendar({ selected, onSelect, disabled, summaryRef, invalid, errorHint }: {
  selected: LocalDate; onSelect: (date: LocalDate) => void; disabled: boolean;
  summaryRef?: React.RefObject<DateSummaryRef | null>;
  invalid?: boolean;
  errorHint?: string;
}) {
  const { palette: p, settings } = useAppTheme();
  const { lang, t } = useI18n();
  const { width, height, fontScale } = useWindowDimensions();
  // A seven-column calendar no longer fits readable two-digit dates at large text sizes.
  const reflow = (Math.min(width, 640) - 68) / Math.max(1, fontScale) < 245;
  const locale = lang === 'tr' ? 'tr-TR' : 'en-GB';
  const [open, setOpen] = useState(() => !reflow && height >= 450);
  const internalSummary = useRef<DateSummaryRef>(null);
  const summary = summaryRef ?? internalSummary;
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!open && restoreFocus.current) {
      restoreFocus.current = false;
      summary.current?.focus?.();
    }
  }, [open, summary]);
  const [mode, setMode] = useState<Mode>('days');
  const [direction, setDirection] = useState(0);
  const show = (next: Mode) => { setDirection(0); setMode(next); };
  const [year, setYear] = useState(Number(selected.year));
  const [month, setMonth] = useState(Number(selected.month));
  const [yearPage, setYearPage] = useState(() => Math.max(MIN, Number(selected.year) - 3));
  const selectedDate = new Date(Number(selected.year), Number(selected.month) - 1, Number(selected.day), 12);
  const full = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'full' }), [locale]);
  const monthLong = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'long' }), [locale]);
  const monthShort = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'short' }), [locale]);
  const weekdays = lang === 'tr' ? ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const [today, setToday] = useState(() => dateShortcut(Date.now(), 0));
  const cells = calendarMonth(year, month);

  const move = (delta: -1 | 1) => {
    setDirection(delta);
    if (mode === 'years') { setYearPage((prev) => Math.max(MIN, Math.min(MAX - 11, prev + delta * 12))); return; }
    if (mode === 'months') { setYear((prev) => Math.max(MIN, Math.min(MAX, prev + delta))); return; }
    const next = new Date(year, month - 1 + delta, 1, 12);
    if (next.getFullYear() < MIN || next.getFullYear() > MAX) return;
    setYear(next.getFullYear());
    setMonth(next.getMonth() + 1);
  };
  const chooseDate = (date: LocalDate) => {
    restoreFocus.current = Platform.OS === 'web' && typeof document !== 'undefined'
      && !!document.activeElement?.matches(':focus-visible');
    void triggerSelectHaptic(settings.hapticsEnabled);
    onSelect(date); setYear(Number(date.year)); setMonth(Number(date.month)); show('days'); setOpen(false);
  };
  const shiftLabel = (direction: -1 | 1) => direction === -1
    ? mode === 'years' ? t('Önceki yıllar', 'Previous years') : mode === 'months' ? t('Önceki yıl', 'Previous year') : t('Önceki ay', 'Previous month')
    : mode === 'years' ? t('Sonraki yıllar', 'Next years') : mode === 'months' ? t('Sonraki yıl', 'Next year') : t('Sonraki ay', 'Next month');
  const atLimit = (step: -1 | 1) => mode === 'years' ? (step < 0 ? yearPage <= MIN : yearPage + 11 >= MAX)
    : mode === 'months' ? (step < 0 ? year <= MIN : year >= MAX)
      : step < 0 ? year <= MIN && month === 1 : year >= MAX && month === 12;
  const nav = (step: -1 | 1) => (
    <TactilePressable key={step} accessibilityRole="button" accessibilityLabel={shiftLabel(step)}
      disabled={disabled || atLimit(step)} onPress={() => { void triggerSelectHaptic(settings.hapticsEnabled); move(step); }}
      sink={0.08} backgroundColor={p.surface} pressedBackgroundColor={p.surfacePressed}
      style={[styles.arrow, { borderColor: p.borderSubtle, opacity: atLimit(step) ? 0.45 : 1 }]}>
      <Text style={[styles.arrowText, { color: p.ink }]}>{step < 0 ? '‹' : '›'}</Text>
    </TactilePressable>
  );

  const days = cells.filter((day): day is number => day !== null);
  const monthName = monthLong.format(new Date(year, month - 1, 1, 12));
  const options = mode === 'years'
    ? Array.from({ length: 12 }, (_, i) => ({ value: yearPage + i, label: String(yearPage + i) }))
    : Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: monthShort.format(new Date(year, i, 1, 12)) }));

  return (
    <View style={styles.stack}>
      <TactilePressable ref={summary} testID="countdown-date-summary" accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={t(`Takvim: ${full.format(selectedDate)}`, `Calendar: ${full.format(selectedDate)}`)}
        aria-invalid={invalid} accessibilityHint={errorHint}
        disabled={disabled} onPress={() => { setToday(dateShortcut(Date.now(), 0)); show('days'); setOpen(!open); }}
        sink={0.012} backgroundColor={p.bgSecondary} pressedBackgroundColor={p.surfacePressed}
        style={[styles.summary, { borderColor: invalid ? p.danger : p.borderSubtle }]}>
        <Text style={[styles.summaryText, { color: p.ink }]}>{full.format(selectedDate)}</Text>
        <Text style={[styles.toggle, { color: p.text.primary }]}>{open ? t('Kapat', 'Close') : t('Değiştir', 'Change')}</Text>
        <DisclosureGlyph open={open} color={p.brand.primary} />
      </TactilePressable>
      <Collapsible open={open} style={styles.boardGap}><View testID="countdown-calendar" style={[styles.board, { backgroundColor: p.surface, borderColor: p.borderSubtle }]}>
        <View style={[styles.header, reflow && styles.headerLarge]}>
          {nav(-1)}
          <View style={[styles.headingButtons, reflow && styles.headingButtonsLarge]} accessibilityLiveRegion="polite">
            <TactilePressable accessibilityRole="button" accessibilityLabel={t('Ay seç', 'Choose month')} accessibilityHint={monthName}
              accessibilityState={{ selected: mode === 'months' }} aria-pressed={mode === 'months'} onPress={() => show(mode === 'months' ? 'days' : 'months')} disabled={disabled}
              sink={0.04} style={[styles.selector, { backgroundColor: mode === 'months' ? p.brand.primarySoft : p.surface }]}>
              <Text style={[styles.selectorText, { color: p.ink }]}>{monthName}</Text>
              <DisclosureGlyph open={mode === 'months'} color={p.inkMuted} size={7} />
            </TactilePressable>
            <TactilePressable accessibilityRole="button" accessibilityLabel={t('Yıl seç', 'Choose year')} accessibilityHint={String(year)}
              accessibilityState={{ selected: mode === 'years' }} aria-pressed={mode === 'years'} onPress={() => { setYearPage(Math.max(MIN, Math.min(MAX - 11, year - 3))); show(mode === 'years' ? 'days' : 'years'); }} disabled={disabled}
              sink={0.04} style={[styles.selector, { backgroundColor: mode === 'years' ? p.brand.primarySoft : p.surface }]}>
              <Text style={[styles.selectorText, NUMERIC_TEXT_STYLE, { color: p.ink }]}>{year}</Text>
              <DisclosureGlyph open={mode === 'years'} color={p.inkMuted} size={7} />
            </TactilePressable>
          </View>
          {nav(1)}
        </View>

        <CalendarPage page={`${mode}-${mode === 'years' ? yearPage : year}-${mode === 'days' ? month : ''}`} direction={direction}>
        {mode === 'days' ? <>
          {!reflow && <View style={styles.row} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {weekdays.map((label) => <Text key={label} style={[styles.week, { color: p.inkMuted }]}>{label}</Text>)}
          </View>}
          {(reflow ? [days] : Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, (i + 1) * 7))).map((row, i) => (
            <View key={i} style={reflow ? styles.dateList : styles.row}>
              {row.map((day, n) => {
                if (day === null) return <View key={n} style={[styles.day, { borderColor: 'transparent' }]} />;
                const date = { day: pad(day), month: pad(month), year: String(year) };
                const isSelected = date.day === selected.day && date.month === selected.month && date.year === selected.year;
                const isToday = date.day === today.day && date.month === today.month && date.year === today.year;
                const formatted = full.format(new Date(year, month - 1, day, 12));
                return <TactilePressable key={n} testID={`countdown-day-${day}`} accessibilityRole="button"
                  accessibilityLabel={isToday ? t(`${formatted}, bugün`, `${formatted}, today`) : formatted}
                  accessibilityState={{ selected: isSelected }} aria-pressed={isSelected} disabled={disabled}
                  onPress={() => chooseDate(date)} sink={0.1} backgroundColor={isSelected ? p.brand.primary : p.surface}
                  pressedBackgroundColor={isSelected ? p.brand.primaryPressed : p.brand.primarySoft}
                  style={[styles.day, reflow && styles.listDay, {
                    borderColor: isToday && !isSelected ? p.brand.primaryBorder : 'transparent',
                  }]}>
                  <Text style={[styles.dayText, NUMERIC_TEXT_STYLE, { color: isSelected ? p.brand.onPrimary : p.ink,
                    fontWeight: isSelected ? '700' : '500' }]}>{reflow ? formatted : day}</Text>
                </TactilePressable>;
              })}
            </View>
          ))}
        </> : <>
          {mode === 'years' && <Text accessibilityLiveRegion="polite" style={[styles.range, { color: p.inkMuted }]}>{yearPage} – {yearPage + 11}</Text>}
          {(reflow ? options.map((option) => [option]) : Array.from({ length: 4 }, (_, i) => options.slice(i * 3, (i + 1) * 3))).map((row, i) => <View key={i} style={styles.row}>
            {row.map(({ value, label }) => {
              const chosen = value === (mode === 'years' ? year : month);
              return <TactilePressable key={value} testID={`countdown-${mode}-${value}`} accessibilityRole="button"
                accessibilityLabel={mode === 'months' ? monthLong.format(new Date(year, value - 1, 1, 12)) : label}
                accessibilityState={{ selected: chosen }} aria-pressed={chosen} disabled={disabled}
                onPress={() => {
                  if (mode === 'years') { setYear(value); show('months'); }
                  else { setMonth(value); show('days'); }
                }}
                sink={0.05} backgroundColor={chosen ? p.brand.primary : p.bgSecondary}
                pressedBackgroundColor={chosen ? p.brand.primaryPressed : p.brand.primarySoft} style={styles.option}>
                <Text style={[styles.dayText, { color: chosen ? p.brand.onPrimary : p.ink }]}>{label}</Text>
              </TactilePressable>;
            })}
          </View>)}
        </>}
        </CalendarPage>
        <View style={[styles.shortcuts, { borderTopColor: p.divider }]}>
          {([0, 1] as const).map((days) => <TactilePressable key={days} accessibilityRole="button" disabled={disabled}
            onPress={() => chooseDate(dateShortcut(Date.now(), days))} backgroundColor={p.surface} pressedBackgroundColor={p.surfacePressed} style={styles.shortcut}>
            <Text style={[styles.link, { color: p.text.primary }]}>{days === 0 ? t('Bugün', 'Today') : t('Yarın', 'Tomorrow')}</Text>
          </TactilePressable>)}
        </View>
      </View></Collapsible>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {},
  boardGap: { paddingTop: 7 },
  summary: { minHeight: 46, borderWidth: 1, borderRadius: airRadius('box', 9), flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 5 },
  summaryText: { flex: 1, fontSize: 14, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
  toggle: { fontSize: 13, textAlign: 'right', fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
  board: { borderWidth: 1, borderRadius: airRadius('box', 10), padding: 4 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  headerLarge: { alignItems: 'flex-start' },
  headingButtonsLarge: { flexDirection: 'column' },
  dateList: { gap: 4, paddingVertical: 4 },
  listDay: { flex: 0, alignItems: 'flex-start', paddingHorizontal: 10, paddingVertical: 6 },
  headingButtons: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch', gap: 2 },
  selector: { borderRadius: airRadius('key', 7), minHeight: 44, paddingHorizontal: 9, flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', flexShrink: 1 },
  selectorText: { fontSize: 14, fontFamily: FONTS.uiSemiBold, fontWeight: '700' },
  arrow: { width: 44, height: 44, borderWidth: 1, borderRadius: airRadius('key', 7), alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 25, lineHeight: 29 },
  row: { flexDirection: 'row', alignItems: 'center' },
  week: { flex: 1, textAlign: 'center', paddingVertical: 7, fontFamily: FONTS.monoSemiBold, fontSize: 12 },
  day: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: airRadius('key', 7), alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 14, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
  range: { textAlign: 'center', fontSize: 12, paddingVertical: 7, fontFamily: FONTS.mono },
  option: { flex: 1, minHeight: 44, margin: 3, borderRadius: airRadius('key', 7), alignItems: 'center', justifyContent: 'center' },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end', borderTopWidth: 1, marginTop: 4 },
  shortcut: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: airRadius('key', 7) },
  link: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 14 },
});
