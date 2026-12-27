import React, { useEffect } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';

export interface StoryProgressBarProps {
  total: number;
  currentIndex: number;
}

interface StoryProgressSegmentProps {
  isFilled: boolean;
  isCurrent: boolean;
  reducedMotion: boolean;
}

function StoryProgressSegment({
  isFilled,
  isCurrent,
  reducedMotion,
}: StoryProgressSegmentProps) {
  const { palette } = useAppTheme();
  const fillProgress = useSharedValue(isFilled ? 1 : 0);
  const segmentWidthSV = useSharedValue(0);

  useEffect(() => {
    const target = isFilled ? 1 : 0;
    if (reducedMotion) {
      fillProgress.set(target);
      return;
    }

    fillProgress.set(
      withTiming(target, {
        duration: MOTION_DURATIONS.normal,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [fillProgress, isFilled, reducedMotion]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0) {
      segmentWidthSV.set(width);
    }
  };

  const fillStyle = useAnimatedStyle(() => {
    const width = segmentWidthSV.get();
    const progress = fillProgress.get();
    const activeOpacity = isCurrent ? 1 : 0.78;

    if (width <= 0) {
      return {
        opacity: progress > 0.01 ? activeOpacity : 0,
        transform: [{ translateX: 0 }],
      };
    }

    return {
      opacity: progress > 0.01 ? activeOpacity : 0,
      transform: [{ translateX: (progress - 1) * width }],
    };
  }, [fillProgress, isCurrent, segmentWidthSV]);

  return (
    <View
      onLayout={handleLayout}
      style={[styles.segmentTrack, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.segmentFill, { backgroundColor: palette.brand.primary }, fillStyle]} />
    </View>
  );
}

/**
 * 6 sahnelik ince, hassas yatay ilerleme göstergesi.
 * Hareketi Azalt (Reduced Motion) açıkken anlık geçiş yapar.
 */
export function StoryProgressBar({ total, currentIndex }: StoryProgressBarProps) {
  const { reducedMotion } = useMotionPreference();
  const safeTotal = Math.max(total, 1);
  const clampedIndex = Math.max(0, Math.min(safeTotal - 1, currentIndex));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Tanıtım adımı ${clampedIndex + 1} / ${safeTotal}`}
      accessibilityValue={{
        min: 1,
        max: safeTotal,
        now: clampedIndex + 1,
      }}
      style={styles.container}
    >
      {Array.from({ length: safeTotal }).map((_, index) => (
        <StoryProgressSegment
          key={index}
          isFilled={index <= clampedIndex}
          isCurrent={index === clampedIndex}
          reducedMotion={reducedMotion}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  segmentTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  segmentFill: {
    borderRadius: 2,
  },
});
