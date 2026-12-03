# OIS employee hub development

The first workflow connects the existing native quote form to a dedicated Supabase development database. The Astro preview runs locally; Auth, leads, activities, consent events and notification work are hosted. Existing public website deployment is a separate action.

## Run and try it

From `original-insurance`, use Node 22.23.4 or a later Node 22 patch, run `npm ci`, then `npm run dev`. On a machine still using an older Node version, the tested temporary command is `npm exec --yes --package=node@22.23.4 -- npm run dev`. This does not change the system-wide Node installation.

Create the ignored `.env.hub.local` using the dedicated development project's values:

```dotenv
OIS_HUB_ENABLED=true
OIS_SUPABASE_URL=https://YOUR_DEVELOPMENT_REF.supabase.co
OIS_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
OIS_SUPABASE_SECRET_KEY=YOUR_SERVER_SECRET
```

Keep `INTAKE_LOCAL_MODE=true` in the existing ignored local environment. Restart the dev server after changing environment files. Never prefix the server secret with a public environment-variable prefix. The browser receives no Supabase secret or refresh token. Secrets, account passwords, captured messages and private build notes are ignored by Git and excluded from the Vite filesystem server.

1. Open `http://127.0.0.1:3002/quote` and submit a clearly synthetic inquiry with an example.com email and a fictional phone number.
2. Open `http://127.0.0.1:3002/admin`. The development fixture generator `node scripts/setup-hub-accounts.mjs` creates separate synthetic owner/staff accounts only in its explicitly allowed OIS development project. Their credentials stay in `.hub-local/accounts.json`; no invitations are sent.
3. Sign in as the synthetic owner. The inquiry appears once, with an owner and one-business-hour deadline in Pacific time. Open it, assign the synthetic staff member, choose **Left message**, record a note and a future next action, then save.
4. Sign out and sign in as the synthetic staff member. Both employees see the agency queue. The assigned inquiry is also in **Mine**. The first attempt is recorded separately from successful two-way contact.
5. The owner can use **Quote form settings**, **Business calendar** and **Account security**. The staff member cannot change the form, calendar or employee access. Enrolling an authenticator requires its code on subsequent sign-ins. Use synthetic accounts only.

The source currently uses development labels. It is not a production rollout or a complete agency operating system. Hub-mode quote submissions explicitly fail closed outside local testing until production underwriting delivery is implemented; leaving hub mode disabled preserves the existing production intake handler.

## Database and identity

Versioned SQL lives in `original-insurance/supabase/migrations`. Apply in filename order to a fresh, dedicated project; filenames match the hosted migration history. The native test-stack configuration is also retained. An earlier local stack has only the original foundation migration and must be reconciled before it is reused; do not replay renamed migrations blindly against that old test database.

Staff identities are individual Auth users with server-owned `hub_staff` rows. Self-signup is disabled in the hosted project; anonymous users have no hub-table permissions. Authenticated browser clients can read only through staff RLS and cannot directly write the workflow tables or grant themselves privileges. Carefully scoped mutation RPCs recheck live staff/session/MFA state, validate input, lock affected rows, check expected versions and record history. No JWT user metadata grants authority.

Sessions use an HttpOnly, SameSite=Strict cookie, with Secure on HTTPS and no stored refresh token. They expire after one hour. Protected operations call Auth and recheck `auth.sessions` and staff revocation state. Offboarding invalidates already-open sessions; restoring access does not resurrect them. A verified MFA factor requires AAL2 at the database boundary. Account recovery was tested through supported Supabase recovery methods on a temporary synthetic user; a user-facing recovery/invitation workflow is still pending.

The owner edits weekdays' opening/closing times, holiday dates and date-specific closures/openings. Exceptions override the usual calendar. New inquiries use the new schedule; recorded arrival/deadline facts do not change retroactively. The schedule and exception changes are audited. Weekend assignments do not automatically open the office.

## Intake and notification semantics

An accepted inquiry transaction creates a minimal lead, activity, quote-request consent event and notification outbox row. Retries with the same request ID and fingerprint return the same lead; reusing an ID with a different request is rejected. A failed database write produces an error instead of customer success. Multiple people sharing contact details are not automatically merged.

Email failure does not roll back an accepted lead. Today exposes pending/failed notices and owner retry. Development notices are captured under `.hub-local/mail`; existing full synthetic quote-email captures remain under `.intake-local/mail`. No live messaging is configured for the hub. Outbox delivery is a local demonstration transport, not proof of delivery to an inbox. Production notification transport and authoritative handling of full underwriting answers must be completed before live enablement.

The callback clock measures first human attempt. An automatic receipt does not stop it; unanswered calls do not count as two-way contact. Closing requires a reason. Callback records cannot mark policies bound. Concurrent edits return a conflict and preserve the user's unsaved form until they choose to reload.

## Verification

Run the ordinary required checks and the focused suites from the app directory:

```sh
npm run deploy:check
npm run test:intake-server
npm run test:intake
npm run test:intake-stress
npm run test:intake-usability
npm run test:site
node scripts/qa-hub.mjs
node scripts/qa-hub-security.mjs
npm audit
```

The browser suites need the running local dev server and synthetic accounts. Run the intake suites sequentially because they edit and restore the same form settings. Hub suites are restricted to the dedicated development project. They leave synthetic inquiry examples and capture local screenshots. The security suite removes its temporary identity. Never redirect these scripts to production.

`supabase/tests/foundation.sql` is transactional and rolls back its fixtures. It checks weekday/weekend/holiday/DST deadlines, idempotency, notification-failure retention, consent and table grants. Browser/API checks cover two staff identities, owner denial, callback persistence, simultaneous/stale edits, calendar editing, MFA/AAL1 denial, immediate offboarding, recovery, logout, CSRF and database outage. These checks do not establish physical phone testing, a production restore, real email delivery or complete product acceptance.

Local evidence is under `output/ois-hub` and `output/playwright` at the repository root. Do not commit those folders. Astro was updated to address the [dynamic-tag advisory](https://github.com/advisories/GHSA-mh32-jxcr-mh9f); compatible dependency fixes also address the [Windows cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). The verified install reports zero npm audit vulnerabilities.

Supabase's security/performance/health checks completed with no critical findings. Two warning classes remain: [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) is disabled, and [intentional authenticated SECURITY DEFINER RPCs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) are flagged. Their function bodies enforce authorization; these warnings must remain visible in the release review. Do not describe the project as having no security warnings.

## Release and rollback boundary

No public deployment is included. Follow the repository's manual deployment pipeline only after production readiness and release authorization. Never use a Git push to infer live deployment.

To stop testing, stop the local preview. To return to legacy intake behavior, set `OIS_HUB_ENABLED=false` and restart; the legacy editor remains at `/admin/form-studio`. This does not delete hosted records. To restore the old `/admin` page as well, revert the hub source change as a reviewed Git change. Do not drop tables or reset the shared development project as a rollback shortcut.

Still required: manual leads, referrals and carrier attempts; imports and lifecycle tasks; verified client grants and approved private document delivery; growth/content workflows; commissions and reporting; real employee onboarding/recovery, production transport and release verification. Carrier systems, Record Guardian, Intermedia and DocuSign are not integrated by this increment.
