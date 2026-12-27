import { Linking } from 'react-native';

/** KVKK aydınlatma metni / privacy notice. A page of the open web demo, made from docs/aydinlatma-metni.md with every build. */
export const PRIVACY_NOTICE_URL = 'https://mustafamirzasimsek.github.io/focusflow/aydinlatma-metni/';

export function openPrivacyNotice(): void {
  void Linking.openURL(PRIVACY_NOTICE_URL).catch(() => undefined);
}

/**
 * Native apps have no in-app recovery screen yet; the web profile page sends the reset
 * email and lets the user pick a new password for the same account.
 */
export const WEB_PASSWORD_RESET_URL = 'https://mustafamirzasimsek.github.io/focusflow/profile';

export function openWebPasswordReset(): void {
  void Linking.openURL(WEB_PASSWORD_RESET_URL).catch(() => undefined);
}
