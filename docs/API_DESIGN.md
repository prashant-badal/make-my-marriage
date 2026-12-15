<!-- API DESIGN / 01 -->

# Make My Marriage — API Design

API Design Document \| v1.0 \| 11 December 2026

REST + Socket.IO • Express / TypeScript • MongoDB Atlas • Supabase Auth

## Purpose and design baseline

Implementation-oriented contract for the approved Indian wedding management SaaS. Based on Database Design Final v1.0 (39 collections) and the approved module discussions. The older PRD and architecture documents need revision to reflect these decisions.

| **Input**         | **Baseline**                                                                                                                   |
|-------------------|--------------------------------------------------------------------------------------------------------------------------------|
| Tenant & capacity | One wedding per tenant; 400 weddings/year; 50 management members and 2,000 individual invited people per wedding.              |
| Authorization     | One platform Super Admin; non-transferable tenant owner; owner sees both family finances; Bride, Groom, Common groups.         |
| Finance           | Manual record keeping; separate funds, contributions, transfers, expenses, advances, reimbursements; no online money movement. |
| Guest access      | Anonymous personalized invitation access, public safe projection, RSVP per event.                                              |
| Media             | 5 GB gallery + 100 MB documents; gallery opens up to 90 days before wedding, expires 30 days after final event.                |
| Infrastructure    | Free-tier-first, modular monolith; Next.js PWA, separate Express API, MongoDB, R2, worker, managed auth.                       |

## Document map

| **Pages** | **Coverage**                                                           |
|-----------|------------------------------------------------------------------------|
| 02–03     | Conventions, errors, authentication, tenant membership and permissions |
| 04–05     | Events, tasks, approvals, templates and shopping                       |
| 06–07     | Finance, journal and reports                                           |
| 08–09     | Guests, invitations, RSVP, public wedding experience                   |
| 10–11     | Media, notifications, platform administration                          |
| 12–13     | Offline synchronization, Socket.IO, delivery and testing               |

Status: proposed API implementation baseline for team review. No running API, executable OpenAPI file or benchmark is claimed. Endpoint names, rate limits and DTO details are engineering choices; pricing remains deferred.

<!-- API DESIGN / 02 -->

## API conventions

All HTTP routes are relative to /api/v1. Tenant routes use T = /tenants/{tenantId}.

| **Convention** | **Contract**                                                                                                                                                                                   |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Transport      | HTTPS; application/json; UTF-8. Export/download routes may return streams or signed URLs.                                                                                                      |
| Identifiers    | 24-character hexadecimal ObjectId strings; operationId is UUID. Validate all path/query/body data with Zod.                                                                                    |
| Money & dates  | Nonnegative decimal-string integer paise, INR; UTC ISO 8601 timestamps, wedding timezone for display.                                                                                          |
| Success        | 200 read/update/action; 201 resource creation; 202 queued export/import; 204 deletion/revocation with no body.                                                                                 |
| Pagination     | limit default 25, max 100; opaque cursor tied to filter/sort, stable \_id tie-breaker. No arbitrary Mongo filters.                                                                             |
| Concurrency    | Mutable updates use If-Match: "\<version\>"; missing required precondition 428, stale version 409. Return new version/ETag.                                                                    |
| Idempotency    | Idempotency-Key UUID required for financial posting, imports, creation with quota effects and sync. Same actor/tenant/key/body replays result; altered body 409. Journal operationId persists. |
| Privacy        | Private response Cache-Control: no-store. Public site projection may be cached and invalidated on publish changes.                                                                             |
| Observability  | X-Request-Id generated/validated; logs redact tokens, emails, financial details and guest PII.                                                                                                 |

### Response examples

```text
200 OK
{"data":{"id":"<objectId>","version":4,"status":"completed"}}

200 OK (list)
{"data":[],"meta":{"nextCursor":null,"hasMore":false}}

409 Conflict
{"error":{"code":"VERSION_CONFLICT","message":"Record changed",
"requestId":"req_123","details":{"currentVersion":5}}}
```

### Error catalogue

