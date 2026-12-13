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

### Probes

```sh
curl.exe -i http://localhost:5000/api/v1/health
curl.exe -i http://localhost:5000/api/v1/ready
```

Use curl on Unix. Liveness returns 200 and `{"data":{"status":"ok"}}`. Readiness returns 200 and `{"data":{"status":"ready"}}` only after a MongoDB ping. Missing or unreachable MongoDB returns 503 with `{"error":{"code":"SERVICE_UNAVAILABLE","message":"Database unavailable","requestId":"..."}}`. Responses carry X-Request-Id. These are the only API endpoints.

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
