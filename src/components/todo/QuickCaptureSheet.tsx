import { ultraSurface } from '@/theme/ultraMaterial';
import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PlusPixelIcon } from '@/components/icons/RetroIcons';
import { BevelButton } from '@/components/ui/BevelBox';
import { InteractiveBottomSheet } from '@/components/ui/InteractiveBottomSheet';
import { useI18n } from '@/i18n/useI18n';
import { useMotionPreference } from '@/theme/motion';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, insetRadius, RADIUS, SPACING } from '@/theme/tokens';
import { type FlightNode, readFlightRect } from '@/components/nav/FocusTaskFlight';
import type { FlightRect } from '@/components/nav/focusFlightGeometry';
import { attempt } from '@/utils/attempt';

export interface QuickCaptureSheetProps {
  visible: boolean;
  onClose: () => void;
  /** `spot`, yazının ekrandaki yeri: yakalanan fikir oradan Liste sekmesine düşer. */
  onCapture: (title: string, spot: FlightRect | null) => Promise<boolean>;
}

function QuickCaptureForm({
  visible,
  onClose,
  onCapture,
}: QuickCaptureSheetProps) {
  const { palette } = useAppTheme();
  const material = useMaterial();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = visible;
    return () => { active.current = false; };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const delay = reducedMotion ? 60 : 260;
    const timer = setTimeout(() => {
      const node = inputRef.current as
        | (ComponentRef<typeof TextInput> & {
            focus?: (options?: { preventScroll?: boolean }) => void;
          })
        | null;
      if (!node) return;
      if (Platform.OS === 'web') {
        node.focus?.({ preventScroll: true });
      } else {
        node.focus();
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [reducedMotion, visible]);

  const handleSubmit = async () => {
    if (writing.current) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setError(t('Önce aklındakini yaz.', 'Write your idea first.'));
      return;
    }

    let spot: FlightRect | null = null;
    readFlightRect(inputRef.current as unknown as FlightNode | null, (rect) => { spot = rect; });
    writing.current = true;
    setSaving(true);
    setError(null);
    let saved = false;
    await attempt(async () => {
      saved = await onCapture(trimmed, spot);
    }, () => {
      writing.current = false;
      if (!active.current) return;
      setSaving(false);
      if (saved) onClose();
      else setError(t('Görev kaydedilemedi. Tekrar dene.', 'Task could not be saved. Try again.'));
    });
  };

  const borderColor = error
    ? palette.danger
    : focused
    ? palette.brand.primary
    : palette.borderSubtle;

  return (
    <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      style={styles.scroller} contentContainerStyle={styles.body}>
      <Text
        style={[
          styles.helper,
          { color: palette.inkMuted, fontFamily: FONTS.ui },
        ]}
      >
        {t(
          'Bugünün listesine eklenir, sayacına dokunmaz.',
          'Goes to today’s list and leaves your timer alone.'
        )}
      </Text>

      <View
        style={[
          styles.inputShell,
          material.well,
          {
            backgroundColor: palette.bgSecondary,
            borderColor,
          },
        ]}
      >
        <TextInput {...ultraSurface(palette.mode, 'recessed')}
          ref={inputRef}
          value={text}
          editable={!saving}
          onChangeText={(next) => {
            setText(next);
            if (error) setError(null);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={t('Aklındakini yaz', 'What’s on your mind?')}
          placeholderTextColor={palette.inkSubtle}
          maxLength={120}
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          accessibilityLabel={t('Aklındakini yaz', 'What’s on your mind?')}
          style={[
            styles.input,
            Platform.OS === 'web' && styles.webInput,
            { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
          ]}
        />
      </View>

      {error ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
          style={[styles.errorText, { color: palette.text.danger, fontFamily: FONTS.uiMedium }]}
        >
          {error}
        </Text>
      ) : null}

      <View style={[styles.footer, { borderTopColor: palette.borderSubtle }]}>
        <BevelButton
          accessibilityRole="button"
          accessibilityLabel={t('Vazgeç', 'Cancel')}
          onPress={onClose}
          backgroundColor={palette.surfaceSecondary}
          pressedBackgroundColor={palette.surfaceInteractive}
          style={styles.cancelBtn}
          contentStyle={styles.btnContent}
        >
          <Text
            style={[
              styles.btnText,
              { color: palette.inkMuted, fontFamily: FONTS.uiBold },
            ]}
          >
            {t('Vazgeç', 'Cancel')}
          </Text>
        </BevelButton>

        <BevelButton
          accessibilityRole="button"
          accessibilityLabel={t('Listeye ekle', 'Add to list')}
          accessibilityState={{ busy: saving }} aria-busy={saving}
          disabled={saving}
          onPress={handleSubmit}
          backgroundColor={palette.brand.primary}
          pressedBackgroundColor={palette.brand.primaryPressed}
          style={styles.submitBtn}
          contentStyle={styles.btnContent}
        >
          <Text
            style={[
              styles.btnText,
              { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
            ]}
          >
            {t('Listeye ekle', 'Add to list')}
          </Text>
        </BevelButton>
      </View>
    </ScrollView>
  );
}

/**
 * Odak sırasında akla gelen fikirleri 2 saniyede yakalayıp listeye aktaran alt çekmece.
 */
export function QuickCaptureSheet({
  visible,
  onClose,
  onCapture,
}: QuickCaptureSheetProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const [prevVisible, setPrevVisible] = useState(visible);
  const [sessionId, setSessionId] = useState(0);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setSessionId((n) => n + 1);
    }
  }

  return (
    <InteractiveBottomSheet
      visible={visible}
      onClose={onClose}
      title={t('Fikir yakala', 'Capture an idea')}
      headerIcon={<PlusPixelIcon size={14} color={palette.inkMuted} />}
      maxWidth={460}
      accessibilityLabel={t('Fikir yakala', 'Capture an idea')}
    >
      <QuickCaptureForm
        key={`quick-capture-${sessionId}`}
        visible={visible}
        onClose={onClose}
        onCapture={onCapture}
      />
    </InteractiveBottomSheet>
  );
}

const styles = StyleSheet.create({
  // Yatay ekranda klavye açıkken sayfa kısalır; düğmelere kaydırarak ulaşılır.
  scroller: { flexGrow: 0, flexShrink: 1 },
  body: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  helper: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 19,
  },
  inputShell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  input: {
    borderRadius: insetRadius('md', 1),
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14.5,
  },
  webInput: {
    outlineWidth: 0,
    outlineColor: 'transparent',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 0.4,
  },
  submitBtn: {
    flex: 0.6,
  },
  btnContent: {
    minHeight: 42,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
