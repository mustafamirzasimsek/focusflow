import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useAppTheme } from '@/theme/ThemeContext';

/**
 * Telefonda tema değişiminin perdesi. Eski ekranı yeni temanın zemin rengiyle örter, tema altında kurulur,
 * sonra aşağı doğru çekilir. Açık pencereler ana ekranın üstünde durduğu için her biri kendi perdesini taşır.
 */
export function ThemeCurtain() {
  const { curtain, curtainTone } = useAppTheme();
  const height = useSharedValue(0);
  const veil = useAnimatedStyle(() => {
    const at = curtain.get();
    return {
      opacity: at > 0 && at < 2 ? 1 : 0,
      backgroundColor: curtainTone.get(),
      transform: [{ translateY: (at - 1) * height.get() }],
    };
  });
  if (Platform.OS === 'web') return null;
  return (
    <View pointerEvents="none" style={styles.frame} onLayout={(event) => { height.set(event.nativeEvent.layout.height); }}>
      <Animated.View style={[StyleSheet.absoluteFill, veil]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 1000, overflow: 'hidden' },
});
