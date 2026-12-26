# Butino native Pomodoro alerts / Mobil Pomodoro uyarıları

This feature is for a **new native development build**, not the browser-installed demo or Expo Go. No notification delivery service or cloud account is needed. The system receives only the timer deadline and a generic focus or break label, never a task name.

- **iOS:** ActivityKit shows the remaining time on the Lock Screen and, on supported models, Dynamic Island. The SwiftUI timer counts down without JavaScript running. A local expiry notification plays a bundled phase-specific chime if sound is enabled. When the app is suspended at expiry, the Live Activity can show 00:00 and remain until iOS dismisses it or Butino resumes.
- **Android:** System notifications show an ongoing chronometer while the timer runs. Recent supported systems may show the countdown in a status-bar Live Update; other devices show the normal notification and its icon. The end alert uses a separate sound/vibration channel. Exact alarm access is optional, but without it delivery can be late.
- **Who rings:** With Butino on screen the app plays its own chime and the notification stays quiet. In every other state the notification rings alone, and it is taken back only after the finish has been announced. If the phone did not ring (no permission, alert late or refused), the app rings when it is opened within a minute. The decisions are in `src/utils/nativePomodoroPolicy.ts`.
- **Sessions:** Notifications never record anything. The timer writes the finished session under its deadline, so opening the alert later, a restart or a killed app cannot count it twice.
- **Permissions:** Butino asks with its own notice after the first focus has started and, if that is ignored, once more at the third. The phone's window opens only after "Olur" / "Sure". It can also be allowed in Settings → Experience. Phone notification permissions, silent/focus modes, and Android background controls still apply. The web build has separate browser behavior and cannot guarantee a lock-screen alarm.

For a development build set `BUTINO_ANDROID_PACKAGE` and/or `BUTINO_IOS_BUNDLE_ID` to your authorized native app identifier. For iOS also enable and sign the generated Widget extension and App Group for the selected Apple developer team. Neither identifier is a secret; do not commit provisioning material. The `expo-widgets` plugin joins only when an iOS identifier is set, so the web export and `expo config` work without one.

## Try it on a phone

None of this can be checked in a browser, in Expo Go or by the unit tests. Use a one-minute focus and turn the phone's sound on.

1. **Build.** Android, phone on USB: `BUTINO_ANDROID_PACKAGE=com.yourname.butinotest npx expo run:android --variant release`. iPhone, on a Mac: `BUTINO_IOS_BUNDLE_ID=com.yourname.butinotest npx expo run:ios --device --configuration Release`. The name is only for this test build and does not decide the store name. With EAS the same variable must also be set for the build itself.
2. **Question.** Press Start on a fresh install. The light goes around once, then the notice asks. The phone's own window must not open before you accept. Ignore it: it returns at the third focus and never again.
3. **On screen.** Let a focus end with Butino open: one chime, the finish window, no banner.
4. **Locked.** Start, lock the phone, wait. One notification with the focus chime: "Odak bitti. Mola zamanı." Open Butino: the window is there, no second chime, the notification is gone, one session in Profile.
5. **At the edge.** Lock the phone one or two seconds before the end. On an iPhone also end a focus with Control Center open. It must ring once each time.
6. **Killed.** Start, swipe Butino away from the recent apps, wait, tap the notification. One session is recorded. Some Android brands (for example Xiaomi, Huawei, Oppo) may stop the alarms of a swiped app: note the brand and allow Butino to run in the background.
7. **Restarted.** Start five minutes, restart the phone, unlock it and do not open Butino. It must ring. The countdown itself returns only when Butino is opened.
8. **Taken back.** Pause, reset, skip and change the phase, each followed by a locked phone: nothing may ring. Resume rings at the new time.
9. **Clock.** During a focus set the phone's clock back or forward by a few minutes, return to Butino, lock the phone: it must ring when the time shown in Butino runs out.
10. **No permission.** Refuse the permission, lock the phone during a focus and open Butino within a minute of the end: the app rings then. Settings must say the permission is off and open the phone's settings.
11. **Android 12 and later.** Repeat step 4 with "Kesin alarm" / "Exact alarm" off and then on, and note how late the alert is without it.
12. **Sound off** in Butino: the notification comes without a sound. Repeat step 4 for a break: "Mola bitti. Hazırsan devam."
13. **Countdown.** The time runs on the lock screen, in the Dynamic Island or in the Android notification, and shows no task name.

Türkçe: Bu özellik telefona kurulan yeni bir Butino derlemesi ister. Ayarlar → Deneyim → Pomodoro bitiş bildirimi bölümünden izin verilir. Android’de kalan süre bildirim panelinde, destekleyen cihazlarda üst barda; iPhone’da kilit ekranında ve destekleyen modellerde Dynamic Island’da görünür. Sessiz/Odak moduna ve sistemin bildirim ayarlarına tabidir. Görev adı gösterilmez ve sunucuya hiçbir timer verisi gönderilmez.
