<!-- DATABASE DESIGN / 01 -->

# Make My Marriage — Database Design

Database Design Document \| Final design baseline v1.0 \| 11 December 2026

MongoDB Atlas • Mongoose • TypeScript

Purpose: an implementation-oriented logical data model for the approved Indian wedding management product. It supersedes the 32-collection review draft and incorporates the subsequently approved financial, guest, task and template requirements.

## Approved product constraints

| **Design input**   | **Approved baseline**                                                                                           |
|--------------------|-----------------------------------------------------------------------------------------------------------------|
| **Tenancy**        | One wedding = one tenant; users can join multiple tenants.                                                      |
| **Ownership**      | One non-transferable owner; owner sees both family finances; multiple group admins; one platform Super Admin.   |
| **Privacy groups** | Bride, Groom, Common only. Private by default; group-limited delegation.                                        |
| **Scale**          | 400 weddings/year; 50 management members and 2,000 individual invited people per wedding.                       |
| **Media**          | 5 GB gallery, 100 MB additional documents; 90-day pre-wedding gallery window; expiry 30 days after final event. |
| **Platform**       | Next.js + Express, managed auth (Supabase), REST, Socket.IO, PWA, English/Hindi.                                |
| **Finance**        | Manual contributions, expenses, transfers, advances and reimbursements; no actual money movement.               |
| **Infrastructure** | Free-tier-first; Atlas M0 for development and beta; upgrade on measured demand.                                 |

## Document map

| **Sections** | **Coverage**                                                      |
|--------------|-------------------------------------------------------------------|
| **02–03**    | Schema conventions, identity, permissions, tasks and templates    |
| **04–05**    | Financial collections, transaction rules and reconciliation       |
| **06–08**    | Guests, invitations, websites, streaming, media                   |
| **09–10**    | System records, sync and logical relationship diagrams            |
| **11–13**    | Query/index strategy, lifecycle, capacity, testing and references |

Status: approved product decisions plus engineering design choices made under delegated approval. Executable models, migrations, query benchmarks and production deployment are not yet validated. Pricing and product billing remain deferred.

<!-- DATABASE DESIGN / 02 -->

## Identity & tenancy

Six collections • shared database, explicit authorization boundaries

### Schema conventions

id = BSON ObjectId; s = string; i = bounded integer; L = BSON Int64; d = UTC Date; b = boolean; obj = validated object; \[\] = bounded array; ? = optional. Fields are required unless marked ?; = indicates default. Enums are listed in braces. All collections have \_id:id. Tenant-scoped (T) records inherit tenantId:id; group-scoped (G) also inherit groupId:id. Mutable records inherit createdAt:d, updatedAt:d, version:i=1; actor references are server-assigned. Global (P) records have no tenantId. U = unique index; TTL = expiration index; other indexes are nonunique. All amounts are INR paise; validate Int64 range and serialize monetary values as decimal strings at API boundaries to avoid JavaScript precision loss.

| **Collection / scope** | **Fields (type shorthand)**                                                                                                                                                                                                                                                      | **Constraints & indexes**                                                                                                    |
|------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|
| **users (P)**          | authIssuer:s, authSubject:s, email:s, displayName:s, locale:{en, hi}=en, profileMediaId?:id, platformRole:{user, super_admin}=user, status:{active, disabled}                                                                                                                    | U(authIssuer, authSubject); partial U(platformRole) for super_admin. No passwords or OTPs. Profile photo scoped to owner.    |
| **tenants (T\*)**      | ownerUserId:id, brideName:s, groomName:s, weddingDate:d, finalEventAt?:d, timezone:s=Asia/Kolkata, venue:obj, theme:obj, status:{setup, active, archived, deleting}, galleryOpensAt?:d, galleryExpiresAt?:d, retainUntil?:d, approvalPolicy:obj, guestCount:i=0, memberCount:i=0 | Root tenant \_id IS tenantId (no duplicated field). owner immutable. Index(ownerUserId, status); index(status, retainUntil). |
| **groups (T)**         | key:{bride, groom, common}, label:s, status:{active}                                                                                                                                                                                                                             | U(tenantId, key); exactly three seeded atomically; not deletable.                                                            |
| **memberships (T)**    | userId:id, groupGrants:\[{groupId:id, role:s, permissions:s\[\]}\], status:{active, revoked}, joinedAt:d, notificationPrefs?:obj                                                                                                                                                 | U(tenantId, userId); index(userId, status, tenantId). One owner membership, owner cannot be revoked. Fixed roles in code.    |
| **member_invites (T)** | email:s, invitedByMemberId:id, groupGrants:obj\[\], tokenHash:s, state:{pending, accepted, revoked, expired}, expiresAt:d, purgeAt?:d                                                                                                                                            | U(tokenHash); index(tenantId, email, state); TTL(purgeAt). Accept once; recheck inviter authority and cap.                   |
| **entitlements (T)**   | planKey:s, memberLimit:i=50, guestLimit:i=2000, galleryLimitBytes:L=5000000000, documentLimitBytes:L=100000000, state:{trial, active, suspended, expired}, activeUntil?:d                                                                                                        | U(tenantId); entitlement and resource counters enforced atomically. Billing integration deferred.                            |

