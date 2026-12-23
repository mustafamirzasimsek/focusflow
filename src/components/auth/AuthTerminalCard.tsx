import { NEW_ACCOUNT_REGISTRATION_ENABLED, REGISTRATION_PAUSED_TITLE, REGISTRATION_PAUSED_DETAIL } from '@/utils/registrationPolicy';
import { hasMinimumNewPasswordLength, MIN_NEW_PASSWORD_LENGTH } from '@/utils/passwordPolicy';
import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { EyePixelIcon, MemoryCardIcon } from '@/components/icons/RetroIcons';
import { BevelButton } from '@/components/ui/BevelBox';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/useI18n';
import { MOTION_SPRINGS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING, THEME_SHADOWS } from '@/theme/tokens';
import { triggerSelectHaptic, triggerSuccessHaptic } from '@/utils/haptics';
import { playSoundEffect } from '@/utils/soundEffects';
import { openPrivacyNotice, openWebPasswordReset } from '@/utils/legalLinks';
import { sharesWebAccountProject } from '@/lib/supabase';

type AuthMode = 'login' | 'register';
type AuthField = 'name' | 'email' | 'password';

/**
 * Butino Grafit Premium Giriş / Kayıt kartı.
 * Kontrollü Cobalt aksanı yalnız aktif sekme çizgisi, odaklanan alan çerçevesi ve ana eylemde kullanır.
 */
