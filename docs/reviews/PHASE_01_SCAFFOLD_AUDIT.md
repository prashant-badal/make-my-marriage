# Phase 1 engineering audit

**Make My Marriage · 12 December 2026 · Windows / PowerShell**

## 1. Executive summary

**CONDITIONAL GO — Identity and tenancy work can begin.** There are no outstanding P0 or P1 blockers. The scaffold has a working local development path. Container execution, the hosted CI job and a live database success path remain unverified. Keep production deployment and private customer data out of scope.

The initial build was green, yet production startup accepted a missing database URI and a single driver failure produced two error callbacks. The changed API fails early on missing production configuration, serves 503 when its configured dependency is down and keeps raw driver exceptions out of the logging callback. The web app now has independent response headers. New checks cover all three processes and validate the rendered page at four sizes.

| Findings | P0 | P1 | P2 | P3 | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Identified | 0 | 1 | 8 | 3 | 12 |
| Fixed in source | 0 | 1 | 6 | 2 | 9 |
| Open | 0 | 0 | 2 | 1 | 3 |

Source changes and verification are tracked separately. For example, the Docker changes passed static inspection only. Environment constraints are reported separately from defects.

## 2. Evidence and authority

- Read the [PRD v1.0](../PRD.md), [architecture review draft v0.1](../ARCHITECTURE.md), [final database design v1.0](../DATABASE_DESIGN.md) and [proposed API baseline v1.0](../API_DESIGN.md). Rechecked the SHA-256 hashes against the earlier full review. The repository includes four architecture and two database diagrams.
- Reviewed [README](../../README.md), both Phase 1 briefs, generated local `apps/web/AGENTS.md`, installed Next.js guides on environment variables, rendering boundaries, headers, Vitest and Playwright, and all project configuration. The recursive source inventory found no separate ADRs or Stitch screens. Generated dependencies and caches are outside the source inventory.
- Use the Phase 1 brief for scope, final database decisions for domain invariants, and API v1 for wire conventions. The architecture draft still requires sign-off. The PRD's release phases span more than this engineering phase.
- The database counts invited people by party size and allows the immutable owner to see both family finances. The PRD counts records and leaves some permission decisions open. The draft calls for explicit owner grants. The final design also consolidates manual movements into one journal, uses fixed roles, makes approvals configurable and separates gallery and document quotas. Resolve journal endpoint vocabulary, local versus wire sync fields, gallery opening date anchor and export job metadata before those features. No approved source document was edited.

## 3. Architecture and Phase 2 fit

**PASS** for scaffold shape. One REST modular monolith plus a Next.js client and idle process fits a small team. A single host with measured Atlas usage is a reasonable development starting point. No throughput, budget, free-tier capacity or availability guarantee follows from these tests. Running idle compute is optional on a constrained host.

| Boundary | Observed | Required later |
| --- | --- | --- |
| Web | App Router, one public route, no persistence or server configuration imports | Session handling, workspace routing and scoped cache keys |
| API | One factory, one listener and two probes. No private routes or access-grant stubs | Supabase verification, memberships, tenant and group grants, input validation and rate limits |
| Worker | Independent process with an idle timer and signal handlers. No jobs, queue or database access | Agenda, scoped job payloads, retries, deduplication and permission rechecks |
| Shared | `contracts` provides compile-time types. `config` shares validated process settings. `database` is server-only by workspace graph. Shared lint and TS settings are separate | Introduce shared runtime DTO validation when two consumers need it. Keep domain schemas out of generic environment code |

The declared workspace graph is acyclic and every workspace link resolved. Web declares only TypeScript config internally. API depends on contracts, config and database. Worker depends on config. No replacement data store, service mesh, Redis, business models or duplicate feature implementations were found. A standalone validation package, common UI library and utilities package would be empty today. No need to create them yet.

## 4. Repository and code quality

The initial checkout had an unborn `main`, no tracked files and a missing upstream reference. Earlier work was entirely untracked. File hashes supplied the change inventory in section 17. No branch, commit, remote or global Git setting was changed. The sandbox account required a per-command safe-directory exception for just this checkout.