### Access invariants

Wedding workspace creation stores the venue's street address and city separately in `tenants.venue`. The owner-scoped `creationKey` and normalized request hash support retries. A partial unique index on owner and creation key preserves compatibility with records that predate the key.

Fixed roles: tenant_owner, admin, family_member, task_manager, vendor. A membership can have different grants per group. The owner may see both family finances; common access requires a grant for other members. Admins delegate only within their scope and cannot exceed their own permissions. The platform administrator has MFA and limited support access, not automatic access to tenant private content. Tenant creation seeds groups, owner membership, entitlement, storage counters and three funds in one transaction.

T\* denotes root tenant. A global user profile image must not point to another tenant’s private gallery object. Owner account recovery restores the same identity; no ownership reassignment.

<!-- DATABASE DESIGN / 03 -->

## Wedding planning & templates

Eight collections • work tracking, approvals and reusable setup

| **Collection / scope**          | **Fields (type shorthand)**                                                                                                                                                                                                                                                                                                                            | **Constraints & indexes**                                                                                                                                 |
|---------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **events (G)**                  | name:s, templateKey?:s, description?:s, startAt:d, endAt:d, venue:obj, coordinatorMemberId?:id, dressCode?:s, visibility:{private, published}, status:{planned, ongoing, completed, cancelled}                                                                                                                                                         | Index(tenantId, groupId, startAt); endAt ≥ startAt. Published site still requires explicit allowlist.                                                     |
| **tasks (G)**                   | eventId?:id, parentTaskId?:id, title:s, description?:s, category:s, startAt?:d, dueAt:d, priority:{low, medium, high, urgent}, status:{pending, in_progress, awaiting_approval, completed, rework, cancelled}, checklist:obj\[\], evidenceMediaIds:id\[\], approvalRequired:b, evidenceRequired:b, approvalRound:i, budgetId?:id, createdByMemberId:id | Index(tenantId, groupId, status, dueAt); index(tenantId, parentTaskId). Bound checklist/evidence arrays; prevent cycles; approval required if configured. |
| **task_assignments (T)**        | taskId:id, memberId:id, state:{assigned, accepted, declined, removed}, declineReason?:s, respondedAt?:d                                                                                                                                                                                                                                                | U(tenantId, taskId, memberId); index(tenantId, memberId, state). Group inherited from task.                                                               |
| **task_comments (T)**           | taskId:id, authorMemberId:id, body:s, attachmentIds:id\[\], createdAt:d                                                                                                                                                                                                                                                                                | Index(tenantId, taskId, createdAt, \_id); inherit task access; append-only except moderation.                                                             |
| **task_extension_requests (T)** | taskId:id, requestedByMemberId:id, oldDueAt:d, proposedDueAt:d, reason:s, state:{pending, approved, rejected}, reviewerMemberId?:id, decidedAt?:d                                                                                                                                                                                                      | Index(tenantId, taskId, state); partial U(tenantId, taskId) for pending. CAS task version on approval.                                                    |
| **approvals (G)**               | targetType:{task, expense, advance, reimbursement}, targetId:id, round:i, submittedByMemberId:id, reviewerMemberId?:id, targetVersion:i, state:{pending, approved, rework, rejected}, reason?:s, submittedAt:d, decidedAt?:d                                                                                                                           | U(tenantId, targetType, targetId, round); index(tenantId, groupId, state, submittedAt). Decision + target update atomic.                                  |
| **shopping_items (G)**          | eventId?:id, taskId?:id, title:s, category:s, quantity:i, estimatedUnitPaise:L, actualUnitPaise?:L, purchaserMemberId?:id, dueAt?:d, status:{pending, purchased, cancelled}, expenseId?:id                                                                                                                                                             | Index(tenantId, groupId, status, dueAt); quantity \> 0. Link expense; do not add to expenditure totals twice.                                             |
| **wedding_templates (P)**       | key:s, revision:i, localized:obj, events:obj\[\], tasks:obj\[\], shoppingItems:obj\[\], budgetCategories:obj\[\], vendorCategories:s\[\], state:{draft, published, retired}                                                                                                                                                                            | U(key, revision); index(state, key); bounded arrays; stable local item keys; bilingual; published revisions immutable.                                    |

### Workflow rules