400 INVALID_REQUEST • 401 UNAUTHENTICATED • 403 FORBIDDEN • 404 NOT_FOUND (including hidden cross-tenant resources) • 409 VERSION_CONFLICT / INVALID_TRANSITION / IDEMPOTENCY_CONFLICT / QUOTA_EXCEEDED • 410 INVITE_EXPIRED (valid token only) • 413 PAYLOAD_TOO_LARGE • 422 VALIDATION_FAILED • 428 PRECONDITION_REQUIRED • 429 RATE_LIMITED (Retry-After) • 500 INTERNAL_ERROR • 503 SERVICE_UNAVAILABLE. Never expose stack traces or database errors.

<!-- API DESIGN / 03 -->

## Identity & access

Supabase handles password, Google OAuth, email OTP, refresh and recovery. MongoDB stores user profiles and tenant grants.

Next.js signs in via the managed auth SDK; Express accepts Authorization: Bearer \<accessToken\>. Verify signature, issuer, audience and expiry; map issuer + subject to local user. Private SSR uses server-side session handling; never cache tokens or store refresh tokens in application IndexedDB. Logout clears local data and ends managed session. No duplicate password or OTP endpoints in Express.

| **Method / relative path**   | **Access**      | **Contract / outcome**                                                                                                  |
|------------------------------|-----------------|-------------------------------------------------------------------------------------------------------------------------|
| GET /auth/session            | User            | Verify the Supabase access token and return its issuer and subject without a database lookup.                           |
| POST /auth/bootstrap         | User            | Upsert local identity from verified token; never accept platformRole from client.                                       |
| GET /me; PATCH /me           | User            | Read/update displayName, locale; identity fields managed by auth provider.                                              |
| GET /tenants                 | User            | List active memberships and tenant summaries.                                                                           |
| POST /tenants                | User            | Create brideName, groomName, weddingDate, timezone, venue (name, address, city); seed groups, funds, owner, counters, entitlement atomically. |
| GET/PATCH T                  | Member / owner  | Read authorized settings; edit allowed wedding settings; owner immutable.                                               |
| GET T/groups; GET T/members  | Member / manage | Return visible groups and permitted member summaries.                                                                   |
| POST T/member-invites        | Manage          | email, groupGrants; secure token; enforce delegation and member limit at acceptance.                                    |
| POST /member-invites/accept  | User            | token; match verified email, recheck inviter, create membership once.                                                   |
| POST /member-invites/preview | Invite token    | Return wedding names, invited group and role, expiry, and acceptance state for a valid token. |
| POST /member-invites/continue | Web server and invite token | Resolve the invited email and auth destination for the app. Requires the private web credential. |
| GET T/member-invites         | Owner           | List pending, unexpired invitations with their assigned grants. |
| POST T/member-invites/{id}/resend | Owner      | Rotate the pending link, renew its seven-day expiry, and attempt email delivery. |
| DELETE T/member-invites/{id} | Manage          | Revoke pending invitation.                                                                                              |
| PATCH/DELETE T/members/{id}  | Manage          | Update grants or revoke membership; no owner removal or escalation.                                                     |
| GET T/entitlement            | Owner / manage  | Plan, quotas, state and permitted usage.                                                                                |

### Permission model

Listing and opening a workspace require an active app profile and either owner membership or an active family grant in that wedding. `POST /tenants` requires a UUID `Idempotency-Key`, returns 201 when created, and returns 200 with the same workspace when the same owner retries with the same validated details. Reusing the key with different details returns 409. The wedding date is exchanged as a calendar date in `YYYY-MM-DD` form.

The invitation preview is read-only and omits the recipient address and registration state. The private web continuation uses the existing verified-profile registry to choose sign-in or signup. The browser keeps the invitation in an HTTP-only cookie while the recipient authenticates. After authentication, the acceptance transaction checks the confirmed email, creates the scoped membership, and marks the invitation accepted before redirecting to the workspace.

