import { useEffect } from 'react';
import { cancelAnimation, Easing, Extrapolation, interpolate, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useMotionPreference } from '@/theme/motion';
import type { MascotId } from './mascotChoices';
import { mascotBlinkAt } from './mascotBlink';
import { gestureProgress, gestureWave, LUMA_TWITCH, MASCOT_BLINK_AT, MASCOT_GESTURE, MASCOT_LOOP_MS, MISO_HOP } from './mascotMoments';
import type { MascotPose } from './useMascotMoments';

/** `pose` verilmezse maskot sürekli yaşar (karşılama, seçim ve tur). Verilirse yalnız kısa hareketlerini oynar. */
export function useMascotSignature(id: MascotId, active: boolean, size: number, pose?: MascotPose) {
  const { reducedMotion } = useMotionPreference();
  const enabled = active && !reducedMotion;
  const looping = enabled && !pose;
  const loop = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(loop);
    loop.set(0);
    if (looping) loop.set(withRepeat(withTiming(1, { duration: MASCOT_LOOP_MS[id], easing: Easing.linear }), -1, false));
    return () => cancelAnimation(loop);
  }, [id, loop, looping]);
  const phase = pose ? pose.phase : loop;
  const strength = pose?.strength;
  const [from, to] = MASCOT_GESTURE[id];
  const unit = Math.min(1.25, Math.max(0.5, size / 72));
  const spriteStyle = useAnimatedStyle(() => {
    const p = enabled ? phase.get() : 0;
    const gain = strength ? strength.get() : 1;
    const wave = strength ? gain * gestureWave(gestureProgress(p, from, to)) : Math.sin(p * Math.PI * 2);
    const hop = gain * interpolate(p, MISO_HOP.at, MISO_HOP.rise, Extrapolation.CLAMP);
    return { transform: [{ translateY: (id === 'miso' ? hop : wave * (id === 'luma' ? 2.3 : 1.6)) * unit },
      { rotate: (id === 'miso' ? hop : wave * (id === 'luma' ? 1.7 : 1)) + 'deg' }] };
  });
  const accentStyle = useAnimatedStyle(() => {
    const p = enabled ? phase.get() : 0;
    const gain = strength ? strength.get() : 1;
    const wave = strength ? gain * gestureWave(gestureProgress(p, from, to)) : Math.sin(p * Math.PI * 2);
    const twitch = gain * interpolate(p, LUMA_TWITCH.at, LUMA_TWITCH.turn, Extrapolation.CLAMP);
    const tilt = id === 'orbit' ? wave * 14 : id === 'miso' ? wave * 7 : twitch;
    return { transform: [{ rotate: tilt + 'deg' }] };
  });
  const at = MASCOT_BLINK_AT[id];
  const blink = useSharedValue(0);
  // The pose is steady for most of the cycle. Avoid setting SVG opacity
  // on every frame of the entire idle loop; only forward actual changes.
  useAnimatedReaction(
    () => mascotBlinkAt(enabled ? phase.get() : 0, at),
    (value, previous) => {
      if (value !== previous) blink.set(value);
    },
  );
  const opened = useAnimatedProps(() => ({ opacity: 1 - blink.get() }));
  const closed = useAnimatedProps(() => ({ opacity: blink.get() }));
  return { spriteStyle, accentStyle, opened, closed };
}
