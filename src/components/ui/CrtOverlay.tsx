import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';

/** Kalıp gövdenin üstündeki çok hafif (~%1.5) tarama çizgisi. Cam pürüzsüzdür, çizgi almaz. */
export function CrtOverlay() {
  const { palette, settings } = useAppTheme();

  const { finish } = useMaterial();

  if (!settings.crtEnabled || finish !== 'matte') {
    return null;
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.overlay]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="butino-crt-scanlines"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
          >
            <Rect x="0" y="0" width="4" height="1" fill={palette.crtLine} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#butino-crt-scanlines)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 999,
  },
});
