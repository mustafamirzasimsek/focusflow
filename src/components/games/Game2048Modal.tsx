import { ultraSurface } from '@/theme/ultraMaterial';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { RollingText } from '@/components/ui/RollingText';
import { feel } from '@/utils/feel';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useDialogMotion } from '@/components/ui/MotionReveal';
import { shieldTaps } from '@/components/ui/TapShield';
import { usePomodoroSeconds } from '@/context/AppDataContext';
import { useI18n } from '@/i18n/useI18n';
import { useMotionPreference } from '@/theme/motion';
import { SheetSky } from '@/components/openAir/Backdrop';
import { JELLY_INK, jellyTile } from '@/components/openAir/jellyTile';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS, tracking } from '@/theme/tokens';
import { isGameOver2048, newGame2048, planMove2048, type Direction2048, type Game2048, type MovePlan2048 } from '@/utils/game2048';
import { formatCountdown } from '@/utils/pomodoroHelpers';

const BEST_SCORE_KEY = '@butino/2048/best_v1';
const GAP = 5;
const BOARD_INSET = 6;
const MOVE_MS = 155;

type Ticket = { serial: number; plan: MovePlan2048 };

const directions: { direction: Direction2048; tr: string; en: string }[] = [
  { direction: 'left', tr: 'Sola kaydır', en: 'Swipe left' },
  { direction: 'up', tr: 'Yukarı kaydır', en: 'Swipe up' },
  { direction: 'down', tr: 'Aşağı kaydır', en: 'Swipe down' },
  { direction: 'right', tr: 'Sağa kaydır', en: 'Swipe right' },
];

function BoardTile({ value, from, to, cell, slide, arrival, accent, moving }: {
  value: number; from: number; to: number; cell: number;
  slide: SharedValue<number>; arrival: SharedValue<number>; accent: boolean; moving: boolean;
}) {
  const { palette } = useAppTheme();
  const pitch = cell + GAP;
  const sx = (from % 4) * pitch;
  const sy = Math.floor(from / 4) * pitch;
  const dx = (to % 4) * pitch - sx;
  const dy = Math.floor(to / 4) * pitch - sy;
  const motion = useAnimatedStyle(() => {
    if (moving) return { transform: [{ translateX: dx * slide.get() }, { translateY: dy * slide.get() }] };
    const progress = accent ? arrival.get() : 1;
    return {
      transform: [{ scale: accent ? 0.86 + 0.14 * progress + 0.1 * Math.sin(Math.PI * progress) : 1 }],
    };
  }, [accent, arrival, dx, dy, moving, slide]);
  const air = isOpenAir(palette.mode);
  const saturated = value >= 32;
  const backgroundColor = saturated ? palette.brand.primary
    : value >= 4 ? palette.brand.primarySoft : value ? palette.surfaceElevated : palette.bgSecondary;
  return (
    <Animated.View
      testID={moving ? '2048-moving-' + from : '2048-cell-' + from}
      style={[styles.tile, { width: cell, height: cell, left: sx, top: sy, backgroundColor,
        borderColor: saturated ? palette.brand.primaryBorder : palette.borderSubtle }, air && jellyTile(value, cell, palette.isDark), motion]}
    >
      {value ? <Text style={[styles.number, NUMERIC_TEXT_STYLE, { fontSize: value > 999 ? 17 : 23,
        color: air ? JELLY_INK : saturated ? palette.brand.onPrimary : palette.ink, fontFamily: FONTS.numericBold }]}>{value}</Text> : null}
    </Animated.View>
  );
}

/** Moladan kalan süre. Saniyede bir yalnız bu yazı yeniden çizilir, tahta çizilmez. */
function BreakLeft({ running }: { running: boolean }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const seconds = usePomodoroSeconds(running);
  // Mola bitip pencere kapanırken sayaç çoktan odağın süresini gösterir; burada sıfırda durur.
  const time = formatCountdown(running ? seconds : 0);
  return (
    <Text testID="2048-break-left" accessibilityRole="timer" accessibilityLabel={t(`Moladan kalan ${time}`, `Break time left ${time}`)}
      style={[styles.kicker, NUMERIC_TEXT_STYLE, { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold }]}>
      {t(`MOLA · ${time}`, `BREAK · ${time}`)}
    </Text>
  );
}

