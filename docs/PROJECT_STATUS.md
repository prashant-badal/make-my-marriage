# Make My Marriage project status

Last updated 12 December 2026.

Use this file as the project handoff. Update the current status after each meaningful change and add a dated entry when a milestone changes. Record what shipped, what was verified, and any open decisions or blockers.

## Current state

The public wedding-planner homepage at `/` is the latest completed slice. It follows the Stitch landing-page designs and displays fictional wedding data. The sample tasks, budget, and RSVP totals are kept in a [local fixture](<../apps/web/src/app/(marketing)/sample-wedding.ts>) for future replacement with API data. The homepage includes planning features, regional wedding templates, and an FAQ. Account and planning actions currently lead to a preview notice.

The web, API, and worker scaffold is in place. The API exposes liveness and database readiness probes. The worker starts idle. The homepage can run without MongoDB. Authentication, wedding setup, and private workspace access are pending.

## Delivery sequence

| Slice | Status | Outcome |
| --- | --- | --- |
| Engineering scaffold | Complete | Local web, API probes, and idle worker. |
| Public homepage | Complete | Responsive landing page with a fictional wedding preview. |
| Identity and wedding setup | Next | A user can sign in, create a wedding, and reopen their workspace. |
| Family access | Planned | Owners can invite members and grant Bride, Groom, or Common access. |
| Planning dashboard | Planned | Families can create events, assign tasks, and track progress. Approvals and shopping follow. |
| Guests, invitations, and RSVP | Planned | Guests can open a personalized link and respond for their invited events. |
| Budget, expenses, and vendors | Planned | Families can track spending, vendor dues, and reimbursements. |
| Guest-facing wedding website | Planned | Couples can share a wedding site. Galleries and external streams follow. |
| Reminders and offline workflows | Planned | Add notifications and selected offline capabilities in separate slices. |

## Verification and open items

- The homepage milestone passed a Node.js 24 production build, type checking, lint, seven web unit tests, and browser checks at 390, 768, 1280, and 1440 px.
- Local scaffold smoke checks confirmed HTTP 200 for the homepage and API liveness, HTTP 503 for readiness with MongoDB unconfigured, and idle worker startup. A successful live MongoDB connection and the container runtime remained unverified in the scaffold audit.
- Before exposing private workspace routes, agree on the identity and tenancy contracts and permission matrix. Use the approved database invariants and API conventions.

## Milestones

| Date | Update |
| --- | --- |
| 12 December 2026 | Recorded the scaffold and homepage handoff. Identity and wedding setup is the next slice. |

## References

- [Product requirements](PRD.md)
- [Architecture draft](ARCHITECTURE.md)
- [Database design and relationship diagrams](DATABASE_DESIGN.md)
- [API design](API_DESIGN.md)
- [Phase 1 engineering audit](reviews/PHASE_01_SCAFFOLD_AUDIT.md)
- [Homepage design in Stitch](https://stitch.google.com/projects/14803592899349578607)
