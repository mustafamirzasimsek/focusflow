import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler, Keyboard, Platform, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeConsoleIcon } from '@/components/icons/RetroIcons';
import { BevelButton } from '@/components/ui/BevelBox';
import { FRAMED_FIELD } from '@/components/ui/framedField';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { RollLabel } from '@/components/ui/RollLabel';
import { SelectChip } from '@/components/ui/SelectChip';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { useAppData } from '@/context/AppDataContext';
import { useMascotName, withMascotName } from '@/context/MascotContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { useI18n } from '@/i18n/useI18n';
import { PageSky } from '@/components/openAir/Backdrop';
import { useMaterial } from '@/theme/material';
import { MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, insetRadius, MIN_TOUCH_TARGET, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import { ultraSurface } from '@/theme/ultraMaterial';
import { isOpenAir } from '@/types/todo';
import { feel } from '@/utils/feel';
import { triggerSelectHaptic } from '@/utils/haptics';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import { keepTabInside } from './dialogKeys';
import { FIRST_CHOICE, FIRST_DURATIONS, FIRST_TASK_MAX, firstTaskTitle, liftForKeyboard, startLabel, steadyHeight } from './firstFocus';
import { MascotOrbit } from './MascotOrbit';
import { OnboardingLanguageButton } from './OnboardingLanguageButton';
import { keyboardGone, useKeyboardRoom } from './useKeyboardRoom';

const LEAVE_MS = 260;
/** Sekme yerine oturmadan sayfa kalkmaz; altından kayan liste görünmez. */
const TAB_SETTLE_MS = MOTION_DURATIONS.instant;

function QuietLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette } = useAppTheme();
  return (
    <TactilePressable accessibilityRole="button" onPress={onPress} style={styles.quiet}>
      <Text style={[styles.quietText, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>{label}</Text>
    </TactilePressable>
  );
}

/**
 * İlk açılışın tek sayfası: işini yaz, süreyi seç, başla. Tanıtım burada araya girmez; dört sayfalık hâli
 * ve kısa tur Ayarlar'da durur.
 */
export function FirstFocusPage() {
  const { palette, settings, toggleThemeMode } = useAppTheme();
  const material = useMaterial();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const mascotName = useMascotName();
  const { saveCompletion, completeOnboarding, startGuidedTour } = useOnboarding();
  const { startFocusOn, addTodo } = useAppData();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const keyboard = useKeyboardRoom();

  const [typed, setTyped] = useState('');
  const [focused, setFocused] = useState(false);
  const [preset, setPreset] = useState(FIRST_CHOICE);
  const [leaving, setLeaving] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const title = firstTaskTitle(typed);
  const ready = title !== '';

  const root = useRef<React.ComponentRef<typeof View>>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);
  const busy = useRef(false);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(closing.current), []);

  // Zemin ilk kareden doludur: maskot seçiminden buraya geçerken arkadaki liste görünmez, yalnız içerik belirir.
  const arrived = useSharedValue(reducedMotion ? 1 : 0);
  const shown = useSharedValue(1);
  useEffect(() => {
    arrived.set(reducedMotion ? 1 : withTiming(1, { duration: MOTION_DURATIONS.fast, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }));
  }, [arrived, reducedMotion]);
  const arrival = useAnimatedStyle(() => ({ opacity: arrived.get() }));
  const departure = useAnimatedStyle(() => ({ opacity: shown.get() }));

  const leave = (after: number) => {
    if (reducedMotion) { completeOnboarding(); return; }
    shown.set(withDelay(after, withTiming(0, { duration: LEAVE_MS, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never }), ReduceMotion.Never));
    closing.current = setTimeout(completeOnboarding, after + LEAVE_MS);
  };

  const keepTask = (quiet: boolean) => addTodo({ title, category: 'genel', priority: 'orta', schedule: 'today' }, quiet ? 'tab' : undefined);
  const stay = () => {
    busy.current = false;
    setLeaving(false);
    setUnsaved(true);
  };

  const begin = async () => {
    if (busy.current) return;
    if (!ready) {
      void triggerSelectHaptic(settings.hapticsEnabled);
      field.current?.focus();
      return;
    }
    busy.current = true;
    setLeaving(true);
    Keyboard.dismiss();
    await keyboardGone();
    // Başlangıcın sesi, titreşimi ve kadrandaki ışığı buradan gelir; üstüne başka ses binmez.
    if (await startFocusOn(title, preset)) {
      // Önce iş kaydedilir: o sırada kapanan uygulama bu sayfayı yeniden açar, yazılanı yutmaz.
      void saveCompletion();
      router.navigate('/pomodoro');
      leave(TAB_SETTLE_MS);
      return;
    }
    // Sayaç başlayamadıysa yazılan iş yine de listeye girer.
    if (await keepTask(false)) {
      void saveCompletion();
      if (pathname !== '/') router.navigate('/');
      leave(0);
    } else stay();
  };

  /**
   * Başlamadan çıkarken yazılmış bir iş varsa o da listeye girer. Kayıt bir kez olmazsa söylenir, ikincide kişi tutulmaz.
   * Sayfa değiştirilmez: uygulama Liste'de açılır, şifre yenileme bağlantısıyla gelen de Profil'de kalır.
   */
  const exit = async (toTour: boolean) => {
    if (busy.current) return;
    busy.current = true;
    void triggerSelectHaptic(settings.hapticsEnabled);
    Keyboard.dismiss();
    if (ready && !unsaved && !(await keepTask(toTour))) { stay(); return; }
    await keyboardGone();
    if (toTour) { startGuidedTour(); return; }
    setLeaving(true);
    leave(0);
  };

  const lookAround = useRef(() => {});
  useEffect(() => { lookAround.current = () => void exit(false); });

  useEffect(() => {
    if (Platform.OS !== 'web') {
      const back = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => back.remove();
    }
    const node = root.current as unknown as HTMLElement | null;
    node?.setAttribute('tabindex', '-1');
    node?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') keepTabInside(node, event);
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (field.current?.isFocused()) field.current.blur();
      else lookAround.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      requestAnimationFrame(() => {
        if (!document.querySelector('[data-testid="buti-guided-tour"]')) {
          document.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true });
        }
      });
    };
  }, []);

  const topPad = Math.max(insets.top, SPACING.md);
  const bottomPad = Math.max(insets.bottom, SPACING.md);
  // Klavye açılınca sayfa yeniden dizilmez: ölçüler klavyesiz yükseklikten gelir, altına klavye kadar pay eklenir.
  const [measured, setMeasured] = useState<{ width: number; height: number; tall: number } | null>(null);
  const standing = screen.height - topPad - bottomPad;
  const { width, height, tall } = measured ?? { width: screen.width, height: standing, tall: standing };
  const sideways = width >= 640 && tall < 460;
  const compact = tall < 690;
  const small = sideways || tall < 520;
  const typing = focused || keyboard.room !== null;
  const cover = keyboard.room === null ? 0 : Math.max(0, topPad + height - keyboard.room);

  const place = useRef({ body: 0, column: 0, form: 0 });
  useEffect(() => {
    const { body, column, form } = place.current;
    const top = body + column;
    const to = keyboard.open && keyboard.room !== null
      ? liftForKeyboard({ top, bottom: top + form + SPACING.md, room: keyboard.room - topPad }) : 0;
    const frame = requestAnimationFrame(() => scroller.current?.scrollTo({ y: to, animated: !reducedMotion }));
    return () => cancelAnimationFrame(frame);
  }, [keyboard.open, keyboard.room, reducedMotion, topPad]);

  return (
    <Animated.View ref={root} testID="first-focus-page" role="dialog" aria-modal accessibilityViewIsModal
      accessibilityLabel={t('İlk görevin ne?', 'What’s your first task?')}
      style={[StyleSheet.absoluteFill, styles.root, departure, { backgroundColor: palette.bg }]}>
      <PageSky />
      <Animated.View style={[styles.fill, { top: keyboard.shift, paddingTop: topPad, paddingBottom: bottomPad }, arrival]}>
        <ScrollView ref={scroller} bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          onLayout={({ nativeEvent: { layout } }) => setMeasured((was) => ({
            width: layout.width, height: layout.height, tall: steadyHeight(was ?? { width: -1, tall: 0 }, layout),
          }))}
          style={styles.fill} contentContainerStyle={styles.grow}>
          <View style={[styles.sheet, sideways && styles.sheetSideways, typing && { minHeight: tall }]}>
            <View style={styles.bar}>
              <Text style={[styles.brand, { color: palette.inkMuted }]}>{isOpenAir(palette.mode) ? 'Butino' : 'BUTINO'}</Text>
              <TactilePressable {...OWN_SOUND} accessibilityRole="button" accessibilityLabel={t('Temayı değiştir', 'Switch theme')}
                onPress={toggleThemeMode} backgroundColor={palette.surface} pressedBackgroundColor={palette.surfacePressed}
                style={[styles.themeKey, { borderColor: palette.borderSubtle }]}>
                <ThemeConsoleIcon size={16} color={palette.ink} />
              </TactilePressable>
              <OnboardingLanguageButton palette={palette} />
            </View>

            <View style={[styles.body, sideways && styles.bodySideways]} onLayout={(event) => { place.current.body = event.nativeEvent.layout.y; }}>
              <MotionReveal travel={7} style={sideways ? styles.mascotSideways : styles.mascot}>
                <MascotOrbit label={withMascotName(t('Buti maskotu başlamaya hazır', 'Buti mascot ready to begin'), mascotName)}
                  size={small ? 92 : compact ? 116 : 144} mascot={small ? 60 : compact ? 76 : 94}
                  inset={small ? 7 : 9} pixel={small ? 10 : compact ? 14 : 18} celebrating={leaving} />
              </MotionReveal>

              <View style={sideways && styles.columnSideways} onLayout={(event) => { place.current.column = event.nativeEvent.layout.y; }}>
                <View style={styles.form} onLayout={(event) => { place.current.form = event.nativeEvent.layout.height; }}>
                  <MotionReveal delay={26} travel={6}>
                    <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact, { color: palette.ink, fontFamily: FONTS.uiBold }]}>
                      {t('İlk görevin ne?', 'What’s your first task?')}
                    </Text>
                  </MotionReveal>

                  <MotionReveal delay={52} travel={6}>
                    <View {...ultraSurface(palette.mode, 'recessed')}
                      style={[styles.field, material.well, {
                        backgroundColor: palette.bgSecondary,
                        borderColor: unsaved ? palette.danger : focused ? palette.brand.primary : palette.borderSubtle,
                      }]}>
                      <TextInput {...FRAMED_FIELD} ref={field} testID="first-task"
                        value={typed}
                        onChangeText={(next) => { setTyped(next); setUnsaved(false); }}
                        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                        onSubmitEditing={() => void begin()} submitBehavior="submit" returnKeyType="go"
                        maxLength={FIRST_TASK_MAX} editable={!leaving} autoComplete="off"
                        placeholder={t('Örn. Matematik, 3. ünite', 'E.g. Maths, chapter 3')} placeholderTextColor={palette.inkSubtle}
                        accessibilityLabel={t('İlk görevin', 'Your first task')}
                        style={[styles.input, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]} />
                    </View>
                    {unsaved ? (
                      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.problem, { color: palette.text.danger, fontFamily: FONTS.uiMedium }]}>
                        {t('Görev kaydedilemedi. Tekrar dene.', 'Your task could not be saved. Try again.')}
                      </Text>
                    ) : null}
                  </MotionReveal>

                  <MotionReveal delay={78} travel={6}>
                    <View accessibilityRole="radiogroup" accessibilityLabel={t('Süre', 'Duration')} style={styles.durations}>
                      {FIRST_DURATIONS.map((item) => {
                        const chosen = item.id === preset.id;
                        return (
                          <SelectChip key={item.id} {...OWN_SOUND} testID={`first-duration-${item.focusMinutes}`}
                            accessibilityRole="radio" accessibilityState={{ checked: chosen }} aria-checked={chosen}
                            accessibilityLabel={t(`${item.focusMinutes} dakika`, `${item.focusMinutes} minutes`)}
                            label={`${item.focusMinutes} ${t('dk', 'min')}`} selected={chosen}
                            onPress={() => { feel('detent', settings); setPreset(item); }}
                            style={styles.duration} textStyle={[styles.durationText, NUMERIC_TEXT_STYLE, { fontFamily: FONTS.numeric }]} />
                        );
                      })}
                    </View>
                  </MotionReveal>

                  <MotionReveal delay={104} travel={6}>
                    {/* Yazı yokken tuş gövde rengindedir ama susmaz: basınca yazı alanına götürür. */}
                    <BevelButton testID="first-focus-start" ownSound={ready} blendKey={ready ? 'ready' : 'empty'}
                      accessibilityLabel={t(...startLabel(preset))}
                      accessibilityHint={ready ? undefined : t('Önce işini yaz', 'Write your task first')}
                      accessibilityState={{ busy: leaving }} aria-busy={leaving}
                      onPress={() => void begin()}
                      backgroundColor={ready ? palette.brand.primary : palette.surfaceSecondary}
                      pressedBackgroundColor={ready ? palette.brand.primaryPressed : palette.surfaceInteractive}
                      contentStyle={styles.start}>
                      <RollLabel height={20} text={t(...startLabel(preset))} style={styles.startLabel}
                        textStyle={[styles.startText, { color: ready ? palette.brand.onPrimary : palette.inkMuted, fontFamily: FONTS.uiBold }]} />
                    </BevelButton>
                  </MotionReveal>
                </View>

                <MotionReveal delay={130} travel={6}>
                  <View style={styles.others}>
                    <QuietLink label={t('Önce bakınayım', 'Let me look around')} onPress={() => void exit(false)} />
                    <QuietLink label={t('Kısa tur', 'Quick tour')} onPress={() => void exit(true)} />
                  </View>
                  <Text style={[styles.note, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                    {t('Hesap gerekmez, her şey bu cihazda kalır.', 'No account needed. Everything stays on this device.')}
                  </Text>
                </MotionReveal>
              </View>
            </View>
          </View>
          <View style={{ height: cover }} />
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, elevation: 100, overflow: 'hidden' },
  fill: { flex: 1, position: 'relative' },
  grow: { flexGrow: 1 },
  sheet: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: SPACING.lg },
  sheetSideways: { maxWidth: 760 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  brand: { flex: 1, fontSize: 12, letterSpacing: 1.6, fontFamily: FONTS.displayBold },
  // Yanındaki dil tuşuyla aynı ölçüde.
  themeKey: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 1, justifyContent: 'center', paddingVertical: SPACING.sm },
  bodySideways: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xxl },
  mascot: { alignItems: 'center', marginBottom: SPACING.md },
  mascotSideways: { flex: 0.6, alignItems: 'center' },
  columnSideways: { flex: 1.4 },
  form: { gap: SPACING.md },
  title: { fontSize: 32, lineHeight: 39, letterSpacing: -0.8, textAlign: 'center', fontWeight: '700' },
  titleCompact: { fontSize: 27, lineHeight: 33, letterSpacing: -0.6 },
  field: { borderWidth: 1.5, borderRadius: RADIUS.md, overflow: 'hidden' },
  // 16 punto: daha küçüğünde iPhone tarayıcısı alana dokununca sayfayı büyütür.
  input: {
    minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, fontWeight: '600',
    borderRadius: insetRadius('md', 1), outlineWidth: 0, outlineColor: 'transparent',
  },
  problem: { fontSize: 13, fontWeight: '500', marginTop: 6 },
  durations: { flexDirection: 'row', gap: SPACING.sm },
  duration: { flex: 1 },
  durationText: { fontSize: 14 },
  start: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 },
  startLabel: { alignSelf: 'stretch' },
  startText: { fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },
  others: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: SPACING.xs, marginTop: SPACING.xs },
  quiet: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: 14 },
  quietText: { fontSize: 13.5, fontWeight: '600' },
  note: { fontSize: 12.5, lineHeight: 18, textAlign: 'center' },
});
