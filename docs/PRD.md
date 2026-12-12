<!-- PRODUCT REQUIREMENT DOCUMENT / VERSION 1.0 -->

# Make My Marriage — Product Requirements Document

Plan Together. Celebrate Together.

Final consolidated product baseline • 11 December 2026

## 1. Product vision

Make My Marriage (MMM) is a collaborative wedding management platform built specifically for Indian weddings. It centralizes planning, event coordination, task ownership, expenses, invitations, guest attendance and memories in one mobile-friendly workspace, while accommodating diverse regional and cultural traditions.

## 2. Problem & objectives

Wedding coordination is often fragmented across WhatsApp groups, notebooks, spreadsheets, calls and individual conversations. This leads to missed deadlines, unclear responsibilities, untracked payments, incorrect guest lists and scattered photographs. MMM gives each authorized participant a single place to plan, verify and coordinate the wedding.

| **Product objectives**       | **Intended outcome**                                                          |
|------------------------------|-------------------------------------------------------------------------------|
| Centralized coordination     | Clear ownership, deadlines, event schedules and task approval.                |
| Financial transparency       | Track budgets, spending, dues and reimbursements without double counting.     |
| Simpler guest experience     | Personalized invitations, RSVP, website, live streams and shared photographs. |
| Accessibility and resilience | Easy mobile use, English and Hindi, selected offline operations.              |

## 3. Product baseline

| **Parameter**       | **Requirement**                                                                                 |
|---------------------|-------------------------------------------------------------------------------------------------|
| Market / users      | Indian weddings; couples, families, managers, vendors and guests.                               |
| Platform            | Responsive web application and installable PWA.                                                 |
| Scale               | 400 weddings/year; up to 50 management members and 2,000 guest records per wedding.             |
| Tenancy             | One wedding = one tenant; individual accounts may manage multiple weddings.                     |
| Commercial approach | Actual product; one-time payment per wedding is preferred but pricing is deferred.              |
| Cost constraint     | Free-tier-first; initial infrastructure target INR 500–1,000/month, not a production guarantee. |

<!-- PRODUCT REQUIREMENTS / ACCESS & WORKSPACE -->

## 4. Users, access & wedding setup

| **Role**                     | **Scope and responsibilities**                                                                                            |
|------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| Platform Super Admin         | One platform-level administrator; manage tenants and product operations. No automatic access to private customer content. |
| Tenant Owner                 | Customer who owns the wedding workspace; manages membership and settings within authorized access.                        |
| Admin                        | Manages authorized events, tasks, invitations, members and approvals; may be scoped to a family group.                    |
| Family Member / Task Manager | View permitted information; perform assigned tasks, shopping or expense duties.                                           |
| Vendor                       | Restricted access to assigned services, milestones and permitted payment information.                                     |
| Guest                        | External invitation-based access to authorized events, RSVP, media and streams; no mandatory account for basic access.    |

### FR-01 \| Authentication & authorization

Individual accounts with email/password, Google sign-in and email OTP; account recovery, logout, secure sessions, member invitation and access revocation. One user can join or own multiple wedding workspaces. Role and group permissions must be configurable; bride-side and groom-side records are private by default. Common records are shared only with authorized members.

**Acceptance:** A member of Wedding A cannot read or modify Wedding B; a groom-side member cannot obtain private bride-side data without permission, even through a direct API request.

### FR-02 \| Wedding setup

Create a wedding workspace with couple names and photos, wedding date, venue and location, theme, cover photo, estimated budget and countdown. Classify members and records as bride-side, groom-side or common. Allow authorized administrators to update setup and invite members.

**Acceptance:** A customer can create a workspace and invite individual members into the correct group with appropriate permissions.

### FR-03 \| Wedding dashboard

Display countdown, planning progress, upcoming events, pending/overdue/completed tasks, approvals, budget, expenditure, remaining budget, vendor dues, guest and RSVP counts, reminders and quick actions. Update relevant information in real time while connected.

