import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { useI18n } from '@/i18n/useI18n';
import { FONTS, type Palette } from '@/theme/tokens';

export function OnboardingLanguageButton({ palette }: { palette: Palette }) {
  const { lang, toggleLanguage } = useI18n();
  const next = lang === 'tr' ? 'EN' : 'TR';
  return (
    <Pressable
      testID="onboarding-language-switch"
      accessibilityRole="button"
      accessibilityLabel={lang === 'tr' ? 'Dili İngilizce yap' : 'Switch language to Turkish'}
      onPress={toggleLanguage}
      style={({ pressed }) => [styles.button, {
        backgroundColor: pressed ? palette.surfacePressed : palette.surface,
        borderColor: palette.borderSubtle,
      }]}
    >
      <Svg width={15} height={15} viewBox="0 0 16 16" aria-hidden>
        <Circle cx={8} cy={8} r={6.25} fill="none" stroke={palette.ink} strokeWidth={1.25} />
        <Ellipse cx={8} cy={8} rx={2.7} ry={6.25} fill="none" stroke={palette.ink} strokeWidth={1.15} />
        <Path d="M2 8h12" stroke={palette.ink} strokeWidth={1.15} />
      </Svg>
      <Text style={[styles.code, { color: palette.ink }]}>{next}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44, minWidth: 50, paddingHorizontal: 7, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderRadius: 11,
  },
  code: { fontFamily: FONTS.monoSemiBold, fontSize: 12 },
});
