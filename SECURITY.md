# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `2.x` (`main`) | Yes |

## Reporting a Vulnerability

This repository is private, so please report vulnerabilities by email to [Butinnooo@gmail.com](mailto:Butinnooo@gmail.com), not in public.

Please include:
- A clear description of the issue and potential impact.
- Steps to reproduce or a minimal proof of concept.
- Any affected files, routes, or database policies.

## Security model

- The GitHub Pages app supports guest use. Tasks, countdowns and focus history stay on the device. Signing in does not upload them.
- Account-enabled builds use Supabase Auth. Only the project URL and a publishable key belong in public Expo config. Service-role/secret keys, SMTP passwords and database connection strings never belong there.
- Database access is scoped to the signed-in owner using PostgreSQL Row Level Security and explicit grants in `supabase/schema.sql`. The JS client uses structured Supabase queries instead of concatenating user input into SQL.
- Web access and refresh tokens stay in tab-scoped storage, not persistent local storage. Refreshing the tab keeps the session; a fresh tab normally requires signing in. Browser tab duplication and session restore may preserve browser session storage. A PKCE verifier (not a session token) is shared across tabs of the same browser for at most one hour so email recovery links work in a new tab. The client removes it when consumed and prunes expired entries when opened. The static Pages build cannot set HttpOnly session cookies: same-origin scripts may still access browser storage.
- CI and the web demo build scan Git history for credential patterns before publishing. The scanner is pinned and verified, and matching values are not printed in the logs. The public demo repository only receives built files: `scripts/assemble-public-site.mjs` refuses source files and source maps. If a scan fails, inspect it privately and rotate real credentials.
- The production export restricts script and connection origins and suppresses outgoing referrers. HTML policy cannot set HTTP-only protections such as `frame-ancestors`. GitHub Pages manages response headers.
- This app has no user-upload endpoint or LLM endpoint. Managed authentication limits are enforced by Supabase, not by a client-side counter. Exact live limits, redirect allowlists, and provider settings must be checked separately.

The [release security checklist](docs/release-security.md) separates local build checks from live settings.
