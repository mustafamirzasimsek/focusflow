import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, AppState, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  useWindowDimensions, type LayoutChangeEvent,
} from 'react-native';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { BevelBox, BevelButton } from '@/components/ui/BevelBox';
import { Collapsible } from '@/components/ui/Collapsible';
import { FRAMED_FIELD } from '@/components/ui/framedField';
import { CompletionDial } from '@/components/pomodoro/CompletionDial';
import { CompletionSky } from '@/components/openAir/CompletionSky';
import { DialFlight, type DialSpot } from '@/components/pomodoro/DialFlight';
import { focusTitle } from '@/components/onboarding/dialogKeys';
import { useExitWhenHidden } from '@/components/pomodoro/useExitWhenHidden';
import { MotionReveal, useDialogMotion } from '@/components/ui/MotionReveal';
import { RollLabel } from '@/components/ui/RollLabel';
import { SelectChip } from '@/components/ui/SelectChip';
import { StampCheck } from '@/components/ui/StampCheck';
import { StrikeText } from '@/components/ui/StrikeText';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { attempt } from '@/utils/attempt';
import { feel } from '@/utils/feel';
import { extraMinutes, keyboardLift, MAX_EXTRA_MINUTES, MAX_RESUME_NOTE, minutesSince, msUntilNextMinute } from '@/utils/finishWindow';
import { triggerSelectHaptic } from '@/utils/haptics';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { MOTION_CURVES, MOTION_DURATIONS } from '@/theme/motion';
import { useOpenAir } from '@/theme/openAir/useOpenAir';
import { useAppTheme } from '@/theme/ThemeContext';
import { ultraSurface } from '@/theme/ultraMaterial';
import { FONTS, insetRadius, MIN_TOUCH_TARGET, NUMERIC_TEXT_STYLE, RADIUS, SPACING, THEME_SHADOWS } from '@/theme/tokens';

const HEADER_TOP = 14;
/** Açık Hava: gökkuşağının açılma süresi. */
const DAWN_MS = 1100;
/** Damgalanan görevin üstü çizildikten sonra not alanı kapanır. */
const NOTE_FOLD_MS = 400;
/** Sayaçtaki bir tuşa basan parmak, o anda açılan pencerenin arkasına değip onu kapatmasın. */
const HURRY_MS = 450;

export interface CompletedSessionSummary {
  minutes: number;
  /** Sürenin dolduğu an. */
  endedAt: number;
  completedPhase: 'odak';
  nextPhase: 'kisa_mola' | 'uzun_mola';
  nextBreakMinutes: number;
  todoId: string | null;
  todoTitle: string | null;
  todoAlreadyCompleted: boolean;
  /** Görevde duran "nerede kaldın" yazısı. */
  resumeNote: string;
  streakDays: number;
}

export interface FocusCompleteModalProps {
  summary: CompletedSessionSummary | null;
  onDismiss: () => void;
  onStartBreak: () => void;
  /** Kapanırken ve uygulama arka plana geçince çağrılır; pencere açıkken başka hiçbir şey yazılmaz. */
  onKeep: (extraMinutes: number, resumeNote: string) => void;
  onCompleteLinkedTodo: (todoId: string) => Promise<boolean>;
  /** Kadran şu an ekranda: bitiş onun uçuşuyla başlar. */
  dialOnScreen: boolean;
  /** Sayaç kadranının ekrandaki yeri; bulunamazsa `null`. */
  findDial: (found: (spot: DialSpot | null) => void) => void;
  /** Kadran yerinden kalktı: sayaçtaki kopyası gizlenir. */
  onDialLift: () => void;
  /** Dönen kadran yerine oturdu; sayaçtaki kopya altında belirir. */
  onDialSeat: () => void;
  /** Kadran yerinde: ışık buradan devam eder. `starting`, molanın hemen başlayacağını söyler. */
  onDialHome: (starting: boolean) => void;
}