export function AuthTerminalCard() {
  const { palette, settings } = useAppTheme();
  const { t } = useI18n();
  const { reducedMotion } = useMotionPreference();
  const { signIn, signUp } = useAuth();
  const { showToast } = useAppData();
  const shadows = THEME_SHADOWS[palette.mode];

  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<AuthField | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const tabIndicator = useSharedValue(0);

  useEffect(() => {
    const target = mode === 'login' ? 0 : 1;
    tabIndicator.set(reducedMotion ? target : withSpring(target, MOTION_SPRINGS.snappy));
  }, [mode, reducedMotion, tabIndicator]);

  const indicatorStyle = useAnimatedStyle(() => ({
    left: `${tabIndicator.value * 50}%`,
  }));

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode || (nextMode === 'register' && !NEW_ACCOUNT_REGISTRATION_ENABLED)) return;
    void triggerSelectHaptic(settings.hapticsEnabled);
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg(t('Geçerli bir e-posta adresi gir.', 'Enter a valid email address.'));
      return;
    }
    if (mode === 'login' && !password) {
      setErrorMsg(t('Şifreni gir.', 'Enter your password.'));
      return;
    }
    if (mode === 'register' && !hasMinimumNewPasswordLength(password)) {
      setErrorMsg(t(`Şifre en az ${MIN_NEW_PASSWORD_LENGTH} karakter olmalı.`, `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters.`));
      return;
    }
    if (mode === 'register' && displayName.trim().length < 2) {
      setErrorMsg(t('En az 2 karakterlik bir ad yaz.', 'Enter a name with at least 2 characters.'));
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await signIn(trimmedEmail, password);
        if (!res.ok) {
          setErrorMsg(res.error ?? t('Giriş yapılamadı.', 'Could not sign in.'));
        } else {
          void triggerSuccessHaptic(settings.hapticsEnabled);
          void playSoundEffect('complete', settings.soundEnabled);
          showToast(t('Hoş geldin · Giriş yapıldı', 'Welcome back · Signed in'));
        }
      } else {
        const res = await signUp(trimmedEmail, password, displayName);
        if (!res.ok) {
          setErrorMsg(res.error ?? t('Kayıt oluşturulamadı.', 'Could not create account.'));
        } else if (res.needsEmailConfirmation) {
          void triggerSuccessHaptic(settings.hapticsEnabled);
          void playSoundEffect('complete', settings.soundEnabled);
          setInfoMsg(
            t(
              'Doğrulama bağlantısı e-postana gönderildi.',
              'Verification link sent to your email.'
            )
          );
          setMode('login');
        } else {
          void triggerSuccessHaptic(settings.hapticsEnabled);
          void playSoundEffect('complete', settings.soundEnabled);
          showToast(t('Hesap oluşturuldu', 'Account created'));
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Segmented Mode Switcher */}
      {NEW_ACCOUNT_REGISTRATION_ENABLED ? <View
        style={[
          styles.tabsShell,
          {
            backgroundColor: palette.bgSecondary,
            borderColor: palette.borderSubtle,
          },
        ]}
      >
        <View accessibilityRole="tablist" style={styles.tabsTrack}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              indicatorStyle,
              {
                backgroundColor: palette.surfaceSecondary,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <View
              style={[styles.activeAccentLine, { backgroundColor: palette.brand.primary }]}
            />
          </Animated.View>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'login' }}
            accessibilityLabel={t('Giriş Yap sekmesi', 'Sign In tab')}
            onPress={() => switchMode('login')}
            style={styles.tabItem}
          >
            <Text
              style={[
                styles.tabLabel,
                {
                  color: mode === 'login' ? palette.ink : palette.inkMuted,
                  fontFamily: mode === 'login' ? FONTS.uiBold : FONTS.uiMedium,
                  fontWeight: mode === 'login' ? '700' : '500',
                },
              ]}
            >
              {t('Giriş Yap', 'Sign In')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'register' }}
            accessibilityLabel={t('Kayıt Ol sekmesi', 'Sign Up tab')}
            onPress={() => switchMode('register')}
            style={styles.tabItem}
          >
            <Text
              style={[
                styles.tabLabel,
                {
                  color: mode === 'register' ? palette.ink : palette.inkMuted,
                  fontFamily: mode === 'register' ? FONTS.uiBold : FONTS.uiMedium,
                  fontWeight: mode === 'register' ? '700' : '500',
                },
              ]}
            >
              {t('Kayıt Ol', 'Sign Up')}
            </Text>
          </Pressable>
        </View>
      </View> : <View testID="registration-paused">
        <Text style={[styles.noticeLinkText, { color: palette.ink, fontFamily: FONTS.uiBold, fontWeight: '700' }]}>
          {t(REGISTRATION_PAUSED_TITLE.tr, REGISTRATION_PAUSED_TITLE.en)}
        </Text>
        <Text style={[styles.noticeLinkText, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
          {t(REGISTRATION_PAUSED_DETAIL.tr, REGISTRATION_PAUSED_DETAIL.en)}
        </Text>
      </View>}

      {/* Form Yüzeyi */}
      <View style={shadows.card}>
        <View
          style={[
            styles.formCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.borderSubtle,
            },
          ]}
        >
          <View style={[styles.cardHeader, { borderBottomColor: palette.divider }]}>
            <View
              style={[
                styles.cardIconWrap,
                {
                  backgroundColor: palette.surfaceSecondary,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <MemoryCardIcon size={16} color={palette.inkMuted} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={[styles.cardTitle, { color: palette.ink, fontFamily: FONTS.uiBold }]}>
                {mode === 'login'
                  ? t('Hesabına Giriş Yap', 'Sign In to Your Account')
                  : t('Yeni Hesap Oluştur', 'Create a New Account')}
              </Text>
              <Text style={[styles.cardSubtitle, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                {mode === 'login'
                  ? t(
                      'Hesabın profilini saklar. Görevlerin bu cihazda kalır.',
                      'Your account keeps your profile. Your tasks stay on this device.'
                    )
                  : t(
                      'Hesap yalnızca profilin içindir. Görevlerin buluta yüklenmez.',
                      'An account is only for your profile. Your tasks are not uploaded.'
                    )}
              </Text>
            </View>
          </View>

          {mode === 'register' ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
                {t('Ad', 'Name')}
              </Text>
              <View
                style={[
                  styles.inputFrame,
                  {
                    backgroundColor: palette.bgSecondary,
                    borderColor:
                      focusedField === 'name' ? palette.brand.primary : palette.borderSubtle,
                  },
                ]}
              >
                <TextInput
                  accessibilityLabel={t('Görünen ad', 'Display name')}
                  value={displayName}
                  onChangeText={(text) => {
                    setDisplayName(text);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField((prev) => (prev === 'name' ? null : prev))}
                  placeholder={t('Görünen adın', 'Your display name')}
                  placeholderTextColor={palette.inkSubtle}
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                  maxLength={40}
                  style={[
                    styles.input,
                    NUMERIC_TEXT_STYLE,
                    { color: palette.ink, fontFamily: FONTS.monoMedium },
                  ]}
                />
              </View>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
              {t('E-posta', 'Email')}
            </Text>
            <View
              style={[
                styles.inputFrame,
                {
                  backgroundColor: palette.bgSecondary,
                  borderColor:
                    focusedField === 'email' ? palette.brand.primary : palette.borderSubtle,
                },
              ]}
            >
              <TextInput
                ref={emailInputRef}
                accessibilityLabel={t('E-posta adresi', 'Email address')}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errorMsg) setErrorMsg(null);
                }}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField((prev) => (prev === 'email' ? null : prev))}
                placeholder={t('ornek@eposta.com', 'name@example.com')}
                placeholderTextColor={palette.inkSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                keyboardType="email-address"
                returnKeyType="next"
                onSubmitEditing={() => passwordInputRef.current?.focus()}
                style={[
                  styles.input,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.ink, fontFamily: FONTS.mono },
                ]}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
              {t('Şifre', 'Password')}
            </Text>
            <View
              style={[
                styles.inputFrame,
                styles.passwordRow,
                {
                  backgroundColor: palette.bgSecondary,
                  borderColor:
                    focusedField === 'password' ? palette.brand.primary : palette.borderSubtle,
                },
              ]}
            >
              <TextInput
                ref={passwordInputRef}
                accessibilityLabel={t('Şifre', 'Password')}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errorMsg) setErrorMsg(null);
                }}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField((prev) => (prev === 'password' ? null : prev))}
                placeholder={mode === 'register'
                  ? t(`En az ${MIN_NEW_PASSWORD_LENGTH} karakter`, `At least ${MIN_NEW_PASSWORD_LENGTH} characters`)
                  : t('Şifren', 'Your password')}
                placeholderTextColor={palette.inkSubtle}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                textContentType={mode === 'login' ? 'password' : 'newPassword'}
                returnKeyType="done"
                onSubmitEditing={() => void handleSubmit()}
                style={[
                  styles.passwordInput,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.ink, fontFamily: FONTS.mono },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? t('Şifreyi gizle', 'Hide password') : t('Şifreyi göster', 'Show password')
                }
                accessibilityState={{ expanded: showPassword }}
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <EyePixelIcon size={16} color={palette.inkMuted} hidden={!showPassword} />
              </Pressable>
            </View>
          </View>

          {errorMsg ? (
            <View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[
                styles.alertBox,
                {
                  backgroundColor: palette.dangerSoft,
                  borderColor: palette.danger,
                  borderLeftColor: palette.danger,
                },
              ]}
            >
              <Text
                style={[
                  styles.alertText,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.danger, fontFamily: FONTS.monoMedium },
                ]}
              >
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {infoMsg ? (
            <View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[
                styles.alertBox,
                {
                  backgroundColor: palette.successSoft,
                  borderColor: palette.success,
                  borderLeftColor: palette.success,
                },
              ]}
            >
              <Text
                style={[
                  styles.alertText,
                  NUMERIC_TEXT_STYLE,
                  { color: palette.success, fontFamily: FONTS.monoMedium },
                ]}
              >
                {infoMsg}
              </Text>
            </View>
          ) : null}

          {mode === 'login' && Platform.OS !== 'web' && sharesWebAccountProject ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('Şifremi unuttum, web sayfasında yenile', 'Forgot password, reset it on the web page')}
              onPress={openWebPasswordReset}
              hitSlop={8}
              style={styles.noticeLink}
            >
              <Text style={[styles.noticeLinkText, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                <Text style={{ color: palette.brand.primary, textDecorationLine: 'underline' }}>
                  {t('Şifremi unuttum', 'Forgot password')}
                </Text>
                {t(': web sayfasında aynı hesapla yenileyebilirsin.', ': you can reset it on the web page for the same account.')}
              </Text>
            </Pressable>
          ) : null}

          {(mode === 'register' || !NEW_ACCOUNT_REGISTRATION_ENABLED) ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('Aydınlatma metnini aç', 'Open the privacy notice')}
              onPress={openPrivacyNotice}
              hitSlop={8}
              style={styles.noticeLink}
            >
              <Text style={[styles.noticeLinkText, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>
                {t('Hesap verilerinin nasıl işlendiğini ', 'How your account data is handled is explained in the ')}
                <Text style={{ color: palette.brand.primary, textDecorationLine: 'underline' }}>
                  {t('Aydınlatma Metni', 'Privacy Notice')}
                </Text>
                {t('’nde okuyabilirsin.', '.')}
              </Text>
            </Pressable>
          ) : null}

          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={mode === 'login' ? t('Giriş yap', 'Sign in') : t('Hesap oluştur', 'Create account')}
            accessibilityState={{ disabled: submitting, busy: submitting }}
            disabled={submitting}
            onPress={() => void handleSubmit()}
            backgroundColor={palette.brand.primary}
            pressedBackgroundColor={palette.brand.primaryPressed}
            style={{ borderColor: palette.brand.primaryBorder }}
            contentStyle={styles.submitBtnContent}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={palette.brand.onPrimary} />
            ) : (
              <Text
                style={[
                  styles.submitBtnText,
                  { color: palette.brand.onPrimary, fontFamily: FONTS.uiBold },
                ]}
              >
                {mode === 'login' ? t('Giriş Yap', 'Sign In') : t('Hesap Oluştur', 'Create Account')}
              </Text>
            )}
          </BevelButton>
        </View>
      </View>

      <View style={styles.hintRow}>
        <MemoryCardIcon size={13} color={palette.inkSubtle} />
        <Text style={[styles.hintText, { color: palette.inkSubtle, fontFamily: FONTS.ui }]}>
          {t(
            'Giriş yapsan da görevlerin ve odak kayıtların bu cihazda kalır.',
            'Even when signed in, your tasks and focus sessions stay on this device.'
          )}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: SPACING.md,
  },
  tabsShell: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 3,
  },
  tabsTrack: {
    flexDirection: 'row',
    position: 'relative',
    height: 40,
    overflow: 'hidden',
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '50%',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  activeAccentLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabLabel: {
    fontSize: 13.5,
    letterSpacing: 0.1,
  },
  formCard: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  cardIconWrap: {
    width: 36,
    height: 36,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 17,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  inputFrame: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  input: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    minHeight: 44,
    fontSize: 13,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 6,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    minHeight: 44,
    fontSize: 13,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  eyeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBox: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  alertText: {
    fontSize: 12,
    lineHeight: 17,
  },
  submitBtnContent: {
    minHeight: 46,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  noticeLink: {
    minHeight: 32,
    justifyContent: 'center',
  },
  noticeLinkText: {
    fontSize: 12,
    lineHeight: 17,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  hintText: {
    fontSize: 11.5,
    fontWeight: '400',
  },
});