The owner creates an invitation with `{email, group, role}`. Group is `bride`, `groom`, or `common`. Role is `family_member` (the default), `task_manager`, or `admin`. Creation returns the one-time token and expiry. Set `delivery=email` and optionally `locale=en|hi` to request a Resend email after persistence. The response reports `accepted`, `unconfirmed`, or `unconfigured` for email requests, and `link` for link-only requests. Acceptance checks the confirmed email, the inviter's active owner membership, the group, and member capacity, then applies the requested role to that group. The app persists the token hash. An active pending invite returns `409 INVITE_PENDING` unless the owner explicitly submits `replacePending: true`. An active member returns `409 ALREADY_MEMBER`. Invitation creation remains owner-only.

The Family Members screen currently restricts roster reads and management to an active wedding owner. The roster includes active memberships, profile display names and emails, group access, roles, and join dates. Pending invitation reads include recipient emails, grants, and creation dates. Resending returns the replacement token and email delivery outcome. Revoking a pending invitation, updating a member's group and role, and removing a member return 204. Removal revokes the membership and frees its capacity in one transaction. A fresh invitation can reactivate the same membership.

User = verified identity; Member = active tenant membership; Manage = scoped admin/owner with action permission; Guest = invitation session; Platform = single MFA-protected Super Admin. Member endpoints additionally require resource-specific permissions, not just membership. Owner may view both group finances. Other roles receive explicit group grants; admins cannot delegate more than they possess. Vendors are limited to assigned services. Platform admin has no automatic private data access.

<!-- API DESIGN / 04 -->

## Wedding planning

Events, task workflows and multi-assignee responsibilities. All routes below are under T.

| **Method / relative path**                | **Access**         | **Contract / outcome**                                                                                |
|-------------------------------------------|--------------------|-------------------------------------------------------------------------------------------------------|
| GET/POST /events                          | Member / manage    | List by group/status/date; create groupId, name, startAt, endAt, venue, visibility.                   |
| GET/PATCH/DELETE /events/{id}             | Member / manage    | Read/edit; delete only safe drafts, otherwise cancel via status command.                              |
| GET /dashboard                            | Member             | Scoped countdown, progress, upcoming events, overdue tasks, finance/RSVP summaries only if permitted. |
| GET/POST /tasks                           | Member / permitted | Filter groupId, eventId, status, priority, assignee, cursor; create task DTO below.                   |
| GET/PATCH /tasks/{id}                     | Member / permitted | Read/update allowed task fields, version required; status transitions via action route.               |
| POST /tasks/{id}/actions                  | Assignee / manage  | action: start, submit, complete, cancel, reopen; evidenceMediaIds if required.                        |
| GET/POST /tasks/{id}/assignments          | Member / manage    | List; add memberId after group/tenant validation.                                                     |
| PATCH /tasks/{id}/assignments/{id}        | Assignee / manage  | accept, decline with reason, or remove (manage only).                                                 |
| GET/POST /tasks/{id}/comments             | Member / permitted | List cursor; body, attachmentIds. Inherit task access.                                                |
| GET/POST /tasks/{id}/extensions           | Member / assignee  | List; proposedDueAt, reason; one pending extension.                                                   |
| POST /tasks/{id}/extensions/{id}/decision | Manage             | approve/reject, reason; update task dueAt transactionally.                                            |

### Wedding Events first release

- `GET T/events` returns the time zone, allowed groups, write access, and events in start order. The owner sees events across the wedding. Family accounts see events only in groups assigned to their active membership.
- `POST T/events` accepts `{ name, date, time, venue, group, templateKey? }` and requires a UUID `Idempotency-Key`. A retry with the same details returns the existing event. Reusing the key with different details returns 409.
- `PATCH T/events/{id}` accepts the same fields and requires an `If-Match` header with the quoted event version. A stale version returns 409. Successful writes return the event and its updated version as an ETag.
- Only the owner can write events in this release. The date and time fields represent the wedding's local time. The response includes the equivalent UTC `startAt`. New events are private and planned, and use the start instant as their end until support for duration is added.

### Create task example

```text
POST T/tasks
{"groupId":"<id>","eventId":"<id>","title":"Book decorator",
"category":"decoration","dueAt":"2027-01-15T12:00:00Z",
"priority":"high","approvalRequired":true,"evidenceRequired":false,
"checklist":[{"id":"c1","title":"Get quote","done":false}]}
```

