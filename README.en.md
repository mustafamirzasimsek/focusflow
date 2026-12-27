# Butino

[![CI](https://github.com/mustafamirzasimsek/focusflow/actions/workflows/ci.yml/badge.svg)](https://github.com/mustafamirzasimsek/focusflow/actions/workflows/ci.yml)
[![Live web demo](https://img.shields.io/badge/demo-live%20web-264AD4)](https://mustafamirzasimsek.github.io/focusflow/)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-111315)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6)](https://www.typescriptlang.org/)

[English](README.en.md) · [Türkçe](README.md)

**Organize your tasks, stay focused, and keep track of important dates.** Butino is a mobile-first focus app with an offline-first design. It brings your task list, 24-segment Pomodoro timer, lap stopwatch, event countdowns, and focus stats into one place.

[Try the web demo](https://mustafamirzasimsek.github.io/focusflow/) · [Release notes](CHANGELOG.md) · [Report an issue](https://github.com/mustafamirzasimsek/focusflow/issues)

**Closed source.** This repository is private and all rights are reserved ([license](LICENSE)). The web demo is open to everyone and holds only built files: [how it is published](docs/web-demo.md).

## Why Butino?

You can turn a task into a focus session, check how long you have until a deadline, and see how much time you focused this week without switching apps. An account is not required for the core workflow. Under the hood: Expo Router and TypeScript, animated touch gestures, a bilingual UI, reusable theme tokens, local persistence, and optional Supabase access protected by row-level security.

## Highlights

| Area | What's new |
| --- | --- |
| **Countdowns** | A dedicated tab for exams, deadlines, and events, with a local date and time picker and days, hours, and minutes remaining. |
| **Themes** | Matte and Glass finishes for the standard palettes. Ultra Liquid Glass has separate Light (pearl and ice blue) and Dark (obsidian) options. **Open air**, a separate look of sky, grass and water, opens from Settings. |
| **Mascots and onboarding** | Choose Buti, Luma, Miso, or Orbit. Write your first task and start right away; the introduction and a five-step quick tour are in Settings. |
| **Focus and breaks** | The 24-segment Pomodoro and lap stopwatch remain. Minutes from a focus you end early are kept. 2048 opens on breaks. |
| **Profile** | Seven-day focus chart, the week split by task, a streak that allows rest days, and recent sessions. |
| **Everyday controls** | Smoother bottom navigation, task-swipe feedback, and adjustable sound and vibration. Turkish and English remain available. |

**Web Pomodoro alert:** The remaining time appears in the browser tab title. Allow notifications in Settings → Experience → Pomodoro finish notification to receive an alert while another tab is active and the browser keeps running the app. A closed or suspended browser cannot reliably play the chime or show the alert on time. The web version does not use iPhone Dynamic Island or Android system timers.

## Screenshots

| Task list | 24-segment Pomodoro | Lap stopwatch | Countdowns |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/2.0/list.png" width="145" alt="Task list" /> | <img src="docs/screenshots/2.0/focus.png" width="145" alt="24-segment Pomodoro" /> | <img src="docs/screenshots/2.0/chron.png" width="145" alt="Lap stopwatch" /> | <img src="docs/screenshots/2.0/countdown.png" width="145" alt="Countdowns" /> |

## Try Butino

### Web demo

[Open the web demo](https://mustafamirzasimsek.github.io/focusflow/) in your browser; no installation or sign-in is required. Your tasks and focus records stay in your current browser by default. Browser profiles maintain separate local records, and clearing site data can remove them. Back up from Settings before clearing storage, and restore it afterwards. To add the Butino icon, use **Safari → Share → Add to Home Screen** on iPhone, or **Chrome → ⋮ → Install and create shortcut** on Android. On Android, choose Create shortcut if Install is unavailable.

### Run from source on mobile or web

With access to this repository, use Node.js 22 (the version used in CI) and a compatible Expo Go app if testing on a phone.

```sh
git clone https://github.com/mustafamirzasimsek/focusflow.git
cd focusflow
npm ci
npx expo start
```

- **Android and iOS:** Scan the Expo QR code with a compatible client. If local networking prevents the phone from reaching the dev server, try `npx expo start --tunnel`.
- **Web:** Press `w` in the Expo terminal.
- **Guest mode:** You can run the core app without Supabase configuration.

## Core features

- **Tasks:** Subtasks and progress, categories and priorities, Today filtering, search and sorting. Swipe right to complete and left to delete with Undo.
- **Focus:** 24-segment Pomodoro with focus, short break and long break phases, 15/25/50-minute presets and 1–180-minute custom durations. Quickly capture a task or open the lap stopwatch; the lap history highlights the fastest and slowest laps.
- **Countdowns:** Save exams, deadlines, or personal events and check time remaining at a glance.
- **Profile and backup:** Seven-day focus chart, streaks and session history; back up local data as JSON in Settings and restore it later.
- **Appearance:** Warm Ivory, Graphite Dark, Obsidian Amber, Studio Sage, Lilac Cloud, Peach Cream, Powder Pink, and Crystal, plus Ultra Liquid Glass Light and Dark. Standard palettes have Matte and Glass finishes.
- **Language and onboarding:** Switch between English and Turkish, choose a companion and write your first task on first launch. The introduction and the quick tour are in Settings.

## Optional Supabase setup

The public web demo does not require your own Supabase project. To develop against a backend you own:

1. Create a project at [Supabase](https://supabase.com/).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in that project's SQL Editor. It defines the profiles, tasks and focus session tables and their row-level access rules.
3. Create a local `.env.local` file using your own project URL and **publishable client key**:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

Never put a service-role key, secret key, SMTP credentials, or private tokens in an `EXPO_PUBLIC_*` variable or commit them. New account registration is currently closed. You can use Butino as a guest, or use Profile to sign in to your existing account and reset your password. For a separate deployment, the first-party email flow requires explicit provider configuration. Signing in does not automatically upload local tasks or focus records. See the [email rollout guide](docs/email-accounts-rollout.md), the [privacy notice](docs/aydinlatma-metni.md#butino-privacy-notice) and [web account notes](docs/web-account-privacy.md).

## Stack and project structure

React Native · Expo SDK 58 · Expo Router · TypeScript 6 · Reanimated 4 · Gesture Handler 3 · AsyncStorage · optional Supabase/PostgreSQL with row-level security.

```text
.github/         Issue and PR templates; CI and GitHub Pages workflows
docs/            Screenshots, account rollout, and privacy documentation
scripts/         Offline web packaging and local verification tooling
src/app/         Expo Router screens: Tasks, Focus, Countdowns, Profile
src/components/  Task, timer, onboarding, game, and interface components
src/context/     App data, authentication, and onboarding state
src/i18n/        English and Turkish strings and localization helpers
src/lib/         Supabase client setup
src/storage/     Local persistence and sync helpers
src/theme/       Theme tokens, glass materials, and motion settings
src/types/       TypeScript domain types
src/utils/       Testable task, focus, and utility logic
supabase/        Database schema and row-level access policies
tests/           Automated regression and unit tests
```

## Verification

```sh
npx tsc --noEmit
npx eslint . --max-warnings=0
npm test
```

## Roadmap

Future work is tracked in [GitHub Issues](https://github.com/mustafamirzasimsek/focusflow/issues).

## More

[Development rules](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Security policy](SECURITY.md) · [License: all rights reserved](LICENSE)