A task may have several assignees; one decline does not cancel it. Subtasks with independent assignees are task documents; simple checklists are embedded. A reopened task retains prior approval rounds and financial records. Template import previews items and copies a specific revision; it uses an idempotent operation and resolves template-relative due dates in the wedding timezone. Existing weddings never follow template edits.

<!-- DATABASE DESIGN / 04 -->

## Financial data model

Seven collections • authoritative journal for recorded money movements

The model consolidates the earlier proposed payments and contributions collections into fund_transactions to avoid competing sources of truth. Requests and expenses carry workflow/business data, while the journal records posted movements. All movement is manual record-keeping; MMM never holds customer money.

| **Collection / scope**    | **Fields (type shorthand)**                                                                                                                                                                                                                                                                                                                        | **Constraints & indexes**                                                                                                                                                                  |
|---------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **budgets (T)**           | scope:{overall, group, event, category}, scopeKey:s, groupId?:id, eventId?:id, category?:s, amountPaise:L, currency:s=INR                                                                                                                                                                                                                          | U(tenantId, scope, scopeKey); scopeKey deterministic and canonical. Allocations are dimensions, not additive totals.                                                                       |
| **funds (G)**             | name:s, balancePaise:L=0, currency:s=INR                                                                                                                                                                                                                                                                                                           | U(tenantId, groupId); exactly three funds. Balance is a transactionally maintained projection of posted fund legs.                                                                         |
| **fund_transactions (T)** | kind:{contribution, transfer, vendor_payment, personal_payment, advance_issue, advance_spend, advance_return, reimbursement, refund, reversal}, amountPaise:L, from:obj, to:obj, expenseId?:id, advanceId?:id, reimbursementId?:id, relatedTxnId?:id, operationId:s, requestHash:s, postedByMemberId:id, paidAt:d, createdAt:d, method?:s, memo?:s | U(tenantId, operationId); index(tenantId, from.fundId, paidAt); index(tenantId, to.fundId, paidAt); index(tenantId, expenseId, paidAt); index(tenantId, advanceId). Immutable once posted. |
| **expenses (G)**          | eventId?:id, taskId?:id, vendorId?:id, title:s, category:s, committedPaise:L, incurredPaise:L=0, currency:s=INR, incurredAt?:d, receiptMediaIds:id\[\], status:{draft, submitted, approved, rejected, void}, approvalRound:i, createdByMemberId:id                                                                                                 | Index(tenantId, groupId, status, incurredAt); index(tenantId, vendorId); index(tenantId, taskId). Approved obligations separate from payments.                                             |
| **vendors (G)**           | name:s, category:s, contact:obj, serviceStatus:{proposed, booked, completed, cancelled}, eventIds:id\[\], memberId?:id, contractMediaIds:id\[\]                                                                                                                                                                                                    | Index(tenantId, groupId, category); index(tenantId, memberId). Commitments recorded as linked expenses.                                                                                    |
| **advance_requests (G)**  | taskId?:id, fundId:id, requesterMemberId:id, requestedPaise:L, approvedPaise?:L, state:{requested, approved, rejected, issued, settling, settled, cancelled}, reason:s, issuedPaise:L=0, settledPaise:L=0, returnedPaise:L=0                                                                                                                       | Index(tenantId, groupId, state); index(tenantId, requesterMemberId, state). Partial payouts allowed within approved amount.                                                                |
| **reimbursements (G)**    | expenseId:id, personalTxnId:id, memberId:id, fundId:id, requestedPaise:L, approvedPaise?:L, paidPaise:L=0, state:{requested, approved, rejected, part_paid, paid, cancelled}, reason?:s                                                                                                                                                            | U(tenantId, personalTxnId); index(tenantId, groupId, state); index(tenantId, memberId, state). Cap by unreimbursed personal payment.                                                       |

### Journal endpoints

from/to are typed objects: {type: fund \| member_advance \| member_personal \| external, fundId?:id, memberId?:id, advanceId?:id, label?:s}. The service validates allowed endpoint pairs per kind. All IDs must belong to the tenant. Scope is derived from affected funds, expenses and members; a cross-group transfer is visible to both authorized finance groups, with other private details redacted.

<!-- DATABASE DESIGN / 05 -->

## Financial consistency

Transaction rules, state transitions and reconciliation

### Money movement rules

| **Journal kind**     | **From → to**                        | **Effect**                                                            |
|----------------------|--------------------------------------|-----------------------------------------------------------------------|
| **contribution**     | Member personal / external → fund    | Fund balance rises; contribution reported once.                       |
| **transfer**         | Fund A → Fund B                      | Both balances updated; combined funds unchanged.                      |
| **vendor_payment**   | Fund → external vendor               | Cash decreases; linked expense paid total increases.                  |
| **personal_payment** | Member personal → external           | Cash unchanged; eligible personal reimbursement increases.            |
| **advance_issue**    | Fund → member advance                | Cash decreases; outstanding advance increases; not expense.           |
| **advance_spend**    | Member advance → external            | Advance reduces; linked expense paid total increases.                 |
| **advance_return**   | Member advance → fund                | Advance reduces; cash rises; not income.                              |
| **reimbursement**    | Fund → member personal               | Cash decreases; reduces reimbursement due; not new expense.           |
| **refund**           | External → original funding endpoint | Reduces original net payment; adjust approved expense separately.     |
| **reversal**         | Original endpoints reversed          | Compensating entry; references original transaction; no direct edits. |

