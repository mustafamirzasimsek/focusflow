import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { BevelBox, BevelButton } from '@/components/ui/BevelBox';
import { CompletionDial } from '@/components/pomodoro/CompletionDial';
import { DialFlight, type DialSpot } from '@/components/pomodoro/DialFlight';
import { useExitWhenHidden } from '@/components/pomodoro/useExitWhenHidden';
import { MotionReveal, useDialogMotion } from '@/components/ui/MotionReveal';
import { StampCheck } from '@/components/ui/StampCheck';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { attempt } from '@/utils/attempt';
import { feel } from '@/utils/feel';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, MIN_TOUCH_TARGET, NUMERIC_TEXT_STYLE, RADIUS, SPACING, THEME_SHADOWS } from '@/theme/tokens';

const HEADER_TOP = 14;

export interface CompletedSessionSummary {
  minutes: number;
  completedPhase: 'odak';
  nextPhase: 'kisa_mola' | 'uzun_mola';
  nextBreakMinutes: number;
  todoId: string | null;
  todoTitle: string | null;
  todoAlreadyCompleted: boolean;
  streakDays: number;
}

export interface FocusCompleteModalProps {
  summary: CompletedSessionSummary | null;
  onDismiss: () => void;
  onStartBreak: () => void;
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

function FocusCompleteContent({
  summary, onDismiss, onStartBreak, onCompleteLinkedTodo, dialOnScreen, findDial, onDialLift, onDialSeat, onDialHome,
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
  const { height } = useWindowDimensions();
  const dialSize = Math.min(148, Math.max(104, Math.round(height * 0.18)));
  const looking = useRef(false);
  // Kadran sayaçtan pencereye uçar: önce yeri bulunur, uçuş bitince pencerenin kadranı devralır.
  // Yazılar kadran üstlerinden geçtikten sonra gelir.
  const [flies] = useState(dialOnScreen && !motion.reducedMotion);
  const [flight, setFlight] = useState<{ from: DialSpot; to: DialSpot; starting?: boolean } | 'waiting' | 'done'>(flies ? 'waiting' : 'done');
  const text = flies ? { title: 290, summary: 330, actions: 380 } : { title: 60, summary: 110, actions: 160 };
  const land = useCallback(() => { setFlight('done'); onReady(); }, [onReady]);
  useEffect(() => { if (!flies) onReady(); }, [flies, onReady]);
  const spot = useRef<DialSpot | null>(null);
  const lifted = useRef(false);
  const prepareFlight = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    // Pencerenin içeriği değişince kadranın yeri de değişir; dönüş hep son yerinden başlar.
    const to = { x: layout.x + layout.width / 2, y: layout.y + 1 + SPACING.xl + HEADER_TOP + dialSize / 2, size: dialSize };
    spot.current = to;
    if (looking.current || flight !== 'waiting') return;
    looking.current = true;
    findDial((from) => {
      if (!from) { land(); return; }
      lifted.current = true;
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
  const [completed, setCompleted] = useState(summary.todoAlreadyCompleted);
  const [taskStatus, setTaskStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const submitting = useRef(false);
  const longBreak = summary.nextPhase === 'uzun_mola';
  const duration = t(`${summary.minutes} dk`, `${summary.minutes} min`);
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
  const finish = useCallback((starting: boolean) => {
    if (lifted.current) onDialHome(starting);
    if (starting) onStartBreak(); else onDismiss();
    closing.current = false;
  }, [onDialHome, onDismiss, onStartBreak]);
  const leave = useCallback((starting: boolean) => {
    if (closing.current) return;
    // Kadran daha pencereye uçuyor: konar konmaz geri döner.
    if (typeof flight === 'object') { queued.current = starting; return; }
    closing.current = true;
    const from = spot.current;
    const direct = () => { onDialSeat(); finish(starting); };
    if (!lifted.current || !from || motion.reducedMotion) { direct(); return; }
    findDial((to) => {
      if (!to) { direct(); return; }
      onLeave(true);
      setFlight({ from, to, starting });
    });
  }, [findDial, finish, flight, motion.reducedMotion, onDialSeat, onLeave]);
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
    <Modal visible transparent animationType="none" onRequestClose={() => leave(false)}>
      <View style={styles.backdrop}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }, motion.scrim]} />
        <Pressable accessibilityRole="button" focusable={false} tabIndex={-1} aria-hidden accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          accessibilityLabel={t('Kapanış penceresini kapat', 'Close completion modal')}
          onPress={() => leave(false)} style={StyleSheet.absoluteFill} />

        <View onLayout={prepareFlight} style={styles.dialogWrap}>
        <Animated.View accessibilityViewIsModal style={[styles.dialog, THEME_SHADOWS[p.mode].floating, motion.panel]}>
          <BevelBox variant="elevated" backgroundColor={p.surfaceElevated} style={{ borderColor: p.borderSubtle }}>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: Math.max(230, height * 0.87) }}
              contentContainerStyle={styles.inner}>
              <View style={styles.header}>
                <CompletionDial size={dialSize} held={flight !== 'done'} prompt={flies} onSeal={() => feel('seal', settings)} />
                <MotionReveal delay={text.title} from={0} gone={homeward} duration={220} travel={6}>
                  <Text accessibilityRole="header" style={[styles.title, { color: p.ink, fontFamily: FONTS.uiBold }]}>
                    {t('Odak turu tamamlandı', 'Focus session complete')}
                  </Text>
                </MotionReveal>
              </View>

