# Make My Marriage engineering guide

Make My Marriage is a collaborative Indian wedding planner. See [project status](docs/PROJECT_STATUS.md) for the current implementation, verification and next delivery slice. Treat authentication, tenant isolation and product workflows as future work until explicitly requested.

## Before editing

- Check `git status --short` and preserve unrelated work, including untracked files.
- Read the [README](README.md) and the relevant sections of the [PRD](docs/PRD.md), [architecture draft](docs/ARCHITECTURE.md), [database design](docs/DATABASE_DESIGN.md) and [API design](docs/API_DESIGN.md).
- Use the final database design for approved domain invariants and the API design for wire conventions. Flag unresolved conflicts before changing business rules. The [Phase 1 audit](docs/reviews/PHASE_01_SCAFFOLD_AUDIT.md) records known differences and verification gaps.

## Work within the existing architecture

- Keep the pnpm and Turborepo workspace, strict TypeScript and modular monolith. Declare dependencies in the package that imports them. Use `workspace:*` for internal packages.
- In `apps/web`, prefer App Router Server Components. Use Client Components for interactive behavior and browser APIs. Read the relevant installed Next.js guide under `apps/web/node_modules/next/dist/docs/`. Preserve the Royal Minimalist tokens, local fonts and English and Hindi messages.
- In `apps/api`, keep Express construction in `src/app.ts` and process startup in `src/server.ts`. Use `/api/v1`, shared response types, Zod validation, centralized errors and request IDs.
- Keep background work in `apps/worker`. Avoid scheduling real jobs during tests. Keep Mongoose and server configuration out of browser imports.
- Use `packages/contracts` for transport types, `packages/config` for shared server settings and `packages/database` for connection management.

## Protect customer data

- Never commit credentials or print tokens, connection strings, guest details or financial data. Only public values belong in `NEXT_PUBLIC_*`. Update the relevant `.env.example` when settings change.
- Use mocks or an isolated development database for testing. Never run tests against production or customer data.
- Before exposing private routes, verify identity, active membership, tenant, group and action permissions on the server. One wedding is one tenant. Check Bride, Groom and Common grants on referenced records as well as direct lookups.
- For future finance work, use integer paise in storage and decimal strings on the wire. Preserve immutable journal entries, transactional consistency, version checks and idempotent retries.

## Run and verify

Use Node.js 24 to match CI and pnpm 10.28.2 from the repository root. In Windows PowerShell, use `pnpm.cmd` if script execution is restricted.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Web runs on port 3000 and the API on 5000. Without MongoDB, development health at `/api/v1/health` should return 200 and readiness at `/api/v1/ready` should return 503. The production API requires `MONGODB_URI`.

Run checks appropriate to the change. For cross-workspace changes, run the full sequence.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

For frontend changes, install the browser once with `pnpm exec playwright install --only-shell chromium` and run `pnpm e2e`. Stop temporary servers you started for verification. Report actual results, skipped checks and remaining limitations.
