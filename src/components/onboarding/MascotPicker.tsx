import { OnboardingLanguageButton } from './OnboardingLanguageButton';
import { ultraSurface } from '@/theme/ultraMaterial';
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { PageSky, SheetSky } from '@/components/openAir/Backdrop';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, tracking } from '@/theme/tokens';
import { isOpenAir } from '@/types/todo';

type Language = 'tr' | 'en';
type Localized = Readonly<Record<Language, string>>;
type Props = {
  language: Language;
  choices: readonly { id: string; name: Localized; description: Localized }[];
  initialChoice?: string | null;
  onConfirm: (choice: string) => void;
  onCancel?: () => void;
  renderMascot: (choice: string, size: number, selected: boolean) => ReactNode;
};

export function MascotPicker({ language, choices, initialChoice, onConfirm, onCancel, renderMascot }: Props) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const air = isOpenAir(palette.mode);
  const { width, height, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const [draft, setDraft] = useState(initialChoice ?? null);
  const host = useRef<React.ComponentRef<typeof View>>(null);
  const selection = choices.find(item => item.id === draft);
  const tr = language === 'tr';
  const title = tr ? 'Yol arkadaşını seç' : 'Choose your sidekick';
  const singleColumn = width < 300 || fontScale > 1.45;
  const previewSize = height < 580 ? 54 : 72;
  useEffect(() => {
    if (Platform.OS !== 'web') {
      const back = BackHandler.addEventListener('hardwareBackPress', () => { onCancel?.(); return true; });
      return () => back.remove();
    }
    const node = host.current as unknown as HTMLElement | null;
    node?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onCancel?.(); }
    };
    node?.addEventListener('keydown', escape);
    return () => node?.removeEventListener('keydown', escape);
  }, [onCancel]);

  return (
    <View ref={host} testID="mascot-picker" role="dialog" aria-label={title} aria-modal
      accessibilityViewIsModal tabIndex={-1}
      style={[styles.host, { backgroundColor: palette.bg, paddingTop: safe.top + 12, paddingBottom: safe.bottom + 12 }]}>
      <PageSky />
      <View {...ultraSurface(palette.mode, 'modal')} style={[styles.card, { backgroundColor: palette.surfaceElevated, borderColor: palette.borderSubtle }]}>
        <SheetSky />
        <ScrollView bounces={false} style={styles.scroll} contentContainerStyle={styles.body}>
          <MotionReveal travel={7}>
            <View style={styles.masthead}>
              <Text style={[styles.eyebrow, { color: palette.inkMuted }]}>{air ? 'Butino' : 'BUTINO'}</Text>
              {!onCancel && <OnboardingLanguageButton palette={palette} />}
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>{title}</Text>
            <Text style={[styles.description, { color: palette.inkMuted }]}>
              {air ? (tr ? 'Açık Hava’da Puf yanında. Seçtiğin arkadaş öbür temalarda sana eşlik eder.'
                : 'In Open Air, Puf is with you. Your pick joins you in the other themes.')
                : tr ? 'Listenin sol üstünde sana eşlik edecek. Dilersen Ayarlar’dan değiştirebilirsin.'
                : 'They’ll join you at the top of your list. You can change your pick in Settings.'}
            </Text>
          </MotionReveal>
          <View accessibilityRole="radiogroup" accessibilityLabel={tr ? 'Maskotlar' : 'Mascots'} style={styles.grid}>
            {choices.map((item, index) => {
              const selected = selection?.id === item.id;
              return <View key={item.id} style={[styles.column, singleColumn && { width: '100%' }]}>
                <MotionReveal delay={index * 26} travel={6}>
                  <Pressable testID={`mascot-choice-${item.id}`}
                    accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected}
                    accessibilityLabel={item.name[language]} accessibilityHint={item.description[language]}
                    onPress={() => setDraft(item.id)}
                    style={({ pressed }) => [styles.option, {
                      backgroundColor: selected ? palette.primarySoft : palette.surface,
                      borderColor: selected ? palette.primary : palette.borderSubtle,
                      opacity: pressed ? 0.8 : 1,
                    }]}>
                    <View accessibilityElementsHidden aria-hidden importantForAccessibility="no-hide-descendants"
                      style={[styles.preview, { backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }]}>
                      <View style={[styles.light, { backgroundColor: palette.primary }]} />
                      {selected ? <View style={[styles.check, { backgroundColor: palette.ink }]}><Text style={{ color: palette.surface }}>✓</Text></View> : null}
                      {renderMascot(item.id, previewSize, selected)}
                    </View>
                    <Text style={[styles.optionName, { color: palette.ink }]}>{item.name[language]}</Text>
                    <Text style={[styles.optionCopy, { color: palette.inkMuted }]}>{item.description[language]}</Text>
                  </Pressable>
                </MotionReveal>
              </View>;
            })}
          </View>
        </ScrollView>
        <View style={[styles.footer, { borderColor: palette.borderSubtle }]}>
          <Pressable testID="mascot-confirm" accessibilityRole="button" disabled={!selection}
            onPress={() => { if (selection) onConfirm(selection.id); }}
            style={({ pressed }) => [styles.primary, air && selection && material.accent, air && styles.capsule, { backgroundColor: selection ? palette.primary : palette.surfaceInteractive, opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[styles.primaryText, { color: selection ? palette.primaryText : palette.inkMuted }]}>
              {onCancel ? (tr ? 'Seçimi kaydet' : 'Save choice') : (tr ? 'Devam et' : 'Continue')}
            </Text>
          </Pressable>
          {onCancel && <Pressable accessibilityRole="button" onPress={onCancel} style={styles.secondary}>
            <Text style={[styles.optionName, { color: palette.inkMuted }]}>{tr ? 'Vazgeç' : 'Cancel'}</Text>
          </Pressable>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 200, elevation: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  card: { width: '100%', maxWidth: 470, flexShrink: 1, borderWidth: 1, borderRadius: 25, overflow: 'hidden' },
  scroll: { flexShrink: 1 },
  body: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12 },
  masthead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontSize: 12, letterSpacing: tracking(1.6), fontFamily: FONTS.displayBold, marginBottom: 5 },
  title: { fontSize: 25, fontFamily: FONTS.uiBold, fontWeight: '700', marginBottom: 4 },
  description: { fontSize: 14, fontFamily: FONTS.ui, marginBottom: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, rowGap: 8 },
  column: { width: '50%', paddingHorizontal: 4 },
  option: { minHeight: 44, borderWidth: 1.5, borderRadius: 15, padding: 7 },
  preview: { borderWidth: 1, borderRadius: 10, position: 'relative', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  light: { position: 'absolute', width: 66, height: 52, borderRadius: 40, opacity: 0.10 },
  check: { position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, zIndex: 1, alignItems: 'center', justifyContent: 'center' },
  optionName: { fontSize: 14, fontFamily: FONTS.uiBold, fontWeight: '700', marginTop: 4 },
  optionCopy: { fontSize: 12, fontFamily: FONTS.ui, marginTop: 1 },
  footer: { paddingHorizontal: 14, paddingTop: 9, paddingBottom: 10, borderTopWidth: StyleSheet.hairlineWidth },
  primary: { minHeight: 46, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 15, fontFamily: FONTS.uiBold, fontWeight: '700' },
  capsule: { borderRadius: 9999 },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