/** Sayaç ekranı her saniye yeniden çizilir; oyun yalnız kendi değişince çizilir. */
export const Game2048Modal = React.memo(function Game2048Modal({ visible, breakRunning, onClose }: {
  visible: boolean;
  /** Süren bir mola var: başlık kalan süreyi gösterir. */
  breakRunning: boolean;
  onClose: () => void;
}) {
  const { palette, settings } = useAppTheme();
  const air = isOpenAir(palette.mode);
  const material = useMaterial();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const { width, height } = useWindowDimensions();
  const [state, setState] = useState(() => ({ game: newGame2048(), best: 0 }));
  const { game, best } = state;
  const [bestLoaded, setBestLoaded] = useState(false);
  // Pencere kapanırken başlık değişmez.
  const [timed, setTimed] = useState(breakRunning);
  if (visible && timed !== breakRunning) setTimed(breakRunning);
  const [moving, setMoving] = useState<Ticket | null>(null);
  // Mola bitince pencere dışarıdan kapanır: kayan taş önce yerine oturur, pencere sonra çekilir.
  const motion = useDialogMotion(visible || moving !== null);
  const [accents, setAccents] = useState<number[]>([]);
  const queue = useRef<Ticket | null>(null);
  const currentGame = useRef(game);
  const serial = useRef(0);
  const acceptsInput = useRef(false);
  const panel = useRef<React.ComponentRef<typeof Animated.View>>(null);
  const slide = useSharedValue(0);
  const arrival = useSharedValue(1);
  const over = isGameOver2048(game.board);
  const won = game.board.some((tile) => tile >= 2048);
  const boardSize = Math.min(320, Math.max(192, width - 62), Math.max(192, height - 270));
  const cell = (boardSize - 2 * (BOARD_INSET + 1) - 3 * GAP) / 4;

  useEffect(() => {
    if (!visible || bestLoaded) return;
    let active = true;
    void AsyncStorage.getItem(BEST_SCORE_KEY).then((value) => {
      const stored = Number(value);
      if (active && Number.isSafeInteger(stored) && stored >= 0) {
        setState((current) => ({ ...current, best: Math.max(current.best, stored) }));
      }
    }).catch(() => undefined).finally(() => { if (active) setBestLoaded(true); });
    return () => { active = false; };
  }, [visible, bestLoaded]);

  useEffect(() => {
    if (!bestLoaded || best === 0) return;
    void AsyncStorage.setItem(BEST_SCORE_KEY, String(best)).catch(() => undefined);
  }, [best, bestLoaded]);

  // Taşlar kayarken gelen hamle kaybolmaz, taşlar yerine oturunca oynanır.
  const waiting = useRef<Direction2048 | null>(null);
  const commit = useCallback((next: Game2048) => {
    // Birleşen taşların sesi büyüdükçe bir basamak yükselir.
    const gained = next.score - currentGame.current.score;
    if (gained > 0) feel('merge', settings, gained >= 64 ? 2 : gained >= 12 ? 1 : 0);
    currentGame.current = next;
    setState((previous) => ({ game: next, best: Math.max(previous.best, next.score) }));
  }, [settings]);

  const settle = useCallback((token: number, animateArrival: boolean) => {
    const ticket = queue.current;
    if (!ticket || ticket.serial !== token) return;
    queue.current = null;
    cancelAnimation(arrival);
    arrival.set(animateArrival ? 0 : 1);
    setAccents(animateArrival ? ticket.plan.arrivals : []);
    setMoving(null);
    commit(ticket.plan.game);
    if (animateArrival) {
      arrival.set(withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }));
    }
  }, [arrival, commit]);

  useEffect(() => {
    if (!moving) return;
    const token = moving.serial;
    slide.set(withTiming(1, { duration: MOVE_MS, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(settle, token, true);
    }));
    return () => cancelAnimation(slide);
  }, [moving, settle, slide]);

  // Kayma yarıda kalırsa pencere yine de açık kalmaz.
  useEffect(() => {
    if (visible || !moving) return;
    const token = moving.serial;
    const timer = setTimeout(() => settle(token, false), MOVE_MS * 2);
    return () => clearTimeout(timer);
  }, [moving, settle, visible]);

  useEffect(() => {
    acceptsInput.current = visible;
    return () => { acceptsInput.current = false; };
  }, [visible]);

  const move = useCallback((direction: Direction2048) => {
    if (!acceptsInput.current) return;
    if (queue.current) { waiting.current = direction; return; }
    const plan = planMove2048(currentGame.current, direction);
    if (!plan) return;
    feel('slide', settings);
    if (reducedMotion) {
      setAccents([]);
      commit(plan.game);
      return;
    }
    const ticket = { serial: ++serial.current, plan };
    queue.current = ticket;
    slide.set(0);
    setMoving(ticket);
  }, [commit, reducedMotion, settings, slide]);
  useEffect(() => {
    if (moving || !waiting.current) return;
    const next = waiting.current;
    waiting.current = null;
    const timer = setTimeout(() => move(next), 0);
    return () => clearTimeout(timer);
  }, [move, moving]);

  const close = useCallback(() => {
    acceptsInput.current = false;
    waiting.current = null;
    if (queue.current) settle(queue.current.serial, false);
    shieldTaps();
    onClose();
  }, [onClose, settle]);

  const restart = useCallback(() => {
    queue.current = null;
    waiting.current = null;
    cancelAnimation(slide);
    cancelAnimation(arrival);
    arrival.set(1);
    setMoving(null);
    setAccents([]);
    commit(newGame2048());
  }, [arrival, commit, slide]);

  // Taşlar parmak kalkınca değil, yön belli olunca kayar. Bir dokunuş bir hamledir.
  const played = useSharedValue(false);
  const swipe = useMemo(() => Gesture.Pan()
    .minDistance(8)
    .onBegin(() => { played.set(false); })
    // Gesture Handler invokes this after a swipe, never during rendering.
    // eslint-disable-next-line react-hooks/refs
    .onUpdate(({ translationX, translationY, velocityX, velocityY }) => {
      'worklet';
      if (played.get()) return;
      const horizontal = Math.abs(translationX) > Math.abs(translationY);
      const delta = horizontal ? translationX : translationY;
      const across = Math.abs(horizontal ? translationY : translationX);
      const speed = Math.abs(horizontal ? velocityX : velocityY);
      const distance = Math.abs(delta);
      if (distance < (speed > 375 ? 14 : 22) || distance < across * 1.25) return;
      played.set(true);
      scheduleOnRN(move, horizontal ? delta < 0 ? 'left' : 'right' : delta < 0 ? 'up' : 'down');
    }), [move, played]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const keyDirections: Record<string, Direction2048> = {
      ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'right',
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      // React Native Web assigns role=dialog only to the topmost Modal.
      // Keep arrows and Escape available to a newer overlay (e.g. focus completed).
      const host: unknown = panel.current;
      if (!(host instanceof HTMLElement)) return;
      const activeDialog = host.closest('[role="dialog"][aria-modal="true"]');
      if (!activeDialog || !(event.target instanceof Node) || !activeDialog.contains(event.target)) return;
      const direction = keyDirections[event.key];
      if (!direction) return;
      event.preventDefault();
      move(direction);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [move, visible]);

  if (!motion.mounted) return null;
  const badgeStyle = [styles.score, air && material.well, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }];
  const scores = [
    { name: t('Puan', 'Score'), value: game.score, id: '2048-score' },
    { name: t('Rekor', 'Best'), value: best, id: '2048-best' },
  ];
  const notice = over ? t('Hamle kalmadı. İstersen yeniden başla.', 'No moves left. Start a new game anytime.')
    : won ? t('2048’e ulaştın! İstersen devam et.', 'You reached 2048! Keep going if you like.')
    : t('Taşları kaydır, aynı sayıları birleştir.', 'Swipe to combine matching tiles.');
  const accessibleBoard = game.board.map((value) => value || t('boş', 'empty')).join(', ');

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} aria-label={t('2048 mola oyunu', '2048 break game')}>
      <GestureHandlerRootView accessibilityViewIsModal style={styles.overlay} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }, motion.scrim]} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Animated.View ref={panel} testID="2048-motion-panel" {...ultraSurface(palette.mode, 'modal')} style={[styles.panel, { backgroundColor: air ? palette.surfaceElevated : palette.bg, borderColor: palette.borderSubtle }, motion.panel]}>
            <SheetSky />
            <Animated.View style={[styles.content, motion.content]}>
            <View style={styles.header}>
              <View style={styles.heading}>
                {timed ? <BreakLeft running={breakRunning} />
                  : <Text style={[styles.kicker, { color: palette.inkMuted, fontFamily: FONTS.monoSemiBold }]}>{t('MOLA OYUNU', 'BREAK GAME')}</Text>}
                <Text accessibilityRole="header" style={[styles.title, { color: palette.ink, fontFamily: FONTS.displayBold }]}>2048</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t('2048’i kapat', 'Close 2048')}
                onPress={close} style={({ pressed }) => [styles.close, air && material.key, { borderColor: palette.borderSubtle, backgroundColor: pressed ? palette.surfaceInteractive : palette.surface }]}>
                <Text style={[styles.closeText, { color: palette.ink, fontFamily: FONTS.ui }]}>×</Text>
              </Pressable>
            </View>

            <View style={styles.scoreRow}>
              {scores.map(({ name, value, id }) => (
                <View key={id} style={badgeStyle}>
                  <Text style={[styles.scoreLabel, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{name}</Text>
                  <RollingText testID={id} value={String(value)} height={20} textStyle={[styles.scoreValue, NUMERIC_TEXT_STYLE, { color: palette.ink, fontFamily: FONTS.numericBold }]} />
                </View>
              ))}
            </View>

            <GestureDetector gesture={swipe} touchAction="none">
              <View testID="2048-board" accessible accessibilityLabel={t('2048 tahtası', '2048 board') + ': ' + accessibleBoard}
                accessibilityActions={directions.map(({ direction, tr, en }) => ({ name: direction, label: t(tr, en) }))}
                onAccessibilityAction={({ nativeEvent }) => {
                  if (directions.some(({ direction }) => direction === nativeEvent.actionName)) move(nativeEvent.actionName as Direction2048);
                }}
                style={[styles.board, air && material.well, { width: boardSize, height: boardSize, backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
                <View pointerEvents="none" style={styles.boardInner}>
                  {game.board.map((value, index) => (
                    <BoardTile key={index} value={moving ? 0 : value} from={index} to={index}
                      cell={cell} slide={slide} arrival={arrival} accent={!moving && accents.includes(index)} moving={false} />
                  ))}
                  {moving?.plan.travel.map(({ from, to, value }) => (
                    <BoardTile key={'travel-' + from} from={from} to={to} value={value}
                      cell={cell} slide={slide} arrival={arrival} accent={false} moving />
                  ))}
                </View>
              </View>
            </GestureDetector>

            <Text accessibilityLiveRegion="polite" style={[styles.tip, { color: won || over ? palette.ink : palette.inkMuted, fontFamily: FONTS.ui }]}>{notice}</Text>
            <Pressable accessibilityRole="button" onPress={restart}
              style={({ pressed }) => [styles.restart, air && material.key, { backgroundColor: pressed ? palette.surfaceInteractive : palette.surface, borderColor: palette.borderSubtle }]}>
              <Text style={[styles.restartText, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{t('Yeni oyun', 'New game')}</Text>
            </Pressable>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </GestureHandlerRootView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 12, paddingVertical: 18, justifyContent: 'center', alignItems: 'center' },
  panel: { width: '100%', maxWidth: 376, padding: 14, borderWidth: 1, borderRadius: RADIUS.lg, overflow: 'hidden' },
  content: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heading: { gap: 2 },
  kicker: { fontSize: 11, letterSpacing: tracking(1) },
  title: { fontSize: 35, lineHeight: 40, fontWeight: '700' },
  close: { width: 44, height: 44, borderWidth: 1, borderRadius: RADIUS.md, justifyContent: 'center', alignItems: 'center' },
  closeText: { fontSize: 24, lineHeight: 28 },
  scoreRow: { flexDirection: 'row', gap: 8 },
  score: { flex: 1, borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 10, paddingVertical: 5 },
  scoreLabel: { fontSize: 11, lineHeight: 15 },
  scoreValue: { fontSize: 17, lineHeight: 21 },
  board: { alignSelf: 'center', borderWidth: 1, borderRadius: RADIUS.md, padding: BOARD_INSET, overflow: 'hidden' },
  boardInner: { flex: 1, position: 'relative' },
  tile: { position: 'absolute', borderWidth: 1, borderRadius: RADIUS.sm, justifyContent: 'center', alignItems: 'center' },
  number: { fontWeight: '700' },
  tip: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
  restart: { minHeight: 44, borderWidth: 1, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  restartText: { fontSize: 13, fontWeight: '600' },
});
