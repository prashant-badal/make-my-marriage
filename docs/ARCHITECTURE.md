<!-- PRODUCT ENGINEERING / TECHNICAL DESIGN -->

# Make My Marriage — System Design & Architecture

System Design & Architecture Document

Review draft v0.1 • 11 December 2026

A collaborative, multi-tenant wedding management platform for Indian weddings.

| **Document control** | **Details**                                                         |
|----------------------|---------------------------------------------------------------------|
| Status               | Review draft — not approved for implementation                      |
| Audience             | Product owner, engineering team and reviewers                       |
| Scope                | High-level architecture, design constraints and technical decisions |
| Baseline             | Initial PRD and architecture discussion rounds 1–3                  |
| Budget               | INR 500–1,000/month initially; free-tier-first                      |
| Review outcome       | Proposed selections recorded; explicit approval pending             |

## Executive summary

Build a TypeScript modular monolith with a separate Next.js web application and Express API, MongoDB Atlas as the primary database, and a background worker. One wedding equals one tenant; family groups are private by default. Use managed identity, Socket.IO, offline-capable PWA and direct-to-object-storage uploads. Start on free tiers and upgrade when reliability, quotas or usage require it.

## Document map

| **Section** | **Content**                                            |
|-------------|--------------------------------------------------------|
| 01–02       | Requirements, technology stack and system context      |
| 03–04       | Tenant isolation, identity, permissions and data model |
| 05–06       | Frontend, real-time, offline sync and media lifecycle  |
| 07–08       | Hosting, costs, security, capacity and operations      |
| 09–10       | Repository, delivery plan and architecture approval    |

## 01 Requirements and constraints

| **Requirement** | **Confirmed baseline**                                                               |
|-----------------|--------------------------------------------------------------------------------------|
| Target market   | Indian weddings; commercial product; team development                                |
| Scale           | 400 weddings/year; 50 management members and 2,000 guests per wedding                |
| Tenant model    | One wedding = one tenant; one account may manage multiple weddings                   |
| Visibility      | Bride-side, groom-side and common groups; private by default, configurable           |
| Identity        | Email/password, Google sign-in, email OTP; one platform Super Admin                  |
| Experience      | Responsive web/PWA; English and Hindi; live dashboard; selected offline reads/writes |
| Media           | 5 GB per wedding; 30 days after final event; external streaming links                |
| Commercial      | One-time payment per wedding proposed; pricing deferred                              |
| Technical       | Next.js, separate Express, TypeScript, MongoDB Atlas; monorepo                       |
| Cost            | Free-tier-first; INR 500–1,000 initial monthly target                                |

### Product scope

Wedding setup, members and permissions, events, tasks and approvals, budget and expenses, shopping, vendors, guest lists, digital invitations, RSVP, wedding website, reminders, photo gallery and external live streams.

### Explicit exclusions

Transportation, user-facing activity history, matchmaking, native mobile applications, independent streaming infrastructure, AI assistant and facial recognition at launch. Internal security and operational logs are still required.

### Architectural principles

- Security and tenant isolation before convenience; no client-side-only authorization.

- Prefer established open-source software, managed free tiers and replaceable provider integrations.

- Use a modular monolith and measured scaling; defer microservices, Kubernetes, Kafka and dedicated Redis.

- Treat free tiers as development/beta resources, not a guaranteed commercial SLA.

## 02 Technology stack and system context

| **Layer**             | **Proposed technology**                                                  |
|-----------------------|--------------------------------------------------------------------------|
| Web and UI            | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, next-intl       |
| API and persistence   | Node.js, Express, REST, Mongoose, MongoDB Atlas, Zod                     |
| Identity and access   | Supabase Auth; RBAC + resource/group attributes                          |
| Client data           | TanStack Query; minimal Redux Toolkit; React Hook Form                   |
| Real-time / offline   | Socket.IO; Dexie.js / IndexedDB; service worker + manifest               |
| Media / jobs          | Cloudflare R2; Agenda.js + MongoDB; Resend; Web Push                     |
| Delivery / operations | pnpm workspaces, Turborepo, Docker Compose, Nginx, GitHub Actions        |
| Quality               | OpenAPI/Swagger; Vitest, React Testing Library, Playwright; Pino, Sentry |

### High-level deployment

![High-level deployment](assets/ARCHITECTURE/media/image1.png)

Figure 1. Logical deployment; provider identity, media and messaging are external services. Next.js and Express remain independently deployable.

## 03 Tenancy, identity and authorization