### Worked example: ₹1,00,000 wedding fund

| **Recorded operation**                 | **Fund balance** | **Outstanding advance** | **Net external paid** |
|----------------------------------------|------------------|-------------------------|-----------------------|
| **Contribution ₹1,00,000**             | ₹1,00,000        | ₹0                      | ₹0                    |
| **Advance issue ₹20,000**              | ₹80,000          | ₹20,000                 | ₹0                    |
| **Shopping paid ₹17,000 from advance** | ₹80,000          | ₹3,000                  | ₹17,000               |
| **Advance return ₹3,000**              | ₹83,000          | ₹0                      | ₹17,000               |
| **Personal decorator payment ₹10,000** | ₹83,000          | ₹0                      | ₹27,000               |
| **Reimburse member ₹10,000**           | ₹73,000          | ₹0                      | ₹27,000               |

### Atomic posting and reporting

For each post: check actor permissions and operation hash; validate positive Int64 amount, target state, available fund/advance balance and unpaid obligation; update guarded fund/request/expense projections and insert journal in one MongoDB transaction. Retry transient transaction errors using the same operation ID; reject reused IDs with differing payloads. Store requestHash on the journal entry. No negative fund balances by default. Reversal/refund limits prevent reversing the same amount twice. Financial approvals and task completion remain independent.

Report committed obligations (approved committedPaise), incurred expenses (approved incurredPaise), net external cash paid (journal), outstanding vendor dues (obligation less linked net external payments), unsettled advances and unpaid reimbursements separately. Remaining budget = allocation minus approved incurred spend; available funds = sum of fund balances. Transfers and reimbursements are excluded from external spend. Generate permission-filtered Excel/PDF reports on demand.

<!-- DATABASE DESIGN / 06 -->

## Guests & invitations

Five collections • individualized access and attendance constraints

| **Collection / scope** | **Fields (type shorthand)**                                                                                                                             | **Constraints & indexes**                                                                                                                                            |
|------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **guests (G)**         | displayName:s, householdName?:s, partySize:i, individualNames?:s\[\], phoneNormalized?:s, email?:s, relationship?:s, notes?:s, status:{active, removed} | Index(tenantId, groupId, displayName, \_id); nonunique partial index(tenantId, phoneNormalized). Shared phone numbers allowed. Count active partySize toward 2, 000. |
| **invitations (T)**    | guestId:id, tokenHash:s, templateId?:id, message?:s, state:{active, revoked, expired}, sharedAt?:d, expiresAt:d, purgeAt?:d                             | U(tokenHash); index(tenantId, guestId, state); partial U(tenantId, guestId) for active. TTL(purgeAt) only after dependencies cleaned.                                |
| **invite_events (T)**  | invitationId:id, eventId:id, maxAttendees:i, rsvpDeadline:d, state:{active, revoked}                                                                    | U(tenantId, invitationId, eventId); index(tenantId, eventId, state). Cap ≤ approved partySize; verify event authorization.                                           |
| **rsvps (T)**          | inviteEventId:id, response:{attending, not_attending, maybe}, attendeeCount:i, respondedAt:d                                                            | U(tenantId, inviteEventId). Upsert before deadline; 0 for not_attending; cap by grant. Count attending only for confirmed headcount.                                 |
| **guest_requests (T)** | guestId:id, inviteEventId?:id, kind:{extra_attendees}, extraCount:i, reason?:s, state:{pending, approved, rejected}, reviewerMemberId?:id, decidedAt?:d | Index(tenantId, guestId, state); partial U(tenantId, guestId, inviteEventId) for pending. Approval adjusts guest cap and grant transactionally.                      |

### Invitation and RSVP relationship

Guest household → personalized invitation → event grants → event-wise RSVP. The public/common invitation link is a published wedding-site view, not a reusable private credential. Personalized links are high-entropy, hashed at rest, scoped to the recipient and revocable; no guest account is required. Link possession is bearer access, so do not promise identity verification.

### Capacity and import rules

Maintain tenant guestCount transactionally: sum active guest partySize, not number of guest records and not sum across ceremonies. Imports use staged validation, duplicate warnings and bounded batches; enforce the global cap even during concurrent imports or extra-attendee approvals. Member limit similarly counts active registered memberships. RSVP updates can be made until deadline; expired/revoked invitations deny access immediately. Reports group by event and family scope.

