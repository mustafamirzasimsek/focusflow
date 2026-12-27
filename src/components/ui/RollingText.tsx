import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { MOTION_CURVES, MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useOpenAir } from '@/theme/openAir/useOpenAir';
import { rollDirection, toRollingSlots } from '@/utils/rollingText';

/** Basamaklar bir arada değil, birler basamağından başlayarak art arda döner. */
const CARRY_MS = 26;
/** Eş genişlikli rakam yazısında bir hanenin yazı boyuna oranı. */
const MONO_ADVANCE = 0.6;

function Glyph({ char, order, direction, lineHeight, height, maxScale, style, still, ghost, quick, width }: {
  char: string;
  /** Sağdan kaçıncı basamak. */
  order: number;
  direction: 1 | -1;
  lineHeight: number;
  height: number;
  maxScale: number | undefined;
  style: StyleProp<TextStyle>;
  still: boolean;
  ghost: boolean;
  quick: boolean;
  /** Verilirse boş kalan hane kapanır, dolan hane açılır; yanındakiler sıçramaz. `auto` önceki temadan kalan eni siler. */
  width?: number | 'auto';
}) {
  const [state, setState] = useState({ char, previous: '', turn: 0, direction });
  if (state.char !== char) setState({ char, previous: state.char, turn: state.turn + 1, direction });
  const { turn, previous } = state;
  const sign = state.direction;
  // Tamamlanan son dönüş. Yeni karakter geldiği anda ilerleme kendiliğinden sıfırdan başlar.
  const settled = useSharedValue(turn);
  useEffect(() => {
    settled.set(still ? turn : withDelay(quick ? 0 : Math.min(4, order) * CARRY_MS, withTiming(turn, {
      duration: quick ? MOTION_DURATIONS.fast : MOTION_DURATIONS.roll, easing: MOTION_CURVES.glide, reduceMotion: ReduceMotion.Never,
    })));
  }, [order, quick, settled, still, turn]);
  const filled = char === '' ? 0 : 1;
  const room = useSharedValue(filled);
  useEffect(() => {
    room.set(still ? filled : withTiming(filled, { duration: MOTION_DURATIONS.fast, easing: MOTION_CURVES.move, reduceMotion: ReduceMotion.Never }));
  }, [filled, room, still]);

  const incoming = useAnimatedStyle(() => {
    const left = still ? 0 : Math.max(0, Math.min(1, turn - settled.get()));
    return { opacity: 1 - left * 0.7, transform: [{ translateY: sign * height * left }] };
  }, [height, sign, still, turn]);
  const outgoing = useAnimatedStyle(() => {
    const left = still ? 0 : Math.max(0, Math.min(1, turn - settled.get()));
    return { opacity: left * 0.8, transform: [{ translateY: -sign * height * (1 - left) }] };
  }, [height, sign, still, turn]);

  // Basamak dönerken pencerenin dışına taşmaz; durunca rakamın ışığı serbestçe yayılır.
  const frame = useAnimatedStyle(() => ({
    overflow: still || settled.get() >= turn ? 'visible' : 'hidden',
    ...(width === undefined ? {} : { width: width === 'auto' ? width : width * room.get() }),
  }), [still, turn, width]);

  return (
    <Animated.View aria-hidden style={[{ height }, frame]}>
      {ghost && /\d/.test(char) ? <Text maxFontSizeMultiplier={maxScale} style={[style, styles.ghost, { lineHeight }]}>8</Text> : null}
      <Animated.View style={incoming}>
        <Text maxFontSizeMultiplier={maxScale} style={[style, { lineHeight }]}>{char}</Text>
      </Animated.View>
      {previous !== '' && !still ? (
        <Animated.View style={[styles.outgoing, outgoing]}>
          <Text maxFontSizeMultiplier={maxScale} style={[style, { lineHeight }]}>{previous}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/**
 * Mekanik sayaç: yalnızca değişen basamak döner. Eş genişlikli rakam yazı tipiyle kullanılır.
 * Ekran okuyucu tek bir metin duyar.
 */
export function RollingText({ value, height, maxScale, textStyle, style, still = false, silent = false, ghost = false, quick = false, cells, testID }: {
  value: string;
  height: number;
  /** Sabit boyutlu bir kabın içindeyse yazının büyüyebileceği sınır. */
  maxScale?: number;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  /** Sürekli akan sayaçta dönüşü kapatır; rakam anında değişir. */
  still?: boolean;
  /** Etiketi olan bir düğmenin veya sayacın içindeyse ekran okuyucuda ayrı durak olmaz. */
  silent?: boolean;
  /** LCD ekranda yanmayan hücreler: her basamağın arkasında belli belirsiz bir 8. */
  ghost?: boolean;
  /** Parmağın altında değişen değer: basamaklar bekletmeden döner. */
  quick?: boolean;
  /** En uzun değerin hane sayısı. Verilirse uzayıp kısalan değerde haneler yumuşak açılır ve kapanır. */
  cells?: number;
  testID?: string;
}) {
  const { reducedMotion } = useMotionPreference();
  const air = useOpenAir();
  // Sistem yazı boyutu satır yüksekliğini büyütür; pencere de aynı oranda büyür, basamak kesilmez.
  const { fontScale } = useWindowDimensions();
  const size = StyleSheet.flatten(textStyle)?.fontSize;
  // Açık Hava'nın yazısı eş genişlikte değildir; harfler kendi yerini alır.
  const width = cells === undefined || !size ? undefined : air ? 'auto' : size * MONO_ADVANCE * Math.min(fontScale, maxScale ?? fontScale);
  const [track, setTrack] = useState<{ value: string; direction: 1 | -1 }>({ value, direction: 1 });
  if (track.value !== value) setTrack({ value, direction: rollDirection(track.value, value) });
  return (
    <View {...(silent ? { importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : { accessible: true, accessibilityLabel: value, ...(Platform.OS === 'web' ? { role: 'img' as const } : {}) })}
      testID={testID} style={[styles.row, style]}>
      {toRollingSlots(value, typeof width === 'number' ? cells : 0).map((slot) => (
        <Glyph key={slot.key} char={slot.char} order={slot.key} direction={track.direction}
          lineHeight={height} height={height * Math.min(fontScale, maxScale ?? fontScale)} maxScale={maxScale} style={textStyle}
          still={still || reducedMotion} ghost={ghost} quick={quick} width={width} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  ghost: { position: 'absolute', left: 0, top: 0, opacity: 0.1 },
  outgoing: { position: 'absolute', left: 0, top: 0 },
});