/** Süre dolalı geçen zaman için saat: saniye saymaz, her tam dakikada bir ve uygulamaya dönünce bakar. */
function useMinuteClock(endedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> = setTimeout(look, msUntilNextMinute(endedAt, Date.now()));
    function look() {
      clearTimeout(timer);
      const at = Date.now();
      setNow(at);
      timer = setTimeout(look, msUntilNextMinute(endedAt, at));
    }
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') look(); });
    return () => { clearTimeout(timer); listener.remove(); };
  }, [endedAt]);
  return now;
}

/**
 * Yazı alanı klavyenin arkasında kalacaksa pencere yalnız o kadar yukarı kayar. Hiçbir parça yeniden kurulmaz
 * ve boyu değişmez; yoksa kadran damgasını yeniden oynar.
 */
function useKeyboardLift(reducedMotion: boolean) {
  const field = useRef<React.ComponentRef<typeof View>>(null);
  const lift = useSharedValue(0);
  const wanted = useRef(0);
  const typing = useRef(false);
  const leaving = useRef(false);
  /** Alanın alt kenarı, pencere kaymamışken. */
  const bottom = useRef<number | null>(null);
  /** Klavyenin üst kenarı. Yerelde klavye olayı söyler, web'de görünen alandan okunur. */
  const keyboardTop = useRef<number | null>(null);

  const settle = useCallback(() => {
    if (leaving.current) return;
    const viewport = Platform.OS === 'web' && typeof window !== 'undefined' ? window.visualViewport : null;
    const visible = viewport ? viewport.offsetTop + viewport.height : keyboardTop.current;
    const next = typing.current && bottom.current !== null && visible !== null ? keyboardLift(bottom.current, visible) : 0;
    if (next === wanted.current) return;
    const rising = next > wanted.current;
    wanted.current = next;
    lift.set(reducedMotion ? next : withTiming(next, {
      duration: rising ? MOTION_DURATIONS.expand : MOTION_DURATIONS.collapse,
      easing: rising ? MOTION_CURVES.enter : MOTION_CURVES.move,
      reduceMotion: ReduceMotion.Never,
    }));
  }, [lift, reducedMotion]);
  const measure = useCallback(() => {
    if (!typing.current) return;
    field.current?.measureInWindow((_x, y, _width, height) => {
      bottom.current = y + height + lift.get();
      settle();
    });
  }, [lift, settle]);
  const setTyping = useCallback((next: boolean) => {
    typing.current = next;
    if (next) measure(); else settle();
  }, [measure, settle]);
  /** Pencere çekilirken olduğu yerde kalır; kaymış olduğu miktarı döndürür. */
  const hold = useCallback(() => {
    leaving.current = true;
    cancelAnimation(lift);
    return lift.get();
  }, [lift]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const viewport = typeof window === 'undefined' ? null : window.visualViewport;
      viewport?.addEventListener('resize', settle);
      viewport?.addEventListener('scroll', settle);
      return () => {
        viewport?.removeEventListener('resize', settle);
        viewport?.removeEventListener('scroll', settle);
      };
    }
    const shown = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', ({ endCoordinates }) => {
      keyboardTop.current = endCoordinates.screenY;
      measure();
    });
    const hidden = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      keyboardTop.current = null;
      settle();
    });
    return () => { shown.remove(); hidden.remove(); };
  }, [measure, settle]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.get() }] }));
  return { field, style, measure, setTyping, hold };
}

