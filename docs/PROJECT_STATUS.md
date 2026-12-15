# Make My Marriage project status

Last updated 15 December 2026.

Use this file as the project handoff. Update the current status after each meaningful change and add a dated entry when a milestone changes. Record what shipped, what was verified, and any open decisions or blockers.

## Current state

The public wedding-planner homepage at `/` follows the Stitch landing-page designs and displays fictional wedding data. The sample tasks, budget, and RSVP totals are kept in a [local fixture](<../apps/web/src/app/(marketing)/sample-wedding.ts>) for future replacement with API data. The homepage includes planning features, regional wedding templates, and an FAQ.

**Supabase email and password authentication** is implemented on the English and Hindi account screens. With a development project configured, users can sign up at `/create-account`, confirm their email through `/auth/confirm`, sign in at `/login`, and sign out from the session-protected `/account` page. The sample flow at `/auth-demo` is available without credentials. See [local auth setup](../README.md#live-account-testing) for the environment and redirect settings.

The account screens now include **Forgot password** and **Resend confirmation email** in English and Hindi. Recovery uses a separate short-lived session for choosing a new password. Hosted email testing requires the recovery callback URLs documented in [local auth setup](../README.md#live-account-testing).

The token-hash email templates preserve the language requested for signup, confirmation resend, and password reset. The hosted project needs the updated templates and fresh emails before this change can be verified there.

The signed-in account page links to **Create your wedding** at `/onboarding/create-wedding`. Users can load sample details, edit the seven fields, and review before saving. Venue address and City are stored separately. **Create wedding** opens the private workspace, and **Saved weddings** on the account page lets the owner reopen it.

Owners can open the Stitch-based **Invite a family member** modal and choose Member, Manager, or Admin within the Bride, Groom, or Common group. Resend delivery and copyable links are available. The centered confirmation shows the actual recipient, group, and role after Resend accepts the email. A pending invitation requires explicit resending, and existing members are flagged before a send. The invited user signs in with the matching confirmed email and explicitly accepts. On acceptance, the selected role is stored in that group and the wedding appears under **Saved weddings**. See [invite email setup](../README.md#enable-family-invitation-email).

Wedding owners can open **Family Members** from their workspace. The Stitch-based desktop and mobile screen uses live membership data and includes group totals, name and email search, group filtering, and a pending invitations tab in English and Hindi. Owners can invite, resend or cancel an invitation, change a family member's role and group, and remove access. A fresh invitation can restore a removed member with the new group and role.

**Wedding Events** adds a dated schedule with group filters and a bilingual, responsive Stitch-based editor. Owners can create and edit private events from a ceremony template or enter a custom name. The editor uses the wedding time zone. Family members see events only in their active groups.

The web, API, and worker scaffold is in place. The API exposes liveness and database readiness probes. The worker starts idle. The homepage, web account flow, wedding preview, and Express identity check run without MongoDB. The web session check forwards the Supabase access token to Express on the server. Express checks the issuer, audience, and expiry and delegates signature verification to the configured Supabase Auth project.

Successful sign-in and signup confirmation now attempt to create or resolve the matching MongoDB account profile. Profiles are keyed by verified Supabase issuer and subject. The browser can read its own profile at `/auth/profile`. See [development MongoDB setup](../README.md#connect-a-development-mongodb-database).

## Delivery sequence

| Slice | Status | Outcome |
| --- | --- | --- |
| Engineering scaffold | Complete | Local web, API probes, and idle worker. |
| Public homepage | Complete | Responsive landing page with a fictional wedding preview. |
| Sign-in and account creation preview | Complete | Review the Stitch account screens and demo flow in English or Hindi. |
| Supabase email signup and login | Complete | The tester completed hosted signup and email confirmation, and manually verified local login, sign-out, and form validation. |
| Account recovery | Implemented | Password reset and confirmation email resend are available locally. Hosted email delivery and links await manual testing. |
| Wedding onboarding preview | Implemented | A signed-in user can fill, validate, preview, and edit the wedding details in English or Hindi. |
| API identity | Implemented | Express verifies Supabase access tokens at `GET /api/v1/auth/session`. An already signed-in user can check the connection at `/auth/session` on the web app. |
| Account profile bootstrap | Implemented | Verified identities map to one MongoDB user through `POST /api/v1/auth/bootstrap`. `GET /api/v1/me` reads that profile. Live Atlas connectivity is verified. |
| Wedding persistence and workspace selection | Implemented | An active owner can create and reopen a wedding. Creation seeds the required records in one transaction and duplicate requests with the same key reuse the workspace. |
| Family access | Implemented | Owners send or share a seven-day link with a verified email recipient and assign one family group. Hosted inbox testing remains open. |
| Family Members | Implemented | Owners can view and filter members and pending invitations, manage grants, and revoke access. Scoped delegation to admins remains a later permissions slice. |
| Wedding Events | Implemented | A saved private schedule with ceremony presets, custom events, a group filter, and owner-only editing. |
| Planning dashboard | Planned | Show the wedding countdown, upcoming events, and planning progress. Tasks, approvals, and shopping follow. |
| Guests, invitations, and RSVP | Planned | Guests can open a personalized link and respond for their invited events. |
| Budget, expenses, and vendors | Planned | Families can track spending, vendor dues, and reimbursements. |
| Guest-facing wedding website | Planned | Couples can share a wedding site. Galleries and external streams follow. |
| Reminders and offline workflows | Planned | Add notifications and selected offline capabilities in separate slices. |

## Verification and open items

- Wedding Events API checks passed against isolated MongoDB and mock Supabase. Verified tenant and group isolation, owner-only writes, duplicate create retries, and stale edit rejection. Time zone tests cover a local date crossing midnight UTC and ambiguous or skipped times during clock changes.
- The Wedding Events browser walkthrough passed at desktop and mobile widths. Verified the read-only member empty state, ceremony prefill, missing-date feedback, custom events, edits, persistence after reload, chronological grouping, filters, Hindi, and group-scoped visibility.
- The web and API builds and type checks passed, along with lint on changed code, 48 API tests, 54 web tests across runs, five database tests, and all seven browser regression checks on the production web build. The two homepage unit tests passed on an isolated retry after a Vitest worker startup timeout.
- The local web app returned 200 for login and the Events route returned 401 for a signed-out request. The direct Atlas check resolved the cluster DNS records and received a TLS alert during connection. API readiness returned 503, so live workspace verification remains open.

- The Family Members screen passed isolated Chromium checks at 1440 px and 390 px using Express, MongoDB, and mock Supabase. Verified roster search, role and group changes, replacement and revocation of invitation links, member removal, rejoining with the same membership, owner protection, and cross-wedding rejection. All 54 web, 48 API, and 3 database tests passed, along with the web and API builds and lint on the changed code. The browser test used the copyable-link fallback. An inbox test for Resend remains open.

- The local web login returned 200, the restarted API reported Atlas ready, and the roster endpoint rejected a signed-out request with 401.
- The checked-in browser suite passed all seven checks against the production web build. The development-server run passed six checks and timed out during account preview navigation at 390 px.

- An emailed invitation previews the wedding and assigned access before the recipient accepts. A private continuation request routes known app accounts to login and prefills signup for new recipients. The web server resumes acceptance after sign-in or confirmation in the same browser. Chromium verified both paths against Express, isolated MongoDB, and mock Supabase, including wrong-email rejection, role and group assignment, replay without duplicate membership, and expired or revoked link handling. The 54 web tests, 48 API tests, and both production builds passed. A hosted signup from a real invitation remains open.

- The owner reported that a family invitation email did not arrive while Resend was unconfigured. The three settings have since been moved into the ignored API environment file. The API restarted successfully and readiness passed. A live inbox test remains open. The invitation link can still be copied from the modal.

- Rechecked the updated Stitch invitation, compact confirmation, and mobile Family Members exports. Isolated Chromium and MongoDB verified the form at 1440 px and 390 px, invalid-email feedback, role and group persistence, confirmation, duplicate protection, explicit resend with selections preserved, acceptance, and existing-member rejection. An Admin invitation granted access to the selected group and did not expose the owner’s invitation controls. The production build and all 47 API and 52 web tests passed. Local Atlas readiness returned HTTP 200. Live Resend delivery remains open.

- Reviewed the [Stitch invitation modal](https://stitch.google.com/projects/14803592899349578607/screens/node_6428059857120047881), its embedded confirmation in the Family Members design, and the Invited Member Login export. The app uses the modal layout and existing account sign-in flow. The production builds, 47 API tests, and 50 web tests passed. Chromium at 390 px verified the email request, queued confirmation, copyable link when acceptance was unconfirmed, dialog dismissal, and recipient acceptance with mock services. The local API confirmed Atlas readiness. The local Resend settings are blank and live inbox delivery remains open.

- Uncommitted-flow review passed 40 API, 49 web, and 3 database tests. An isolated Chrome walkthrough opened the Hindi reset page and confirmed that a recovery session could not access the account page. One reset submission was rejected by Next.js after Chrome sent a null Origin. The recovery browser fixture also needs an explicit isolated API URL now that sign-in calls profile bootstrap.
- The wedding browser review passed login, required-field validation, and sample preview. When the mock API committed a wedding but returned an error, reloading and retrying the same details generated a different idempotency key and created a second workspace in the mock store. The fixture response lacked the new access field, so this run did not verify workspace reopening. Family invitation changes appeared during the review and were inspected without a browser rerun.

- Family invitation integration passed against isolated MongoDB with mock Supabase accounts. The test verified owner-only creation, replacement of the pending token, confirmed-email matching, token hashing, five simultaneous acceptances creating one membership, selected group access, the member cap, and denial after membership revocation. Chromium verified that the second account could accept a Bride invitation and reopen the wedding from Saved weddings while invitation controls stayed owner-only. Production builds, type checking, lint, and the API, web, and database tests passed. The restarted local API reported Atlas ready. Accepting a shared link with a hosted account remains a manual check.

- The local app recorded a successful hosted wedding save (HTTP 201) and subsequent workspace reads (HTTP 200). The hosted sign-out and reopen check remains open.

- Workspace persistence passed the production web and API builds, 40 API tests, 49 web tests, 3 database tests, and 7 existing browser regression checks. A real isolated MongoDB 7 replica set and mock Supabase provider verified five concurrent saves producing one workspace, a 409 on reuse with changed details, owner-only list and read, seed counts, and full rollback on a failed seed. At 390 px, Chromium saved from onboarding, found the wedding in the account list, confirmed the signed-out redirect, and reopened the same workspace after signing in again. The updated local API returned HTTP 200 from Atlas readiness. A manual save with the hosted account remains open.

- Restarted the local API with the development Atlas URI in `apps/api/.env`. `GET /api/v1/ready` returned HTTP 200 with `{"data":{"status":"ready"}}`, confirming a successful database ping. The hosted profile ID comparison across sign-out and sign-in remains open.

- Profile bootstrap passed 40 API tests, 48 web tests, and 3 database connection tests. An isolated MongoDB 7 instance and mock Supabase provider verified that eight concurrent bootstrap requests create one profile, different Supabase subjects with the same email stay separate, the profile survives an API restart, provider email changes update the existing profile, and disabled accounts are rejected. The Atlas connection and hosted account flow remain open.

- API identity passed 40 API tests, 46 web tests, the API build, type checking, and lint for the changed code. With an isolated mock Supabase provider, Express returned HTTP 200 for a verified session and HTTP 401 for missing, expired, and invalid-signature tokens while database readiness returned HTTP 503. Chromium verified that the web route rejects a signed-out browser and forwards the session to Express after login. The native API development environment uses the existing web Supabase project settings and leaves MongoDB blank. A hosted account check remains open.

- The homepage milestone passed a Node.js 24 production build, type checking, lint, seven web unit tests, and browser checks at 390, 768, 1280, and 1440 px.
- The account preview passed a Node.js 24 production build, type checking, lint, seven web unit tests, and all seven browser checks. The account flow was verified at 390, 768, and 1440 px, including language switching and zero write requests.
- Live auth passed a Node.js 24 production build, type checking, lint, and seven web unit tests. An isolated Chromium test with a mock Supabase provider covered signup, PKCE confirmation, sign-in, invalid credentials, session persistence, sign-out, and rejection of an external callback destination. The URL and publishable key in `apps/web/.env.local` passed a live Supabase Auth settings check (HTTP 200).
- All seven browser checks passed against the production build. The parallel development-server run hit timeouts and recorded one unexpected POST during a demo test. The demo made zero write requests in the production-browser run.
- The tester reported receiving the hosted confirmation email, confirming the address, and logging in again. Local server output showed a live signup submission and an authenticated HTTP 200 response from `/account` before the restart. After restart, both live forms returned HTTP 200, and the signed-out in-app browser redirected from `/account` to `/login`. Email delivery and the separate login were verified by the tester.
- The tester confirmed that live sign-out returned their browser to `/login`. Local server logs showed the sign-out action ran, and a separate signed-out request to `/account` returned HTTP 307 to `/login`.
- The tester reported that login, logout, and form validation all passed in a manual localhost session.
- The authentication review passed web lint, web type checking, and seven web unit tests on the available Node.js 26 runtime. Playwright discovered seven tests, but the Chromium install was blocked by DNS resolution for its download host. Hosted accounts were not exercised during this review.
- The checked-in auth regression suite uses a mocked Supabase boundary to exercise form validation, signup, confirmation and replay, password login, refresh-cookie forwarding, protected account access, and three consecutive login/logout cycles. All 31 web tests passed, including 24 auth cases.
- Account recovery passed web lint, type checking, all 37 web tests, and all seven browser regression checks on localhost. An isolated Chromium test with a mock Supabase provider verified confirmation resend, PKCE reset, isolation from the regular account session, password mismatch validation, and sign-in with the replacement password. Hosted email delivery remains unverified.
- The tester reported that email links opened but the next step failed. Server output showed a reset returning to the recovery error page. The app now explains missing browser verifiers and supports Supabase token-hash emails through an explicit confirmation button. The hosted project needs the updated [email templates](../README.md#email-links-that-work-across-browsers) and fresh emails for that path to take effect.
- Recovery review passed 40 web tests and type checking. A 390 px Chrome walkthrough against an isolated local provider verified invalid email handling, reset and resend submissions, the Hindi redirect for a signed-out reset visit, and an expired recovery link. Opening or reloading the link did not consume it. The verification request occurred only after pressing the button. Hosted delivery and a successful token-hash password change remain open.
- The dedicated token-hash Playwright test passed in Chrome with an isolated provider. It opened a Hindi reset email link in a fresh browser context, changed the password, verified that recovery did not grant account access, and confirmed the old password failed and the new one signed in. All 44 web tests, TypeScript checks, and lint passed. Hosted email templates still require deployment and a fresh-email retest.
- The email-link fix passed type checking and all 40 web tests, including confirmation without consuming tokens on page load, rejection of invalid or reused hashes, and the recovery session check. Local HTTP checks verified both confirmation buttons and the missing-browser message. The live server remains on port 3000.
- The tester reported that the hosted email template body is read-only. Supabase locks templates on newer Free projects that use its built-in sender. Testing the custom email links on this project requires custom SMTP. The default links can still be tested in the requesting browser with the configured redirect URLs. [Supabase Free-tier template policy](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)
- The checked-in browser suite covers preview navigation and form rendering. Browser verification of the full auth lifecycle and refresh against an isolated provider remains open.
- Local scaffold smoke checks confirmed HTTP 200 for the homepage and API liveness, HTTP 503 for readiness with MongoDB unconfigured, and idle worker startup. A successful live MongoDB connection and the container runtime remained unverified in the scaffold audit.
- Before exposing private workspace routes, agree on the identity and tenancy contracts and permission matrix. Use the approved database invariants and API conventions.
- Reviewed the desktop and 390 px mobile onboarding exports in [Stitch](https://stitch.google.com/projects/14803592899349578607). Both include the planned wedding fields. The desktop title says 1440 px while the export metadata reports 1280 px. Before implementation, align mobile validation, pending and retry states, time zone choices, and confirmation content with the desktop flow. Screenshots were unavailable, so this was a review of the exported HTML.
- The wedding onboarding preview passed the Node.js 24 production build, type checking, web lint, and all 44 web tests. Chromium with a local mock Supabase provider verified the sign-in gate, account entry, inline validation and focus, clearing corrected field errors, repeat previews after editing, Hindi navigation, and responsive layout at 390, 768, 1280, and 1440 px. All seven existing browser regression checks passed against the production build on port 3000. A signed-out onboarding visit redirected to login, which returned HTTP 200. Manual testing with a hosted Supabase account remains open.

## Milestones

- 15 December 2026 — Deployed dev commit `a65ece5` to make-my-marriage-tdm2-peach.vercel.app with Next.js and Express in one Vercel project. Both original services built locally on Node 24. The deployed API uses a dedicated entry point and esbuild bundle to include workspace dependencies. Production checks returned 200 for /, /login and /api/v1/health. Repeated /api/v1/ready checks returned 503 and logs confirmed a MongoDB connection failure. Verify the production Atlas URI, credentials and network access before testing account bootstrap and invitations. Hosted authentication remains unverified. Both Vercel projects currently build from dev.

| Date | Update |
| --- | --- |
| 15 December 2026 | Added the Stitch Wedding Events schedule and editor with group-scoped reads and owner-only writes. |
| 14 December 2026 | Added invitation previews and automatic acceptance after login or signup confirmation. |
| 14 December 2026 | Added the Stitch-based Family Members screen with invitation and membership management for wedding owners. |
| 13 December 2026 | Matched the revised Stitch invitation and confirmation layouts, added scoped role selection, and handled pending invitations and existing members separately. |
| 13 December 2026 | Applied the Stitch invitation design to the family email flow and added a branded English and Hindi email template. |
| 13 December 2026 | Added optional Resend delivery to family invitations and retained a copyable link for delivery failures. |
| 13 December 2026 | Reviewed uncommitted recovery and wedding flows. Reset submission, retry after reload, and recovery fixture isolation remain open. |
| 13 December 2026 | Added owner-created family invitation links and workspace access for the confirmed recipient. |
| 13 December 2026 | Added private wedding creation and reopening through the existing onboarding and account screens. |
| 13 December 2026 | Verified the local API connects to the development Atlas database. |
| 13 December 2026 | Connected verified Supabase identities to MongoDB account profiles and verified persistence against isolated MongoDB 7. |
| 13 December 2026 | Connected the web session to Express identity verification. Account profile bootstrap and wedding persistence are the next slices. |
| 12 December 2026 | Recorded the scaffold and homepage handoff. Identity and wedding setup is the next slice. |
| 12 December 2026 | Built the responsive account preview from Stitch and linked it from the homepage. Live email/password authentication is next. |
| 13 December 2026 | Connected the Stitch account forms to Supabase Auth and added a protected account page. Hosted verification requires a configured development project. |
| 13 December 2026 | The tester completed hosted Supabase signup, email confirmation, and login. Password recovery and Express identity verification are next. |
| 13 December 2026 | Verified the live sign-out action and the redirect to login for signed-out account requests. |
| 13 December 2026 | Reviewed signup, login, logout, and session handling. Confirmation recovery and repeatable auth lifecycle coverage remain open. |
| 13 December 2026 | Added and passed server-side auth regression coverage with a mocked provider. Full browser auth coverage remains open. |
| 13 December 2026 | Recorded successful manual localhost checks for login, logout, and validation. Account recovery is the next slice, followed by Express identity verification. |
| 13 December 2026 | Added password reset and confirmation resend to the existing account screens. Hosted email testing remains pending. |
| 13 December 2026 | Added explicit email-link confirmation and kept the existing PKCE callbacks. Hosted retest is pending the email template update. |
| 13 December 2026 | Reviewed the desktop and mobile Create Your Wedding designs and recorded the remaining implementation details. |
| 13 December 2026 | Built the signed-in wedding onboarding preview with shared form behavior across desktop and mobile. |
| 13 December 2026 | Verified recovery request and expired-link behavior in Chrome against an isolated provider. Hosted token-hash verification remains pending. |
| 13 December 2026 | Preserved locale in token-hash emails and passed the cross-browser password reset regression test with an isolated provider. |

## References

- [Product requirements](PRD.md)
- [Architecture draft](ARCHITECTURE.md)
- [Database design and relationship diagrams](DATABASE_DESIGN.md)
- [API design](API_DESIGN.md)
- [Phase 1 engineering audit](reviews/PHASE_01_SCAFFOLD_AUDIT.md)
- [Homepage design in Stitch](https://stitch.google.com/projects/14803592899349578607)