![Tenant isolation and authorization](assets/ARCHITECTURE/media/image2.png)

### Authorization model

| **Role**                     | **Scope**                                                                                                    |
|------------------------------|--------------------------------------------------------------------------------------------------------------|
| Platform Super Admin         | Platform operations, entitlements and health; MFA; no default private customer-data access                   |
| Tenant Owner                 | Workspace administration and ownership; appoint co-admins; explicit group access for private data (proposed) |
| Admin                        | Authorized wedding/group actions and approvals                                                               |
| Family Member / Task Manager | Granted modules and assigned tasks                                                                           |
| Vendor                       | Assigned services and permitted payment information                                                          |
| Guest                        | Scoped, revocable invitation access; no account required                                                     |

Every wedding-scoped record includes tenantId; private resources also carry groupId or visibility scope. Resolve membership from trusted server-side identity, scope all queries, and enforce permissions on resources, WebSockets, jobs, cache and media.

### Authentication flow

Login via managed Supabase Auth → verified session/access token → Express validates signature, issuer, audience and expiry → MongoDB user/membership lookup → action and resource authorization. Use custom SMTP via Resend for public email flows; rate-limit OTP and apply MFA for Super Admin. Supabase stores identity only; MongoDB remains the primary app database.

## 04 Domain modules and data model

| **Domain**         | **Conceptual collections / responsibilities**                        |
|--------------------|----------------------------------------------------------------------|
| Identity & tenancy | users, tenants, memberships, groups, roles, entitlements             |
| Wedding planning   | events, tasks, approvals, shopping_items                             |
| Finance            | budgets, expenses, payments, vendors; reimbursements and obligations |
| Guest experience   | guests, invitations, rsvps, wedding_sites, live_streams              |
| Media              | albums, media; object references, quotas, moderation                 |
| Infrastructure     | notifications, jobs, sync_operations; deduplication and scheduling   |

### Conceptual relationships

![Conceptual domain relationships](assets/ARCHITECTURE/media/image3.png)

Figure 2. Simplified conceptual relationships, not an implementation-level ERD.

### Data integrity and indexing

- Shared collections with tenant-scoped compound indexes. Validate ownership of referenced records and use unique constraints where business rules require them.

- Store INR amounts in integer paise with explicit safe numeric limits; distinguish actual expenditure, outstanding obligations and reimbursement. Use transactions for multi-document invariants.

- Use idempotency keys for retries and offline operations; prevent duplicate expense submissions and double-counted payments. Use pagination and projections for large guest lists.

## 05 Frontend, live updates and offline support

| **Application area**    | **Route / rendering**                                   |
|-------------------------|---------------------------------------------------------|
| Marketing               | / — static generation                                   |
| Platform administration | /super-admin — private dynamic                          |
| Wedding management      | /workspace/\[tenantId\] — dynamic + client data queries |
| Public wedding website  | /wedding/\[slug\] — public SSR / safe caching           |
| Guest invitation        | /invite/\[token\] — scoped, private response            |

TanStack Query owns server state; Redux Toolkit only for complex global UI state. Forms use React Hook Form and Zod. Use URL filters, localized English/Hindi strings and responsive accessible components. Never publicly cache private or guest-specific responses.

### Live collaboration

REST API → authorize and commit in MongoDB → publish minimal authorized Socket.IO invalidation → clients refetch affected queries. Events cover tasks, approvals, expenses, schedule, RSVP and notifications. Authorize rooms and revoke access on membership changes; refetch after reconnection. MongoDB is the source of truth.

### Offline scope

| **Module**             | **Offline read**      | **Offline write** |
|------------------------|-----------------------|-------------------|
| Events / dashboard     | Cached                | No                |
| Tasks / shopping       | Yes                   | Selected updates  |
| Expenses / guests      | Restricted            | Drafts only       |
| Approvals              | Cached                | No                |
| Settings / permissions | No                    | No                |
| Gallery / streaming    | Limited previews / no | No                |

### Synchronization protocol

PWA caches app shell and allowed data in tenant/user-partitioned IndexedDB. Queue mutations with operation ID, record ID and base version. Retry on reconnect, reopen and manual action; server revalidates membership, permissions, version and idempotency. Return explicit success, conflict or rejection; do not silently overwrite financial data.

Clear local data on logout/account switch. Avoid sensitive caches on shared devices. Browser eviction and lack of universal background sync mean local drafts are not guaranteed durable; immediate offline revocation is impossible.

## 06 Media, guest access and background jobs