              <MotionReveal delay={text.summary} from={0} gone={homeward} duration={220} travel={7} style={[styles.summary, { backgroundColor: p.bgSecondary, borderColor: p.borderSubtle }]}>
                <View style={styles.metrics}>
                  <Text style={[styles.caption, { color: p.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '500' }]}>
                    {t('Odak süresi', 'Focus time')}
                  </Text>
                  <Text testID="completed-focus-duration" style={[styles.duration, NUMERIC_TEXT_STYLE, { color: p.ink, fontFamily: FONTS.numericBold }]}>
                    {duration}
                  </Text>
                </View>
                {summary.todoId && summary.todoTitle ? (
                  <View style={[styles.linked, { borderTopColor: p.divider }]}>
                    <View style={styles.metrics}>
                      <Text style={[styles.caption, { color: p.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '500' }]}>
                        {t('Bağlı görev', 'Linked task')}
                      </Text>
                      <Text numberOfLines={3} style={[styles.task, { color: p.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
                        {summary.todoTitle}
                      </Text>
                    </View>
                    <TactilePressable accessibilityRole="button"
                      accessibilityLabel={completed ? t('Görev tamamlandı', 'Task completed') : t('Görevi tamamla', 'Complete task')}
                      accessibilityState={{ busy: saving, disabled: saving || completed }} accessibilityLiveRegion="polite"
                      {...OWN_SOUND} disabled={saving || completed} onPress={() => void completeTask()} sink={0.02}
                      backgroundColor={completed ? p.successSoft : p.surface} pressedBackgroundColor={p.surfaceInteractive}
                      style={[styles.taskButton, { borderColor: completed ? p.success : p.borderSubtle }]}>
                      <StampCheck checked={completed} size={20} restBackground={p.surface} />
                      <Text style={[styles.taskButtonText, { color: completed ? p.success : p.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
                        {completed ? t('Görev tamamlandı', 'Task completed')
                          : saving ? t('Kaydediliyor…', 'Saving…') : t('Görevi tamamla', 'Complete task')}
                      </Text>
                    </TactilePressable>
                    {taskStatus === 'error' ? (
                      <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
                        style={{ color: p.danger, fontFamily: FONTS.ui }}>
                        {t('Görev kaydedilemedi. Tekrar dene.', 'Could not save the task. Try again.')}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </MotionReveal>

              <MotionReveal delay={text.actions} from={0} gone={homeward} duration={200} travel={5} style={styles.actions}>
                <Text style={[styles.breakHint, { color: p.inkMuted, fontFamily: FONTS.ui }]}>
                  {t('Mola sen başlatınca başlar.', 'Your break starts when you choose.')}
                </Text>
                <BevelButton accessibilityRole="button" accessibilityLabel={breakLabel}
                  onPress={() => leave(true)}
                  backgroundColor={p.brand.primary} pressedBackgroundColor={p.brand.primaryPressed}
                  contentStyle={styles.breakButton}>
                  <Text style={{ color: p.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700', fontSize: 15 }}>{breakLabel}</Text>
                </BevelButton>
                <Pressable accessibilityRole="button" onPress={() => leave(false)} style={({ pressed }) => [styles.dismiss, { opacity: pressed ? 0.7 : 1 }]}>
                  <Text style={{ color: p.inkMuted, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }}>{t('Şimdilik kapat', 'Dismiss for now')}</Text>
                </Pressable>
              </MotionReveal>
            </ScrollView>
          </BevelBox>
        </Animated.View>
        </View>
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
  return <FocusCompleteContent key={`${shown.todoId}-${shown.nextPhase}`} summary={shown} motion={motion} onLeave={setLeaving} onReady={open} {...props} />;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.lg },
  dialogWrap: { width: '100%', maxWidth: 430 },
  dialog: { width: '100%' },
  inner: { padding: SPACING.xl, gap: SPACING.lg },
  header: { alignItems: 'center', gap: 14, paddingTop: HEADER_TOP },
  title: { fontSize: 21, lineHeight: 27, fontWeight: '700', textAlign: 'center' },
  summary: { borderWidth: 1, borderRadius: RADIUS.md, padding: SPACING.md, gap: SPACING.md },
  metrics: { gap: 3 },
  caption: { fontSize: 12, lineHeight: 17 },
  duration: { fontSize: 27, lineHeight: 33 },
  linked: { borderTopWidth: 1, paddingTop: SPACING.sm, gap: SPACING.sm },
  task: { fontSize: 15, lineHeight: 20 },
  taskButton: { minHeight: MIN_TOUCH_TARGET, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderRadius: RADIUS.sm },
  taskButtonText: { flexShrink: 1, fontSize: 14 },
  actions: { gap: SPACING.xs },
  breakHint: { fontSize: 13, lineHeight: 18, marginBottom: SPACING.xs },
  breakButton: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', alignItems: 'center' },
  dismiss: { minHeight: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.sm },
});