function FocusCompleteContent({
  summary, onDismiss, onStartBreak, onKeep, onCompleteLinkedTodo, dialOnScreen, findDial, onDialLift, onDialSeat, onDialHome,
  motion, onLeave, onReady,
}: Omit<FocusCompleteModalProps, 'summary'> & {
  summary: CompletedSessionSummary;
  motion: ReturnType<typeof useDialogMotion>;
  /** Pencere çekilmeye başlar; `false` gelince kapanış bitmiştir. */
  onLeave: (leaving: boolean) => void;
  /** Kadranın yeri bulundu ya da beklenmiyor: pencere açılmaya başlar. */
  onReady: () => void;
}) {
  const { palette: p, settings } = useAppTheme();
  const { t } = useI18n();
  const material = useMaterial();
  const { width, height } = useWindowDimensions();
  // Web'de klavye pencereyi kısaltır; kadran ve kutu buna uymaz. Yalnız ekran dönünce ya da uzayınca yeniden ölçülür.
  const [room, setRoom] = useState({ width, height });
  if (room.width !== width || height > room.height) setRoom({ width, height });
  const dialSize = Math.min(148, Math.max(104, Math.round(room.height * 0.18)));
  // Android'de klavye pencerenin zeminini de kısaltır; zemin boyunu korur, pencere ortasından oynamaz.
  const [stage, setStage] = useState({ room: '', height: 0 });
  const roomKey = `${width}x${height}`;
  const air = useOpenAir();
  const dawn = useSharedValue(0);
  const seal = useCallback(() => {
    feel('seal', settings);
    dawn.set(motion.reducedMotion ? 1 : withTiming(1, { duration: DAWN_MS, easing: MOTION_CURVES.enter, reduceMotion: ReduceMotion.Never }));
  }, [dawn, motion.reducedMotion, settings]);
  const { field, style: lifted, measure, setTyping, hold } = useKeyboardLift(motion.reducedMotion);
  const looking = useRef(false);
  const [openedAt] = useState(() => performance.now());
  // Kadran sayaçtan pencereye uçar: önce yeri bulunur, uçuş bitince pencerenin kadranı devralır.
  // Yazılar kadran üstlerinden geçtikten sonra gelir.
  const [flies] = useState(dialOnScreen && !motion.reducedMotion);
  const [flight, setFlight] = useState<{ from: DialSpot; to: DialSpot; starting?: boolean } | 'waiting' | 'done'>(flies ? 'waiting' : 'done');
  const text = flies ? { title: 290, summary: 330, actions: 380 } : { title: 60, summary: 110, actions: 160 };
  const titleRef = useRef<React.ComponentRef<typeof Text>>(null);
  useEffect(() => focusTitle(titleRef.current), []);
  const land = useCallback(() => { setFlight('done'); onReady(); }, [onReady]);
  useEffect(() => { if (!flies) onReady(); }, [flies, onReady]);
  const spot = useRef<DialSpot | null>(null);
  const dialLifted = useRef(false);
  const prepareFlight = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    // Pencerenin içeriği değişince kadranın yeri de değişir; dönüş hep son yerinden başlar.
    const to = { x: layout.x + layout.width / 2, y: layout.y + 1 + SPACING.xl + HEADER_TOP + dialSize / 2, size: dialSize };
    spot.current = to;
    measure();
    if (looking.current || flight !== 'waiting') return;
    looking.current = true;
    findDial((from) => {
      if (!from) { land(); return; }
      dialLifted.current = true;
      setFlight((now) => now !== 'waiting' ? now : { from, to });
      onReady();
    });
  };
  // Sayaçtaki kadran ancak uçan kopya ekrana çizildikten sonra gizlenir; arada kadransız kare kalmaz.
  const outward = typeof flight === 'object' && flight.starting === undefined;
  useEffect(() => {
    if (!outward) return;
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(onDialLift); });
    return () => cancelAnimationFrame(frame);
  }, [onDialLift, outward]);
  // Yer bulunamazsa kadran beklemeden pencerede belirir.
  useEffect(() => {
    if (flight !== 'waiting') return;
    const timer = setTimeout(land, 350);
    return () => clearTimeout(timer);
  }, [flight, land]);
  // Süre dolduktan sonra çalışmaya devam ettiyse o dakikalar eklenebilir. Dokunulan sayı donar, saat işlemeye devam eder.
  const now = useMinuteClock(summary.endedAt);
  const [taken, setTaken] = useState(0);
  const offered = taken || extraMinutes(summary.endedAt, now);
  const overdue = minutesSince(summary.endedAt, now);
  const [note, setNote] = useState(summary.resumeNote);
  const [framed, setFramed] = useState(false);
  const [noteOpen, setNoteOpen] = useState(!summary.todoAlreadyCompleted);
  const noteInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const kept = useRef({ extra: 0, note: summary.resumeNote, done: false });
  const [extraStored, setExtraStored] = useState(false);
  const caption = taken > 0 ? t('Odak süresi', 'Focus time')
    : offered > 0 ? t('Devam ettin mi?', 'Kept going?')
    : overdue <= MAX_EXTRA_MINUTES ? t('Odak süresi', 'Focus time')
    : overdue < 120 ? t(`Süre dolalı ${overdue} dakika oldu`, `Time was up ${overdue} minutes ago`)
    : t(`Süre dolalı ${Math.floor(overdue / 60)} saat oldu`, `Time was up ${Math.floor(overdue / 60)} hours ago`);
  const extraNews = t('Süre dolduktan sonra devam ettiysen o dakikaları da ekleyebilirsin.', 'If you kept going after the time was up, you can add those minutes too.');
  const canAdd = offered > 0;
  useEffect(() => {
    // Sayı her dakika değişir ama ekran okuyucu bunu bir kez söyler. Diğerlerinde aşağıdaki satır söyler.
    if (canAdd && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(extraNews);
  }, [canAdd, extraNews]);
  const toggleExtra = () => {
    if (extraStored) return;
    void triggerSelectHaptic(settings.hapticsEnabled);
    const next = taken ? 0 : offered;
    kept.current.extra = next;
    setTaken(next);
  };
  const [completed, setCompleted] = useState(summary.todoAlreadyCompleted);
  const justCompleted = completed && noteOpen;
  useEffect(() => {
    if (!justCompleted) return;
    const fold = setTimeout(() => {
      noteInput.current?.blur();
      setNoteOpen(false);
    }, NOTE_FOLD_MS);
    return () => clearTimeout(fold);
  }, [justCompleted]);
  const [taskStatus, setTaskStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const submitting = useRef(false);
  const longBreak = summary.nextPhase === 'uzun_mola';
  const total = summary.minutes + taken;
  const duration = t(`${total} dk`, `${total} min`);
  const breakLabel = longBreak
    ? t(`Uzun molayı başlat (${summary.nextBreakMinutes} dk)`, `Start long break (${summary.nextBreakMinutes} min)`)
    : t(`Molayı başlat (${summary.nextBreakMinutes} dk)`, `Start break (${summary.nextBreakMinutes} min)`);
  const saving = taskStatus === 'saving';
  const homeward = typeof flight === 'object' && flight.starting !== undefined;

  const completeTask = async () => {
    if (!summary.todoId || completed || submitting.current) return;
    submitting.current = true;
    setTaskStatus('saving');
    const { todoId } = summary;
    await attempt(async () => {
      const ok = await onCompleteLinkedTodo(todoId);
      if (ok) setCompleted(true);
      setTaskStatus(ok ? 'idle' : 'error');
    }, () => { submitting.current = false; }, () => setTaskStatus('error'));
  };

  // Kadran geldiği yere döner: pencere çekilir, dolu kadran yuvasına oturur, sonra mola başlar ya da
  // kadran yeni süreye kurulur. Sayaç görünmüyorsa pencere doğrudan kapanır.
  const closing = useRef(false);
  const queued = useRef<boolean | null>(null);
  const keep = useCallback(() => {
    const { extra, note: written } = kept.current;
    kept.current.extra = 0;
    onKeep(extra, written);
    return extra > 0;
  }, [onKeep]);
  // Uygulama arka planda kapanabilir. Eklenen dakikalar ve yazı orada kaybolmasın; yazılan dakika artık geri alınmaz.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !kept.current.done && keep()) setExtraStored(true);
    });
    return () => listener.remove();
  }, [keep]);
  const finish = useCallback((starting: boolean) => {
    if (dialLifted.current) onDialHome(starting);
    if (!kept.current.done) {
      kept.current.done = true;
      keep();
    }
    if (starting) onStartBreak(); else onDismiss();
    closing.current = false;
  }, [keep, onDialHome, onDismiss, onStartBreak]);
  const leave = useCallback((starting: boolean) => {
    if (closing.current) return;
    // Kadran daha pencereye uçuyor: konar konmaz geri döner.
    if (typeof flight === 'object') { queued.current = starting; return; }
    closing.current = true;
    // Klavye kapanırken pencere aşağı kaymaz; kadran, gözün onu bıraktığı yerden yola çıkar.
    const raised = hold();
    noteInput.current?.blur();
    const from = spot.current && { ...spot.current, y: spot.current.y - raised };
    const direct = () => { onDialSeat(); finish(starting); };
    if (!dialLifted.current || !from || motion.reducedMotion) { direct(); return; }
    findDial((to) => {
      if (!to) { direct(); return; }
      onLeave(true);
      setFlight({ from, to, starting });
    });
  }, [findDial, finish, flight, hold, motion.reducedMotion, onDialSeat, onLeave]);
  useEffect(() => {
    if (flight !== 'done' || queued.current === null) return;
    const starting = queued.current;
    queued.current = null;
    leave(starting);
  }, [flight, leave]);
  const seated = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settle = useCallback((starting: boolean) => {
    clearTimeout(seated.current);
    queued.current = null;
    finish(starting);
    setFlight('done');
    onLeave(false);
  }, [finish, onLeave]);
  const home = useCallback(() => {
    if (typeof flight !== 'object' || flight.starting === undefined) return;
    const { starting } = flight;
    onDialSeat();
    // İki kadran bir an üst üste durur; aradan boş kare geçmez.
    seated.current = setTimeout(() => settle(starting), 34);
  }, [flight, onDialSeat, settle]);
  useExitWhenHidden(
    () => (typeof flight === 'object' && flight.starting !== undefined ? flight.starting : queued.current),
    (starting) => { onDialSeat(); settle(starting); },
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => leave(false)} aria-label={t('Odak turu tamamlandı', 'Focus session complete')}>
      <View style={[styles.backdrop, stage.room === roomKey && { minHeight: stage.height }]}
        onLayout={Platform.OS === 'web' ? undefined : ({ nativeEvent: { layout } }) => {
          setStage((known) => known.room === roomKey && known.height >= layout.height ? known : { room: roomKey, height: layout.height });
        }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }, motion.scrim]} />
        <Pressable accessibilityRole="button" focusable={false} tabIndex={-1} aria-hidden accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          accessibilityLabel={t('Pencereyi kapat', 'Close window')}
          onPress={() => { if (performance.now() - openedAt > HURRY_MS) leave(false); }} style={StyleSheet.absoluteFill} />

        <Animated.View onLayout={prepareFlight} style={[styles.dialogWrap, lifted]}>
        <Animated.View accessibilityViewIsModal style={[styles.dialog, THEME_SHADOWS[p.mode].floating, motion.panel]}>
          <BevelBox variant="elevated" backgroundColor={p.surfaceElevated} style={{ borderColor: p.borderSubtle }}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ maxHeight: Math.max(230, room.height * 0.87) }}
              contentContainerStyle={styles.inner}>
              {air && <CompletionSky dark={p.isDark} sun={SPACING.xl + HEADER_TOP + dialSize / 2} base={SPACING.xl + HEADER_TOP + dialSize + 6} dawn={dawn} />}
              <View style={styles.header}>
                <CompletionDial size={dialSize} held={flight !== 'done'} prompt={flies} onSeal={seal} />
                <MotionReveal delay={text.title} from={0} gone={homeward} duration={220} travel={6}>
                  <Text ref={titleRef} accessibilityRole="header" style={[styles.title, { color: p.ink, fontFamily: FONTS.uiBold }]}>
                    {t('Odak turu tamamlandı', 'Focus session complete')}
                  </Text>
                </MotionReveal>
              </View>

              <MotionReveal delay={text.summary} from={0} gone={homeward} duration={220} travel={7} style={[styles.summary, { backgroundColor: p.bgSecondary, borderColor: p.borderSubtle }]}>
                <View style={styles.durationRow}>
                  <View style={styles.metrics}>
                    <RollLabel height={17} align="flex-start" text={caption}
                      textStyle={[styles.caption, { color: p.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '500' }]} />
                    <Text testID="completed-focus-duration" style={[styles.duration, NUMERIC_TEXT_STYLE, { color: p.ink, fontFamily: FONTS.numericBold }]}>
                      {duration}
                    </Text>
                  </View>
                  {canAdd ? (
                    <MotionReveal from={0} travel={6}>
                      <SelectChip rolls testID="extra-minutes" selected={taken > 0} onPress={toggleExtra}
                        label={taken > 0 ? t(`+${offered} dk eklendi`, `${offered} min added`) : t(`+${offered} dk ekle`, `Add ${offered} min`)}
                        accessibilityLabel={extraStored ? t(`${offered} dakika eklendi.`, `${offered} minutes added.`) : taken > 0
                          ? t(`${offered} dakika eklendi. Geri almak için dokun.`, `${offered} minutes added. Tap to take them back.`)
                          : t(`Süre dolduktan sonraki ${offered} dakikayı ekle`, `Add the ${offered} minutes after the time was up`)}
                        disabled={extraStored}
                        accent={p.text.success} accentSoft={p.successSoft} accentBorder={p.success}
                        style={styles.extraChip} textStyle={NUMERIC_TEXT_STYLE} />
                    </MotionReveal>
                  ) : null}
                  <Text accessibilityLiveRegion="polite" style={styles.spoken}>{canAdd && Platform.OS !== 'ios' ? extraNews : ''}</Text>
                </View>
                {summary.todoId && summary.todoTitle ? (
                  <View style={[styles.linked, { borderTopColor: p.borderSubtle }]}>
                    <Collapsible open={noteOpen} style={styles.noteRoom}>
                      <View ref={field} collapsable={false} {...ultraSurface(p.mode, 'recessed')}
                        style={[styles.noteBox, material.well, { backgroundColor: p.surface, borderColor: framed ? p.brand.primary : p.borderSubtle }]}>
                        <TextInput {...FRAMED_FIELD}
                          ref={noteInput}
                          testID="resume-note"
                          value={note}
                          onChangeText={(next) => { kept.current.note = next; setNote(next); }}
                          onFocus={() => { setFramed(true); setTyping(true); }}
                          onBlur={() => { setFramed(false); setTyping(false); }}
                          placeholder={t('Nerede kaldın? (isteğe bağlı)', 'Where did you stop? (optional)')}
                          placeholderTextColor={p.inkSubtle}
                          accessibilityLabel={t('Nerede kaldın? (isteğe bağlı)', 'Where did you stop? (optional)')}
                          maxLength={MAX_RESUME_NOTE}
                          returnKeyType="done"
                          style={[styles.noteInput, { color: p.ink, fontFamily: FONTS.ui }]}
                        />
                      </View>
                    </Collapsible>
                    <View style={styles.taskRow}>
                      <View style={styles.metrics}>
                        <Text style={[styles.caption, { color: p.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '500' }]}>
                          {t('Bağlı görev', 'Linked task')}
                        </Text>
                        <StrikeText numberOfLines={2} done={completed} color={p.ink}
                          style={[styles.task, { fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
                          {summary.todoTitle}
                        </StrikeText>
                      </View>
                      <TactilePressable accessibilityRole="button"
                        accessibilityLabel={completed ? t('Görev tamamlandı', 'Task completed')
                          : saving ? t('Kaydediliyor…', 'Saving…') : t('Görevi tamamla', 'Complete task')}
                        accessibilityState={{ busy: saving, disabled: saving || completed }} aria-busy={saving} accessibilityLiveRegion="polite"
                        {...OWN_SOUND} disabled={saving || completed} onPress={() => void completeTask()} sink={0.08}
                        style={styles.stampHit}>
                        {/* Kayıt sürerken kutu basılı kalır; işaret, kayıt tamamlanınca iner. */}
                        <StampCheck checked={completed} pressed={saving} size={24} restBackground={p.surface} />
                      </TactilePressable>
                    </View>
                    {taskStatus === 'error' ? (
                      <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
                        style={[styles.taskError, { color: p.text.danger, fontFamily: FONTS.ui }]}>
                        {t('Görev kaydedilemedi. Tekrar dene.', 'Could not save the task. Try again.')}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </MotionReveal>

              <MotionReveal delay={text.actions} from={0} gone={homeward} duration={200} travel={5} style={styles.actions}>
                <BevelButton accessibilityRole="button" accessibilityLabel={breakLabel}
                  accessibilityHint={t('Mola sen başlatınca başlar.', 'Your break starts when you choose.')}
                  onPress={() => leave(true)}
                  backgroundColor={p.brand.primary} pressedBackgroundColor={p.brand.primaryPressed}
                  contentStyle={styles.breakButton}>
                  <Text style={{ color: p.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 15 }}>{breakLabel}</Text>
                </BevelButton>
                <Pressable accessibilityRole="button" onPress={() => leave(false)} style={({ pressed }) => [styles.dismiss, { opacity: pressed ? 0.7 : 1 }]}>
                  <Text style={{ color: p.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }}>{t('Şimdilik kapat', 'Close for now')}</Text>
                </Pressable>
              </MotionReveal>
            </ScrollView>
          </BevelBox>
        </Animated.View>
        </Animated.View>
        {typeof flight === 'object' && (
          <DialFlight key={flight.starting === undefined ? 'out' : 'home'} from={flight.from} to={flight.to}
            home={homeward} onLand={flight.starting === undefined ? land : home} />
        )}
      </View>
    </Modal>
  );
}

export function FocusCompleteModal({ summary, ...props }: FocusCompleteModalProps) {
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(false);
  if (ready && !summary) setReady(false);
  const open = useCallback(() => setReady(true), []);
  const motion = useDialogMotion(summary !== null && !leaving, 'standard', summary !== null && props.dialOnScreen && !ready);
  // Pencere kapanırken özetin yazıları ekranda kalsın diye son özet tutulur.
  const [shown, setShown] = useState(summary);
  if (summary && summary !== shown) setShown(summary);
  if ((!motion.mounted && !leaving) || !shown) return null;
  return <FocusCompleteContent key={shown.endedAt} summary={shown} motion={motion} onLeave={setLeaving} onReady={open} {...props} />;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg },
  dialogWrap: { width: '100%', maxWidth: 430 },
  dialog: { width: '100%' },
  inner: { padding: SPACING.xl, gap: SPACING.lg },
  header: { alignItems: 'center', gap: 14, paddingTop: HEADER_TOP },
  title: { fontSize: 21, lineHeight: 27, fontWeight: '700', textAlign: 'center' },
  summary: { borderWidth: 1, borderRadius: RADIUS.md, padding: SPACING.md, gap: SPACING.md },
  durationRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  metrics: { flex: 1, minWidth: 0, gap: 3 },
  caption: { fontSize: 12, lineHeight: 17 },
  // Yazı "ekle"den "eklendi"ye dönerken çipin kenarı oynamaz.
  extraChip: { minWidth: 114 },
  duration: { fontSize: 27, lineHeight: 33 },
  spoken: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 },
  linked: { borderTopWidth: 1, paddingTop: SPACING.sm },
  // Aradaki boşluk alanın içindedir; alan kapanırken görev satırı son anda sıçramaz.
  noteRoom: { paddingBottom: SPACING.sm },
  noteBox: { height: MIN_TOUCH_TARGET, borderWidth: 1, borderRadius: RADIUS.sm, justifyContent: 'center' },
  // 16 punto: iPhone tarayıcısı daha küçük yazılı alana odaklanınca sayfayı büyütür.
  noteInput: {
    flex: 1, width: '100%', fontSize: 16, paddingHorizontal: 11, paddingVertical: 0, borderRadius: insetRadius('sm', 1),
    outlineWidth: 0, outlineColor: 'transparent',
  },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  task: { fontSize: 15, lineHeight: 20 },
  taskError: { marginTop: SPACING.sm },
  // Kutu 24, dokunma alanı 44 pt: fark dışarı taşar ki kutunun kenarı üstündeki alanla hizalı dursun.
  stampHit: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, marginRight: -(MIN_TOUCH_TARGET - 24) / 2, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: SPACING.xs },
  breakButton: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', alignItems: 'center' },
  dismiss: { minHeight: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.sm },
});
