import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, NUMERIC_TEXT_STYLE, RADIUS, tracking } from '@/theme/tokens';
import { SHOW_SUBSCRIPTIONS } from '@/types/subscription';

export interface ProBadgeProps {
  label?: string;
  active?: boolean;
  size?: 'xs' | 'sm';
}

/**
 * Apple-hardware hassasiyetinde, tamamen tema token'larından beslenen Butino Pro rozeti.
 */
export function ProBadge({ label = 'PRO', active = false, size = 'sm' }: ProBadgeProps) {
  const { palette } = useAppTheme();
  if (!SHOW_SUBSCRIPTIONS) return null;
  const isXs = size === 'xs';

  return (
    <View
      accessible
      accessibilityLabel={`Butino ${label}`}
      style={[
        styles.pill,
        isXs ? styles.pillXs : styles.pillSm,
        {
          backgroundColor: active ? palette.brand.primary : palette.brand.primarySoft,
          borderColor: palette.brand.primaryBorder,
        },
      ]}
    >
      <View
        style={[
          styles.diamond,
          isXs ? styles.diamondXs : styles.diamondSm,
          {
            backgroundColor: active ? palette.brand.onPrimary : palette.brand.primary,
          },
        ]}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          isXs ? styles.textXs : styles.textSm,
          NUMERIC_TEXT_STYLE,
          {
            color: active ? palette.brand.onPrimary : palette.text.primary,
            fontFamily: FONTS.monoBold,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  pillXs: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    gap: 3.5,
  },
  pillSm: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 5,
  },
  diamond: {
    transform: [{ rotate: '45deg' }],
  },
  diamondXs: {
    width: 4,
    height: 4,
  },
  diamondSm: {
    width: 5,
    height: 5,
  },
  text: {
    letterSpacing: tracking(0.7),
  },
  textXs: {
    fontSize: 9,
    lineHeight: 11,
  },
  textSm: {
    fontSize: 10,
    lineHeight: 13,
  },
});