**Acceptance:** A dashboard reflects permitted changes without exposing other groups’ private totals.

### FR-04 \| Event management

Offer Indian wedding templates (e.g., Roka, Tilak, Haldi, Mehendi, Sangeet, Baraat, Jaimala, wedding ceremony, Vidai and Reception) and custom events. Each event supports name, description, dates/times, venue/map link, coordinator, budget, tasks, guests, dress code, vendors, photos, stream link and status.

**Acceptance:** A family can add its own ritual, assign a coordinator and keep the event private or shared.

<!-- PRODUCT REQUIREMENTS / PLANNING & FINANCE -->

## 5. Planning and financial management

### FR-05 \| Wedding planner & task management

Create and assign tasks to individuals or teams. Include title, description, category, related event, assignees, start date, deadline, priority, checklist, attachments, completion evidence and comments. Statuses: Pending, In Progress, Awaiting Approval, Completed, Rework Required and Cancelled. Calculate overdue status from deadline and completion.

**Acceptance:** A task assignee receives a deadline and reminder, updates progress, and submits evidence for review.

### FR-06 \| Approval management

Authorized administrators review submitted tasks, approve them or request rework with a reason. Expense approvals are supported when enabled by the owner; exact approval policy is pending.

**Acceptance:** Submitting a task does not mark it completed until an authorized reviewer approves it. Rework returns it to the assignee.

### FR-07 \| Budget management

Support total wedding budget, bride-side, groom-side and common budgets, as well as event-wise and category-wise allocations. Categories include venue, catering, decoration, photography, clothes, jewellery, makeup, entertainment, gifts and miscellaneous. Show estimated vs actual expenses, remaining amount and overspending indicators.

**Acceptance:** Each expenditure is counted once in the overall total, even when classified by both group and event.

### FR-08 \| Expense tracking

Record amount, title, category, event, family side, payer, payee, payment method/date, bill or receipt, description, approval and reimbursement status. Authorized users can track actual spending, unpaid obligations, payments and settlements. Expense drafts may be created offline.

**Acceptance:** If a brother pays INR 20,000 to a decorator and is reimbursed INR 20,000 later, total wedding spending remains INR 20,000, not INR 40,000.

### FR-09 \| Shopping management

Maintain bride, groom and family shopping lists for clothing, jewellery, gifts, accessories, ritual items and household items. Track quantity, estimated and actual price, purchaser, deadline and purchase status; link purchases to existing expense records where applicable.

**Acceptance:** A completed purchase can reference its expense without creating duplicate expenditure.

### Financial and task controls

Amounts must be represented precisely in INR; concurrent or repeated submissions must not create duplicate records. Only permitted users can see financial information or approve submissions. Attachments must follow the same group permissions as their parent records.

<!-- PRODUCT REQUIREMENTS / GUEST EXPERIENCE -->

## 6. Guests, invitations & wedding website

### FR-10 \| Guest management

Maintain a searchable guest directory with name, phone, household/group name, number invited, relationship, family side, invited events, invitation status, RSVP, expected attendees and notes. Support individual and family invitations, bulk import, filters, duplicate detection and event-wise counts. Capacity target: 2,000 guest records per wedding.

**Acceptance:** A guest invited to Reception only cannot access private Haldi or Baraat details through their invitation.

### FR-11 \| Digital wedding invitations

Provide visually attractive templates with couple photographs, personalized messages, permitted event details, venue/map links, countdown, optional music and animations, a shareable personalized URL, QR code, downloadable card and RSVP action. Initial distribution uses manual WhatsApp sharing; automated WhatsApp messaging is not required.

**Acceptance:** An administrator can share a personalized invitation without disclosing private event details to uninvited guests.

### FR-12 \| RSVP management