Subtasks use parentTaskId; reject cycles and inaccessible parents. One assignee declining does not cancel a task. Reopen retains financial records and past approvals. Overdue is derived, not stored.

<!-- API DESIGN / 05 -->

## Approvals, shopping & templates

Explicit workflow actions instead of unrestricted status updates.

| **Method / relative path**             | **Access**         | **Contract / outcome**                                                                                      |
|----------------------------------------|--------------------|-------------------------------------------------------------------------------------------------------------|
| GET T/approvals                        | Member / manage    | List authorized targetType/state; submitters see own requests.                                              |
| GET T/approvals/{id}                   | Member / manage    | Return target, round, targetVersion and decision.                                                           |
| POST T/approvals/{id}/decision         | Manage             | decision, reason, targetVersion; check pending state and target scope; update target + approval atomically. |
| GET/POST T/shopping-items              | Member / permitted | Filter group/event/status; create title, quantity, estimatedUnitPaise, purchaser, dueAt.                    |
| GET/PATCH/DELETE T/shopping-items/{id} | Member / permitted | Edit with version; archive/cancel linked purchases, not financial deletion.                                 |
| POST T/shopping-items/{id}/purchase    | Permitted          | actualUnitPaise, expenseId or authorized expense draft; link without duplicate spending.                    |
| GET /wedding-templates                 | User               | Published key/revision, localized summary; no private tenant content.                                       |
| GET /wedding-templates/{id}            | User               | Published revision detail with event/task local keys.                                                       |
| POST T/template-imports/preview        | Manage             | templateId, selected item keys, event dates; return validation and proposed records.                        |
| POST T/template-imports                | Manage             | Same selection + idempotency key; copy revision into tenant with resolved links/deadlines; 201.             |

### Approval state contract

| **Target**              | **Submit → decision**                                                                                                                   |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| Task                    | pending/in_progress/rework → awaiting_approval → completed or rework. If approval disabled, complete directly with evidence validation. |
| Expense                 | draft → submitted → approved/rejected; disabled approval permits authorized direct approval.                                            |
| Advance / reimbursement | requested → approved/rejected; payout is separate, journaled action.                                                                    |

A decision applies to a specific approval round and target version. Reject stale or already-decided approvals. Evidence must be verified media belonging to the correct parent and tenant. Template imports must never update existing weddings on later template changes.

<!-- API DESIGN / 06 -->

## Finance: budgets & expenses

All amounts are decimal-string paise. Authorize each finance operation by group; owner may see both families.

| **Method / relative path**      | **Access**               | **Contract / outcome**                                                                                 |
|---------------------------------|--------------------------|--------------------------------------------------------------------------------------------------------|
| GET/POST T/budgets              | Finance                  | Filter scope; create scope, scopeKey, groupId/eventId/category as applicable, amountPaise.             |
| GET/PATCH/DELETE T/budgets/{id} | Finance                  | Versioned change; removal only if no dependent allocation; otherwise archive via policy.               |
| GET T/funds; GET T/funds/{id}   | Finance                  | Return permitted fund balances and currency; no arbitrary balance update.                              |
| GET/POST T/expenses             | Finance / permitted      | List scoped records; create draft with title, category, groupId, committedPaise, incurredPaise, links. |
| GET/PATCH T/expenses/{id}       | Finance / permitted      | Read/edit draft or rejected expense; no edits to posted journal.                                       |
| POST T/expenses/{id}/actions    | Finance / permitted      | submit, approve_direct (policy), void; reject void if unresolved linked entries.                       |
| GET/POST T/vendors              | Manage / finance         | List/create name, groupId, category, contact, eventIds, serviceStatus.                                 |
| GET/PATCH T/vendors/{id}        | Manage / assigned vendor | Read assigned subset; edit only authorized fields; commitments stored as expenses.                     |
| GET T/finance/summary           | Finance                  | Authorized budget, commitments, incurred, paid, pending dues, funds, advances, reimbursements.         |
| POST T/finance/exports          | Finance                  | format: xlsx/pdf; filters/date range; 202 job, scoped snapshot; download via export status.            |

### Expense request example