### Photo upload and gallery lifecycle

![Media upload and gallery lifecycle](assets/ARCHITECTURE/media/image4.png)

| **Policy**          | **Proposed rule**                                                                          |
|---------------------|--------------------------------------------------------------------------------------------|
| Quota               | 5 GB/wedding; reserve bytes atomically, include derived assets in accounting               |
| Retention           | 30 days after final event; 90-day pre-wedding gallery window proposed                      |
| Guest contributions | Admin approval before publishing (proposed); rate limits and scoped tokens                 |
| Access              | Private bucket; short-lived signed URLs, original downloads and thumbnails                 |
| Expiration          | Reminders 7 and 2 days before expiry; revoke access then retryable object/metadata cleanup |

### Guest experience and scheduling

Personalized guest links grant access only to invited events, RSVP and allowed albums/streams. Public wedding sites expose only published common information. External live-stream URLs are validated; provider privacy restrictions apply.

Agenda-backed worker schedules reminders, delivery retries, upload cleanup and gallery expiry. Persist durable jobs and make handlers idempotent. Prefer in-app/Web Push for routine reminders; conserve email for authentication and important alerts.

## 07 Infrastructure and cost strategy

| **Service**        | **Free-tier-first proposal / constraint**                           |
|--------------------|---------------------------------------------------------------------|
| Compute            | Oracle Cloud Always Free when available; affordable VPS fallback    |
| Database           | MongoDB Atlas M0; 512 MB planning allowance, including indexes      |
| Identity           | Supabase Auth; 50,000 MAU planning allowance                        |
| Object storage     | Cloudflare R2; 10 GB-month shared free allowance                    |
| Email              | Resend; 3,000/month and 100/day planning allowance                  |
| Network / delivery | Cloudflare DNS/CDN, Let’s Encrypt, GitHub Actions, Sentry free tier |

Provider limits above are carried forward from the architecture discussion, not newly verified quotations. Confirm current commercial-use terms, regional availability, billing requirements and quotas before signup or production deployment. Free compute may be unavailable or reclaimed; a custom domain, backups and paid capacity may cost extra.

### Illustrative monthly media cost

Planning assumptions: INR 90/USD, R2 standard storage at USD 0.0185/GB-month (prior discussion’s 2027 assumption), 10 GB-month free allowance, full-month storage. Formula: max(0, active galleries × average GB − 10) × 0.0185 × 90.

| **Active galleries** | **Average size** | **Stored GB** | **Storage cost (INR)** |
|----------------------|------------------|---------------|------------------------|
| 1                    | 3 GB             | 3             | 0                      |
| 33                   | 3 GB             | 99            | 148                    |
| 100                  | 5 GB             | 500           | 816                    |
| 200                  | 5 GB             | 1,000         | 1,648                  |

Examples exclude taxes, chargeable operations, hosting, authentication, email and backup costs. The current review UI showed one active gallery at 3 GB with free hosting/database/email; modeled media cost is zero, not a guaranteed bill.

### Upgrade triggers

- Measure Atlas storage, index footprint, connections and query latency; migrate before quotas or performance limits are reached.

- Track R2 GB-month and operations, email daily/monthly usage and compute memory/CPU. Alert early; enforce per-tenant quotas.

- Do not rely on sleeping or non-commercial free hosting for live paid weddings. Validate backup/restore and fallback deployment before launch.

### Provider documentation for verification

mongodb.com/pricing \| supabase.com/pricing \| developers.cloudflare.com/r2/pricing/ \| resend.com/pricing \| oracle.com/cloud/free/

## 08 Security, capacity and reliability

| **Risk**                      | **Design control**                                                                                    |
|-------------------------------|-------------------------------------------------------------------------------------------------------|
| Cross-tenant or group leakage | Server-side tenant and resource scope; negative authorization tests; scoped sockets, storage and jobs |
| Session/identity abuse        | Managed identity, MFA for Super Admin, rate limits, token validation and secure cookie/session policy |
| Web/API attacks               | TLS, CSP, output encoding, CSRF protection for cookie mutations, Zod validation, safe MongoDB queries |
| Guest/media abuse             | Random revocable tokens, avoid token logs/referrer leakage, file validation and quota reservation     |
| Financial inconsistency       | Integer paise, transactions, idempotency, optimistic concurrency and reconciliation                   |
| Data loss / secrets           | Encrypted backups, restore tests, restricted secrets, internal logs without sensitive payloads        |

### Capacity and non-functional targets