### Example

| **Guest**         | **Party size** | **Haldi max** | **Reception max** |
|-------------------|----------------|---------------|-------------------|
| **Sharma family** | 5              | 2             | 5                 |
| **Verma family**  | 4              | 0             | 4                 |
| **Rahul**         | 1              | 1             | 1                 |
| **Total**         | 10             | 3             | 10                |

QR check-in and accommodation are deferred. Catering headcount derives from RSVP confirmed attendees; it is not a new independent record.

<!-- DATABASE DESIGN / 07 -->

## Wedding experience

Four collections • public rendering separated from private guest access

| **Collection / scope**       | **Fields (type shorthand)**                                                                                                                                       | **Constraints & indexes**                                                                                     |
|------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| **wedding_sites (T)**        | slug:s, title:s, story?:s, theme:obj, publicEventIds:id\[\], coverMediaIds:id\[\], locale:{en, hi}, visibility:{private, published}, publishedAt?:d, contact?:obj | U(tenantId); U(slug); index(visibility, publishedAt). Publish explicit safe projection only; default private. |
| **wedding_wishes (T)**       | displayName:s, message:s, invitationId?:id, moderation:{pending, approved, rejected}, submittedAt:d                                                               | Index(tenantId, moderation, submittedAt, \_id); bounded content; rate limit anonymous submission.             |
| **live_streams (T)**         | eventId:id, provider:s, url:s, scheduledAt:d, state:{scheduled, live, ended}, replayUrl?:s, visibility:{invited, public}                                          | Index(tenantId, eventId, state); HTTPS provider allowlist; public only when event published.                  |
| **invitation_templates (P)** | key:s, revision:i, localized:obj, layout:obj, assetKeys:s\[\], state:{draft, published, retired}                                                                  | U(key, revision); index(state, key); versioned immutable published design; safe template configuration.       |

### Data visibility rules

| **Experience**          | **Permitted data**                                                                                              |
|-------------------------|-----------------------------------------------------------------------------------------------------------------|
| **Public wedding site** | Published couple profile, explicitly public events, approved public images, approved wishes, public live links. |
| **Private invitation**  | Personal message, allowed events, attendance limits, RSVP controls, and event-scoped media/streams if granted.  |
| **Wedding management**  | Full resources only within user’s tenant and group grants.                                                      |
| **Platform admin**      | Operational metadata and quotas; privileged support access narrowly authorized and internally logged.           |

### Publication and external links

Use an explicit serializer rather than exposing MongoDB documents directly. Do not place guest names, contact information, private event IDs or financial data in public output. On publication, revocation or event edits, invalidate public cache. Private invitation responses are no-store. Do not pass invitation secrets to external analytics or streaming providers; exchange link token for a short-lived scoped session where practical.

External streaming is an integration, not a promise of stream confidentiality: unlisted provider URLs may be reshared. The wedding site can control link disclosure only; provider access controls determine actual viewing restrictions. Validate links and avoid server fetching arbitrary user URLs.

Manual WhatsApp sharing is retained; automated messaging, custom domains and a drag-and-drop builder are deferred. Template layouts store validated design tokens, not executable HTML or scripts.

<!-- DATABASE DESIGN / 08 -->

## Media, gallery & quota

Four collections • originals and derivatives remain in private object storage

| **Collection / scope**  | **Fields (type shorthand)**                                                                                                                                                                                                                                                                                                                                                              | **Constraints & indexes**                                                                                                                                                                                                  |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **albums (G)**          | eventId?:id, title:s, audience:{members, invited, public}, state:{active, hidden, expired}, createdByMemberId:id                                                                                                                                                                                                                                                                         | Index(tenantId, groupId, eventId, state); public albums require explicit publish permission.                                                                                                                               |
| **media (T)**           | groupId?:id, albumId?:id, parentType?:s, parentId?:id, purpose:{gallery, receipt, contract, evidence, cover, profile}, objectKey:s, derivativeKeys:s\[\], sizeBytes:L, derivativeBytes:L, contentType:s, uploaderUserId?:id, uploaderInvitationId?:id, moderation:{pending, approved, rejected}, state:{reserved, uploaded, ready, deleting, deleted, failed}, expiresAt?:d, createdAt:d | U(objectKey); index(tenantId, albumId, state, createdAt, \_id); index(state, expiresAt). Private by default; parent access enforced. Tenant media only; profile images may use auth profile or tenant-independent storage. |
| **storage_usage (T)**   | galleryUsedBytes:L=0, galleryReservedBytes:L=0, documentUsedBytes:L=0, documentReservedBytes:L=0                                                                                                                                                                                                                                                                                         | U(tenantId); nonnegative; used + reserved ≤ category quota. Includes thumbnails and other derivatives.                                                                                                                     |
| **upload_sessions (T)** | mediaId:id, purpose:s, reservedBytes:L, objectKey:s, expiresAt:d, state:{reserved, uploaded, verified, failed, cleaned}, cleanupAt?:d, actor:obj                                                                                                                                                                                                                                         | U(tenantId, mediaId); index(state, expiresAt); TTL(cleanupAt) only once object and reservation cleaned.                                                                                                                    |