```text
POST T/expenses
{"groupId":"<id>","vendorId":"<id>","title":"Decoration",
"category":"decoration","committedPaise":"10000000",
"incurredPaise":"0","receiptMediaIds":[]}
```

A commitment of ₹100,000 is distinct from incurred expense and paid cash. Reports must label each measure and exclude reimbursements and internal transfers from expense totals. Group/event/category allocations are different dimensions, not additive budgets. Vendor access must not expose other vendors or internal fund balances.

<!-- API DESIGN / 07 -->

## Finance: journal & settlements

Fund transactions are immutable; all postings are manual records, not payments processed by MMM.

| **Method / relative path**            | **Access**         | **Contract / outcome**                                                                                 |
|---------------------------------------|--------------------|--------------------------------------------------------------------------------------------------------|
| GET T/fund-transactions               | Finance            | Filter fund, kind, expenseId, date; scope both transfer legs; redact inaccessible counterparty detail. |
| POST T/fund-transactions              | Finance            | kind, amountPaise, from/to, paidAt, reference IDs, method, memo; server validates kind and posts.      |
| POST T/fund-transactions/{id}/reverse | Finance / manage   | reason, paidAt; one authorized reversal, compensating legs; reject invalid dependencies.               |
| GET/POST T/advance-requests           | Member / permitted | fundId, taskId, requestedPaise, reason; requester assigned by server.                                  |
| POST T/advance-requests/{id}/decision | Finance / manage   | approve/reject, approvedPaise, reason; may use common approval endpoint when pending.                  |
| POST T/advance-requests/{id}/settle   | Finance / manage   | Verify settled/returned amounts and journal references; no extra expense.                              |
| GET/POST T/reimbursements             | Member / permitted | expenseId, personalTxnId, fundId, requestedPaise, reason; enforce unreimbursed cap.                    |
| POST T/reimbursements/{id}/decision   | Finance / manage   | approve/reject, approvedPaise; payout via journal only.                                                |

### Transfer and journal contract

```text
POST T/fund-transactions | Idempotency-Key: <uuid>
{"kind":"transfer","amountPaise":"500000",
"from":{"type":"fund","fundId":"<idA>"},
"to":{"type":"fund","fundId":"<idB>"},
"paidAt":"2027-01-12T10:00:00Z","method":"bank_transfer"}
```

Journal kinds: contribution, transfer, vendor_payment, personal_payment, advance_issue, advance_spend, advance_return, reimbursement, refund; reversal through dedicated route. Endpoint types are fund, member, vendor or external; validate legal pairings per kind, active membership and both fund scopes. No negative fund balance. Use transaction for journal insert, conditional balance changes, request totals and status. Same key returns original result; key/body mismatch fails. Payouts update approved advance/reimbursement caps atomically.

Example: ₹20,000 advance, ₹17,000 documented spending, ₹3,000 returned. Cash leaves at issue; only ₹17,000 counts as expense. No duplicate expenditure when settled.

<!-- API DESIGN / 08 -->

## Guests, invitations & RSVP

Guest cap counts invited individual people, not household records. T routes require authenticated access.

| **Method / relative path**          | **Access**   | **Contract / outcome**                                                                                 |
|-------------------------------------|--------------|--------------------------------------------------------------------------------------------------------|
| GET/POST T/guests                   | Guest manage | Filter group/search; create displayName, partySize, optional names/contact; atomic cap.                |
| GET/PATCH/DELETE T/guests/{id}      | Guest manage | Versioned updates; removal revokes linked invitations; preserve necessary records.                     |
| POST T/guest-imports/preview        | Guest manage | CSV/XLSX file via verified upload; validate columns, duplicate suggestions, total attendees.           |
| POST T/guest-imports                | Guest manage | preview reference + selected rows; idempotent 202 job; validate cap again.                             |
| GET/POST T/invitations              | Guest manage | guestId, templateId, message, expiresAt, events\[{eventId,maxAttendees,rsvpDeadline}\]; 201 share URL. |
| PATCH T/invitations/{id}/events     | Guest manage | Replace permitted event grants; check RSVP impacts, party size and event visibility.                   |
| POST T/invitations/{id}/share       | Guest manage | Return link or rotate token if needed; record manual sharing, not guaranteed delivery.                 |
| DELETE T/invitations/{id}           | Guest manage | Revoke access and grants immediately.                                                                  |
| GET T/rsvps                         | Guest manage | Filter event, response, group; invited and confirmed counts.                                           |
| GET T/guest-requests                | Guest manage | List extra-attendee requests.                                                                          |
| POST T/guest-requests/{id}/decision | Guest manage | Approve/reject extra count; adjust guest cap and event grant transactionally.                          |
| POST T/guest-exports                | Guest manage | format xlsx/csv/pdf; event and RSVP filters; 202 export job.                                           |

