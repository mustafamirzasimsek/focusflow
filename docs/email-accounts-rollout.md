# First-party web email accounts

Off by default, including GitHub Pages. Merging the code does not enable accounts. For the public demo, set the repository Actions variable `BUTINO_EMAIL_AUTH_ENABLED` to `true` only after verification. The workflow uses `BUTINO_SUPABASE_URL` and `BUTINO_SUPABASE_PUBLISHABLE_KEY` as public browser configuration. Set the flag to `false` or remove it, then publish a new build ([web-demo.md](web-demo.md)) to roll back to guest mode.

- Enable the Email provider and require email confirmation in the Butino Supabase project. Use a minimum 8-character password in the provider settings as well as the UI.
- In **Auth → Emails → SMTP Settings**, configure a verified sender and SMTP credentials. Leave the Supabase defaults only for project-team testing. Disable click tracking on confirmation and recovery emails. Never store SMTP credentials in the repository or in browser code.
- Set the site URL to `https://mustafamirzasimsek.github.io/focusflow/`. Use `https://mustafamirzasimsek.github.io/focusflow/profile` as the only public account callback (no wildcard). If an owner-only QA build is needed, add its exact HTTPS profile URL temporarily and remove it before launch. Use the normal Supabase confirmation and recovery links. The flow uses PKCE; testers must open the link in the same browser they used to start it; a new tab is fine. Request a new link if a pending link predates the storage update or was requested more than an hour ago. The storage update clears older persistent sessions without touching local data; existing web users may need to sign in once again. No Google provider is required.
- The first-party browser build accepts the exact Butino Supabase URL, an `sb_publishable_` key, and `EXPO_PUBLIC_BUTINO_EMAIL_AUTH=true`. Pass only the publishable client configuration when producing an account-enabled build. Never supply an admin/secret/legacy service key.
- Verify: guest task survives reload, confirmation is required, the confirmation email arrives, sign-in works, sign-out works, recovery link updates only the intended account, and two different accounts only see their own cloud profiles. User tasks and focus records stay in browser storage and are not uploaded. Shared browser profiles still share browser-local records.
- Keep the [web account privacy notice](web-account-privacy.md) accurate.

Do not treat mocked tests or an SMTP provider configuration check as validation of the real account flows.


## Release and rollback

1. On a physical phone, use the same browser to request recovery and open the real email link. Confirm that the new password signs in, the old password no longer signs in, and any local guest task remains after refresh.
2. Verify row-level isolation for two test identities and check that the Pages export has no privileged secrets. Leave the rollout flag disabled if any check fails.
3. After approval and successful checks, enable the rollout explicitly and verify **Profile** at the existing GitHub Pages address. Confirm normal guest mode without signing in.
4. To roll back only accounts, turn the flag off and redeploy on the same address. Do not delete users or browser data as part of rollback.