Guests respond without mandatory registration using secure invitation links. Support Attending, Not Attending and Maybe; allow event-wise responses and number of accompanying members within the invitation allowance. Administrators see permitted event-wise attendance summaries.

**Acceptance:** A family invited for four people cannot confirm more than its authorized allowance without an administrator’s change.

### FR-13 \| Personalized wedding website

Each wedding receives a customizable, shareable website URL (e.g., /wedding/rahul-weds-priya). Include couple introduction, photos, countdown, story, visible event schedule, venue, RSVP entry, gallery, live streams, contact information and wedding wishes. Support theme, content and visibility customization.

**Acceptance:** Public pages display only explicitly public information; personalized guest access reveals only authorized events and media.

### Example: event-specific invitation

| **Guest** | **Haldi**   | **Baraat**  | **Reception** |
|-----------|-------------|-------------|---------------|
| Rahul     | Invited     | Invited     | Invited       |
| Amit      | Not invited | Invited     | Invited       |
| Priya     | Invited     | Not invited | Invited       |
| Neha      | Not invited | Not invited | Invited       |

The same restrictions apply to invitation links, guest-facing APIs, public pages and any cached guest content.

<!-- PRODUCT REQUIREMENTS / CELEBRATION & OPERATIONS -->

## 7. Media, vendors & reminders

### FR-14 \| Live wedding streaming

Support event-specific external live-stream links from multiple providers, scheduled start time, upcoming/live/ended display states where reliable, notifications and replay access when available. No independent streaming infrastructure in the initial product.

**Acceptance:** A remote guest can open an authorized stream from the wedding website. Actual stream privacy and reliability depend on the external provider.

### FR-15 \| Wedding photo gallery

Centralize event-wise albums and photo contributions by authorized members, photographers and guests. Provide multi-photo uploads, previews, individual downloads, authorized bulk downloads, QR-based access, moderation and removal. Preserve original quality within the storage quota; thumbnails may be optimized. Each wedding has a 5 GB quota and photos expire 30 days after its final wedding event.

**Acceptance:** Authorized guests can contribute and download photos. The system enforces the quota and revokes access at expiry; deletion is processed with failure recovery.

### FR-16 \| Vendor management

Maintain service providers (caterers, decorators, photographers, makeup artists, DJs, etc.) with service category, contact details, events, service description, agreed amount, advance, outstanding payment, deadlines, booking status, quotations and contracts. Vendor access is restricted to assigned work and permitted payment records.

**Acceptance:** An admin can see outstanding vendor dues; a vendor cannot see other vendors’ or family financial records.

### FR-17 \| Notifications & reminders

Notify users about task assignments, deadlines, overdue tasks, approval requests and outcomes, event schedules, vendor payment deadlines, RSVP reminders, available streams and gallery updates or expiry. Support in-app notifications, email and PWA push where supported. Prefer low-cost channels; WhatsApp sharing is manual initially.

**Acceptance:** A member receives permitted reminders and an administrator receives an approval notification; duplicate reminders are minimized.

### Photo lifecycle

| **Stage**                 | **Required behavior**                                                                                          |
|---------------------------|----------------------------------------------------------------------------------------------------------------|
| Before and during wedding | Accept authorized uploads within the 5 GB quota.                                                               |
| Final wedding event       | Start the 30-day gallery retention period.                                                                     |
| Before expiry             | Warn owners and authorized users to download their photos; exact cadence is proposed, not fixed.               |
| At expiry                 | Revoke gallery access; delete stored objects and associated media metadata through a reliable cleanup process. |

<!-- PRODUCT REQUIREMENTS / PWA & QUALITY -->

## 8. Offline and non-functional requirements

### FR-18 \| Progressive web application

Responsive and mobile-first, installable on supported devices, with a home-screen shortcut, cached application resources, clear offline indicators, reconnection synchronization and supported-device push notifications. English and Hindi at launch.

### FR-19 \| Offline support