One active personalized invitation per guest/household. Store token hash, not raw token; use strong randomness and short-lived guest sessions. Rotate on resend when the original secret is unavailable. Family phone numbers can overlap; duplicate suggestions are not uniqueness constraints. RSVP count is per event, not summed across ceremonies for the wedding cap.

<!-- API DESIGN / 09 -->

## Public & invitation experience

Public content and private invitation content use separate authorization and cache policies.

| **Method / relative path**                        | **Access**      | **Contract / outcome**                                                                                 |
|---------------------------------------------------|-----------------|--------------------------------------------------------------------------------------------------------|
| POST /guest/session                               | Anonymous       | token; exchange valid invitation token for short-lived scoped session; no registered account required. |
| GET /guest/invitation                             | Guest           | Safe guest name/message and active event grants only.                                                  |
| PUT /guest/events/{eventId}/rsvp                  | Guest           | response, attendeeCount; upsert before deadline; validate current grant.                               |
| POST /guest/events/{eventId}/extra-attendees      | Guest           | extraCount, reason; one pending request per grant.                                                     |
| GET /guest/albums; GET /guest/streams             | Guest           | Return invited, currently authorized album/stream projection.                                          |
| GET /public/weddings/{slug}                       | Public          | Published title, story, theme, explicitly published events and safe contact.                           |
| POST /public/weddings/{slug}/wishes               | Public          | displayName, message; rate-limited, pending moderation.                                                |
| GET/PATCH T/wedding-site                          | Manage          | Slug, theme, locale, story, publicEventIds, covers; default private.                                   |
| POST T/wedding-site/actions                       | Manage          | publish/unpublish; purge public cache; enforce event allowlist.                                        |
| GET T/wedding-wishes; PATCH T/wedding-wishes/{id} | Manage          | Moderation: approved/rejected.                                                                         |
| GET/POST T/live-streams                           | Manage / member | eventId, provider, HTTPS URL, scheduledAt, visibility; list scoped.                                    |
| PATCH/DELETE T/live-streams/{id}                  | Manage          | Update state/replay; revoke links.                                                                     |
| GET /invitation-templates                         | User            | Published template revisions, layout and localized details.                                            |

### Guest RSVP example

```text
PUT /guest/events/<eventId>/rsvp
{"response":"attending","attendeeCount":3}
```

Guest token exchange and subsequent requests check expiry/revocation; no private guest info in public URLs, analytics or referrers. A common link is the public site, not unrestricted RSVP or gallery access. External video links may be forwarded; MMM does not guarantee provider-side viewing privacy.

<!-- API DESIGN / 10 -->

## Media & storage

Private Cloudflare R2 objects; direct upload, reservation, verification and moderation.

