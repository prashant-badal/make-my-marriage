# Make My Marriage

Phase 1 provides a development foundation for collaborative Indian wedding planning. The design assigns one tenant per wedding and allows accounts to join multiple weddings. Tenant enforcement comes in Phase 2. See the [engineering audit](docs/reviews/PHASE_01_SCAFFOLD_AUDIT.md) for evidence and remaining checks.

## Start locally

Use Node.js 24 (CI and Docker), npm and pnpm 10.28.2. From the repository root in PowerShell or another terminal run

```sh
npm install --global pnpm@10.28.2
pnpm install --frozen-lockfile
pnpm dev
```

If PowerShell blocks script shims, use npm.cmd and pnpm.cmd. Open [the web app](http://localhost:3000). Stop all three processes with Ctrl+C. Turbo compiles shared packages before starting development. Restart after changing shared runtime packages. To run one app use e.g. `pnpm dev --filter=@mmm/api`.

Defaults work without credentials. Copy apps/api/.env.example and apps/worker/.env.example to .env in their respective directories and apps/web/.env.example to apps/web/.env.local only for overrides. Restart after changes. Keep secrets out of Git. NEXT_PUBLIC_ values are public and may be embedded at build time. Rebuild web after changing them.

- API listens on PORT (5000), allows CORS_ORIGIN (http://localhost:3000) and uses LOG_LEVEL (info). Supply an exact origin without a path or trailing slash. Set MONGODB_URI only to a dedicated development Atlas database with network access configured. The API rejects a missing URI when NODE_ENV is production. An initial connection failure leaves readiness at 503 until restart. No migration or seed runs.
- Web uses NEXT_PUBLIC_APP_NAME, NEXT_PUBLIC_APP_URL and NEXT_PUBLIC_API_URL. The public homepage and account demo run without backend services.
- The worker stays idle and needs only NODE_ENV and LOG_LEVEL, both defaulted. Leave Supabase settings blank. Future private server configuration includes RESEND_API_KEY, R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY.

### Live account testing

Use a development Supabase project with email signup and email confirmation enabled. Set its Site URL to `http://localhost:3000` and allow the redirect `http://localhost:3000/auth/confirm` (also allow `http://localhost:3000/auth/confirm?lang=hi` for Hindi signup). Keep the default confirmation email template for the browser's PKCE flow, or use a custom template that sends a signup token hash to `/auth/confirm`.

In `apps/web/.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` to the project URL and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the publishable key. Restart the web app and use `http://localhost:3000` throughout the flow. Open the confirmation email in the same browser where you signed up. The built-in Supabase mail service delivers to project organization team members. The signed-in page is at `/account`. The account demo remains available without credentials. [Supabase auth testing guide](https://supabase.com/docs/guides/auth/testing-auth-flows)

For **Forgot password**, also allow `http://localhost:3000/auth/recover` and `http://localhost:3000/auth/recover?lang=hi` in Supabase **Authentication → URL Configuration**. The default reset email uses the browser's PKCE flow. Open the newest reset link in the requesting browser, save a new password, and sign in with it. A custom reset template can instead send a recovery token hash to `/auth/recover`.

For **Resend confirmation email**, use a signup address whose email has yet to be confirmed. The resend uses the existing `/auth/confirm` redirects. Open the newest link in the browser that requested it. For each test, use an address allowed by the project's email provider. [Supabase password auth](https://supabase.com/docs/guides/auth/passwords)

### Email links that work across browsers

Supabase locks auth email templates on newer Free projects that use its built-in sender. Configure a working custom SMTP provider in **Authentication → Emails → SMTP Settings** before editing the templates on an affected project. The default email links remain available for same-browser testing with the redirect URLs above. [Supabase Free-tier template policy](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)

The default Supabase links need the browser that requested them. Some email clients also open links to scan them before delivery. To support opening mail in a different browser and avoid consuming a link on its first page visit, use the following links in the development project's Supabase **Authentication → Email Templates**. Keep the Site URL set to `http://localhost:3000`. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates#email-prefetching)

**Confirm signup** (including confirmation resend)

```html
<a
  href="{{ .SiteURL }}/auth/email-link?type=signup&amp;token_hash={{ .TokenHash }}&amp;redirect_to={{ .RedirectTo }}"
  >Confirm your Make My Marriage email</a
>
```

**Reset password**

```html
<a
  href="{{ .SiteURL }}/auth/email-link?type=recovery&amp;token_hash={{ .TokenHash }}&amp;redirect_to={{ .RedirectTo }}"
  >Reset your Make My Marriage password</a
>
```

Request a fresh email after saving the templates. The link opens a page with a button. The application verifies the link when you press the button. It reads the language from the matching callback URL in `redirect_to` and uses its own routes for navigation.

Run `pnpm exec playwright test --config e2e/recovery.config.ts` to test a Hindi reset link in a fresh browser context against a local mock provider. Stop any running development server for this checkout first so the test can start its own Next.js instance.

### Probes

```sh
curl.exe -i http://localhost:5000/api/v1/health
curl.exe -i http://localhost:5000/api/v1/ready
```

Use curl on Unix. Liveness returns 200 and `{"data":{"status":"ok"}}`. Readiness returns 200 and `{"data":{"status":"ready"}}` only after a MongoDB ping. Missing or unreachable MongoDB returns 503 with `{"error":{"code":"SERVICE_UNAVAILABLE","message":"Database unavailable","requestId":"..."}}`. API responses carry X-Request-Id.

### Test API identity locally

1. In `apps/api/.env`, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to the same development project values used in `apps/web/.env.local`. Keep `NODE_ENV=development` and leave `MONGODB_URI` blank for this test.
2. Start the native API and web apps. The web app uses `NEXT_PUBLIC_API_URL` (default `http://localhost:5000/api/v1`) to reach Express.
3. Sign in at `http://localhost:3000/login`, then open `http://localhost:3000/auth/session`. A successful verification shows `{"data":{"status":"verified"}}`. After signing out, the same URL returns HTTP 401.

Express verifies the bearer at `GET /api/v1/auth/session`. Missing, invalid, or expired access tokens return 401. If session verification is unavailable, the endpoint returns 503. This check works while database readiness is 503.

### Connect a development MongoDB database

1. Create a Free cluster in a development MongoDB Atlas project. Add your current public IP to the project's IP access list and create a database user with `readWrite` on `make_my_marriage_dev`. [Atlas connection guide](https://www.mongodb.com/docs/atlas/driver-connection/)
2. Choose **Connect → Drivers → Node.js**. In the cluster's URI, replace the password placeholder, URL-encode reserved characters in the password, and put `/make_my_marriage_dev` before the query string. Keep the generated query options.
3. Set `MONGODB_URI` in the ignored `apps/api/.env` file. Keep the existing Supabase settings there. Restart the API and open `http://localhost:5000/api/v1/ready`. Expect HTTP 200 with `{"data":{"status":"ready"}}`.
4. With the updated web app and API running, sign in at `http://localhost:3000/login` and open `http://localhost:3000/auth/profile`. Sign out and back in to verify the profile has the same `id`. If the database was unavailable during sign-in, sign in again after readiness returns.

Express creates the `users` indexes on first profile access. `POST /api/v1/auth/bootstrap` creates or resolves a profile from the verified Supabase identity. `GET /api/v1/me` reads that profile. Profile responses are private and omit platform roles.

### Save and reopen a wedding locally

With Atlas readiness returning HTTP 200, sign in and choose **Create your wedding** on the account page. Fill the details or choose **Use sample details**, open the review, and select **Create wedding**. The resulting workspace displays the saved date, time zone, and venue. Use **Back to account** to find it under **Saved weddings**. The same link should be available after signing out and back in.

For the family access slice, open a workspace as its owner. Enter the recipient’s email, select **Bride**, **Groom**, or **Common**, and choose **Create invitation link**. Copy the link into a second browser profile on the same computer for a localhost test. In that profile, sign in with the confirmed invited email, then open the full link and select **Accept invitation**. The link is valid for seven days. The app generates a link for the owner to share.

Recipients can review the wedding, role, and group before selecting **Accept invitation**. The app opens sign-in for a known account or prefilled signup for a new recipient. Confirm the email in the same browser so the app can complete acceptance and open the wedding. If confirmation opens in a different browser, use the original invitation link there.

Set the same random server-only `INVITE_WEB_SECRET` of at least 32 characters in `apps/api/.env` and `apps/web/.env.local`. This lets the web server resolve the invited email and authentication destination for a valid token. Restart both services after configuring it.

### Enable family invitation email

1. Verify a sending domain in Resend and create a sending API key. Use a sender address on that domain. [Resend domain setup](https://resend.com/docs/dashboard/domains/introduction)
2. In the ignored `apps/api/.env`, set `RESEND_API_KEY`, `INVITE_FROM_EMAIL`, and `INVITE_APP_URL`. Use the web app's public HTTPS origin for recipients on other devices. Use `http://localhost:3000` for a test on the computer running the app.
3. Leave click tracking off for the sending domain so the invitation opens directly. Restart Express, open **Invite a family member** in the owner workspace, and choose **Send email invitation**. The message follows the current English or Hindi interface. A queued message was accepted by Resend. The copyable link remains available if the send cannot be confirmed. [Resend click tracking](https://resend.com/blog/open-and-click-tracking)

For an inbox test before verifying a domain, Resend allows `onboarding@resend.dev` to send to the email address on your Resend account. The invite recipient must still sign in to Make My Marriage with that confirmed address. [Resend test sender limits](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)

## Checks

```sh
pnpm format
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Vitest runs API, configuration, database lifecycle, worker and React tests. Run `pnpm exec playwright install --only-shell chromium` once, then `pnpm e2e` for the default homepage at four widths. Playwright reuses a local web server on port 3000 or starts one. CI uses the production web build after formatting, lint, type checks, tests and builds on pushes and pull requests. No deployment runs.

## Optional Docker Compose

Stop native servers first. Run `docker compose up --build` and later `docker compose down`. Compose publishes web and API ports on IPv4 loopback. Set overrides in the shell or an ignored root .env for Compose interpolation. The API receives MONGODB_URI, CORS_ORIGIN and LOG_LEVEL. Local Compose defaults API_NODE_ENV to development so health checks can run without credentials. Use API_NODE_ENV=production to require a URI. Web waits for API liveness. The worker checks process presence only. Images retain build dependencies for local use. Production image optimization, Nginx, TLS and deployment are deferred.

## Repository and boundaries

- apps/web uses Next.js App Router, React, Tailwind, local Fontsource fonts, next-intl and TanStack Query. Only (marketing) at / exists. Reserve (auth), (onboarding), (workspace)/workspace/[tenantId], (guest)/wedding/[slug], (guest)/invite/[token] and (platform-admin)/super-admin. Keep server rendering by default.
- apps/api is an Express modular monolith with Helmet, CORS, Pino and Zod. Add src/modules/<domain> as features arrive. Routes delegate HTTP handling to controllers, business rules to services and scoped persistence to repositories with models, validation, types and tests.
- apps/worker reserves a separate process for Agenda reminders, delivery, retries and media cleanup. No queue or jobs run.
- packages/contracts defines transport types. packages/config validates server settings. packages/database manages Mongoose. packages/typescript-config and packages/eslint-config provide strict shared settings. Add validation and utils packages when reusable logic exists.
- infrastructure/docker holds the shared Dockerfile. .github/workflows contains CI.

Future modules follow the [API design](docs/API_DESIGN.md) and [database design](docs/DATABASE_DESIGN.md).

1. Next phase covers auth, users, tenants, groups, memberships, permissions and entitlements.
2. Planning adds wedding-templates, events, tasks, approvals and shopping-items.
3. Finance adds budgets, funds, expenses, fund-transactions, advance-requests, reimbursements and vendors.
4. Guest features add guests, invitations, rsvps, wedding-site, albums, media and live-streams.
5. Notifications, sync and platform-admin follow. Defer Socket.IO, Dexie, PWA, Supabase, R2, Resend, Agenda, shadcn/ui, icons, forms, animation and optional Redux until needed.

## Design decisions and security gates

The [PRD](docs/PRD.md) describes broader release phases. The [architecture draft](docs/ARCHITECTURE.md) and this scaffold separate foundation from identity. Database v1 supersedes earlier proposals. It counts 2,000 invited people by party size, gives the immutable owner visibility into both families’ finances, fixes roles in code and uses a single manual journal. Task approvals can be policy-dependent. Gallery and document quotas are separate. The proposed API uses member/vendor journal endpoints where persistence distinguishes personal and advance balances and external parties. Resolve that mapping, sync field names and export job metadata before implementing those contracts.

Before adding private routes verify Supabase signature, issuer, audience and expiry. Check active membership, entitlement, action and Bride/Groom/Common grants server-side. Scope all lookups and ObjectId references by tenant and authorized group, including jobs and sockets. Platform administration requires MFA and grants no implicit customer access. Apply Zod validation, rate limits, private no-store responses and short-lived signed access to private media. Keep tokens and personal data out of logs.

Use integer Int64 paise and decimal strings on the wire. Post journal changes and guarded balances in one transaction. Enforce idempotency keys and record versions. Partition offline data by user and tenant, clear on logout and revalidate grants, operation IDs and versions on replay. No offline financial posting. These are future release gates. Phase 1 exposes no wedding data or authenticated features.
