import React, { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { type ClockRewind, DialClock } from '@/components/pomodoro/DialClock';
import { FocusDial } from '@/components/pomodoro/FocusDial';
import { SelectChip } from '@/components/ui/SelectChip';
import { usePomodoroSeconds } from '@/context/AppDataContext';
import { useI18n } from '@/i18n/useI18n';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS } from '@/theme/tokens';
import type { PomodoroPreset } from '@/types/todo';
import { DIAL_SEGMENTS, litSegments, windedSegments } from '@/utils/dialSteps';
import { formatCountdown } from '@/utils/pomodoroHelpers';
import { OWN_SOUND } from '@/utils/uiTapPolicy';
import type { Winding } from '@/utils/winding';

/*
 * Sayacın her saniye ya da kolun her dişinde değişen parçaları. Saniyeyi ve kolun dakikasını ekran değil,
 * yalnız bunlar dinler; ekranın geri kalanı sayaç işlerken ve kol dönerken yeniden çizilmez.
 */

function useWinding(winding: Winding, windable: boolean): number | null {
  // Dış depo gibi anında değil, state olarak dinlenir: kol bırakılınca eski süre bir kare bile görünmez,
  // kolun dakikası ile kurulan süre aynı çizimde yer değiştirir.
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => winding.subscribe(() => setMinutes(winding.get())), [winding]);
  return windable ? minutes : null;
}

/** Kadranın dilimleri. */
export function LiveRing({ winding, windable, parked, setMinutes, totalSeconds, ended, live, ...dial }: {
  winding: Winding;
  /** Kol yalnız sayaç başlamadan önce durur. */
  windable: boolean;
  parked: boolean;
  setMinutes: number;
  totalSeconds: number;
  ended: boolean;
  /** Ekran görünmüyorsa saniyeleri dinlemez, dönünce güncelini okur. */
  live: boolean;
} & Pick<ComponentProps<typeof FocusDial>, 'size' | 'running' | 'held' | 'windingUp' | 'away' | 'activeColor' | 'paintKey'>) {
  const seconds = usePomodoroSeconds(live);
  const turning = useWinding(winding, windable);
  const minutes = turning ?? setMinutes;
  const wound = windable && !parked;
  // Oran dilime yuvarlanır: kadran her saniye değil, yeni bir dilim yanınca çizilir.
  return (
    <FocusDial
      {...dial}
      live={live}
      progressRatio={ended ? 1 : totalSeconds > 0 ? litSegments(1 - seconds / totalSeconds) / DIAL_SEGMENTS : 0}
      wound={wound ? windedSegments(minutes) : 0}
      pastHour={wound && minutes > 60}
      turning={turning !== null}
    />
  );
}

/** Kadranın ortası: rakamlar ve altındaki durum yazısı. Dokununca elle süre yazılır. */
export function LiveClock({ winding, windable, ended, live, running, held, rewind, ghost, scale, digits, faceStyle, onPress, children }: {
  winding: Winding;
  windable: boolean;
  ended: boolean;
  live: boolean;
  running: boolean;
  held: boolean;
  rewind: ClockRewind | null;
  ghost: boolean;
  scale: number;
  digits: StyleProp<TextStyle>;
  faceStyle: ComponentProps<typeof Animated.View>['style'];
  onPress: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const seconds = usePomodoroSeconds(live);
  const turning = useWinding(winding, windable);
  const shown = ended ? 0 : turning === null ? seconds : turning * 60;
  const time = formatCountdown(shown);
  return (
    <Pressable
      disabled={running}
      onPress={onPress}
      accessibilityRole={running ? 'timer' : 'button'}
      accessibilityLabel={running
        ? t(`Kalan süre ${time}`, `Time remaining ${time}`)
        : t(`Süre ${time}. Başka bir dakika yazmak için dokun.`, `Duration ${time}. Tap to type your own minutes.`)}
      style={({ pressed }) => [styles.overlay, !running && pressed ? styles.overlayPressed : null]}
    >
      {/* Süre seçerken basamaklar döner; sayaç işlerken her saniye dönmez, anında değişir. */}
      <Animated.View style={[styles.face, faceStyle]}>
        <DialClock
          seconds={shown}
          rewind={rewind}
          held={held}
          still={running || turning !== null || !live}
          ghost={ghost}
          format={formatCountdown}
          regular={{ height: Math.round(52 * scale), fontSize: Math.round(45 * scale) }}
          compact={{ height: Math.round(40 * scale), fontSize: Math.round(34 * scale), letterSpacing: 0.5 }}
          style={digits}
        />
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Hazır süreler ve "Özel". Kol çevrilirken hiçbir hazır süre yanmaz, dakikayı "Özel" gösterir. */
export function DurationChips({ winding, windable, presets, minutesOf, selected, custom, editing, asks, onPreset, onCustom, style, chipStyle, customStyle, textStyle, ...tint }: {
  winding: Winding;
  windable: boolean;
  presets: readonly PomodoroPreset[];
  minutesOf: (preset: PomodoroPreset) => number;
  /** Kurulu süreye denk gelen hazır süre. */
  selected: string | undefined;
  /** Hazır sürelerden hiçbirine uymayan kurulu dakika. */
  custom: number | null;
  editing: boolean;
  /** Bu tuşa ilk dokunuş süreyi değiştirmez, önce sorar; o zaman tuşun kendi sesi duyulur. */
  asks: (preset: PomodoroPreset) => boolean;
  onPreset: (preset: PomodoroPreset) => void;
  onCustom: () => void;
  style: ComponentProps<typeof Animated.View>['style'];
  chipStyle: StyleProp<ViewStyle>;
  customStyle: StyleProp<ViewStyle>;
  textStyle: StyleProp<TextStyle>;
} & Pick<ComponentProps<typeof SelectChip>, 'accent' | 'accentSoft' | 'accentBorder' | 'blendKey'>) {
  const { t } = useI18n();
  const turning = useWinding(winding, windable);
  const minutes = turning ?? custom;
  const text = [textStyle, NUMERIC_TEXT_STYLE, { fontFamily: FONTS.numeric }];
  return (
    <Animated.View style={style}>
      {presets.map((preset) => {
        const length = minutesOf(preset);
        return (
          <SelectChip
            key={preset.id}
            {...(asks(preset) ? {} : OWN_SOUND)}
            {...tint}
            rolls
            label={`${length} ${t('dk', 'min')}`}
            selected={turning === null && selected === preset.id}
            accessibilityLabel={t(`${length} dakika`, `${length} minutes`)}
            onPress={() => onPreset(preset)}
            style={chipStyle}
            textStyle={text}
          />
        );
      })}
      <SelectChip
        {...tint}
        label={minutes !== null ? t(`Özel · ${minutes} dk`, `Custom · ${minutes} min`) : t('Özel', 'Custom')}
        selected={minutes !== null || editing}
        accessibilityLabel={t('Özel süre gir', 'Enter custom duration')}
        onPress={onCustom}
        style={[chipStyle, customStyle]}
        textStyle={text}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    gap: 3,
  },
  overlayPressed: { opacity: 0.72 },
  face: { alignItems: 'center', gap: 3 },
});