| **Metric**               | **Planning target (not benchmarked)**                                                      |
|--------------------------|--------------------------------------------------------------------------------------------|
| Annual volume            | 400 weddings; up to 20,000 member assignments, 800,000 guest records, 2 TB uploaded photos |
| Peak workload            | 100 active workspaces; 500 concurrent managers; 2,000 concurrent guest visitors            |
| API throughput           | 50 req/s sustained; 200 req/s peak test                                                    |
| Latency and availability | p95 \< 500 ms for standard API operations; 99.9% commercial objective                      |
| Recovery                 | Daily backups; RPO 24 hours, RTO 4 hours (proposed; validate restore)                      |

### Scaling and launch gates

Start with a single host and managed database, then upgrade compute and Atlas as measurements demand. Introduce multiple API instances, load balancing, Redis Socket.IO adapter and worker scaling only when justified. Configure sticky sessions if long-polling is enabled across instances.

Before commercial launch: load test seasonal peaks; verify backup restores and email delivery; test permissions, offline conflicts and gallery expiry; ensure monitoring, alerts and a rollback path. Free-tier deployment does not guarantee these targets.

## 09 Repository and implementation roadmap

### Proposed monorepo

```text
make-my-marriage/
  apps/
    web/        # Next.js frontend
    api/        # Express modular monolith
    worker/     # Agenda background jobs
  packages/
    ui/         # shared components
    contracts/  # API types and event contracts
    validation/ # Zod schemas
    config/     # shared configuration
    database/   # server-only DB configuration
    utils/      # shared utilities
  infrastructure/
    docker/
    nginx/
  docs/
    PRD.md
    architecture.md
    api-specification.md
    decisions/
  .github/workflows/
  docker-compose.yml
  pnpm-workspace.yaml
  turbo.json
  package.json
  .env.example
  README.md
```

Backend domain modules expose controlled services; prevent client bundles from importing server-only packages or secrets. CI runs lint, type checking, unit/integration and E2E tests; deploy versioned containers with staging/prod configuration and rollback.

### Phased implementation

| **Phase**             | **Deliverables**                                                  |
|-----------------------|-------------------------------------------------------------------|
| 01 Foundation         | Monorepo, environments, Docker, CI/CD and conventions             |
| 02 Identity & tenancy | Auth, memberships, roles, groups and isolation                    |
| 03 Core management    | Wedding, events, tasks, approvals, shopping, dashboard            |
| 04 Finance            | Budgets, expenses, vendors, payments, reimbursements              |
| 05 Guests             | Directory, event invitations, RSVP                                |
| 06 Collaboration      | Socket.IO and notification workflows                              |
| 07 Guest experience   | Wedding sites, gallery, QR links and live streams                 |
| 08 Offline / PWA      | Sync queue, version conflicts, installable experience             |
| 09 Launch readiness   | Security, performance, restore testing, monitoring and deployment |

## 10 Architecture review and sign-off

The choices below reflect the current review selections. They have not been explicitly submitted as final approval.

| **Decision**              | **Current selected proposal**              |
|---------------------------|--------------------------------------------|
| Managed identity          | Supabase Auth                              |
| Tenant ownership          | One owner with co-admins                   |
| Private finance access    | Owner needs explicit group permission      |
| Frontend state            | TanStack Query + minimal Redux Toolkit     |
| Background jobs           | Agenda.js + MongoDB                        |
| Deployment                | Oracle Free + paid VPS fallback            |
| Pre-wedding gallery       | 90 days maximum                            |
| Management data retention | 12 months after wedding (excluding photos) |
| Guest uploads             | Admin approval before publishing           |
| Redis                     | Only when scaling requires it              |

### Open validation items

- Verify managed-auth email OTP behavior, SMTP quotas, identity linking, MFA recovery and session design.

- Confirm exact deletion/export policy, retention start dates, postponed weddings, backup retention and privacy obligations.

- Confirm cost thresholds, provider terms, backup strategy, and traffic assumptions; test capacity before accepting paying users.

- Resolve precise role-permission matrix, offline conflict behavior, financial invariants, invitation token model and collection indexes during LLD.

### Approval record

| **Reviewer**          | **Decision / date / comments** |
|-----------------------|--------------------------------|
| Product owner         | Pending                        |
| Engineering lead      | Pending                        |
| Security / operations | Pending                        |

Next step after sign-off: freeze the HLD and architectural decision records, then produce the low-level design, database schemas, detailed ERD, API contracts and module-level implementation plan.
