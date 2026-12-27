import { useEffect, useLayoutEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { cancelAnimation, Easing, ReduceMotion, type SharedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppData } from '@/context/AppDataContext';
import { useMascot } from '@/context/MascotContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { useMotionPreference } from '@/theme/motion';
import type { CompanionId } from './mascotChoices';
import { createMascotMoments, mascotMoment, MOMENT_STRENGTH } from './mascotMoments';

/** Kısa hareketin turdaki yeri ve gücü. Hareketler arasında ikisi de değişmez, yani hiçbir kare çizilmez. */
export interface MascotPose {
  phase: SharedValue<number>;
  strength: SharedValue<number>;
}

/**
 * Bütün gün ekranda duran maskot sürekli oynamaz. Liste gelince, dokununca, bir görev bitince ve arada bir
 * kendiliğinden kısa bir hareket yapar; arada yalnız sıradaki hareketin sayacı durur. Ekran görünmüyorsa,
 * üstü bir pencereyle örtülüyse ya da hareket azaltılmışsa o sayaç da kurulmaz.
 */
export function useMascotMoments(id: CompanionId, active: boolean, calm = false) {
  const { reducedMotion } = useMotionPreference();
  const { settingsOpen } = useAppData();
  const { editingMascot } = useMascot();
  const { isVisible: guideOpen } = useOnboarding();
  const seen = active && !reducedMotion && !settingsOpen && !editingMascot && !guideOpen;
  const phase = useSharedValue(0);
  const strength = useSharedValue(0);

  const moments = useMemo(() => createMascotMoments((kind) => {
    const { from, to, durationMs } = mascotMoment(id, kind);
    // Güç yalnız maskot duruşundayken değişir. Göz kırpma turun ortasında başlar: önce güç kesilir.
    if (kind === 'blink') strength.set(0);
    phase.set(from);
    strength.set(MOMENT_STRENGTH[kind]);
    phase.set(withTiming(to, { duration: durationMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
    return durationMs;
  }), [id, phase, strength]);

  useEffect(() => { moments.settle(calm); }, [calm, moments]);
  useEffect(() => {
    if (!seen) return;
    const follow = (state: string | null | undefined) => {
      if (state == null || state === 'active') moments.wake();
      else moments.sleep();
    };
    follow(AppState.currentState);
    const subscription = AppState.addEventListener('change', follow);
    return () => { subscription.remove(); moments.sleep(); };
  }, [moments, seen]);

  // Maskot değişirse yenisi ilk karesinde bile eskisinin hareketini sürdürmez, kendi duruşunda başlar.
  useLayoutEffect(() => () => {
    cancelAnimation(phase);
    phase.set(0);
  }, [id, phase]);

  const pose = useMemo<MascotPose>(() => ({ phase, strength }), [phase, strength]);
  return { pose, nudge: moments.nudge };
}