Permit selected previously synchronized reads and local edits. Queue operations, show pending/synced/failed states, revalidate permissions on reconnect and resolve conflicting versions without silent data loss. Offline data must be isolated by user and tenant and cleared on logout or account switching. Browser storage limitations and delayed offline revocation must be communicated.

| **Module**                   | **Offline read**     | **Offline write**                   |
|------------------------------|----------------------|-------------------------------------|
| Events / schedule            | Yes, cached          | No                                  |
| Tasks / shopping             | Yes                  | Selected edits                      |
| Expenses / guest list        | Restricted           | Drafts only (guest drafts proposed) |
| Approvals                    | Cached status        | No                                  |
| Permissions / authentication | No                   | No                                  |
| Gallery / live stream        | Cached previews only | No                                  |

## 9. Non-functional requirements

| **Quality area**        | **Requirement**                                                                                                                                                                                       |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Security                | Server-side authorization, tenant and group isolation, encrypted transport, secure sessions, input validation, rate limiting, protected invitations and media; internal operational/security logging. |
| Privacy                 | Restrict guest and financial information; explicit public visibility; data export and deletion; configurable access and defined retention; consent and secure photo sharing.                          |
| Performance             | Fast mobile pages, optimized thumbnails, pagination, efficient queries, lazy loading and low data usage; measure under wedding-season traffic.                                                        |
| Reliability             | Backups and tested restores, clear error handling, retry-safe synchronization, duplicate protection and recovery from failed jobs.                                                                    |
| Usability & scalability | Accessible controls, simple navigation, English/Hindi, isolated workspaces and support for the agreed member/guest limits.                                                                            |

Specific latency, availability, concurrency and recovery targets will be validated in the system design and load-testing process, not guaranteed by this PRD.

<!-- PRODUCT REQUIREMENTS / RELEASE & GOVERNANCE -->

## 10. Release scope and open decisions

### Development phases

| **Phase**                       | **Scope**                                                                                                                       |
|---------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| 1\. Core management             | Authentication, tenant setup, members, permissions, dashboard, events, tasks, approvals, budgets, expenses and shopping.        |
| 2\. Guest and vendor operations | Guest directory, event-specific invitations, RSVP, vendors, payments and reminders.                                             |
| 3\. Wedding experience          | Personalized wedding website, photo gallery, QR sharing and external live streams.                                              |
| 4\. Production readiness        | Complete selected offline workflows, testing, accessibility, security, performance, backups, deployment and product validation. |

PWA foundations, tenant isolation, group permissions, localization, synchronization design and real-time event requirements must be considered from Phase 1.

## 11. Success metrics

Track weddings created, setup completion, active collaborators, on-time task completion, RSVP completion, invitations shared, gallery contributions, user satisfaction and paid conversion after monetization. Establish numeric success thresholds after initial customer validation.

## 12. Out of scope

Transportation management; user-facing activity history; matrimonial matchmaking; native Android/iOS apps; independent video-streaming infrastructure; facial recognition; AI wedding assistant. Internal security logs remain required. Guest accommodation and Shagun/gift tracking are optional ideas, not committed launch scope.

## 13. Decisions remaining before launch

| **Decision**            | **Status**                                                                                                                                       |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Monetization            | One-time per-wedding payment preferred; exact price, entitlements and access duration deferred.                                                  |
| Ownership & permissions | Single owner/co-admin model and owner access to private family data await architecture approval.                                                 |
| Storage & retention     | 5 GB and 30-day post-final-event retention confirmed; pre-wedding duration, deletion cadence and non-photo retention pending.                    |
| Operational details     | Expense approval rules, template customization, guest photo moderation, offline conflict policies and per-guest/family counting details pending. |
| Architecture & hosting  | MERN, Next.js, TypeScript, Express and Atlas are preferences; provider choices, deployment and technical design remain in separate SDAD review.  |

Document status: Final consolidated PRD baseline; open decisions are explicitly identified and are not represented as approved requirements.
