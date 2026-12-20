# Butino native Pomodoro alerts / Mobil Pomodoro uyarıları

This feature is for a **new native development build**, not the browser-installed demo or Expo Go. No notification delivery service or cloud account is needed. The system receives only the timer deadline and a generic focus or break label, never a task name.

- **iOS:** ActivityKit shows the remaining time on the Lock Screen and, on supported models, Dynamic Island. The SwiftUI timer counts down without JavaScript running. A local expiry notification plays a bundled phase-specific chime if sound is enabled. When the app is suspended at expiry, the Live Activity can show 00:00 and remain until iOS dismisses it or Butino resumes.
- **Android:** System notifications show an ongoing chronometer while the timer runs. Recent supported systems may show the countdown in a status-bar Live Update; other devices show the normal notification and its icon. The end alert uses a separate sound/vibration channel. Exact alarm access is optional, but without it delivery can be late.
- **Permissions:** Enable Pomodoro finish notifications in Settings → Experience. Phone notification permissions, silent/focus modes, and Android background controls still apply. The web build has separate browser behavior and cannot guarantee a lock-screen alarm.

For a development build set `BUTINO_ANDROID_PACKAGE` and/or `BUTINO_IOS_BUNDLE_ID` to your authorized native app identifier. For iOS also enable and sign the generated Widget extension and App Group for the selected Apple developer team. Neither identifier is a secret; do not commit provisioning material.

Physical-device checklist: start a one-minute session, lock the screen and check both the live countdown and the sound; repeat during a break, with sound disabled, after pause/resume, after reset, and with notification permission denied. On Android repeat with and without exact-alarm access. On iOS test both an iPhone with Dynamic Island and an iPhone that only shows Lock Screen Live Activities. Verify the app timer and stored session still match after reopening.

Türkçe: Bu özellik telefona kurulan yeni bir Butino derlemesi ister. Ayarlar → Deneyim → Pomodoro bitiş bildirimi bölümünden izin verilir. Android’de kalan süre bildirim panelinde, destekleyen cihazlarda üst barda; iPhone’da kilit ekranında ve destekleyen modellerde Dynamic Island’da görünür. Sessiz/Odak moduna ve sistemin bildirim ayarlarına tabidir. Görev adı gösterilmez ve sunucuya hiçbir timer verisi gönderilmez.
