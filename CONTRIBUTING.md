# Developing Butino

**Butino** is closed source: this repository is private and all rights are reserved ([license](LICENSE)). These rules are for people whom the owner has given access.

## Development Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/mustafamirzasimsek/focusflow.git
   cd focusflow
   npm install
   ```
2. Start the Expo development server:
   ```bash
   npx expo start
   ```
   - Press `w` for web, or scan the QR code with **Expo Go** on iOS/Android.
   - Cloud sync is optional: without `.env.local`, the app runs in full local offline mode. To test Supabase sync, copy `.env.example` to `.env.local` and run `supabase/schema.sql` in your own Supabase project.

## Code Standards

- **TypeScript strictness:** Avoid `any`; keep domain helpers pure and testable under `src/utils/` and `src/i18n/`.
- **Motion & gestures:** Prefer UI-thread animations (`react-native-reanimated` & `react-native-gesture-handler`) and always respect `useReducedMotion()`.
- **Bilingual copy (`EN` / `TR`):** Any new user-facing string should support both English (default) and Turkish via `useI18n()`.
- **Security:** Never commit `.env.local`, personal credentials, or Supabase `service_role` keys.

## Before Opening a Pull Request

Run all verification checks locally — the same checks run automatically in GitHub Actions CI:

```bash
npx tsc --noEmit
npx eslint . --max-warnings=0
npm test
```

## Pull Request Process

1. Create a focused branch from `main` (e.g., `feat/keyboard-shortcuts` or `fix/swipe-threshold`).
2. Keep commits clear and scoped (Conventional Commits style: `feat:`, `fix:`, `docs:`, `test:`, `chore:`).
3. Fill out the PR template and attach before/after screenshots for UI changes.