| **Method / relative path**                                  | **Access**         | **Contract / outcome**                                                                         |
|-------------------------------------------------------------|--------------------|------------------------------------------------------------------------------------------------|
| GET/POST T/albums                                           | Member / manage    | List authorized albums; create groupId, eventId, title, audience.                              |
| PATCH/DELETE T/albums/{id}                                  | Manage             | Edit visibility; hide/expire and schedule cleanup.                                             |
| GET T/storage-usage                                         | Manage             | Used/reserved bytes by gallery/doc quota.                                                      |
| POST T/uploads                                              | Permitted          | purpose, albumId/parentId, contentType, sizeBytes; reserve quota and return signed upload URL. |
| POST /guest/uploads                                         | Guest              | Gallery-only, authorized album, rate/size/quota checks.                                        |
| POST T/uploads/{id}/complete                                | Uploader           | Verify object size/type and session ownership; queue processing; 202.                          |
| POST /guest/uploads/{id}/complete                           | Guest              | Same verification bound to guest session and invitation.                                       |
| DELETE T/uploads/{id}                                       | Uploader / manage  | Cancel reservation; cleanup object and release bytes safely.                                   |
| GET T/albums/{id}/media                                     | Member             | Cursor; only authorized ready/moderated photos.                                                |
| GET /guest/albums/{id}/media                                | Guest              | Scoped gallery projection; no unauthorized originals.                                          |
| POST T/media/{id}/download; POST /guest/media/{id}/download | Member / guest     | Short-lived signed URL after access, state and expiry checks.                                  |
| PATCH T/media/{id}/moderation                               | Manage             | Approve/reject pending media.                                                                  |
| DELETE T/media/{id}                                         | Manage / permitted | Mark deleting; worker removes objects before metadata cleanup.                                 |
| POST T/albums/{id}/exports                                  | Member / permitted | Queue authorized ZIP export with size cap and short expiry.                                    |

Upload contract: reserve original + derivative allowance atomically; use unique object key and short-lived signing. Signed PUT is not a hard byte limit: verify actual object and delete oversized/mismatched uploads; throttle reservations. Validate magic bytes and safe image decode; strip metadata from previews. Gallery quota includes derivatives. Guest uploads require moderation. Expiry blocks new access immediately; already-issued URLs expire shortly afterward.

<!-- API DESIGN / 11 -->

## Notifications & platform operations

In-app and PWA push are primary; email used sparingly within provider quotas.

| **Method / relative path**            | **Access**         | **Contract / outcome**                                                                  |
|---------------------------------------|--------------------|-----------------------------------------------------------------------------------------|
| GET T/notifications                   | Member             | Cursor inbox, unread filter; recipient scoped.                                          |
| PATCH T/notifications/{id}            | Member             | Mark own notification read.                                                             |
| POST T/notifications/read-all         | Member             | Mark own visible notifications read.                                                    |
| PATCH T/me/notification-prefs         | Member             | Allowed channel and reminder preferences.                                               |
| POST /push-subscriptions              | User               | endpoint, keys; validate HTTPS endpoint and bind user.                                  |
| DELETE /push-subscriptions/{id}       | User               | Revoke own subscription.                                                                |
| GET T/jobs/{id}                       | Requester / manage | Import/export status: queued/running/succeeded/failed; requester and permission checks. |
| POST T/jobs/{id}/download             | Requester / manage | Authorize export again; temporary signed URL or stream; expiry.                         |
| GET /admin/tenants                    | Platform           | List tenant metadata, quota and state only.                                             |
| PATCH /admin/tenants/{id}/entitlement | Platform           | Set allowed limits/state; validate current usage; no billing yet.                       |
| GET /admin/health                     | Platform           | Sanitized operational metrics and queue status.                                         |
| POST /admin/wedding-templates         | Platform           | Create draft key/revision, localized bounded items.                                     |
| POST /admin/invitation-templates      | Platform           | Create draft revision, safe layout/assets.                                              |
| PATCH /admin/{templateKind}/{id}      | Platform           | Edit draft; publish/retire via explicit action; published revision immutable.           |

### Background work and notifications

Agenda worker performs reminders, export/import, image processing and cleanup. Validate tenant and permissions at execution, use durable job ID/dedupe key, bounded retries and exponential backoff. Notifications contain safe resource references only; opening them rechecks access. No user-facing activity history. Export jobs reuse jobs records with explicit requester, safe filters, status and result metadata; temporary generated files count against an operational quota and are purged.

<!-- API DESIGN / 12 -->

## Offline sync & real-time

REST is authoritative. Socket.IO carries scoped invalidation hints after committed mutations.

### Offline endpoint

