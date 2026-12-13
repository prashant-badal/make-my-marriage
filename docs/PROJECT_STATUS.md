# Make My Marriage project status

Last updated 13 December 2026.

Use this file as the project handoff. Update the current status after each meaningful change and add a dated entry when a milestone changes. Record what shipped, what was verified, and any open decisions or blockers.

## Current state

The public wedding-planner homepage at `/` follows the Stitch landing-page designs and displays fictional wedding data. The sample tasks, budget, and RSVP totals are kept in a [local fixture](<../apps/web/src/app/(marketing)/sample-wedding.ts>) for future replacement with API data. The homepage includes planning features, regional wedding templates, and an FAQ.

**Supabase email and password authentication** is implemented on the English and Hindi account screens. With a development project configured, users can sign up at `/create-account`, confirm their email through `/auth/confirm`, sign in at `/login`, and sign out from the session-protected `/account` page. The sample flow at `/auth-demo` is available without credentials. See [local auth setup](../README.md#live-account-testing) for the environment and redirect settings.

The web, API, and worker scaffold is in place. The API exposes liveness and database readiness probes. The worker starts idle. The homepage and web account flow run without MongoDB. Express identity verification, password recovery, wedding setup, and private workspace access are pending.

## Delivery sequence

| Slice | Status | Outcome |
| --- | --- | --- |
| Engineering scaffold | Complete | Local web, API probes, and idle worker. |
| Public homepage | Complete | Responsive landing page with a fictional wedding preview. |
| Sign-in and account creation preview | Complete | Review the Stitch account screens and demo flow in English or Hindi. |
| Supabase email signup and login | Complete | The tester completed hosted signup and email confirmation, and manually verified local login, sign-out, and form validation. |
| Account recovery | Next | Add password reset and confirmation email resend. Verify both email flows in the browser. |
| API identity | Planned | Verify the Supabase identity in Express before onboarding. |
| Wedding setup and workspace selection | Planned | A signed-in owner can create and reopen a wedding workspace. |
| Family access | Planned | Owners can invite members and grant Bride, Groom, or Common access. |
| Planning dashboard | Planned | Families can create events, assign tasks, and track progress. Approvals and shopping follow. |
| Guests, invitations, and RSVP | Planned | Guests can open a personalized link and respond for their invited events. |
| Budget, expenses, and vendors | Planned | Families can track spending, vendor dues, and reimbursements. |
| Guest-facing wedding website | Planned | Couples can share a wedding site. Galleries and external streams follow. |
| Reminders and offline workflows | Planned | Add notifications and selected offline capabilities in separate slices. |

## Verification and open items

- The homepage milestone passed a Node.js 24 production build, type checking, lint, seven web unit tests, and browser checks at 390, 768, 1280, and 1440 px.
- The account preview passed a Node.js 24 production build, type checking, lint, seven web unit tests, and all seven browser checks. The account flow was verified at 390, 768, and 1440 px, including language switching and zero write requests.
- Live auth passed a Node.js 24 production build, type checking, lint, and seven web unit tests. An isolated Chromium test with a mock Supabase provider covered signup, PKCE confirmation, sign-in, invalid credentials, session persistence, sign-out, and rejection of an external callback destination. The URL and publishable key in `apps/web/.env.local` passed a live Supabase Auth settings check (HTTP 200).
- All seven browser checks passed against the production build. The parallel development-server run hit timeouts and recorded one unexpected POST during a demo test. The demo made zero write requests in the production-browser run.
- The tester reported receiving the hosted confirmation email, confirming the address, and logging in again. Local server output showed a live signup submission and an authenticated HTTP 200 response from `/account` before the restart. After restart, both live forms returned HTTP 200, and the signed-out in-app browser redirected from `/account` to `/login`. Email delivery and the separate login were verified by the tester.
- The tester confirmed that live sign-out returned their browser to `/login`. Local server logs showed the sign-out action ran, and a separate signed-out request to `/account` returned HTTP 307 to `/login`.
- The tester reported that login, logout, and form validation all passed in a manual localhost session.
- The authentication review passed web lint, web type checking, and seven web unit tests on the available Node.js 26 runtime. Playwright discovered seven tests, but the Chromium install was blocked by DNS resolution for its download host. Hosted accounts were not exercised during this review.
- The checked-in auth regression suite uses a mocked Supabase boundary to exercise form validation, signup, confirmation and replay, password login, refresh-cookie forwarding, protected account access, and three consecutive login/logout cycles. All 31 web tests passed, including 24 auth cases.
- Add a confirmation resend path for missing or expired links. The checked-in browser suite covers preview navigation and form rendering. Browser verification of the full auth lifecycle and refresh against an isolated provider remains open.
- Local scaffold smoke checks confirmed HTTP 200 for the homepage and API liveness, HTTP 503 for readiness with MongoDB unconfigured, and idle worker startup. A successful live MongoDB connection and the container runtime remained unverified in the scaffold audit.
- Before exposing private workspace routes, agree on the identity and tenancy contracts and permission matrix. Use the approved database invariants and API conventions.

## Milestones

| Date | Update |
| --- | --- |
| 12 December 2026 | Recorded the scaffold and homepage handoff. Identity and wedding setup is the next slice. |
| 12 December 2026 | Built the responsive account preview from Stitch and linked it from the homepage. Live email/password authentication is next. |
| 13 December 2026 | Connected the Stitch account forms to Supabase Auth and added a protected account page. Hosted verification requires a configured development project. |
| 13 December 2026 | The tester completed hosted Supabase signup, email confirmation, and login. Password recovery and Express identity verification are next. |
| 13 December 2026 | Verified the live sign-out action and the redirect to login for signed-out account requests. |
| 13 December 2026 | Reviewed signup, login, logout, and session handling. Confirmation recovery and repeatable auth lifecycle coverage remain open. |
| 13 December 2026 | Added and passed server-side auth regression coverage with a mocked provider. Full browser auth coverage remains open. |
| 13 December 2026 | Recorded successful manual localhost checks for login, logout, and validation. Account recovery is the next slice, followed by Express identity verification. |

## References

- [Product requirements](PRD.md)
- [Architecture draft](ARCHITECTURE.md)
- [Database design and relationship diagrams](DATABASE_DESIGN.md)
- [API design](API_DESIGN.md)
- [Phase 1 engineering audit](reviews/PHASE_01_SCAFFOLD_AUDIT.md)
- [Homepage design in Stitch](https://stitch.google.com/projects/14803592899349578607)
