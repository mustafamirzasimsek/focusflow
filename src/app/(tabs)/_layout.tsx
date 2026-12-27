import { hasOwnFinish, isOpenAir } from '@/types/todo';
import { Ambience } from '@/theme/Ambience';
import { DiveFront } from '@/theme/openAir/World';
import { sceneDepth } from '@/theme/sceneDepth';
import { darken } from '@/theme/surfaceRecipes';
import { PALETTES } from '@/theme/tokens';
import { LIQUID_DOCK_CLEARANCE } from '@/theme/glassTokens';
import { usePathname, useRouter } from 'expo-router';
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type ViewProps,
  BackHandler,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { SettingsModal } from '@/components/hud/SettingsModal';
import { ConsoleTabBar } from '@/components/nav/ConsoleTabBar';
import { CAPTURE_CONTACT_MS, CaptureFlight, type CaptureSpot } from '@/components/nav/CaptureFlight';
import { copyCard, FocusTaskFlight, readFlightRect, type FlightNode } from '@/components/nav/FocusTaskFlight';
import { hasFlightRect, isVisibleFlightRect, sourceInHost, targetInHost, type FlightRect } from '@/components/nav/focusFlightGeometry';
import { CATEGORY_MAP, type TodoItem } from '@/types/todo';
import { SaveToast } from '@/components/ui/SaveToast';
import { TapShield } from '@/components/ui/TapShield';
import { AppDataPane, useAppData, useToastState } from '@/context/AppDataContext';
import { useOnboarding } from '@/context/OnboardingContext';
import {
  MOTION_CURVES,
  MOTION_DURATIONS,
  GESTURE_THRESHOLDS,
  MOTION_SPRINGS,
  useMotionPreference,
} from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { clampPage, finishPageDrag, getLongTabTiming, leapPane, type TabLeap } from '@/utils/pagerMotion';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import CountdownScreen from './countdown';
import TodoListScreen from './index';
import PomodoroScreen from './pomodoro';
import ProfileScreen from './profile';

const TAB_ROUTES = ['/(tabs)', '/(tabs)/pomodoro', '/(tabs)/countdown', '/(tabs)/profile'] as const;
const TAB_COUNT = TAB_ROUTES.length;
/** Odak ekranında alta sabitlenmiş Başlat satırı; bildirimler onun üstünde belirir. */
const FOCUS_DECK_HEIGHT = 62;

function pathnameToTabIndex(pathname: string): number {
  if (pathname === '/pomodoro' || pathname.startsWith('/pomodoro')) return 1;
  if (pathname === '/countdown') return 2;
  if (pathname === '/profile') return 3;
  return 0;
}

function MotionPane({ index, width, progress, leap, active, visualRef, children }: {
  index: number;
  width: number;
  progress: SharedValue<number>;
  leap: SharedValue<TabLeap | null>;
  active: boolean;
  visualRef?: React.Ref<FlightNode>;
  children: ViewProps['children'];
}) {
  const { reducedMotion } = useMotionPreference();
  const pane = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof HTMLElement === 'undefined') return;
    const element: unknown = pane.current;
    if (element instanceof HTMLElement) element.toggleAttribute('inert', !active);
  }, [active]);
  const motion = useAnimatedStyle(() => {
    const jump = leap.get();
    const offset = jump ? leapPane(index, progress.get(), jump).offset : Math.min(1, Math.abs(index - progress.get()));
    return {
      opacity: reducedMotion ? 1 : interpolate(offset, [0, 1], [1, 0.82], Extrapolation.CLAMP),
      transform: [
        { translateY: reducedMotion ? 0 : offset * 7 },
        { scale: reducedMotion ? 1 : 1 - offset * 0.022 },
      ],
    };
  });
  const slot = useAnimatedStyle(() => {
    const jump = leap.get();
    const place = jump ? leapPane(index, progress.get(), jump) : null;
    return { opacity: place && !place.seen ? 0 : 1, transform: [{ translateX: place ? place.shift * width : 0 }] };
  }, [index, width]);
  return (
    <Animated.View style={[styles.paneSlot, { width }, slot]}>
    <View
      ref={pane}
      testID={`tab-pane-${index}`}
      style={[styles.pagePane, { width }]}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!active}
      pointerEvents={active ? 'auto' : 'none'}
    >
      <Animated.View ref={visualRef} collapsable={false} style={[styles.paneSurface, motion]}>
        <AppDataPane live={active}>{children}</AppDataPane>
      </Animated.View>
    </View>
    </Animated.View>
  );
}