The root coordinates nine projects including itself, three apps and five shared packages. TypeScript strict mode and unchecked-index checks are inherited. NodeNext is used on the server and bundler resolution on web. Runtime package exports use built JS, with source declarations available to TypeScript. Turbo orders dependency builds before development, tests and type checks. Only the database test project needs a wider root to check tests without shipping them.

The application factory, explicit readiness function and narrow logging fields are maintainable. The two tiny routes need no controller hierarchy yet. Reviewed import sites, scripts, explicit types, async failures, shutdown cleanup and ownership of state. No business logic, unnecessary client store, unexplained direct runtime package or application-level `any` workaround was found. The audit added root tooling checks and shared task invalidation. Future maintainers should keep the web app free of direct relative imports into server packages.

## 5. Frontend and accessibility

**PASS** for the implemented screen. The root layout and marketing page are Server Components. Only QueryProvider needs client state. A rerender test verifies one QueryClient per mounted provider. English and Hindi are rendered side by side using two message files. There is no locale switcher yet. The page has no sensitive data fetch and no custom route error boundary. Add route-specific recovery when fallible workspace requests exist.

Tailwind v4 and PostCSS compile locally hosted variable fonts. CSS exposes semantic color and type tokens with an `@/*` source alias. This is compatible groundwork for shadcn/ui. There is no component installation or complete shadcn token mapping to verify. The decorative SVG is hidden from assistive technology.

| Chromium viewport | Development | Production web | Observation |
| --- | --- | --- | --- |
| 390 × 844 | PASS | PASS | Centered heading wraps to two lines. Both languages fit. |
| 768 × 1024 | PASS | PASS | Single heading line, no horizontal overflow. |
| 1280 × 800 | PASS | PASS | Centered content and fonts loaded. |
| 1440 × 900 | PASS | PASS | Content stays in bounds. |

Inspected the development trace screenshots. Browser assertions cover a successful document response, main landmark, visible H1, English root language, Hindi annotation, viewport meta tag, decorative image, loaded font families, five computed colors, element bounds, document width, reload, page exceptions, console errors and hydration warnings. There were no observed browser errors. The runner emitted a terminal color-setting warning. Viewport emulation does not cover real mobile hardware. Focus indicators, accessible controls and navigation between product routes are **NOT APPLICABLE** because the page has no controls or links. Formal accessibility conformance and screen reader testing are **NOT RUN**.