### Upload protocol

Authorize actor and target album/parent; reserve bytes atomically against quota; create media and session records; issue short-lived signed upload URL for a random tenant-scoped object key. On finalize, verify object size, signature/content and permitted format; quarantine invalid files. Generate bounded thumbnails and charge actual original + derivative size. Commit storage counters and ready/pending moderation state transactionally; use idempotent finalize. If size exceeds reservation, reserve extra or delete safely. Reconcile orphan objects and reservations with worker.

### Expiry policy

| **Asset category**                 | **Lifecycle**                                                                                                                         |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Gallery originals + thumbnails** | 5 GB shared quota. Opens no earlier than 90 days before scheduled final event; expires 30 days after completed final event. No video. |
| **Receipts, contracts, evidence**  | 100 MB separate quota; retained with wedding records, not gallery expiry.                                                             |
| **Public covers**                  | Use document quota if retained beyond gallery; otherwise explicitly inherit gallery expiry.                                           |
| **Downloads**                      | Authorized short-lived signed URLs; bulk ZIP jobs bounded by quota/time; no public bucket listing.                                    |

Expiry reminders at 7 and 2 days; deny new uploads/download links once expired; worker deletes original and derivative objects, verifies absence, then releases usage and purges metadata. For postponements, do not silently extend storage indefinitely: stop new uploads beyond 90-day pre-event window, notify owner and require explicit extension policy. Existing media deletion requires communicated policy.

<!-- DATABASE DESIGN / 09 -->

## System records & offline sync

Five collections • durable work, deduplication and internal security

| **Collection / scope**      | **Fields (type shorthand)**                                                                                                            | **Constraints & indexes**                                                                                                                      |
|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|
| **notifications (T)**       | recipientUserId:id, type:s, resourceType:s, resourceId?:id, safePayload:obj, dedupeKey:s, readAt?:d, expiresAt?:d, createdAt:d         | U(tenantId, recipientUserId, dedupeKey); index(tenantId, recipientUserId, readAt, createdAt); TTL(expiresAt). Recheck access when opening.     |
| **push_subscriptions (P)**  | userId:id, endpoint:s, keys:obj, status:{active, revoked}, lastSeenAt:d                                                                | U(endpoint); index(userId, status). Encrypt subscription keys where practical; remove invalid endpoints.                                       |
| **jobs (P/T\*)**            | name:s, data:obj, nextRunAt:d, lockedAt?:d, lastFinishedAt?:d, failReason?:s, attempts:i, dedupeKey?:s                                 | Agenda-managed fields/indexes; tenantId inside validated job data. Unique business dedupe key where supplied. Retry bounded; failures alerted. |
| **sync_operations (T)**     | actorUserId:id, operationId:s, requestHash:s, resultCode:i, resultRef?:id, expiresAt:d, createdAt:d                                    | U(tenantId, actorUserId, operationId); TTL(expiresAt). Store minimal result; validate permissions on replay.                                   |
| **security_events (P/T\*)** | tenantId?:id, actorUserId?:id, action:s, outcome:{allowed, denied, error}, resourceType?:s, occurredAt:d, expiresAt:d, correlationId:s | Index(tenantId, occurredAt); TTL(expiresAt). Restricted internal collection; no user-facing activity history.                                  |

### Offline mutation envelope

Client stores {operationId: UUID, tenantId, resourceType, resourceId, action, baseVersion, payload, queuedAt}. On reconnect or manual retry, authenticate, verify current membership and group permission, check a server-issued offline session window, validate operation, and atomically update target with version predicate plus sync receipt. Duplicate with same hash returns authorized prior result; different hash is rejected. If version differs, respond 409 with permitted current state. No blind overwrite.

### Supported offline capabilities

| **Module**                         | **Offline policy**                                                                     |
|------------------------------------|----------------------------------------------------------------------------------------|
| **Events / tasks / shopping**      | Cached authorized schedule and tasks; task/checklist/shopping updates queued for sync. |
| **Expenses / guests**              | Local drafts only; posting, invitations and final verification online.                 |
| **Approvals / permissions / auth** | No offline server approval, membership change or new login.                            |
| **Media / streams**                | Limited previously cached previews; upload and streaming online.                       |