```text
POST T/sync
{"operations":[{"operationId":"<uuid>","resource":"task",
"resourceId":"<id>","action":"updateChecklist","baseVersion":3,
"clientCreatedAt":"2027-01-12T10:00:00Z",
"payload":{"checklistItemId":"c1","done":true}}]}

200 OK
{"data":{"results":[{"operationId":"<uuid>","status":409,
"code":"VERSION_CONFLICT","currentVersion":4}]}}
```

Batch up to 50 operations, 256 KB; process sequentially per client, atomic per operation with sync receipt. Allow task/checklist and shopping updates plus expense/guest drafts only. Guest draft is validated and counted against capacity when promoted to a guest record; until then local only. No offline approval, posting, permission change or new login. Seven-day edit window (client timestamp is advisory, not a trust boundary); 30-day dedupe retention; enforce server-side state/version and access. Reject conflicts without overwriting; return permitted current version. Recheck access on replay.

### Socket.IO contract

| **Event**           | **Direction / payload**                                                                                                    |
|---------------------|----------------------------------------------------------------------------------------------------------------------------|
| connect / subscribe | Client authenticates bearer; server validates active membership and grants; subscribe {tenantId}; no arbitrary room names. |
| resource:changed    | Server → authorized users only: tenantId, resourceType, resourceId, version, action; no private amounts or PII.            |
| notification:new    | Server → recipient: tenantId, notificationId.                                                                              |
| access:changed      | Server → affected user: tenantId; force unsubscribe/re-auth and clear revoked cache.                                       |
| reconnect           | Client refetches permitted REST data and retries queued offline actions; no guaranteed socket delivery.                    |

Resource types include task, event, expense, fund, shopping, approval, guest, rsvp, media. Use per-user fanout or permission-derived rooms with revocation enforcement. Worker changes are surfaced through REST refetch or durable event dispatch; no in-memory cross-process assumptions. Socket reconnect must not bypass token expiry.

<!-- API DESIGN / 13 -->

## Implementation & release gates

This document defines the contract baseline; executable OpenAPI 3.1 and integration tests are the next deliverables.

### Middleware order

Request ID → body limits / rate limit → authentication → tenant + entitlement → resource authorization → Zod validation → service / repository → transaction / idempotency → safe response → after-commit notification. Validate identifiers and minimal request shape before resource lookup. Public and guest routes use separate policies. No unscoped tenant lookups.

| **Control**    | **Proposed baseline**                                                                                                                                                                                       |
|----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Rate limits    | Auth/guest token exchange 10/min/IP; public writes 10/min/session + IP; member reads 120/min/user; writes 60/min/user; upload reservation 10/min/actor. Tune by load test; auth provider limits also apply. |
| Payload limits | JSON 256 KB, comments 4,000 chars, titles 160, 100 checklist items; uploads separate with explicit file and total quotas.                                                                                   |
| Availability   | Free-tier development/beta only; p95 target \<500 ms for standard API, excluding jobs/uploads; load test before paid launch.                                                                                |
| Versioning     | Additive changes within v1; breaking changes new major route; shared Zod DTOs in packages/contracts; OpenAPI generated and checked in CI.                                                                   |
| Security       | No secrets in logs, HTTPS, narrow CORS, secure cookies + CSRF if cookie auth used, CSP, MFA for platform admin, scoped signed URLs.                                                                         |

### Acceptance tests

1\. Cross-tenant/group reads, mutations, exports, guest links and sockets fail closed. 2. Admin cannot grant higher privileges; owner immutable. 3. Duplicate and concurrent journal posting, reversal and quota checks remain correct. 4. Task decisions and extensions reject stale versions. 5. Guest RSVP count, expiry and revocation enforced. 6. Upload abuse, moderation, expiry and orphan cleanup verified. 7. Offline replay, stale conflict, revocation and logout cache clear tested. 8. Contract tests validate all status/error shapes; load test seeded 2,000 attendees and 50 members.

### Delivery and open decisions

Sequence: identity/tenancy → planning/templates → finance → guests/site → media/worker → offline/realtime → production gates. Pending: exact billing, deployment quotas, legal retention, provider availability, full DTO schema enumeration, export artifact storage policy and load benchmarks. API design introduces job status/export DTOs and may require minor database fields or migrations; align PRD/SDAD before implementation.
