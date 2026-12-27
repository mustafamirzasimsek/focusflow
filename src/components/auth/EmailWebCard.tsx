import { attempt } from '@/utils/attempt';
import { NEW_ACCOUNT_REGISTRATION_ENABLED, REGISTRATION_PAUSED_TITLE, REGISTRATION_PAUSED_DETAIL } from '@/utils/registrationPolicy';
import { hasMinimumNewPasswordLength, MIN_NEW_PASSWORD_LENGTH } from '@/utils/passwordPolicy';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { BevelButton } from '@/components/ui/BevelBox';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { openPrivacyNotice } from '@/utils/legalLinks';

type Mode = 'login' | 'register' | 'reset';

export function EmailWebCard({ recovery = false }: { recovery?: boolean }) {
  const { signIn, signUp, requestPasswordReset, finishPasswordReset, signOut } = useAuth();
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { showToast } = useAppData();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const needsPasswordConfirmation = recovery || mode === 'register';
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const label = recovery ? t('Yeni şifre belirle', 'Set a new password')
    : mode === 'register' ? t('Hesap oluştur', 'Create an account')
    : mode === 'reset' ? t('Şifremi yenile', 'Reset password')
    : t('E-posta ile giriş', 'Sign in with email');
  const changeMode = (next: Mode) => {
    if (next === 'register' && !NEW_ACCOUNT_REGISTRATION_ENABLED) return;
    setMode(next);
    setPassword('');
    setPasswordConfirmation('');
    setShowPassword(false);
    setNotice('');
    setFailed(false);
  };
  const warn = (message: string) => {
    setFailed(true);
    setNotice(message);
  };
  const submit = async () => {
    if (busy) return;
    setFailed(false);
    setNotice('');
    const addr = email.trim();
    if (!recovery && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      warn(t('Geçerli bir e-posta adresi gir.', 'Enter a valid email address.'));
      return;
    }
    if (needsPasswordConfirmation && !hasMinimumNewPasswordLength(password)) {
      warn(t(`En az ${MIN_NEW_PASSWORD_LENGTH} karakterli bir şifre seç.`, `Choose a password with at least ${MIN_NEW_PASSWORD_LENGTH} characters.`));
      return;
    }
    if (needsPasswordConfirmation && password !== passwordConfirmation) {
      warn(t('Şifreler eşleşmiyor.', 'The passwords do not match.'));
      return;
    }
    if (mode === 'login' && !recovery && !password) {
      warn(t('Şifreni gir.', 'Enter your password.'));
      return;
    }
    setBusy(true);
    await attempt(async () => {
      if (recovery) {
        const res = await finishPasswordReset(password);
        if (res.passwordWasUpdated) {
          setPassword('');
          setPasswordConfirmation('');
          setShowPassword(false);
          showToast(res.ok ? t('Şifren yenilendi. Giriş yapıldı.', 'Your password was updated. You are signed in.')
            : res.error ?? t('Şifre yenilendi ama giriş doğrulanamadı.', 'Your password was updated, but sign-in could not be verified.'));
        } else if (!res.ok) {
          warn(res.error ?? t('Şifre değişmedi. Yeni bir bağlantı iste.', 'Password was not changed. Request a new link.'));
        }
      } else if (mode === 'reset') {
        const res = await requestPasswordReset(addr);
        if (!res.ok) warn(res.error ?? t('Şu anda gönderilemedi.', 'Could not send the email right now.'));
        else setNotice(t('Bu adres kayıtlıysa bir bağlantı alacaksın. Bağlantıyı bu tarayıcıda aç.', 'If this email is registered, you’ll get a link. Open it in this browser.'));
      } else if (mode === 'register') {
        const res = await signUp(addr, password, '');
        if (!res.ok) warn(res.error ?? t('Kayıt tamamlanamadı.', 'Sign-up could not be completed.'));
        else {
          setPassword('');
          setPasswordConfirmation('');
          setShowPassword(false);
          setNotice(t('Doğrulama bağlantısı için e-postanı kontrol et. Bağlantıyı bu tarayıcıda aç.', 'Check your email for a verification link. Open it in this browser.'));
        }
      } else {
        const res = await signIn(addr, password);
        if (!res.ok) warn(res.error ?? t('Giriş yapılamadı.', 'Could not sign in.'));
        else setPassword('');
      }
    }, () => setBusy(false), () => warn(t('Bağlantıyı kontrol et ve tekrar dene.', 'Check your connection and try again.')));
  };
  const fieldStyle = [styles.field, { color: palette.ink, backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle }];
  const emailLabel = t('E-posta adresi', 'Email address');
  const pwLabel = recovery ? t('Yeni şifre', 'New password') : t('Şifre', 'Password');
  const confirmLabel = t('Şifreyi tekrar gir', 'Confirm password');
  const visibilityLabel = showPassword ? t('Şifreyi gizle', 'Hide password') : t('Şifreyi göster', 'Show password');
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
      <View style={styles.intro}>
        <View style={styles.eyebrow}>
          <View style={[styles.statusPixel, { backgroundColor: palette.brand.primary }]} />
          <Text style={[styles.eyebrowText, { color: palette.inkMuted }]}>
            {t('BUTINO / HESAP', 'BUTINO / ACCOUNT')}
          </Text>
        </View>
        <Text accessibilityRole="header" style={[styles.heading, { color: palette.ink }]}>{label}</Text>
        <Text style={[styles.detail, { color: palette.inkMuted }]}>
          {recovery ? t(`En az ${MIN_NEW_PASSWORD_LENGTH} karakter kullan.`, `Use at least ${MIN_NEW_PASSWORD_LENGTH} characters.`)
            : mode === 'register' ? t(`E-postanı doğrulayarak hesabını aç. En az ${MIN_NEW_PASSWORD_LENGTH} karakterli bir şifre seç.`,
              `Verify your email to create your account. Choose a password with at least ${MIN_NEW_PASSWORD_LENGTH} characters.`)
            : mode === 'reset' ? t('Bağlantıyı kaydolduğun e-posta adresine gönderelim.',
              'We’ll send a link to the email you registered with.')
            : t('Butino’yu hesapsız da kullanabilirsin. Web’de giriş bu sekmede kalır.', 'You can use Butino without an account. On the web, sign-in stays in this tab.')}
        </Text>
        {!NEW_ACCOUNT_REGISTRATION_ENABLED && !recovery && mode === 'login' ? (
          <View testID="registration-paused" style={[styles.notice, { borderColor: palette.borderSubtle, backgroundColor: palette.bgSecondary }]}>
            <Text style={[styles.detail, { color: palette.ink, fontWeight: '600' }]}>
              {t(REGISTRATION_PAUSED_TITLE.tr, REGISTRATION_PAUSED_TITLE.en)}
            </Text>
            <Text style={[styles.detail, { color: palette.inkMuted }]}>
              {t(REGISTRATION_PAUSED_DETAIL.tr, REGISTRATION_PAUSED_DETAIL.en)}
            </Text>
          </View>
        ) : null}
      </View>
      {!recovery ? <TextInput accessibilityLabel={emailLabel} placeholder={emailLabel}
        placeholderTextColor={palette.inkMuted} autoCapitalize="none" autoCorrect={false}
        keyboardType="email-address" autoComplete="email" editable={!busy}
        value={email} onChangeText={setEmail} style={fieldStyle} /> : null}
      {recovery || mode !== 'reset' ? <>
        <View style={styles.passwordRow}>
          <TextInput accessibilityLabel={pwLabel} placeholder={pwLabel}
            placeholderTextColor={palette.inkMuted} autoCapitalize="none" autoCorrect={false}
            secureTextEntry={!showPassword} autoComplete={needsPasswordConfirmation ? 'new-password' : 'current-password'}
            editable={!busy} value={password} onChangeText={setPassword} style={[fieldStyle, styles.passwordField]} />
          <Pressable accessibilityRole="button" accessibilityLabel={visibilityLabel} disabled={busy}
            onPress={() => setShowPassword((visible) => !visible)} style={styles.visibilityButton}>
            <Text style={{ color: palette.text.primary }}>{showPassword ? t('Gizle', 'Hide') : t('Göster', 'Show')}</Text>
          </Pressable>
        </View>
        {needsPasswordConfirmation ? <TextInput accessibilityLabel={confirmLabel} placeholder={confirmLabel}
          placeholderTextColor={palette.inkMuted} autoCapitalize="none" autoCorrect={false}
          secureTextEntry={!showPassword} autoComplete="new-password" editable={!busy}
          value={passwordConfirmation} onChangeText={setPasswordConfirmation} style={fieldStyle} /> : null}
      </> : null}
      {notice ? <MotionReveal key={notice} duration={155} travel={3} style={[styles.notice, { borderColor: failed ? palette.danger : palette.borderSubtle, backgroundColor: failed ? palette.dangerSoft : palette.bgSecondary }]}>
        <Text accessibilityRole={failed ? 'alert' : 'status'} accessibilityLiveRegion="polite" style={[styles.detail, { color: failed ? palette.text.danger : palette.ink }]}>{notice}</Text>
      </MotionReveal> : null}
      {!recovery && mode === 'register' ? (
        <Pressable
          accessibilityRole="link"
          testID="register-privacy-notice"
          onPress={openPrivacyNotice}
          style={styles.privacyLink}
        >
          <Text style={[styles.detail, { color: palette.text.primary, textDecorationLine: 'underline' }]}>
            {t('Hesap verilerin nasıl işlenir? Aydınlatma Metni', 'How is your account data used? Privacy Notice')}
          </Text>
        </Pressable>
      ) : null}
      <BevelButton accessibilityRole="button" accessibilityLabel={label}
        disabled={busy} accessibilityState={{ disabled: busy, busy }} aria-busy={busy} onPress={() => void submit()}
        backgroundColor={palette.brand.primary} pressedBackgroundColor={palette.brand.primaryPressed}
        contentStyle={styles.action}>
        <Text style={{ color: palette.brand.onPrimary, fontWeight: '600' }}>
          {busy ? t('Bekle…', 'Please wait…') : label}
        </Text>
      </BevelButton>
      {recovery ? <Pressable accessibilityRole="button" onPress={() => {
        void signOut().then((ok) => {
          if (!ok) warn(t('Çıkış yapılamadı. Tekrar dene.', 'Could not sign out. Please try again.'));
        });
      }} disabled={busy} style={styles.secondaryButton}>
        <Text style={{ color: palette.text.primary }}>{t('Vazgeç ve çıkış yap', 'Cancel and sign out')}</Text>
      </Pressable> : <>
        <View style={styles.secondaryActions}>
          {(mode !== 'login' || NEW_ACCOUNT_REGISTRATION_ENABLED) ? <Pressable accessibilityRole="button" onPress={() => changeMode(mode === 'login' ? 'register' : 'login')} disabled={busy} style={styles.secondaryButton}>
            <Text style={{ color: palette.text.primary }}>{mode === 'login' ? t('Yeni hesap aç', 'Create an account') : t('Girişe dön', 'Back to sign in')}</Text>
          </Pressable> : null}
          {mode === 'login' ? <Pressable accessibilityRole="button" onPress={() => changeMode('reset')} disabled={busy} style={styles.secondaryButton}>
            <Text style={{ color: palette.text.primary }}>{t('Şifremi unuttum', 'Forgot password')}</Text>
          </Pressable> : null}
        </View>
        <View style={[styles.privacyFooter, { borderColor: palette.borderSubtle }]}>
          <Text style={[styles.detail, { color: palette.inkMuted }]}>
            {t('Görevlerin ve odak geçmişin bu tarayıcıda kalır.',
              'Your tasks and focus history stay in this browser.')}
          </Text>
          {mode !== 'register' ? <Pressable accessibilityRole="link" onPress={openPrivacyNotice} style={styles.privacyLink}>
            <Text style={[styles.detail, { color: palette.text.primary, textDecorationLine: 'underline' }]}>
              {t('Aydınlatma Metni', 'Privacy Notice')}
            </Text>
          </Pressable> : null}
        </View>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'center', width: '100%', maxWidth: 560, borderWidth: 1, borderRadius: 12, padding: 16, gap: 10 },
  intro: { gap: 5, paddingBottom: 4 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusPixel: { width: 6, height: 6, borderRadius: 1 },
  eyebrowText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.9 },
  heading: { fontSize: 23, lineHeight: 29, fontWeight: '700' },
  detail: { fontSize: 13, lineHeight: 19 },
  field: { minHeight: 46, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 16 },
  notice: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  secondaryActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 },
  secondaryButton: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 3 },
  privacyLink: { minHeight: 44, justifyContent: 'center' },
  privacyFooter: { paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
  passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  passwordField: { flex: 1, minWidth: 0 },
  visibilityButton: { paddingHorizontal: 8, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  action: { paddingHorizontal: 14, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