Maximum offline edit window: 7 days; sync dedupe records: 30 days. Partition local IndexedDB by user and tenant; clear on logout/account switch, and reconcile revocation on reconnect. Browser storage is not durable and offline revocation cannot instantly remove already cached data; avoid sensitive financial/guest caches by default. Socket.IO emits authorized invalidation events only after commit; reconnect triggers REST refetch.

<!-- DATABASE DESIGN / 10 -->

## Logical relationship diagrams

MongoDB references • cardinalities are enforced by service logic and unique indexes

![Identity, planning and event-specific guest access relationships](assets/DATABASE_DESIGN/media/image1.png)

Figure 1. Identity, wedding planning and event-specific guest access. Task approvals are polymorphic; the task edge shows only one supported target.

![Finance and media relationships](assets/DATABASE_DESIGN/media/image2.png)

Figure 2. Finance and media. \*A transfer references two funds; either endpoint may be non-fund. Optional links are validated when present. All domain children inherit the wedding boundary even when not explicitly connected here.

### Referential integrity

References are not foreign keys. Every write verifies parent existence, same tenant, allowed group visibility and active state. Archive or revoke records with dependents; never cascade-delete financial history. Physical deletion follows the explicit retention workflow.

<!-- DATABASE DESIGN / 11 -->

## Indexes & query patterns

Collection-level indexes appear in the schema catalogue; this page defines implementation rules

### Query design

| **Query / use case**       | **Index and execution policy**                                                                                                                |
|----------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| **List user weddings**     | memberships(userId, status, tenantId); join tenant metadata only for authorized IDs.                                                          |
| **Event/task dashboard**   | events(tenantId, groupId, startAt); tasks(tenantId, groupId, status, dueAt). Filter tenant and allowed groups first.                          |
| **My assigned tasks**      | task_assignments(tenantId, memberId, state) then bounded task lookup by \_id + tenantId.                                                      |
| **Expense reports**        | expenses(tenantId, groupId, status, incurredAt); ledger lookups by expense and fund endpoints. Aggregate approved and posted data separately. |
| **Guest directory & RSVP** | guests(tenantId, groupId, displayName, \_id); invite_events(tenantId, eventId, state), rsvps unique by inviteEventId.                         |
| **Gallery listing**        | media(tenantId, albumId, state, createdAt, \_id); filter moderation + access before returning signed URLs.                                    |
| **Job / retention sweeps** | jobs library lock/schedule index; media(state, expiresAt); tenant(status, retainUntil). Scope jobs to validated tenant.                       |

### Index conventions and examples

U indexes are required constraints; create them via controlled migrations, not automatic production index creation. Nonunique indexes follow actual query patterns and should be checked with explain executionStats. Prefer keyset pagination with stable tie-breakers. Where a filter and cursor sort conflict, use a query-specific index only after measuring impact. Avoid multikey compound indexes across two arrays.

Examples (Mongo shell syntax):

db.memberships.createIndex({tenantId:1,userId:1},{unique:true})

db.tasks.createIndex({tenantId:1,groupId:1,status:1,dueAt:1})

db.invitations.createIndex({tenantId:1,guestId:1},{unique:true,partialFilterExpression:{state:"active"}})

db.sync_operations.createIndex({expiresAt:1},{expireAfterSeconds:0})

### Validation and data-access contract

Use Zod at HTTP boundaries, Mongoose validation for writes and MongoDB collection validators for critical types/enums. Do not accept arbitrary filters, operators or update paths. Repository methods require a validated tenant context; no unscoped findById for tenant records. Apply the same constraints to aggregation lookups, counts, exports, jobs, socket rooms and cache keys. Use lean projected reads and bounded pagination; sanitize user content and redact secrets from logs.

Nested shapes and initial limits: venue={name:s, address:s, mapUrl?:s}; checklist item={id:s, title:s, done:b}; contact={name:s, phone?:s, email?:s}; localized={en:obj, hi:obj}; group grant={groupId:id, role:s, permissions:s\[\]}. Bound titles to 160 characters, descriptions to 4,000, checklist items to 100, evidence references to 20, and assignments to the 50-member cap. These engineering defaults are adjustable via validation migrations. Require a single actor identity for each media upload and validate parent type/id combinations. Theme, layouts and template items use versioned allowlisted schemas.

TTL uses single-field date indexes and removal is asynchronous. Enforce expiration in the application immediately; never rely on TTL as authorization or object-storage deletion.

<!-- DATABASE DESIGN / 12 -->

## Retention, backup & capacity

Free-tier-first operations • measured thresholds, not fixed production promises

### Data lifecycle

