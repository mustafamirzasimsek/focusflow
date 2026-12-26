import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, MIN_TOUCH_TARGET, RADIUS } from '@/theme/tokens';
import { triggerSelectHaptic } from '@/utils/haptics';

/**
 * In-app account deletion (App Store guideline 5.1.1(v)).
 * Two steps: open the inline confirmation, then confirm. Tasks, countdowns and
 * focus history live on this device and are left exactly as they are.
 */
export function DeleteAccountCard({ onDeleted }: { onDeleted?: () => void }) {
  const { deleteAccount } = useAuth();
  const { showToast } = useAppData();
  const { palette, settings } = useAppTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);

  const confirm = () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    void deleteAccount()
      .then((res) => {
        if (res.ok) {
          onDeleted?.();
          showToast(t('Hesabın silindi', 'Your account was deleted'));
        } else {
          setError(res.error ?? t('Hesap silinemedi.', 'Could not delete the account.'));
        }
      })
      .finally(() => {
        pending.current = false;
        setBusy(false);
      });
  };

  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Hesabı sil', 'Delete account')}
        onPress={() => {
          void triggerSelectHaptic(settings.hapticsEnabled);
          setError(null);
          setOpen(true);
        }}
        style={styles.openBtn}
      >
        <Text style={[styles.openText, { color: palette.text.danger, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
          {t('Hesabı sil', 'Delete account')}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.box, { backgroundColor: palette.dangerSoft, borderColor: palette.danger }]}>
      <Text style={[styles.title, { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>
        {t('Hesabın kalıcı olarak silinsin mi?', 'Delete your account permanently?')}
      </Text>
      <Text style={[styles.detail, { color: palette.ink, fontFamily: FONTS.ui }]}>
        {t(
          'Hesabın, profilin ve sunucudaki hesap kayıtların silinir. Bu geri alınamaz. Görevlerin, geri sayımların ve odak geçmişin bu cihazda kalır.',
          'Your account, profile and account records on the server are deleted. This cannot be undone. Your tasks, countdowns and focus history stay on this device.'
        )}
      </Text>
      {error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.detail, { color: palette.text.danger, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}
        >
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Hesap silmeyi iptal et', 'Cancel account deletion')}
          disabled={busy}
          onPress={() => {
            void triggerSelectHaptic(settings.hapticsEnabled);
            setOpen(false);
            setError(null);
          }}
          style={({ pressed }) => [
            styles.actionBtn,
            {
              backgroundColor: pressed ? palette.surfaceInteractive : palette.surfaceElevated,
              borderColor: palette.borderSubtle,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' }]}>
            {t('Vazgeç', 'Cancel')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Hesabı kalıcı olarak sil', 'Permanently delete account')}
          accessibilityState={{ disabled: busy, busy }} aria-busy={busy}
          disabled={busy}
          onPress={confirm}
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: palette.danger, borderColor: palette.danger, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={palette.brand.onPrimary} />
          ) : (
            <Text style={[styles.actionText, { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>
              {t('Hesabı sil', 'Delete account')}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  openBtn: {
    alignSelf: 'center',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  openText: {
    fontSize: 12.5,
    letterSpacing: 0.2,
    textDecorationLine: 'underline',
  },
  box: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  title: {
    fontSize: 14,
  },
  detail: {
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtn: {
    minHeight: MIN_TOUCH_TARGET,
    flexGrow: 1,
    flexBasis: 120,
    borderWidth: 1,
    borderRadius: airRadius('key'),
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 12.5,
  },
});