export default function TabsLayout() {
  const { palette, settings } = useAppTheme();
  const { reducedMotion } = useMotionPreference();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();

  const toast = useToastState();
  const { isVisible: guideOpen } = useOnboarding();
  const {
    undoLastDelete,
    dismissToast,
    settingsOpen,
    closeSettings,
    stats,
    clearCompleted,
    focusedTodoId,
  } = useAppData();

  const routeIndex = pathnameToTabIndex(pathname);
  // Dokunuş önce harekete döner. Ekranların "şimdi görünüyorum" hazırlığı hareket sürerken parça parça yapılır.
  const readyIndex = useDeferredValue(routeIndex);
  const [countdownFocusRequest, setCountdownFocusRequest] = useState<number | null>(null);
  const nextFocusRequest = useRef(0);
  const [pageWidth, setPageWidth] = useState(windowWidth);

  const handoffHost = useRef<FlightNode>(null);
  const handoffPane = useRef<FlightNode>(null);
  const handoffAnchor = useRef<FlightNode>(null);
  const setHandoffAnchor = useCallback((node: FlightNode | null) => { handoffAnchor.current = node; }, []);
  const flightSerial = useRef(0);
  const [flight, setFlight] = useState<{
    key: number; id: string; title: string; tint: string; host: FlightRect;
    source: FlightRect; destination: FlightRect | null; windowWidth: number; copy: HTMLElement | null;
  } | null>(null);
  const stopFlight = useCallback(() => setFlight(null), []);
  // Kart odak satırına değdi: hafif bir temas.
  const landFlight = useCallback(() => feel('land', settings), [settings]);

  // Odaktayken yakalanan fikir, yazıldığı yerden Liste sekmesine düşer; sekme onu alınca hafifçe esner.
  const catchAnchor = useRef<FlightNode>(null);
  const captureTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [capture, setCapture] = useState<{ key: number; title: string; from: CaptureSpot; to: CaptureSpot } | null>(null);
  const [caught, setCaught] = useState(0);
  const endCapture = useCallback(() => setCapture(null), []);
  useEffect(() => () => clearTimeout(captureTimer.current), []);
  const handleCaptured = useCallback((title: string, spot: FlightRect) => {
    readFlightRect(handoffHost.current, (host) => readFlightRect(catchAnchor.current, (tab) => {
      if (!hasFlightRect(host) || !hasFlightRect(tab)) { feel('catch', settings); return; }
      // Pencere açıkken ekran bir parça küçüktür; uçuş ekranın kendi ölçüsünde çizilir.
      const scale = host.w / pageWidth || 1;
      const local = (rect: FlightRect): CaptureSpot => ({ x: (rect.x + rect.w / 2 - host.x) / scale, y: (rect.y + rect.h / 2 - host.y) / scale });
      setCapture({ key: ++flightSerial.current, title, from: { x: (spot.x - host.x) / scale, y: local(spot).y }, to: local(tab) });
      clearTimeout(captureTimer.current);
      captureTimer.current = setTimeout(() => {
        feel('catch', settings);
        setCaught((count) => count + 1);
      }, CAPTURE_CONTACT_MS);
    }));
  }, [pageWidth, settings]);

  const beginFocusHandoff = useCallback((item: TodoItem, card: FlightNode | null, navigate: () => void) => {
    if (reducedMotion || !card || settingsOpen) {
      navigate();
      return;
    }
    const key = ++flightSerial.current;
    const copy = copyCard(card, item.title);
    let done = false;
    const settle = (host: FlightRect | null, from: FlightRect | null) => {
      if (done) return;
      done = true;
      clearTimeout(fallback);
      if (key !== flightSerial.current) return;
      if (hasFlightRect(host) && hasFlightRect(from)) {
        const source = sourceInHost(from, host);
        if (isVisibleFlightRect(source, host)) {
          setFlight({ key, id: item.id, title: item.title,
            tint: palette[CATEGORY_MAP[item.category].colorKey], host, source, destination: null, windowWidth, copy });
        }
      }
      navigate();
    };
    const fallback = setTimeout(() => settle(null, null), 55);
    readFlightRect(handoffHost.current, host => readFlightRect(card, from => settle(host, from)));
  }, [palette, reducedMotion, settingsOpen, windowWidth]);

  useEffect(() => {
    if (!flight || flight.destination) return;
    // Yavaş telefonda odak ekranı geç hazır olur; kart beklemeden kaybolmasın.
    const timeout = setTimeout(stopFlight, 600);
    return () => clearTimeout(timeout);
  }, [flight, stopFlight]);

  useEffect(() => {
    if (!flight || flight.destination || routeIndex !== 1 || focusedTodoId !== flight.id) return;
    let active = true;
    const frame = requestAnimationFrame(() => {
      if (!active) return;
      readFlightRect(handoffPane.current, pane => {
        if (!active || !hasFlightRect(pane)) return;
        readFlightRect(handoffAnchor.current, target => {
          if (!active || !hasFlightRect(target)) return;
          const destination = targetInHost(target, pane, flight.host);
          if (isVisibleFlightRect(destination, flight.host)) {
            setFlight(current => current?.key === flight.key ? { ...current, destination } : current);
          } else stopFlight();
        });
      });
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [flight, focusedTodoId, routeIndex, stopFlight]);

  useEffect(() => {
    if (!flight) return;
    if (reducedMotion || settingsOpen || windowWidth !== flight.windowWidth ||
        routeIndex > 1 || (flight.destination && (routeIndex !== 1 || focusedTodoId !== flight.id))) {
      const frame = requestAnimationFrame(stopFlight);
      return () => cancelAnimationFrame(frame);
    }
  }, [flight, focusedTodoId, reducedMotion, routeIndex, settingsOpen, stopFlight, windowWidth]);


  const pageWidthSV = useSharedValue(windowWidth);
  const pagerProgress = useSharedValue(routeIndex);
  const activeIndexSV = useSharedValue(routeIndex);
  const dragStartProgress = useSharedValue(routeIndex);
  const dragOrigin = useSharedValue(routeIndex);
  const dragCaptured = useSharedValue(false);
  const touchOffset = useSharedValue(0);
  const pending = useSharedValue<{ target: number; superseded: number[] } | null>(null);
  const leap = useSharedValue<TabLeap | null>(null);
  const leapCount = useSharedValue(0);

  const animateToIndex = useCallback((target: number) => {
    const from = pagerProgress.get();
    activeIndexSV.set(target);
    if (reducedMotion) {
      cancelAnimation(pagerProgress);
      pagerProgress.set(target);
      return;
    }
    const start = Math.round(from);
    const running = leap.get();
    // Atlayış sürerken geldiği yere dönülürse aynı iki ekran geri kayar.
    const ends = running && (target === running.from || target === running.to) ? running
      : !running && Math.abs(from - start) < 0.02 && Math.abs(target - start) > 1 ? { from: start, to: target } : null;
    if (ends) {
      const key = leapCount.get() + 1;
      leapCount.set(key);
      leap.set({ from: ends.from, to: ends.to, key });
      pagerProgress.set(withTiming(target, {
        duration: MOTION_DURATIONS.reveal, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never,
      }, () => { if (leap.get()?.key === key) leap.set(null); }));
      return;
    }
    leap.set(null);
    const timing = getLongTabTiming(from, target);
    // Both the screen track and selected dock tile consume this continuous position.
    // Route changes only choose the active pane; they must not reseed this animation.
    if (timing) {
      pagerProgress.set(withTiming(target, {
        duration: timing.duration,
        easing: Easing.bezier(...timing.curve),
        reduceMotion: ReduceMotion.Never,
      }));
    } else {
      pagerProgress.set(withSpring(target, { ...MOTION_SPRINGS.snappy, reduceMotion: ReduceMotion.Never }));
    }
  }, [activeIndexSV, leap, leapCount, pagerProgress, reducedMotion]);

  useEffect(() => {
    const latest = pending.get();
    if (latest?.target === routeIndex) {
      pending.set(null);
      return; // This is an acknowledgement, not another animation.
    }
    if (latest?.superseded.includes(routeIndex)) return;
    pending.set(null);
    if (activeIndexSV.get() !== routeIndex) animateToIndex(routeIndex);
  }, [activeIndexSV, animateToIndex, pending, routeIndex]);

  const commitTabIndex = useCallback((target: number, gesture: boolean) => {
    // The gesture already started settling on the UI thread. A newer dock tap wins.
    if (gesture && activeIndexSV.get() !== target) return;
    if (gesture) setCountdownFocusRequest(null);
    if (!gesture && activeIndexSV.get() === target && !pending.get()) return;
    if (!gesture) animateToIndex(target);
    if (gesture && target !== routeIndex) {
      void triggerSelectHaptic(settings.hapticsEnabled);
    }
    const previous = pending.get();
    if (routeIndex === target && !previous) return;
    const superseded = new Set(previous?.superseded);
    if (previous && previous.target !== target) superseded.add(previous.target);
    superseded.delete(target);
    pending.set({ target, superseded: [...superseded] });
    router.navigate(TAB_ROUTES[target]);
    if (routeIndex === target) pending.set(null);
  }, [activeIndexSV, animateToIndex, pending, routeIndex, router, settings.hapticsEnabled]);

  const handleDockScrubCommit = useCallback((index: number) => {
    commitTabIndex(index, true);
  }, [commitTabIndex]);

  const handleSelectIndex = useCallback((index: number) => {
    setCountdownFocusRequest(null);
    commitTabIndex(index, false);
  }, [commitTabIndex]);

  // Android'in geri tuşu önce Liste'ye döner, uygulamadan ancak oradan çıkar.
  useEffect(() => {
    if (Platform.OS !== 'android' || routeIndex === 0 || guideOpen) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { handleSelectIndex(0); return true; });
    return () => back.remove();
  }, [guideOpen, handleSelectIndex, routeIndex]);

  const handleCountdownFocus = useCallback(() => {
    if (routeIndex !== 2) return;
    nextFocusRequest.current += 1;
    setCountdownFocusRequest(nextFocusRequest.current);
    commitTabIndex(1, false);
  }, [commitTabIndex, routeIndex]);

  const consumeCountdownFocus = useCallback((id: number) => {
    setCountdownFocusRequest((current) => current === id ? null : current);
  }, []);

  const handleHostLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth > 0) {
        setPageWidth(nextWidth);
        pageWidthSV.set(nextWidth);
      }
    },
    [pageWidthSV]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-20, 20])
        .failOffsetY([-14, 14])
        .onStart((event) => {
          // Uzak sekmeye atlarken arada tutunacak bir ekran yok; parmak bir sonraki çekişte alır.
          if (leap.get()) return;
          cancelAnimation(pagerProgress);
          dragCaptured.set(true);
          dragStartProgress.set(pagerProgress.get());
          dragOrigin.set(activeIndexSV.get());
          touchOffset.set(event.translationX);
        })
        .onUpdate((event) => {
          const width = pageWidthSV.get();
          if (width <= 0 || reducedMotion || !dragCaptured.get()) return;
          const raw = dragStartProgress.get() - (event.translationX - touchOffset.get()) / width;
          const edge = clampPage(raw, TAB_COUNT - 1);
          pagerProgress.set(edge + (raw - edge) * GESTURE_THRESHOLDS.rubberBandFactor);
        })
        .onEnd((event, success) => {
          if (!success || !dragCaptured.get()) return;
          const width = pageWidthSV.get();
          const origin = dragOrigin.get();
          const position = reducedMotion && width > 0
            ? dragStartProgress.get() - event.translationX / width
            : pagerProgress.get();
          const target = finishPageDrag(origin, position, event.velocityX, TAB_COUNT - 1);
          const routeChanged = target !== activeIndexSV.get();
          activeIndexSV.set(target);
          const velocity = width > 0 ? Math.max(-4.5, Math.min(4.5, -event.velocityX / width)) : 0;
          pagerProgress.set(reducedMotion ? target : withSpring(target, { ...MOTION_SPRINGS.snappy, velocity }));
          if (routeChanged) scheduleOnRN(commitTabIndex, target, true);
        })
        .onFinalize((_event, success) => {
          const hadDrag = dragCaptured.get();
          dragCaptured.set(false);
          if (!hadDrag || success) return;
          const target = activeIndexSV.get();
          pagerProgress.set(reducedMotion ? target : withSpring(target, MOTION_SPRINGS.snappy));
        }),
    [activeIndexSV, commitTabIndex, dragCaptured, dragOrigin, dragStartProgress, leap, pageWidthSV, pagerProgress, reducedMotion, touchOffset]
  );

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -pagerProgress.get() * pageWidthSV.get() }],
  }));

  // Bir pencere açılınca ekran geriye çekilir ve köşeleri yuvarlanır; pencere kapanırken yerine döner.
  const sceneStyle = useAnimatedStyle(() => {
    const depth = reducedMotion ? 0 : sceneDepth.get();
    return { borderRadius: 24 * depth, transform: [{ scale: 1 - 0.052 * depth }] };
  }, [reducedMotion]);
  const { bg } = PALETTES[palette.mode];

  return (
    <View style={[styles.container, { backgroundColor: darken(bg, palette.isDark ? 0.55 : 0.2) }]}>
    <Animated.View testID="butino-canvas" style={[styles.container, styles.scene, { backgroundColor: bg }, sceneStyle]}>
      <Ambience progress={pagerProgress} />
      <View ref={handoffHost} collapsable={false} style={styles.tabsHost} onLayout={handleHostLayout}>
        <GestureDetector gesture={panGesture}>
          <Animated.View
            testID="pager-motion-track"
            style={[
              styles.pagerTrack,
              { width: pageWidth * TAB_COUNT },
              trackAnimatedStyle,
            ]}
          >
            <MotionPane index={0} width={pageWidth} progress={pagerProgress} leap={leap} active={routeIndex === 0}>
              <TodoListScreen isActive={readyIndex === 0} awayId={flight?.id} onFocusHandoff={beginFocusHandoff} />
            </MotionPane>
            <MotionPane index={1} width={pageWidth} progress={pagerProgress} leap={leap} active={routeIndex === 1} visualRef={handoffPane}>
              <PomodoroScreen
                isActive={readyIndex === 1}
                countdownFocusRequest={countdownFocusRequest}
                onConsumeCountdownFocus={consumeCountdownFocus}
                flightAnchor={setHandoffAnchor}
                onCaptured={handleCaptured}
                hiddenFlightTask={flight?.destination && routeIndex === 1 ? flight.id : undefined}
              />
            </MotionPane>
            <MotionPane index={2} width={pageWidth} progress={pagerProgress} leap={leap} active={routeIndex === 2}>
              <CountdownScreen isActive={readyIndex === 2} onFocusFromCountdown={handleCountdownFocus} />
            </MotionPane>
            <MotionPane index={3} width={pageWidth} progress={pagerProgress} leap={leap} active={routeIndex === 3}>
              <ProfileScreen isActive={readyIndex === 3} />
            </MotionPane>
          </Animated.View>
        </GestureDetector>
        {flight && <FocusTaskFlight key={flight.key} title={flight.title} tint={flight.tint}
          source={flight.source} destination={flight.destination} copy={flight.copy} onLand={landFlight} onDone={stopFlight} />}

        <View pointerEvents="box-none" style={[styles.toastLayer, Platform.OS === 'web' && (settings.liquidGlass || hasOwnFinish(palette.mode)) && { bottom: 8 + LIQUID_DOCK_CLEARANCE }]}>
          <SaveToast
            toast={toast}
            onUndo={undoLastDelete}
            onDismiss={dismissToast}
            hasFab={routeIndex === 0 || routeIndex === 2}
            deck={routeIndex === 1 ? FOCUS_DECK_HEIGHT : 0}
          />
        </View>
      </View>

      <ConsoleTabBar
        activeIndex={routeIndex}
        onSelectIndex={handleSelectIndex}
        onScrubCommit={handleDockScrubCommit}
        catchAnchor={catchAnchor}
        caught={caught}
        activeIndexSV={activeIndexSV}
        pagerProgress={pagerProgress}
        insets={insets}
      />

      {capture && <CaptureFlight key={capture.key} title={capture.title} from={capture.from} to={capture.to} onLand={endCapture} />}
      {isOpenAir(palette.mode) && <DiveFront dark={palette.isDark} />}
      <TapShield />

      <SettingsModal
        visible={settingsOpen}
        stats={stats}
        onClose={closeSettings}
        onClearCompleted={clearCompleted}
      />
    </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // Web'de kırpma kaydırma alanı oluşturmaz.
  scene: { overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden' },
  tabsHost: {
    flex: 1,
    position: 'relative',
    // Web clipping must not create a scroll container. Focusing a moving pane
    // would otherwise scroll the host horizontally and leave it offset.
    overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden',
  },
  pagerTrack: {
    flex: 1,
    flexDirection: 'row',
  },
  paneSurface: { flex: 1 },
  paneSlot: {
    height: '100%',
  },
  pagePane: {
    height: '100%',
    overflow: 'hidden',
  },
  toastLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    zIndex: 40,
  },
});