| **Data**                            | **Retention / deletion policy**                                                                                 |
|-------------------------------------|-----------------------------------------------------------------------------------------------------------------|
| **Gallery**                         | 30 days after final completed event; revoke access then delete R2 objects before metadata.                      |
| **Wedding operational data**        | 12 months after final event; export opportunity; archive, revoke access, delete dependents in batches.          |
| **Financial evidence**              | Same wedding retention unless preservation obligation applies. Suspend automated purge for approved legal hold. |
| **Invites and drafts**              | Expiry enforced at read; purge after dependency handling. Abandoned upload sessions cleaned first.              |
| **Sync operations / notifications** | 30 days for sync receipts and read notifications; unread notification limit proposed at 90 days.                |
| **Security events / backups**       | 90 days internal logs; 30-day encrypted backup retention target. No customer-visible history.                   |
| **User accounts**                   | Retain until account deletion; handle owned weddings explicitly and remove personal data where feasible.        |

### Sizing assumptions

| **High-utilization estimate**                | **MB per retained wedding** |
|----------------------------------------------|-----------------------------|
| **Guest records, 2,000 × 0.8 KB**            | 1.60                        |
| **Invitation event grants, 8,000 × 0.35 KB** | 2.80                        |
| **RSVP records, 8,000 × 0.30 KB**            | 2.40                        |
| **Photo metadata, 1,000 × 0.6 KB**           | 0.60                        |
| **Other data + index allowance (rough)**     | 1.50                        |
| **Total illustrative baseline**              | 8.90                        |

At 8.9 MB/wedding, 40 retained weddings ≈ 356 MB; 100 ≈ 890 MB; 400 ≈ 3.56 GB. New finance/task records, larger indexes and varying photo counts can increase this. Atlas M0 provides 512 MB data + index capacity \[1\]; plan migration before 75–80% utilization, or earlier on performance limits. At 5 GB per gallery, 400 weddings/year can upload up to 2 TB of originals and derivatives under quota; peak concurrent retained volume determines storage cost.

### Backup and recovery

Use separate environment credentials/databases (separate clusters for production if possible). Schedule encrypted logical dumps where supported, store independently from compute, and verify restoration. Do not assume managed backups are included on M0; verify feature availability \[2\]. Target daily backups, RPO 24 h and RTO 4 h for early beta; validate consistent financial recovery before accepting paying customers. Test object-store backup/deletion recovery policy separately.

<!-- DATABASE DESIGN / 13 -->

## Implementation & verification

Release gates • final design baseline does not imply production readiness

### Migration and delivery sequence

| **Phase**                     | **Database deliverable**                                                                                |
|-------------------------------|---------------------------------------------------------------------------------------------------------|
| **1. Identity foundation**    | User identities, tenants, groups, memberships, invites, entitlements; transactionally seeded workspace. |
| **2. Planning**               | Events, tasks, assignments, approvals, extensions, shopping, templates.                                 |
| **3. Finance**                | Budgets, funds, expenses, vendors, journal, advances and reimbursements; reconciliation tests.          |
| **4. Guests and experience**  | Guest import, invitation grants, RSVPs, guest requests, websites, templates and live links.             |
| **5. Media & infrastructure** | Albums, private storage, quota, jobs, notifications, sync receipts and security records.                |

### Acceptance criteria before production

• Cross-tenant IDs, group-private reads, aggregation joins, exports, socket events and signed media access fail closed; role escalation and duplicate owner creation are blocked.

• Concurrent guest imports, member acceptance, fund transfers, reimbursement requests and upload reservations cannot exceed limits or double-post.

• Task approval, extension and reopening obey state transitions; template re-import cannot duplicate records.

• Offline duplicate retries produce one mutation; stale versions return conflict; revoked users cannot synchronize.

• Guest links expire and revoke immediately; public site never exposes private event or attendee data; RSVP count stays within grant.

• Financial reconciliation equals journal movements; reversals preserve original entries; reports exclude duplicate reimbursements and transfers.

• Load test seeded 2,000-person wedding, 50 members, season peaks; inspect indexes and actual storage. Restore backup and test R2 expiry and orphan reconciliation.

### Design choices and open operational work

39 proposed collections replace the 32-collection review model. Fixed roles are code-defined; journal unifies contributions/payments rather than duplicating collections. Additional guest requests and invitation templates are modeled explicitly. Engineering defaults include no negative fund balances, one active invitation per guest, partial advance payouts, private media, and bounded data arrays. Confirm legal retention and postponement policy before launch. Update PRD v1.1 and SDAD v1.0 to match this baseline.

### Technical references

\[1\] MongoDB Atlas cluster sizing: https://www.mongodb.com/docs/atlas/manage-clusters/

\[2\] Atlas Free cluster limits: https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/

\[3\] Atomicity and transactions: https://www.mongodb.com/docs/manual/core/write-operations-atomicity/

\[4\] TTL indexes: https://www.mongodb.com/docs/manual/core/index-ttl/

References checked 11 December 2026. Provider quotas and features may change; no live performance benchmark or executable migration is claimed.