Using relative luminance against ivory `#FAF7F2`, burgundy `#762C40` measures 8.91:1, primary text `#302524` 13.88:1 and secondary text `#685A56` 6.17:1. These exceed the [WCAG AA normal text threshold](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Gold `#C5A36B` measures 2.23:1. Reserve it for decoration on ivory.

## 6. Backend

**PASS** for infrastructure routes. Request ID and no-store precede Helmet, CORS and the bounded JSON parser. The versioned router precedes standardized 404 and final error handling. Supplied identifiers are limited to 64 word characters or hyphens, with UUID fallback. The allowed origin receives the exposed correlation header. A different origin gets no allow-origin grant. CORS does not enforce authorization.

Health is independent of the database. Ready requires a connected driver and a successful ping. Async failure propagation, no-store, CSP, framing, MIME headers, allowed preflight, unknown routes, malformed requests, 256 KiB limit and safe 500 responses have tests. The API returns the expected data or error envelope, with correlation in the response header and error body. The public probes disclose no wedding records.

## 7. Database

**PASS** for tested lifecycle behavior. **BLOCKED** for a successful real Atlas ping. No credentials or disposable replica set were supplied. The database tests simulate the driver. A separate process exercised actual driver failure against an unavailable local port. No external database was contacted by the test harness.

One connection per API instance, concurrent open reuse, five-connection pool cap, 3 s selection timeout, 2 s ping timeout, no automatic indexes or collection creation. Close waits for an in-flight connection. A failed initial connection requires an API restart for automatic service recovery. The utility permits explicit retry. [Mongoose connection error behavior](https://mongoosejs.com/docs/connections.html) explains why the initial rejection and emitted event must be handled together.

Database v1 remains authoritative for 39 collections. No collections, migrations, transactions, validators, data retention jobs or seeds exist. Require tenant-scoped ObjectId references and group filters, controlled compound and unique indexes, bounded validation, optimistic versions, actor-scoped idempotency, immutable journal postings, Int64 paise as decimal strings at API boundaries, transactionally guarded balances, explicit expiry and retention with legal holds. These remain design requirements.

## 8. Security

- **PASS** for the scoped review. Before edits, 60 Git-visible text files and 22 production static JS/CSS/map assets were checked. Repeated scans covered the edited sources and web build. No likely credentials, private keys, embedded authenticated database URLs, database identifiers or private test marker were found in their respective scans. This is a pattern and code review, not proof that every possible secret is absent. No real environment files were tracked. Git ignore checks excluded root and app-specific overrides and retained the three examples.
- The server accepts only the fields it uses. The worker no longer receives the database variable through Turbo. Web explicitly maps three public fields and rejects URL userinfo. Keep all credentials out of public-prefixed variables. [Next.js environment handling](https://nextjs.org/docs/app/guides/environment-variables) explains build-time substitution.
- Pino logs correlation, method and status without headers, full URLs or bodies. Regression tests supplied synthetic private markers. Neither thrown details nor tokens appeared in response bodies or captured logs. Driver errors no longer reach the reporting callback. Follow the [OWASP logging exclusions](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) when adding authenticated routes.
- Web has its own [Next.js response headers](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers). The limited CSP constrains framing, objects and base URLs. Script policy, TLS/HSTS at the deployment edge, CSRF where cookies are used, secure sessions and rate limiting remain future gates.
- No authentication, authorization, private business endpoints or bypass middleware exist. Negative cross-tenant tests are mandatory once those routes exist.

## 9. Dependencies

**PASS** for the tested graph. pnpm 10.28.2 audited the lockfile twice. Both runs reported zero advisories at every severity, so there is no advisory to classify by reachable code path. This result does not resolve the separate ESLint maintenance finding.

Read all nine manifest importers. Checked the 736 lock entries and snapshots for integrity metadata and unexpected tarball sources. Scanned 584 platform-installed package copies for engine ranges and deprecation flags, and checked direct versions and workspace targets. No declared Node engine mismatch was observed for local 26.14.0 or the sampled 24.16.0 and 22.14.0 versions. Only 26.14.0 executed locally. Engine metadata alone cannot certify every intermediate release or platform. No new third-party version was selected for the fixes. The initially consistent lockfile was updated offline to link the existing Vitest version into two more workspaces and share root TypeScript configuration.

| Installed dependencies | Role and decision |
| --- | --- |
| Next 16.5.1, React and React DOM 19.3.1 | App Router and matched renderer. Keep. |
| Tailwind and Tailwind PostCSS 4.3.5, PostCSS 8.5.35 | CSS utilities and build integration. Complementary. |
| Fontsource Variable Playfair Display and Plus Jakarta Sans 5.3.1, Noto Sans Devanagari 5.3.2 | Self-hosted brand fonts. Verified loaded in Chromium. |
| next-intl 4.17.2, TanStack Query 5.108.7 | Bilingual messages and required provider. No network state on the placeholder. Defer Redux and further providers. |
| Express 5.3.0, cors 2.8.6, Helmet 8.3.1, Pino 10.4.0 | HTTP, browser origin policy, API headers and structured logging. Separate purposes. |
| Zod 4.6.7, Mongoose 9.13.4 | Runtime configuration and database boundary. No additional validation library or ORM needed. |
| Turbo 2.11.14, TypeScript 5.9.3, tsx 4.23.15 | Task ordering, strict static checking and watched execution. tsx does not replace tsc. |
| ESLint and @eslint/js 9.39.5, typescript-eslint 8.75.0, eslint-config-next 16.5.1, eslint-config-prettier 10.2.0, Prettier 3.10.2 | Framework rules on web, shared TS rules elsewhere, separate formatter. ESLint is deprecated. Test a compatible migration independently. |
| Vitest 4.1.12, Supertest 7.3.2 | Unit and HTTP integration tests without external services. |
| React Testing Library 16.3.3, DOM Testing Library 10.4.1, jsdom 27.4.0, Playwright 1.66.0 | Component tests and real Chromium rendering cover different failure modes. |
| Type declarations for Node 24.19.5, React 19.3.3, React DOM 19.3.0, Express 5.0.6, CORS 2.8.19, Supertest 6.0.3 | Development only. Shared tool versions resolve consistently. Reassess the Node floor if adopting Node 24-specific APIs. |

Only esbuild and sharp are allowed install scripts. The baseline installer reported skipped scripts for @parcel/watcher and @swc/core. No failure required enabling them. Defer shadcn components, icons, animation, forms, push, Socket.IO, Dexie, Supabase, Agenda, R2 and Resend until corresponding features exist.

## 10. Environment matrix

| Scenario | Status | Evidence |
| --- | --- | --- |
| All three examples | PASS | Parsed with Node parseEnv in tests. Defaults work without cloud credentials. |
| Missing optional providers | PASS | Development starts with only examples. Worker runs idle without MongoDB. |
| API port and origin | PASS | Rejects missing digits in an explicit value, zero, negative, overflow, nondecimal input, wildcard, invalid URL and non-origin paths. Omitted port defaults to 5000. |
| Database syntax | PASS | Rejects incorrect scheme, absent authority and embedded whitespace. Driver retains responsibility for full host and option validation. |
| Invalid browser configuration | PASS | Rejects empty name, invalid/non-HTTP URLs and embedded userinfo. Unknown private fields are stripped. |
| Production API with no URI | PASS | Compiled child exited 1 before listening. Error identified the field without its value. Invalid port and invalid URI child checks also exited 1. |
| Production with unreachable database | PASS | Only a closed loopback port was targeted. Health 200, readiness 503, one generic connection error, malformed JSON 400 and clean Node handler exit. |
| Future auth, media and mail secrets | NOT APPLICABLE | No client is initialized. Require mandatory secrets when enabling each integration. |

## 11. Automated tests

The uncached baseline passed 7 API tests and 1 component test. The earlier browser test checked only the heading. Final suite results below count unique tests once. The same four browser cases ran in two modes.

| Suite | Result | Coverage |
| --- | --- | --- |
| API / config | PASS 27 | Health, both readiness outcomes, 404/500, JSON parser, size, correlation, approved and denied origins, preflight, Helmet, redaction and configuration |
| Shared database | PASS 3 | No URI, concurrent connection reuse, driver options, successful and failed ping, dropped state, close, initial failure and retry via mock |
| Worker | PASS 3 | Example parsing, invalid config, isolated startup and both SIGINT and SIGTERM handlers |
| Web | PASS 7 | Bilingual render, provider stability, defaults and invalid inputs |
| Chromium | PASS 4 development, PASS 4 production | Same viewport cases, response headers, layout, fonts, text, reload, errors and hydration |
| Package resolution | PASS | API consumes typed Probe, Failure and ErrorCode contracts during compilation. Tests load @mmm/config and @mmm/database through built exports. Type-only contracts have no runtime DTO validation. |

**Total** 40 Vitest cases and 4 distinct browser cases. The check covers smoke behavior, not a measured percentage of lines or branches.

## 12. Runtime

Started the application with `pnpm dev` after stopping the earlier project-owned dev runner. Sampled actual HTTP responses with the allowed browser origin. The worker reported idle. A second health request after browser testing was successful.

| Probe | Result |
| --- | --- |
| Web / on 3000 | PASS 200, branded document |
| API /api/v1/health on 5000 | PASS 200, data.status = ok |
| API /api/v1/ready on 5000 | PASS 503, SERVICE_UNAVAILABLE with correlation when unconfigured |
| API /api/v1/absent | PASS 404, NOT_FOUND |
| End-to-end UI data fetch | NOT APPLICABLE. The placeholder makes no API requests. CORS and transport were checked directly. |

The compiled server child on 5027 exercised SIGTERM after a failed local connection. Worker child tests emitted each signal independently. Node emitted the events in-process to test the installed handlers on Windows. This checks natural exit after handling, not native OS signal delivery. The Turbo dev test tree was terminated separately after checks. No test listeners remained on 3000, 5000 or 5027. Container signal forwarding remains unverified.

## 13. Docker and CI

- **PASS** static review. Parsed both YAML files and checked Compose service names, merged build args, loopback port bindings and health check JavaScript syntax. The multi-stage Node 24 image fetches the lockfile, installs offline, builds each filtered workspace with dependencies, uses the app directory and runs as `node`. Credentials are runtime API settings. Only a public URL is a build argument. Local Compose explicitly sets development mode on the API for credential-free startup. Set `API_NODE_ENV=production` when testing the production requirement.
- The web container depends on API liveness so a developer can see the screen without Atlas. Worker health checks only process presence. The init process and bounded restart policy are configured. A healthy process does not prove database or job availability.
- **BLOCKED** Docker CLI and Desktop executable absent. No Compose engine validation, Linux image build, container start or container shutdown was run. Repeat with `docker compose config --quiet`, `docker compose up --build --wait`, the same HTTP probes and `docker compose down` in an isolated checkout without secrets.
- **PASS** workflow inspection. Push and pull request triggers, contents read only, Node 24, pnpm from packageManager, dependency cache, frozen install, formatting, lint, type checks, Vitest, build then Chromium installation and E2E. No deployment or credentials. **NOT RUN** on GitHub. Local CI-mode Playwright used the production server. Linux-specific behavior and the 20-minute timeout still require a hosted run.

## 14. Findings register

Line numbers below refer to the initial checkout unless marked current. P0 means critical, P1 high, P2 medium and P3 low. **PASS** identifies a corrected source issue. **FAIL** identifies an open issue. Unexecuted checks in section 13 remain separate.

| ID / severity / status | Location | Evidence and impact | Root cause | Resolution or recommendation |
| --- | --- | --- | --- | --- |
| F01 · P1 · PASS | `apps/api/src/config/env.ts:3`, `packages/config/src/index.ts:5` | The production schema accepted no URI. API could listen with missing mandatory configuration, though readiness was correctly 503. | Optional dev defaults were shared across modes. | Moved the requirement to the API schema. Production child now exits 1 with the field name only. Compose explicitly preserves local mode. |
| F02 · P2 · PASS | `packages/database/src/index.ts:4–16` | One 3.06 s closed-port failure invoked the callback twice, once with an error object. The logger discarded it, but duplicated alerts and future raw-driver logging were possible. | Both the rejected open and error event were forwarded. | Split initial and subsequent failures. Deduplicate pending opens and await pending work at close. The same failure now logs once with no raw details. |
| F03 · P2 · PASS | `apps/web/next.config.ts:1` (new), `e2e/home.spec.ts:17` (current) | A built homepage exposed the framework header and lacked nosniff, framing, referrer and CSP headers. API protection did not cover web responses. | No Next.js response policy. | Removed the framework header and added no-referrer, nosniff, same-origin framing and a limited CSP. Asserted in Chromium. |
| F04 · P2 · PASS | `apps/api/tests/app.test.ts:1`, `apps/worker/package.json:4`, `packages/database/package.json:4` | The original seven backend tests did not isolate invalid settings, denied origins, driver lifecycle or worker shutdown. Combined invalid fields could mask failures. | Worker and database had no test script and server cases were too broad. | Added individual environment cases, request and log safety checks, mocked connection tests and isolated worker processes. |
| F05 · P2 · PASS | `e2e/home.spec.ts:2`, `.github/workflows/ci.yml:20`, `playwright.config.ts:6` | A single heading assertion could miss broken CSS, fonts and hydration. CI ended at build. | Browser checks were optional and had no viewport matrix. | Added four cases, header assertions, provider and configuration tests, and a CI production-server browser step. Hosted execution remains NOT RUN. |
| F06 · P2 · PASS | `package.json:10–11`, `turbo.json:2–10` | Turbo's baseline six lint tasks omitted root Playwright code. No root TS project included it. Shared rule changes could leave dependent cached results reusable. | Workspace-only scripts and missing shared inputs. | Check root tooling directly, share strict TS settings, hash shared configuration and exclude the development output tree from build artifacts. |
| F07 · P2 · PASS | `.dockerignore:1–9`, `docker-compose.yml:17,34` | The existing Playwright trace and screenshot were eligible for full-tree image copies. Host mappings did not restrict publication to loopback. No external exposure was demonstrated. | General copy rules and default interface bindings. | Excluded test outputs, stores and key files, bound both ports to loopback. YAML and source checks passed. Engine validation BLOCKED. |
| F08 · P2 · FAIL | `pnpm-lock.yaml:2213–2216` (current) | ESLint 9.39.5 is explicitly deprecated. Continued use creates support debt. No known advisory was reported. | Toolchain is pinned to the v9 family. | Open. Evaluate the next supported major together with Next and typescript-eslint peer ranges. Review lint changes and CI before adoption. |
| F09 · P2 · FAIL | `infrastructure/docker/Dockerfile:12–17` | Every runtime image copies the whole build workspace including sources, other applications and development dependencies. This increases potential image size and unrelated runtime content. Image size was not measured. | Local convenience image doubles as the only runtime target. | Open for deployment work. Produce application-specific production artifacts, validate workspace imports and measure image sizes before shipping. |
| F10 · P3 · PASS | `apps/api/src/config/env.ts:4`, `packages/config/src/index.ts:5–9`, `apps/web/src/config/env.ts:2` | Scientific-notation port, missing MongoDB authority and whitespace-contaminated URI passed the old checks. Public URLs allowed userinfo. Bad settings could reach startup or a build. | Numeric coercion, prefix-only matching and protocol-only URL validation. | Require decimal port syntax, guard URL parsing, check MongoDB scheme and authority and reject public URL userinfo. |
| F11 · P3 · PASS | `README.md:3,17–19`, `turbo.json:27`, `apps/worker/.env.example:3` | Documentation implied isolation was live and the idle worker received a database field it never used. | The initial foundation mixed future needs with current behavior. | Clarified the phase boundary, removed the idle worker's URI setting and updated local development, CI and Compose instructions. |
| F12 · P3 · FAIL | `docs/PRD.md` §§3, 11–13, `docs/ARCHITECTURE.md` §§3, 10, `docs/DATABASE_DESIGN.md` §§2, 4, 9, `docs/API_DESIGN.md` §§7, 12 | Guest capacity, owner visibility and journal/sync names differ across documents. Literal implementation would give inconsistent tests. | Different revision and approval stages. | Open for product and engineering review. Apply database v1 decisions and explicitly map public DTOs to persistence. Obtain sign-off before changing approved documents. |

## 15. Fixed issues

F01–F07, F10 and F11 were addressed in source. Changes stayed within the engineering foundation. No feature routes, authentication flows, production credentials, cloud resources or business jobs were added. CORS was also tightened to omit the allow-origin header entirely on a denied origin. The old fixed header already prevented a mismatched browser origin from reading the response.

## 16. Remaining issues and verification limits

- **FAIL** F08, F09 and F12 remain open with the scopes above. No unsupported major upgrade, image architecture change or product rewrite was applied.
- **BLOCKED** Docker runtime and real MongoDB success/transaction checks. Use a separate development replica set or isolated Atlas project. Never use a customer cluster.
- **NOT RUN** hosted GitHub Actions, actual Node 24 runtime, production deployment, full security or accessibility assessment, load and restore tests. The limited smoke tests cannot certify those properties.

## 17. Files changed

The original documents, design assets and existing application screen were preserved. The following list excludes generated build output, installed links, ignored local instructions and Playwright artifacts.

- `.dockerignore`
- `.github/workflows/ci.yml`
- `README.md`
- `apps/api/src/app.ts`
- `apps/api/src/config/env.ts`
- `apps/api/tests/app.test.ts`
- `apps/api/tests/env.test.ts`
- `apps/web/next.config.ts`
- `apps/web/src/app/page.test.tsx`
- `apps/web/src/config/env.test.ts`
- `apps/web/src/config/env.ts`
- `apps/worker/.env.example`
- `apps/worker/package.json`
- `apps/worker/tests/worker.test.ts`
- `docker-compose.yml`
- `docs/reviews/PHASE_01_SCAFFOLD_AUDIT.md`
- `e2e/home.spec.ts`
- `package.json`
- `packages/config/src/index.ts`
- `packages/database/package.json`
- `packages/database/src/index.ts`
- `packages/database/tests/connection.test.ts`
- `packages/database/tsconfig.test.json`
- `playwright.config.ts`
- `pnpm-lock.yaml`
- `tsconfig.json`
- `turbo.json`

## 18. Commands and reproducibility

PowerShell at the repository root. This machine had npm 11.21.3 and no standalone pnpm on PATH. I used the locally cached pinned binary. An existing installation of pnpm 10.28.2 also works. Use a clean development environment with no private .env files.

```powershell
node --version
$pnpmBin = npm.cmd exec --offline --yes --package=pnpm@10.28.2 -- where.exe pnpm.cmd | Select-Object -First 1
$env:Path = (Split-Path -Parent $pnpmBin) + ';' + $env:Path
pnpm.cmd --version
pnpm.cmd install --frozen-lockfile
pnpm.cmd audit --json
pnpm.cmd exec turbo run lint typecheck test build --concurrency=3 --force
pnpm.cmd format:check
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd test
pnpm.cmd build
pnpm.cmd audit
```

The combined force run was the pre-edit baseline. During edits, ran `pnpm.cmd install --offline --no-frozen-lockfile` once for intentional workspace dependency changes, then repeated frozen installs. A filtered server build caught TS2345 on the first port schema change. Converting the validated decimal string with Number before the numeric range check corrected the type mismatch. Formatted the edited TS files with Prettier. Repeated individual quality commands with limited concurrency and then default settings. A first asset inventory overlapped a rebuild and encountered a missing .next/static directory. The scan was repeated against completed artifacts.

For development, start `pnpm.cmd dev` with PORT=5000 and no MongoDB URI. In a second configured terminal, reproduce the probe and browser checks. The existing Playwright headless shell was used.

```powershell
curl.exe -i http://localhost:3000/
curl.exe -i http://localhost:5000/api/v1/health
curl.exe -i http://localhost:5000/api/v1/ready
curl.exe -i http://localhost:5000/api/v1/absent
pnpm.cmd e2e --workers=1 --trace on --output=test-results/audit-dev-final
```

The audit harness used Node fetch and checked actual bodies and statuses. The curl commands are equivalents. Stop the development group before verifying production web. In a separate shell after the build, run

```powershell
$env:CI = 'true'
pnpm.cmd e2e --workers=1 --trace on --output=test-results/audit-prod-final
```

For the isolated API check, run `node apps/api/dist/server.js` in a fresh child process with NODE_ENV=production, PORT=5027 and no MONGODB_URI. Expect exit 1. Repeat with `mongodb://127.0.0.1:1/audit` only on an isolated machine where that port is closed. After the 3 s selection window expect one generic database error, HTTP 200 for health and 503 for ready. The audit harness also sent malformed JSON and emitted SIGTERM in the same child. Do not use real credentials. Additional read-only checks used Git inventory and ignore rules, SHA-256, direct package manifests, lockfile and YAML parsing, and secret-pattern matching without printing matched values.

## 19. Result ledger

| Gate | Status | Observed |
| --- | --- | --- |
| Node and pnpm | PASS | v26.14.0 and 10.28.2 |
| Baseline | PASS | 20/20 Turbo tasks with zero cache hits. Eight original Vitest cases. |
| Frozen install and audit | PASS | Consistent before and after. Zero advisories. |
| Formatting | PASS | Prettier checked all included files. Product docs are excluded. |
| Lint and type checking | PASS | Root commands plus 6/6 and 9/9 Turbo tasks respectively. |
| Vitest | PASS | 7/7 tasks including shared build dependencies. 40 tests. |
| Production build | PASS | 6/6 tasks. Compiled web, API, worker and three library outputs. Next prerendered / and framework not-found output. |
| Cache accounting | PASS | Initial post-fix lint and type runs had no cache hits. All four test suites ran. The final header-only recheck reused 5 lint, 8 type, 6 test and 5 build tasks and reran the changed web tasks. Root tooling commands ran outside Turbo. |
| HTTP and browser | PASS | See sections 5, 11 and 12. Same four tests repeated in development and production. |
| Docker / hosted CI | BLOCKED / NOT RUN | Static checks only for Docker and workflow. CI-mode web tested locally. |

## 20. Technical debt and scorecard

Scores are engineering judgments about demonstrated scope. Ten would require complete evidence for that category. The CI/CD score covers workflow design and local equivalents only. Hosted and container results remain unscored. There is no weighted average.

| Category | /10 | Evidence and limit |
| --- | ---: | --- |
| Architecture | 9 | Small, acyclic graph and clear deployable boundaries. No implemented tenancy proof yet. |
| Code quality | 8 | Strict TS, static checks, small factory, typed contracts. Shared DTO enforcement remains future work. |
| Security foundations | 8 | Redacted failures, origin and response policies, fail-closed production config. No identity or full script policy yet. |
| Frontend foundations | 8 | Accessible bilingual placeholder, tokens and browser checks. Interactive, locale switching and route recovery remain untested. |
| Backend foundations | 9 | Both probes, body limits, correlation, sanitized errors and shutdown exercised. Initial database outage requires restart. |
| Database foundations | 7 | Mocked success and real failure tested. Missing real connection, replica set and transaction evidence. |
| Testing | 8 | Four Vitest suites and two Chromium modes. No cross-browser or live database coverage. |
| Developer experience | 8 | Credential-free development, scripts and examples. Extra pnpm and browser setup on a fresh Windows machine. |
| CI/CD design | 7 | Least-privilege checks and production web smoke command. Hosted execution unverified. No release pipeline in scope. |
| Documentation | 8 | Reproduction steps and limits recorded. F12 remains. |
| Maintainability | 8 | Small footprint and reusable settings. Unsupported ESLint and full-workspace images need attention. |
| Production readiness | 2 | A built and tested skeleton. No identity controls, tenant enforcement, live DB verification, hardened images, restore evidence or deployment gates. |

## 21. Decision

**CONDITIONAL GO — Phase 2 authentication development only.** Essential local gates passed. No P0 or P1 remains. Close the environment verification gaps before relying on the stack in a shared deployment. No production release or use of private customer data is approved by this audit.

## 22. Phase 2 recommendations

1. Agree on the permission matrix and approve identity and tenancy contracts, including the owner exception and platform MFA. Verify token issuer, audience, signature and expiry. Map issuer and subject to a local identity. Keep Supabase credentials out of client bundles except explicitly publishable settings.
2. Require active membership, tenant, group and action checks in server services and scoped repositories. Write negative cross-tenant, family-side, delegation, revocation and platform-access tests before exposing private routes. A platform administrator has no automatic private data grant.
3. Test onboarding with a dedicated replica set. Create the wedding, three groups, owner membership, entitlement, storage counters and funds atomically. Verify rollback, membership limits, uniqueness, replay and version conflicts. Validate controlled migrations and backups.
4. Reuse those boundaries later for wedding templates, planning, approvals, shopping, vendors and finance. Keep posting manual, idempotent and separate from approvals. Separate a public wedding projection from guest invitation sessions, per-event RSVP, gallery and external streams.
5. Add private signed media, expiry cleanup and notifications only after scoped access works. Reauthorize Socket.IO subscriptions, worker jobs and offline replays. Partition local data by user and tenant, clear on logout and keep posting and permission changes online. Expand English/Hindi and accessibility tests with each real screen.
6. Schedule Docker and hosted Node 24 checks, the ESLint migration and production image trimming separately. No authentication or other product feature was implemented during this review.
