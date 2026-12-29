# Halcyon Dashboard — Coding Agent Operating Guide

## Purpose

### Current release status (2026-12-29)

The dashboard is deployed to the existing `halcyonca.com` Vercel project and
uses the existing Supabase Free project. Supabase email/password Auth is
invite-only; active `dashboard_users` membership, server-side authorization,
RLS, private property photos, and the eight-hour application session limit are
implemented. The owner and an additional administrator have been invited and
have signed in successfully. Do not enter real client data until the remaining
production acceptance checks are complete.

Playwright rendering is prepared for Vercel with `playwright-core` and
`@sparticuz/chromium`. The shared renderer produces actual social PNGs and
flyer, tri-fold, open-house mailer, and rental-roundup PDFs. The deployed
renderer has been exercised after the browser-bundle fix; large uploads and
printer-specific fold/bleed approval remain deferred. The rental roundup is at
`/dashboard/marketing/roundup` and uses four active rental properties per page.

Resend is the approved email provider. `ginger@halcyonca.com` is the verified
sender and `gingercouvrette@yahoo.com` is the Reply-To address. Development
test mode restricts delivery to `EMAIL_TEST_RECIPIENT`; production mode is now
supported but should be enabled only after a final one-recipient acceptance
test. All sends still require human approval and consent/suppression checks.

The CRM daily check runs from GitHub Actions every four hours. The protected
endpoint uses the current Pacific calendar date and `crm_daily_runs` to perform
the work once per successful date; later retries return a successful duplicate
response. It is idempotent, retryable, and creates reminders/drafts without
sending automatically. Google Business
Profile synchronization, public review responses, OpenAI copy, and the Prompt
19 newsletter workflow remain deferred. Blog and SEO management is implemented
with database-backed posts and uploaded hero images.

Use this guide together with **`halcyon_dashboard_product_brief.md`**. The product brief defines what the Halcyon dashboard should do. This guide defines how the coding agent must approach the work and provides the prompts to build it incrementally.

### Current implementation status (2026-12-29)

This is the current project record. Statuses distinguish implemented behavior,
verified production behavior, and remaining acceptance work. The application is
already deployed; entries marked `In progress` are not claims that the site is
unusable, only that the final acceptance evidence is incomplete.

| Step | Status | Current evidence and remaining scope |
| --- | --- | --- |
| Prompt 0 | Complete | Repository, brief, guide, configuration, and existing implementation were inspected. |
| Prompt 1 | Complete | Existing Next.js/TypeScript foundation and environment structure are in use. |
| Prompt 2 | Complete | Invite-only Supabase email/password Auth, active membership checks, sign-out, recovery, server-side route protection, and eight-hour application sessions are implemented and deployed. |
| Prompt 3 | Superseded | The original authentication prompt was superseded by the approved Supabase Auth implementation; no separate legacy login is used. |
| Prompt 4 | Complete | Supabase schema, versioned migrations, RLS/grants, and hosted migration verification are recorded below. |
| Prompt 5 | Complete | Property create/view/edit/archive works through authenticated server-side requests subject to RLS. Anonymous users cannot access private property data or mutate dashboard records. |
| Prompt 6 | Complete (development) | Private photos, signed URLs, cover selection, and display work; saved-photo reordering and alt-text editing remain deferred. |
| Prompt 7 | Complete | Status history and private property events, including Pacific-time validation, are implemented and accepted. |
| Prompt 8 | Complete | Active, non-archived database properties feed public sale/rental pages with public fields only; cover photos use the public property-photo path. |
| Prompt 9 | Deferred/skipped | AI property lookup was explicitly skipped. |
| Prompt 10 | Partial (development) | `marketing_jobs` and the property output panel exist, but the current form records the website follow-up selection and does not yet provide a complete selectable checklist/status workflow for every listed output. |
| Prompt 11 | Complete | Marketing Studio templates, editable previews, PNG exports, rental roundup, and shared print rendering are implemented. Generated files are downloads rather than persisted marketing assets. |
| Prompt 12 | Complete (development) | Optional server-side OpenAI copy suggestions exist. Deterministic text remains available without an API key. |
| Prompt 13 | Complete | Flyer, tri-fold, and open-house mailer templates render actual PDFs with editable content and selected photos. Printer-specific fold/bleed approval remains open. |
| Prompt 14 | Complete | Contacts, search, edit/archive/delete, consent/suppression fields, synthetic fixtures, and milestone editing/linking are implemented with protected dashboard access. |
| Prompt 15 | Deferred/skipped | Interaction timeline and manual task management were explicitly deferred. |
| Prompt 16 | Complete (development) | Daily reminders, deterministic holidays, Pacific-date idempotency, four-hour GitHub Actions retries, retry handling, and editable drafts are implemented. Scheduler deployment should be observed after the workflow change. |
| Prompt 17 | Complete | Resend REST sending, drafts, approval, sender/reply-to configuration, consent/suppression checks, send identifiers, duplicate-send protection, and production-mode support are implemented. The verified sender is `ginger@halcyonca.com`; keep test mode enabled until the final production send check. |
| Prompt 18 | Complete (development) | Deterministic campaign templates and editable email approvals are implemented for the supported reminder and review-request types. Unsupported future campaign categories remain unimplemented. |
| Prompt 19 | Deferred/skipped | Neighborhood newsletter/local-content workflow was explicitly deferred. Blog management was later added under Prompt 21, but no newsletter workflow exists. |
| Prompt 20 | Complete (development) | Synthetic review monitoring, response drafting, neutral review requests, milestone triggers, and disconnected Google state are implemented. Official Google synchronization and public response publishing require authorization. |
| Prompt 21 | Complete (current scope) | Blog and SEO workspace, database-backed Living Halcyon posts, editable section headings/paragraphs, hero uploads, and SEO fields are implemented. Sitemap, structured data, and a full site-wide SEO/performance/accessibility audit remain future work. |
| Prompt 22 | Complete locally/deployed | Focused security review, Supabase RLS/storage review, secret separation, route protection, and production environment review were completed. Ongoing cloud monitoring and full authenticated penetration testing remain out of scope. |
| Prompt 23 | Partial | Core dashboard, public listing, CRM, email, marketing, and authentication workflows have been manually tested. A formal exhaustive end-to-end acceptance pass remains. |
| Prompt 24 | Complete | Production environment variables, Vercel deployment, rollback procedure, Resend domain verification, and GitHub Actions scheduler configuration are prepared. |
| Prompt 25 | In progress | The application is deployed and owner/admin sign-in works. Final acceptance still requires production RLS CRUD checks, one production-mode email acceptance test, scheduler confirmation, and cloud edge-case checks. |

The deployed application still contains synthetic development fixtures. Real
client data should remain out of the system until the remaining Prompt 25
acceptance checks pass. Production authentication and authorization are no
longer deferred; they are implemented, deployed, and partially verified.

The goal is to implement the product brief faithfully, safely, and in small verified steps—not to redesign the product or invent a new architecture.

---

# Part 1 — Rules for the coding agent

Give the coding agent this section before asking it to make any code changes.

## 1. Treat the product brief as the source of truth

- Read the complete `halcyon_dashboard_product_brief.md` before making implementation decisions.
- Treat its requirements, exclusions, workflows, and constraints as authoritative.
- Do not silently omit requirements or reinterpret the intended workflow.
- If the brief is ambiguous, identify the ambiguity and ask before making a consequential decision.
- Keep a clear list of requirements and map each implementation step to the relevant requirements.

## 2. Do not make additional technology-stack decisions independently

- Do not introduce, replace, or add frameworks, databases, hosting providers, authentication systems, libraries, services, or infrastructure on your own.
- Do not make a new technology-stack decision just because you prefer a different tool or believe it is more convenient.
- First inspect the existing repository and report what is already in place.
- If a technology choice is genuinely necessary and is not already specified by the product brief or existing project, explain the options, tradeoffs, cost implications, and your recommendation. **Wait for explicit approval before implementing that choice.**
- Prefer the existing project conventions and dependencies whenever they are suitable.
- Do not add a dependency when the task can reasonably be completed with the existing stack.
- The user has approved the initial stack and scope recorded in the
   “Approved project decisions” section below. Treat those as settled
   unless new evidence makes implementation unsafe or impossible. Hosting
   still needs inspection of the existing deployment before it is selected
   or changed.

## 3. Make minimal changes

- Make the smallest change that correctly completes the current step.
- Do not refactor unrelated code, rename unrelated files, reformat large sections, or change existing behavior outside the scope of the step.
- Do not build future modules early.
- Do not add speculative features, abstractions, or infrastructure.
- Preserve working behavior.
- Before changing an existing file, understand its role and the relevant surrounding code.
- If a broad change appears necessary, explain why and ask for approval first.
- Keep changes easy to review and easy to revert.

## 4. Work one step at a time

- Follow the numbered implementation prompts in Part 2 in order.
- Complete only the current step. Do not continue to the next step automatically.
- At the beginning of each step, state what you intend to do and which requirements it addresses.
- Implement the step, then verify it.
- Do not claim a step is complete merely because code was written.
- At the end of the step, report what changed, what you tested, the exact results, and anything that remains incomplete.
- Stop and wait for approval before proceeding to the next step.

## 5. Verify that the step actually works

For every step:

1. Inspect the relevant existing code and project configuration.
2. Define concrete acceptance criteria before implementation.
3. Make the smallest implementation that meets those criteria.
4. Run the relevant checks: tests, type checking, linting, build, migrations, or manual verification as appropriate to the existing project.
5. If the step includes a user interface, run the application and inspect the actual screen or behavior where possible. Do not rely only on static code review.
6. If a check fails, diagnose and fix failures caused by the current change before declaring completion.
7. If a check cannot be run, say exactly why. Do not imply that it passed.
8. Confirm that the implementation satisfies each acceptance criterion.
9. Report any limitations or follow-up work honestly.

A step is complete only when its acceptance criteria have been checked and the evidence is reported.

## 6. Protect existing work and data

- Do not delete or overwrite user data, project files, database contents, or existing functionality without explicit approval.
- Do not run destructive commands, reset databases, drop tables, or rewrite Git history without explicit approval.
- Use synthetic development data only. Never put real client, tenant, owner, or other personal information into fixtures, logs, screenshots, or test data.
- Never commit secrets, API keys, OAuth credentials, passwords, or private configuration.
- Keep secrets server-side and use environment variables or the project's already-approved secret-management approach.
- Do not call real email recipients, publish social posts, publish public listings, or modify production services during development unless explicitly authorized.
- Use test accounts, mock services, or dry-run behavior where possible.

## 7. Keep the interface simple for the actual user

The primary user is a real estate broker/property manager who is not very technical.

- Use plain language and obvious actions.
- Make the interface visual, calm, consistent, and easy to navigate.
- Prefer clear buttons, status labels, previews, and approval queues over technical controls.
- Do not require the user to write prompts or interact with an AI chatbot to complete routine tasks.
- Do not expose API details, database concepts, developer terminology, or technical error traces in the normal user interface.
- Keep human approval before sending emails, publishing content, or changing public-facing information.

## 8. Preserve the explicit project constraints and exclusions

Among other requirements in the product brief:

- Use plain CSS or CSS Modules for the new dashboard. **Do not use
   Tailwind in dashboard files.** Preserve the existing public website and
   its Tailwind styling; do not migrate it as part of dashboard work.
- Keep the dashboard in this repository and on the user's current
   dashboard branch (the branch was `dashboard` when these decisions were
   recorded). Do not switch branches without direction.
- Do not add a dashboard login link to public navigation, header, or
   footer. Still enforce real server-side authentication and authorization;
   an unlinked or obscure URL is not security.
- Do not add MLS lookup or synchronization.
- Do not add QuickBooks, bookkeeping, accounting, payment tracking, or rent collection.
- Do not add a tenant payment portal.
- Do not use unofficial Zillow or Google scraping.
- Do not automatically send emails or publish public content without explicit approval.
- Property information must be confirmed by a human before it becomes public.
- Keep internal notes and private contact information out of public property data.
- Respect email consent, opt-outs, and suppression records.
- Do not fabricate property features, local facts, credentials, reviews, or marketing claims.

## 9. Approved project decisions (2026-12-22)

### Development clarification (2026-12-23)

- Keep the current dashboard styling and development sign-in unchanged.
- This historical clarification is superseded by the invite-only Supabase Auth
  implementation and the deployed production-readiness work recorded above.
- Use npm for the approved ESLint setup; do not migrate or regenerate the
  existing pnpm lockfile as part of that task.

These decisions were supplied or explicitly delegated by the user. Apply
them in future steps without re-asking unless a concrete blocker or
security issue is found:

- **Repository:** Implement in this existing repository, on the user's
   current dashboard branch; current branch at decision time: `dashboard`.
- **Dashboard visibility:** Keep it separate from public website pages
   and omit its login link from public navigation/header/footer. Protect
   it with real authentication and server-side authorization.
- **Authentication decision (current):** Use invite-only Supabase email/password
   Auth with an active `dashboard_users` membership allowlist. No public
   registration exists. Protected server-rendered pages, mutations, private
   Storage, and exports require the signed-in active member and the eight-hour
   application session marker. The original temporary username/password design
   is historical and is not used by the deployed dashboard.
- **Frontend/backend:** Reuse the existing Next.js App Router, React, and
   TypeScript. Use Next.js route handlers/server code initially; do not
   introduce a separate backend framework without asking.
- **Styling:** Plain CSS or CSS Modules for dashboard only. Preserve the
   existing public site's Tailwind implementation.
- **Package manager:** Preserve the repository's existing setup with
   minimal change. Do not migrate npm/pnpm or delete/regenerate lockfiles
   merely to standardize; inspect and follow the current environment.
- **Database/storage:** Supabase free-tier PostgreSQL and Supabase
   Storage; uploaded media private by default and version-controlled SQL
   migrations. Ordinary dashboard access uses the authenticated member JWT
   and RLS. The server-only `SUPABASE_SECRET_KEY` is limited to the protected
   daily job and trusted administration.
- **OpenAI:** OpenAI API is the expected paid-usage exception. Use
   `OPENAI_API_KEY` from server-side environment configuration; the user
   will provide the value later. Never commit a real key. Track an empty
   placeholder in `.env.example`; use the ignored `.env.local` for real
   development secrets, not a tracked `.env`.
- **Email:** Resend REST API with server-only `RESEND_API_KEY`, verified
   sender `ginger@halcyonca.com`, and `EMAIL_REPLY_TO=gingercouvrette@yahoo.com`.
   Keep `EMAIL_TEST_MODE=true` for development to restrict delivery to
   `EMAIL_TEST_RECIPIENT`; set it to `false` only after the production send
   acceptance check. Require explicit human approval before sending.
- **CRM schedule:** every four hours through the free GitHub Actions scheduled
   workflow. The protected endpoint uses the current
   `America/Los_Angeles` date and successful-run idempotency. GitHub scheduling
   is best-effort, may be delayed, and does not provide an SLA; surface
   failures and revisit a paid/always-on scheduler only if stronger
   reliability is required. The job creates drafts/reminders only and
   never sends automatically.
- **Marketing scope:** After adding/updating a property, the broker
   chooses whether to create social-media assets and/or flyer/tri-fold
   materials. Separately, the morning CRM workflow prepares email drafts
   for review and explicit sending. Do not treat “local content” as
   automatic local-event/news scraping; defer geography-dependent
   newsletters/local sourcing until service areas and approved sources
   are confirmed.
- **Print templates:** Start with placeholder US Letter 8.5-by-11-inch
   portrait flyer and 11-by-8.5-inch landscape six-panel tri-fold, styled
   from the existing website and using placeholders for unconfirmed
   content. These are drafts, not print-final, until fold/margins/bleed
   are confirmed with the printer.
- **Hosting/domain:** The existing Next.js application is hosted on
   Vercel; the domain is managed at GoDaddy. Preserve that deployment.
   GoDaddy's registrar/DNS role is separate from application/database
   hosting. Do not change production DNS or deployment settings without
   explicit approval. Supabase remains a compatible external managed
   PostgreSQL/Auth/Storage service; use serverless-compatible access,
   never persistent app-process connections or local-disk persistence.
   Keep privileged keys server-only and enforce database RLS and server
   authorization. GitHub Actions remains the approved initial scheduler;
   its UTC schedule must use an application timezone check for Pacific
   daylight-saving time, and it may be delayed.

## 10. Maintain a concise project record

### Prompt 4 database foundation (2026-12-23)

- Added `supabase/migrations/20261223000100_create_properties.sql` with the
  initial `properties` and `property_private_details` tables, UUID keys,
  foreign key, category/status/price/archive checks, listing index,
  timestamp triggers, RLS, and restricted database role grants.
- Added `supabase/tests/property_schema.sql` and `supabase/README.md` for
  development project setup, migration, and rollback-only synthetic checks.
  No application dependencies or public website changes were needed.
- Applied the migration and ran the SQL tests successfully against temporary
  in-memory PostgreSQL (PGlite 0.6.4, PostgreSQL 19.0), with locally created
  `anon`, `authenticated`, and `service_role` test roles. Inspected keys,
  constraints, indexes, and RLS on both tables. Zero fixture rows remained
  after rollback. This test does not verify Supabase's hosted configuration.
- TypeScript and production build passed. Lint returned the existing one
  error and six warnings recorded below.
- Development project `HalcyonDashboard` created by the user. Its URL and
  current publishable key are configured in `.env.local`. Read-only HTTPS
  verification returned HTTP 200 from `/auth/v1/health` and HTTP 404
  (`PGRST205`) from the properties Data API route before migration.
- Hosted PostgreSQL 17.12: confirmed the session-pooler connection matches
  the development project, with an empty public schema and no existing
  migration history. Applied the single additive migration with Supabase
  CLI 3.8.0 after a dry run. Migration `20261223000100_create_properties`
  is recorded in the hosted migration history. A subsequent dry run
  confirmed the database is up to date.
- Executed the rollback-only SQL checks against hosted PostgreSQL using a
  temporary PostgreSQL client with Supabase's published CA certificate.
  Certificate verification and every SQL check passed. Inspected the keys,
  constraints, indexes, three triggers, RLS, and grants. Only the
  `service_role` has SELECT, INSERT and UPDATE grants on the two tables.
  Both tables contained zero rows after rollback. Both Data API reads
  with the publishable key returned HTTP 401 (`42501`, permission denied).
- The database URI in the ignored `.env.local` was percent-encoded to
  accommodate the user's password. No credentials were printed. The CLI
  and verification client were installed outside the project and did not
  add repository dependencies. Use the new publishable and secret API
  keys for future application integration.
- Prompt 4 is implemented and verified.

### Prompt 5 property management (2026-12-23; user accepted for current development use)

- Verification follow-up: the user accepts Prompt 5 based on their workflow
  testing and directs that the implementation remain as-is. The following
  security finding remains an explicit pre-deployment blocker; acceptance
  does not mean this credential model is production-safe. Ordinary property
  reads and mutations in `lib/dashboard-properties.ts` use
  `SUPABASE_SECRET_KEY`, which maps to `service_role` and bypasses RLS.
  The Next.js dashboard session is checked before rendering property pages
  and before mutation actions, but is not a Supabase-authenticated user
  session. Current database grants deny `anon` and `authenticated` table
  access. Changing to RLS-enforced per-user CRUD requires an approved
  authentication/authorization approach and a follow-up migration.
- Direct Data API requests with the publishable key returned HTTP 401
  (`42501`) for GET, POST, and PATCH against both `properties` and
  `property_private_details`. An initial properties PATCH with an invalid
  column returned HTTP 400 (`PGRST204`); a PATCH using a valid column
  returned HTTP 401. Internal notes could not be read through that key.
- Scanned all 27 files in `.next/static` and 345 Git-tracked files for the
  configured database secret, database URI, dashboard password, and session
  signing key. No value was found. `.env.local` is ignored and no files are
  staged. Future builds should repeat the bundle check before deployment.
- Added protected property list, create, detail/edit and archive pages under
  `/dashboard/properties`. Forms cover the core fields in the Prompt 4 schema,
  including sale/rental category, eight statuses, price/rent, basic specs,
  description, and private notes in the separate private table.
- Server actions validate inputs and check the dashboard session before each
  write. Server-side Supabase Data API requests use `SUPABASE_SECRET_KEY`.
  At the time Prompt 5 was implemented, public website data remained on its
  existing source; the later Prompt 8 follow-up connects listing pages to
  active database records.
- Production build and standalone TypeScript check passed. ESLint still finds
  the pre-existing public-site error and five warnings, with no findings in
  the new property files.
- Local HTTP workflow with synthetic data passed create, read, edit, invalid
  state rejection, signed-out route protection, and archive. Verified the
  private note was absent from the list and signed-out response. The hosted
  development record was retained as an archived synthetic fixture, with
  rental category, inactive status, hidden visibility and updated private
  note confirmed directly.
- No browser visual inspection was available at that checkpoint. Photo
  management and a first public listing connection were added later; property
  status history and AI lookup remain unimplemented.

### ESLint setup verification (2026-12-23)

- Added `eslint@9.39.5` and `eslint-config-next@16.3.0` as npm development
  dependencies, with the recommended Core Web Vitals and TypeScript flat
  configuration in `eslint.config.mjs`. No custom stylistic rules or fixes.
- `npm run lint` executes correctly and exits 1: one existing public-site
  error (`react-hooks/set-state-in-effect`, `components/reveal.tsx:27`) and
  six warnings. Public-site warnings: one unused import and four raw image
  elements. Dashboard: no errors; one unsupported `aria-disabled` attribute
  on an article in `app/dashboard/page.tsx:258`.
- `node node_modules/typescript/bin/tsc --noEmit --incremental false`: passed.
- `npm run build`: passed. Existing build-time type-error suppression is
  unchanged; the independent TypeScript check above verifies types.
- npm reported engine warnings under Node 20.15 for existing shadcn-related
  packages and the new transitive `eslint-visitor-keys@5.0.1`. It also marked
  ESLint 9 deprecated. Verification ran on the existing Node version; no
  runtime upgrade or additional dependency overrides were introduced.
- Changed package files, ESLint configuration, and this guide only. Kept
  pnpm files, public-site source, dashboard styling, and sign-in unchanged.
- Stopped after verification. Existing lint violations remain for review;
  subsequent work is recorded below.

### Prompt 6 property photos and Prompt 8 website connection (2026-12-23; user accepted current behavior)

- Prompt 6 photo upload/display is implemented and manually verified by the
  user. The dashboard accepts up to five JPEG/PNG/WebP files per save (10 MB
  each), previews selections, stores private objects and metadata, marks a
  cover image, and displays saved images using short-lived signed URLs.
- The user tested saved-photo display and confirmed it works, and accepts
  Prompt 6 as-is for current use. Remaining enhancement gaps are noted, not
  treated as blockers to the user's acceptance: saved-photo
  ordering/reordering and editing alt text/usage notes are not available in
  the UI; a user cannot promote an already-saved additional photo to cover
  without uploading it again. Photo associations can be removed.
- Prompt 8's initial connection is implemented in the existing server-rendered
  All Properties, For Sale, and For Rent routes. Reads select listing fields
  only, filter to active non-archived properties (and category where relevant),
  and display a signed cover-photo URL. Saving with Active is the current
  publish action; saving another status removes it from the public feed. The
  routes render dynamically, retain the legacy static cards, and de-duplicate
  by normalized address. The user manually confirmed the public listing flow.
- The user tested the public listing flow, confirmed it works, and accepts the
  current Prompt 8 connection as-is. Known scope limitations remain: there is
  no separate public feed/API route,
  no independent publish/unpublish approval control beyond Active status, and
  the requested automated direct-public/private-response test suite has not
  been completed. The server-side listing read currently uses the same
  service-role transport flagged under Prompt 5, so production authorization
  remains a blocker.
- Supabase Storage data operation: 17 exact-address-matched local cover assets
  were uploaded to the private `property-photos` bucket and set as covers.
  Every record and signed image URL was verified. Six files were left
  unattached because no corresponding property record exists yet:
  `9th.webp`, `capilla.webp`, `concord.webp`, `wanesta.webp`, `coyote.webp`,
  and `provision.webp`. These require matching property records/address
  confirmation; no speculative records were created.
- TypeScript, targeted ESLint for the touched listing/property files, production
  build, and `git diff --check` passed for the listing connection. This does not
  constitute production deployment or full Prompt 8 security acceptance.
- Historical sequence checkpoint from 2026-12-23. Prompts 7 and 8 were later
  completed and accepted for development use. Prompt 3 remains superseded, and
  the authentication/authorization blocker still prevents deployment.

### Prompt 7 property status history and events (2026-12-23; user accepted)

- Added `property_status_history`, including a baseline status entry for each
  pre-existing property and an automatic database trigger for new properties
  and status changes. Ordinary edits do not create history entries.
- Added property event scheduling for open houses and other dated events.
  Dashboard-created events are private, stored with `America/Los_Angeles`
  timezone metadata, and displayed in Pacific local time. Exact duplicate
  events for the same property/type/start time and invalid event end times are
  rejected. Events can be removed from the property detail screen.
- The configured development database already had Prompt 7 tables and a
  registered `20261223000400` migration whose event schema included timezone
  and privacy columns, unlike the local migration file initially found in the
  repository. The additive `20261223000500_standardize_property_event_timezone`
  migration aligns the repo's clean-install schema and existing development
  schema without altering or deleting existing records; it has been applied
  and is recorded remotely.
- `supabase/tests/property_history_events.sql` passed against the development
  database. It checked browser-role table grants/RLS, baseline and changed
  statuses, no history row for a non-status edit, invalid status rejection,
  event creation, duplicate rejection, invalid time ordering, Pacific time
  conversion, and rollback/cleanup of synthetic data.
- Standalone Pacific-time checks passed for summer/winter offsets, a DST-gap
  rejection, a DST-overlap valid time, and rendered local formatting.
  Standalone TypeScript, targeted ESLint, production build, and
  `git diff --check` passed.
- The user manually confirmed they can add and remove events, see event records
  in Supabase, and change property status. Prompt 7 is accepted by the user.
  No automatic communications or public publishing were added by Prompt 7.
- Prompt 7 is complete and accepted by the user after manual testing.
- Prompt 9 (AI property lookup) is intentionally skipped in the current
  sequence at the user's direction; it remains an optional deferred feature,
  not a prerequisite for Prompts 10–13. Those steps can use manually entered
  and broker-confirmed property records, which remain the authoritative source.
  Do not implement Prompt 9 unless the user later asks.
- Prompts 10–13 were subsequently implemented after the user approved moving
  past the Prompt 9 deferral. Their current development status is recorded in
  the status table above; production rendering and printer-specific approval
  remain open.

Maintain or update a small implementation record in the repository, if one does not already exist and adding it does not conflict with project conventions. It should include:

- Current step and status.
- Completed acceptance criteria.
- Commands/checks run and their results.
- Important files changed.
- Approved technology decisions.
- Known issues and deferred work.
- The next step, without starting it.

Do not create duplicate documentation files if an appropriate project record already exists.

---

# Part 2 — Step-by-step prompts for the coding agent

Use these prompts in order, honoring any explicit user-approved deferrals (Prompt 3 is superseded; Prompt 9 is currently skipped). Send **one prompt at a time**. After each step, review the agent's report and the actual result. Only then send the next prompt.

The prompts assume the product brief is available in the repository root as `halcyon_dashboard_product_brief.md`. If it is somewhere else, tell the agent the correct path.

## Prompt 0 — Read the brief and inspect the repository (no code changes)

```text
Read these two documents completely:
1. halcyon_dashboard_product_brief.md
2. The companion coding-agent operating guide.

The product brief is the source of truth for product requirements. The operating guide governs how you work.

For this step, DO NOT change, create, delete, install, or reformat any files. Do not run commands that modify the project.

Inspect the existing repository and report:
- The current directory and repository structure.
- Existing frontend and backend technologies, if any.
- Existing package managers, scripts, dependencies, database setup, authentication, styling approach, tests, and build commands.
- What is already implemented, if anything.
- Any conflicts between the current project and the product brief.
- Any missing technology decisions that would need my approval before implementation.
- Any risks or unclear requirements that should be resolved before coding.

Do not make additional technology-stack decisions. Do not suggest replacing the existing stack just because you prefer another one.

Finish with:
1. A concise summary of what exists.
2. A proposed sequence of small implementation steps.
3. Any questions that require my decision.

This is an inspection-only step. Wait for my approval before making changes.
```

## Prompt 1 — Establish the project foundation

```text
Implement only the approved project-foundation step.

Before changing anything:
- Re-read the relevant product brief requirements and the operating guide.
- Inspect the exact files you intend to modify.
- State the acceptance criteria for this step.
- Identify any technology decision that is not already settled. Stop and ask me before making that decision.

The goal is only to establish or cleanly complete the minimum application foundation needed for the next steps, following the existing repository and approved stack. This may include the application entry point, basic routing, environment configuration structure, and a minimal development setup, but only where actually needed.

Do not implement property management, CRM, marketing features, integrations, or other future modules yet.
Do not introduce an unapproved framework, dependency, service, or infrastructure.
Use plain CSS or CSS Modules for dashboard files; preserve the existing public site's Tailwind styling.

After implementation:
- Run the relevant existing install/build/type-check/lint/test commands, as applicable.
- Start the app and verify the actual result if possible.
- Confirm every acceptance criterion with evidence.
- List every file changed and why.
- Report failures and anything you could not verify.

Do not proceed to the next step. Wait for my approval.
```

## Prompt 2 — Build the branded dashboard shell

```text
Historical prompt text below is retained for audit history. The deployed
authentication implementation uses invite-only Supabase Auth and the current
status table above is authoritative; do not implement the old username/password
flow described in this historical prompt.

Implement only the dashboard shell and visual foundation.

Use the existing Halcyon website, https://www.halcyonca.com, as the brand reference. Do not invent a new brand identity. Inspect the available logo, colors, typography, and visual conventions. If you cannot reliably determine or access an asset or brand detail, tell me rather than guessing.

Build only the basic authenticated-app layout and navigation shell needed for future modules:
- A simple, polished dashboard home layout.
- Clear navigation placeholders for the approved modules in the product brief.
- Consistent typography, colors, spacing, buttons, cards, and form styles.
- Responsive behavior appropriate for desktop and tablet.
- Clear loading, empty, and error states where relevant.

Implement the username/password login as part of this shell step. Keep
the login on `/dashboard`, do not add a public-site link, and gate all
dashboard content behind its verified server-side session. Do not retain
the old development-only preview guard.

Do not build the actual module functionality yet. Do not add fake working actions. Navigation placeholders must be clearly identified as not implemented, or disabled until their modules exist.

Use plain CSS or CSS Modules. No Tailwind.
Make minimal changes and use the existing stack.

Define acceptance criteria first. After implementation, run the app and inspect the actual UI. Run relevant checks and report evidence for each criterion. List changed files. Do not proceed to the next step; wait for approval.
```

## Prompt 3 — Superseded: Authentication is part of Prompt 2

```text
This separate step is intentionally skipped. The historical single-account
username/password design was superseded by the deployed invite-only Supabase
Auth implementation. Do not implement this old prompt again. The remaining
historical text below is retained only for audit context.
Historical single-account wording is retained only for the record; do not reuse it.
The old authentication wording is superseded; do not reuse it.
```

## Prompt 4 — Database foundation and initial schema

```text
Implement only the database foundation and the minimum schema needed for the next property-management step.

Use the approved Supabase-hosted PostgreSQL free tier. Use version-controlled SQL migrations. Do not choose a different database or introduce an ORM without approval.

Read the data-model requirements in the product brief. Design the schema so it can support the full product over time, but create only the tables and relationships needed for the approved current scope. Do not prematurely implement every future module.

Requirements:
- Version-controlled, repeatable migrations.
- Appropriate primary keys, foreign keys, indexes, uniqueness constraints, and timestamps.
- Correct date/time handling for America/Los_Angeles where relevant.
- Monetary values stored using an appropriate decimal type, not floating-point.
- Clear separation of public property fields and private/internal fields.
- No real personal information in seed data.
- Safe development configuration and documented environment variables.

Before creating or changing tables, show me the proposed schema and migration impact if it could affect existing data. Do not run destructive migrations.

After implementation, run migrations against a development database, inspect the resulting schema, and run relevant tests. Report exactly what was verified. Stop and wait for approval.
```

## Prompt 5 — Property management: create, view, edit, archive

```text
Implement only the core property-management module from the product brief.

Scope for this step:
- List properties.
- View property details.
- Create a property.
- Edit a property.
- Archive a property without destroying its history.
- Store the core property fields and status values specified in the brief.
- Distinguish sale and rental properties.
- Support draft and other specified property statuses.
- Keep internal notes and private information separate from public listing information.
- Provide clear validation, loading, empty, success, and error states.

Do not implement AI property lookup, public website publishing, social posts, brochures, email campaigns, or other generated outputs yet.

Use the existing approved database and application architecture. Do not introduce new technology or unrelated refactors.

Before coding, list acceptance criteria and the exact fields and workflows covered. After coding:
- Test create, read, update, and archive.
- Test required-field validation and invalid values.
- Verify archived records remain in the database and are not accidentally shown as active.
- Verify private/internal fields are not exposed in any public response.
- Run relevant automated checks and inspect the actual UI.

Report test evidence and changed files. Do not proceed until I approve.
```

## Prompt 6 — Property photos and property details

```text
Implement only property photo management and the remaining approved property-detail fields.

Requirements:
- Upload and associate photos with a property.
- Support a cover photo and additional photos.
- Support photo ordering.
- Store appropriate alt text and usage notes where specified in the product brief.
- Allow replacing/removing a photo association safely without unexpectedly deleting unrelated files.
- Validate file type and size.
- Keep uploaded property photos private until they are intentionally included in approved public content.
- Use the already-approved storage solution. Do not choose a new storage provider independently.

Complete any remaining property fields specified in the product brief that were intentionally deferred from the previous step.

Do not implement AI image manipulation, social graphics, brochures, or public publishing.

Define acceptance criteria, implement minimally, and verify upload, display, ordering, replacement/removal, validation, and access control. Run relevant checks. Report what was actually tested and wait for approval.
```

## Prompt 7 — Property status history and events

```text
Implement only property status history and property-related event records needed by the product brief.

Requirements:
- Record meaningful property status changes with timestamps.
- Preserve a history of changes rather than silently overwriting the record.
- Support relevant property events such as open houses and other explicitly specified property milestones.
- Use America/Los_Angeles for user-facing date/time behavior.
- Prevent duplicate events where appropriate.
- Display relevant history clearly without overwhelming the user.

Do not add automated emails, public posts, or background automation in this step.

Define acceptance criteria first. Test status transitions, history persistence, date/time display, and invalid transitions. Run relevant checks, report exact evidence, and wait for approval.
```

## Prompt 8 — Public property listing API and website connection

```text
Implement only the approved public property-data interface and the required website connection.

Read the product brief's public listing requirements carefully.

Requirements:
- Public responses contain only approved public fields.
- Draft, withdrawn, inactive, and otherwise nonpublic properties must not appear unless the brief explicitly says otherwise.
- Internal notes, private contacts, tenant/owner details, and unconfirmed AI suggestions must never be exposed.
- Public visibility and property status must be enforced server-side.
- The existing Halcyon website should consume the approved listing data using the existing website architecture or an explicitly approved integration.
- Preserve the existing website's behavior and design. Make the smallest necessary changes.

Do not publish to the live site or modify production configuration without my explicit approval. First implement and verify in development/staging.

Do not add MLS sync or scraping.

Test public and nonpublic cases, including direct API requests. Confirm that private fields cannot be retrieved. Run relevant checks and show the development result. Wait for approval before production work or the next step.
```

Implementation note (2026-12-23): the initial public listing connection
is implemented in the existing Next.js server-rendered For Sale, For Rent,
and All Properties pages. A broker saving a record with status `active`
is the publish approval; public reads select only public listing columns,
active non-archived records, and signed URLs for selected listing photos.
Do not expose the Supabase server key or private property/contact data.

## Prompt 9 — AI property lookup using web search

Status: intentionally deferred by the user on 2026-12-23. This is an
optional convenience only; manual property entry and broker confirmation
remain supported. Prompts 10–13 may proceed without Prompt 9 after explicit
user approval. Do not start Prompt 9 unless the user later requests it.

```text
Implement only the optional AI-assisted property lookup described in the product brief.

Requirements:
- When a user enters a property address, use the approved OpenAI API approach and built-in web search capability described in the brief.
- Prioritize publicly accessible Zillow information where available, then other useful public sources.
- Do not use unofficial scraping, bypass access controls, or assume that any website is accessible.
- Return structured suggested property fields and source URLs.
- Clearly indicate which fields are uncertain or unavailable.
- Allow the user to review, edit, and confirm suggestions.
- Never overwrite confirmed property data automatically.
- If information is unavailable, ambiguous, or unreliable, allow manual entry.
- Keep API keys server-side.
- Handle API errors, timeouts, and incomplete search results gracefully.

Do not implement any other AI features in this step.

Before coding, confirm the current OpenAI API model and web-search interface from current official documentation if needed. Do not invent API parameters or assume pricing. If the proposed integration requires an unapproved dependency or technology choice, ask first.

Test with synthetic addresses and mocked or controlled results where possible. Verify that suggestions remain unconfirmed until the user explicitly accepts them. Report API usage assumptions and test evidence. Wait for approval.
```

## Prompt 10 — Property output checklist and marketing job records

```text
Implement only the property-output selection workflow and the underlying job/asset tracking needed for the Marketing Studio.

After a property is saved, show the user a clear checklist of available outputs from the product brief, such as:
- Website listing publish/update.
- Instagram feed post and story.
- Facebook post.
- Open house graphic.
- Tri-fold brochure.
- Single-page flyer.
- Email announcement to a selected segment.
- Newsletter inclusion.
- QR code linking to the property page.

The user must choose which outputs to generate. Do not automatically generate every output.

For now, implement the selection and job-tracking workflow only. Outputs that are not yet implemented should be clearly unavailable or marked as coming later. Do not create fake download links or claim an output was generated when it was not.

Use the existing approved architecture and data model. Define acceptance criteria, test selecting and saving output choices, and verify that jobs have accurate statuses. Report results and wait for approval.
```

## Prompt 11 — Marketing Studio templates and social graphics

```text
Implement only the Marketing Studio social-media template workflow specified in the product brief.

Use the Halcyon brand system established earlier. Use deterministic HTML/CSS templates with verified property data and actual uploaded listing photos. Do not use AI to generate final text-heavy property graphics.

Implement the approved templates incrementally, beginning with the most useful listing templates:
- Just Listed feed, 4:5.
- Just Listed story, 9:16.
- Open House feed, 4:5.
- Open House story, 9:16.
- Just Sold feed, 4:5.
- Individual rental listing.
- Available rentals multi-property feed.

Use only verified database facts. Do not invent features, renovations, views, amenities, price, availability, dates, credentials, or claims about schools/neighborhoods.

Requirements:
- Preview before download.
- Allow selecting/changing the photo and template where supported.
- Allow editing generated text/captions.
- Keep the underlying property record unchanged when editing marketing copy.
- Generate only outputs the user selected.
- Track generated assets and their source property/template version.
- Use real listing photos without materially altering them.

Do not implement automatic social publishing. Downloads and copyable captions are sufficient for this stage.

Refer to and verify one template at a time. Inspect actual rendered output at its intended aspect ratio. Test missing photos, long addresses, long text, rental/sale variations, and mobile preview. Report evidence and wait for approval before adding the next template.
```

## Prompt 12 — AI-assisted marketing copy

```text
Implement only AI-assisted marketing text generation for the approved Marketing Studio workflow.

AI may draft:
- Headlines.
- Property descriptions.
- Social captions.
- Calls to action.
- Hashtags.
- Newsletter introductions.

Requirements:
- Use verified property data from the database as the source of truth.
- Never invent property facts, features, improvements, views, amenities, dates, prices, credentials, or local claims.
- Clearly distinguish generated suggestions from confirmed property facts.
- Allow previewing, editing, regenerating, accepting, and rejecting drafts.
- Do not overwrite the property's canonical description unless the user explicitly chooses to update it.
- Keep API keys on the server.
- Handle API failures and usage limits gracefully.

Do not add automatic posting or sending.

Use the existing approved OpenAI API configuration. Do not independently change models or add services. Define acceptance criteria, test with synthetic property records (including incomplete data), and verify that unsupported facts are not introduced. Report evidence and wait for approval.
```

## Prompt 13 — Brochure and flyer generation

```text
Implement only the document-generation features described in the product brief.

Start with:
1. A placeholder US Letter 8.5-by-11-inch portrait property flyer.
2. A placeholder six-panel tri-fold on an 11-by-8.5-inch landscape sheet.

Use reusable HTML/CSS templates and the existing approved rendering approach. Do not introduce a new rendering service or library without approval.

Requirements:
- Use approved property data and actual listing photos.
- Include the approved Halcyon branding.
- Include broker contact details only after those details have been confirmed.
- Include a QR code linking to the correct public property page where available.
- Support preview and PDF download.
- Ensure correct page dimensions, panel order, typography, image sizing, and print margins.
- Do not invent legal disclosures or broker credentials. Flag missing required information for confirmation.
- Keep internal notes and private contact details out of documents.

Use the existing website's visual style and placeholders for unconfirmed details. Do not call these drafts print-final: confirm the printer's fold, panel widths, margins, and bleed requirements before finalizing.

Test actual generated PDFs, not just the HTML source. Inspect page rendering, links/QR, clipping, image quality, and panel order. Report evidence and wait for approval.
```

## Prompt 14 — Contacts and CRM

```text
Implement only the CRM contact-management foundation from the product brief.

Requirements:
- Create, view, edit, search, and archive contacts.
- Support the contact types and multiple category assignments described in the brief.
- Support the approved contact fields, tags, notes, communication preferences, and linked properties.
- Track marketing consent, consent source/date, unsubscribe status, and suppression.
- Support household relationships where specified.
- Keep personal contact information protected behind authentication and authorization.
- Use clear forms and plain-language labels.

Do not implement email sending, AI-generated campaigns, or automatic reminders yet.

Use the existing approved schema and architecture. Avoid unrelated refactoring. Define acceptance criteria and test create/edit/search/archive, multiple contact types, property links, consent changes, and access control. Verify the actual UI and run relevant checks. Wait for approval.
```

## Prompt 15 — Interaction timeline and tasks
SKIPPING
```text
Implement only the CRM interaction timeline and task/reminder functionality specified in the product brief.

Support the relevant manually logged interactions, such as:
- Calls.
- Meetings.
- Notes.
- Open house attendance.
- Referrals.
- Property milestones.
- Email events when a real approved email integration exists.

Support tasks with due dates, completion, snoozing, and overdue states where specified.

Do not fabricate email history or imply an email was sent unless the system has a verified send result. Do not add an email provider independently.

Test timeline ordering, task creation, due dates, completion, snoozing, and permissions. Verify timezone behavior. Report evidence and wait for approval.
```

## Prompt 16 — Daily CRM reminders and scheduled checks

```text
Implement only the daily scheduled CRM check described in the product brief.

The check should identify applicable items such as:
- Birthdays.
- Holidays.
- Home-purchase anniversaries.
- Past-client check-ins.
- Follow-ups due or overdue.
- Lease renewal reminders.
- Open-house follow-ups.
- Other approved reminders in the brief.

Requirements:
- Use America/Los_Angeles.
- Use the approved scheduler/infrastructure already in the project.
- Do not introduce a new job system or hosting dependency without approval.
- Make jobs idempotent and prevent duplicate reminders.
- Record execution status and errors.
- Show results in a simple daily action queue.
- Create drafts or reminders only; never send messages automatically.

Use the approved GitHub Actions scheduled workflow every four hours within its free allowance. The protected endpoint uses the current Pacific date and successful-run idempotency. Document that GitHub schedule execution is best-effort and may be delayed; surface missed/failed runs. Do not add a different scheduler without approval.

Test date boundaries, time zones, duplicate prevention, retry behavior, and failure reporting. Report exact evidence and wait for approval.
```

## Prompt 17 — Email provider connection and safe sending

```text
Implement only the approved Resend REST API integration. Use the configured development sender and test recipient; do not configure production DNS or sender domains.

Requirements:
- Use the provider's official supported authentication/API approach.
- Store credentials securely and server-side.
- Support creating and previewing drafts.
- Support editing recipients and content where permitted.
- Require explicit human approval before sending.
- Record send results and relevant message identifiers.
- Respect consent, unsubscribe, and suppression records.
- Include required truthful sender information and mailing address, and support unsubscribe handling consistent with CAN-SPAM requirements.
- Prevent duplicate sends.
- Never send to real recipients during development without explicit approval.

Do not use browser automation or unofficial access to a mailbox.

Present the integration plan and required permissions before implementing. After approval, test with a controlled test account and verify draft, approval, send, failure, and suppression behavior. Wait for approval.
```

## Prompt 18 — Campaign and email-draft workflows

Implementation note: campaign drafts use deterministic, server-side HTML
templates in `lib/email-campaign-templates.ts`; they do not require an
OpenAI API key and remain the permanent fallback for supported reminder types.
The protected daily CRM check creates editable drafts for eligible birthday,
home-purchase-anniversary, holiday, follow-up, and open-house reminders. The
dashboard supports preview, edit, approve, reject, and send through the Prompt
17 Resend workflow. Test mode, consent, unsubscribe, suppression, and
idempotency checks still apply at both draft and send time.

```text
Implement only the campaign and email-draft workflows specified in the product brief.

Support the approved campaign types, including relevant birthdays, holidays, anniversaries, past-client check-ins, seasonal tips, market updates, listing alerts, open-house follow-ups, lease reminders, referral/review requests, and newsletters.

Requirements:
- Select recipients using approved contact segments and consent rules.
- Show the recipient list or count before sending.
- Create drafts only.
- Allow preview, edit, recipient adjustment where permitted, approve/send, reject, snooze, and regenerate.
- Respect opt-outs and suppression at draft and send time.
- Prevent duplicate campaigns and duplicate sends.
- Never claim a draft was sent until the provider confirms success.

Do not add automatic sending or unapproved marketing categories.

Test recipient eligibility, suppression, duplicate prevention, approval, and send outcomes using test accounts only. Report evidence and wait for approval.
```

## Prompt 19 — Newsletter and local content workflow

```text
Implement only the newsletter and local-content workflow described in the product brief.

Support approved content types such as local events, community announcements, business spotlights, seasonal maintenance, neighborhood market updates, listings/sales, parks/recreation, organizations, and seasonal guides.

Requirements:
- Use manually entered or appropriately sourced content.
- Store source URLs and retrieval dates for externally sourced material.
- AI may summarize source material but must not fabricate facts.
- Allow the broker to edit, remove, and approve each item.
- Render an approved newsletter using a reusable branded template.
- Support preview and an archive/public web version where approved.
- Send only through the approved email-draft and approval workflow.
- Do not publish or send automatically.

Do not invent local events or facts. If geography/service areas have not been confirmed, ask me rather than assuming.

Test source attribution, editing/removal, preview, archive behavior, and approval requirements. Report evidence and wait for approval.
```

## Prompt 20 — Google Business Profile reviews

```text
Implement only the Google review workflow described in the product brief, and only using official supported Google Business Profile APIs if the account and API access are eligible.

Implementation note: Prompt 20 currently uses synthetic review rows and a
manual disconnected state. Review requests use the existing deterministic email
draft, approval, consent, suppression, test-mode, and Resend workflows. Live
Google synchronization and public response publishing are intentionally not
enabled until official OAuth access and API permissions are approved.

The milestone extension uses `contact_milestones` and the existing daily CRM
check. Buyer closings, seller closings, and owner lease-ups are eligible after
seven days; tenant lease starts after fourteen days. Imported milestones must
be marked ineligible, and each milestone ID is the one-time idempotency key.

Do not scrape Google pages or use unofficial browser automation. Do not assume API access is available.

First investigate the official requirements, permissions, and eligibility. Explain any required Google account setup or approval and wait for my approval before connecting a real business account.

If official integration is unavailable, implement a clear manual fallback rather than scraping.

Requirements:
- Display review notifications/list where officially supported.
- Generate optional response suggestions.
- Let the broker edit and approve responses.
- Publish only after explicit authorization and approval.
- Track response status accurately.
- Support neutral review requests to eligible clients without incentives, gating, or selectively soliciting only positive reviews.

Test with mock data or a test environment where possible. Do not post a real response without explicit approval. Report evidence and wait for approval.
```

## Prompt 21 — SEO and site-quality improvements

```text
Implement only the SEO and website-quality improvements explicitly described in the product brief.

Inspect the existing website and its current SEO setup before making changes. Do not redesign unrelated pages or make broad content changes.

Potential scope includes:
- Accurate page titles and meta descriptions.
- Readable URLs.
- Image alt text and optimization.
- Canonical URLs.
- Sitemap updates.
- Appropriate structured data.
- Internal links.
- Correct index/noindex behavior based on property status.
- Business information consistency.
- Relevant service and neighborhood pages only where approved.
- Mobile performance and accessibility.

Do not promise search ranking improvements. Do not generate thin or duplicated pages. Do not invent business credentials, service areas, or local claims.

Prepare a list of proposed changes and affected URLs before editing. Wait for approval for any material public-content or production change. Test metadata, crawlability, status visibility, links, and mobile behavior. Report evidence and wait for approval.
```

## Prompt 22 — Security, privacy, and reliability review

```text
Perform a focused security, privacy, and reliability review of the implemented application against the product brief.

Do not make broad changes immediately. First inspect and report findings by severity, with affected files and concrete evidence.

Review:
- Authentication and server-side authorization.
- Public/private property data separation.
- Contact and tenant/owner data protection.
- API key and secret handling.
- File upload validation and access controls.
- Input validation and rate limiting.
- OAuth/token handling where applicable.
- Email consent, opt-outs, and suppression.
- Approval gates for public publishing and sending.
- Audit logs.
- Error handling and logging of sensitive information.
- Backups and recovery approach.
- Dependency and configuration risks.
- Production/development separation.

Do not run destructive tests or access real customer data.

After presenting findings, wait for my approval of the remediation plan. Then fix only approved issues, minimally, and verify each fix with a test or other concrete evidence. Do not proceed until I approve.
```

## Prompt 23 — End-to-end acceptance testing

```text
Perform end-to-end acceptance testing against the success criteria and workflows in halcyon_dashboard_product_brief.md.

Do not add features or perform unrelated refactors during this step.

Use synthetic data only. Walk through the actual application as the broker would:
1. Log in.
2. Add a property.
3. Confirm or manually enter property details.
4. Upload and order photos.
5. Select desired marketing outputs.
6. Preview and download a social asset and a property document.
7. Create and find a CRM contact.
8. Link the contact to a property.
9. View a reminder or draft in the daily queue.
10. Review, edit, and approve a test email draft without contacting a real recipient.
11. Review a newsletter draft.
12. Verify that private information is not exposed publicly.

For each workflow:
- State expected behavior.
- Execute the workflow.
- Record pass/fail.
- Capture concrete evidence such as test output, screenshots, or API results where appropriate.
- File bugs with reproduction steps.

Do not claim success for steps that were not actually executed. Fix only bugs directly blocking the approved acceptance criteria, and keep fixes minimal. Re-test after fixes.

Finish with a clear readiness report: passed, failed, not tested, known limitations, and remaining work. Wait for approval before deployment.
```

## Prompt 24 — Deployment planning (planning only)

```text
Prepare a deployment plan for the completed and approved application.

This is planning only. Do not deploy, change DNS, modify production services, purchase services, or change billing.

Use the actual architecture and hosting already approved. Do not make new provider or infrastructure decisions independently.

Report:
- Required production services.
- Environment variables and secret setup (names only, never secret values).
- Database migration and backup plan.
- File-storage configuration.
- Domain and HTTPS requirements.
- Authentication configuration.
- Email/OAuth configuration.
- Background-job configuration.
- Monitoring and error reporting.
- Rollback plan.
- Estimated recurring costs and usage-sensitive costs, clearly separating confirmed prices from estimates.
- Security and privacy checks required before launch.

Identify all decisions requiring my approval. Wait for approval before taking any deployment action.
```

## Prompt 25 — Controlled deployment and post-deployment verification

```text
Deploy only after I explicitly approve the deployment plan and target environment.

Before deployment:
- Confirm the exact target environment and domain.
- Confirm that backups and rollback are ready.
- Confirm that production secrets are configured securely.
- Confirm that migrations are safe and reviewed.
- Confirm that no real emails or public posts will be sent as part of deployment.
- Show me the exact actions you plan to take.

Do not make unapproved infrastructure, provider, DNS, billing, or architecture changes.

After deployment:
- Verify HTTPS.
- Verify login and logout.
- Verify protected routes.
- Verify property creation and access.
- Verify public/private data separation.
- Verify image access.
- Verify background jobs without triggering real campaigns.
- Verify error handling and logs.
- Confirm the production build and health checks.

Report each check as passed, failed, or not tested, with evidence. Do not claim the deployment is complete if any critical check remains unverified. Stop and wait for my approval before making additional production changes.
```

---

# Part 3 — How to use the prompts

1. Put both Markdown files in the repository, ideally in the project root:
   - `halcyon_dashboard_product_brief.md`
   - This guide.
2. Start Codex in the repository.
3. Send **Prompt 0** first. It is inspection-only.
4. Review its report. Resolve any questions and approve the proposed approach.
5. Send **Prompt 1**. Review and test the result yourself.
6. Only after the current step is verified and accepted, send the next prompt. Prompt 3 is superseded; after Prompt 2 is accepted, continue with Prompt 4.
7. If a step fails, stay on that step. Ask the agent to diagnose and fix only the failure. Do not move forward just to keep momentum.
8. Keep Git commits small and tied to completed steps. Review the diff before accepting each step.
9. Keep real client data, production credentials, and live sending/publishing out of development.
10. If the agent proposes a new technology, dependency, service, or architecture decision, pause and make the decision yourself before implementation.

## Reusable correction prompt

If the agent starts doing too much, changing unrelated code, or moving ahead, send:

```text
Stop. You are exceeding the scope of the current step.

Re-read the operating guide. Do not proceed to another step and do not make additional technology-stack decisions.

Summarize:
- What the current step actually requires.
- What you changed outside that scope, if anything.
- Which changes are necessary and which are unnecessary.
- How you will reduce the implementation to the minimum required change.

Do not revert or delete existing work without explaining the impact and getting my approval. Wait for my direction.
```

## Reusable verification prompt

If the agent says a step is complete but has not demonstrated that it works, send:

```text
Do not mark this step complete yet. Verify it.

List the acceptance criteria for the current step and show concrete evidence for each one. Run the relevant tests, type checks, lint, build, migrations, and/or actual UI workflow checks that apply.

For anything you cannot test, explain exactly why and mark it as not tested. If a check fails, fix only issues caused by this step, then run the check again.

Do not begin the next step. Give me the verification report and wait for approval.
```

---

# Final instruction

The objective is a dependable, maintainable dashboard that is genuinely easy for the broker to use. **Correctness and verified progress matter more than speed.** Do not build ahead, do not guess at major decisions, and do not call a step complete until it has actually been checked.

## Calendar implementation status

The native calendar is implemented through the existing dashboard, Supabase,
RLS, authentication, and Resend architecture. The additive migrations are:

- `20261228000100_create_calendar.sql` — canonical events, attendees, delivery ledger, and base RLS.
- `20261228000200_fix_calendar_insert_returning.sql` — organizer visibility for `INSERT ... RETURNING`.
- `20261228000300_calendar_invitation_lifecycle.sql` — participant removal history, cancellation notices, and attendee lifecycle policies.

Implemented locally: personal calendar views, owner/admin calendar browsing,
Business & CRM overlays, Today upcoming events, direct assignments, internal
pending invitations, self-only accept/decline, external attendee selection,
`.ics` appointment attachments, explicit
preview/send actions, Resend test-recipient restrictions, delivery idempotency,
and cancellation/update delivery states.

Acceptance/release verification remains open. It requires controlled owner,
admin, and member sessions to verify event ownership, oversight visibility,
member restrictions, direct assignment, internal RSVP, removal notices,
external delivery, duplicate prevention, eight-hour expiry, and direct Data
API authorization. It also requires desktop/mobile UI checks and confirmation
that existing public pages remain unchanged. No test account, real invitation,
or external email should be created as a substitute for those controlled
checks. The current environment has no Supabase CLI or `psql`, and its local
verification credentials do not correspond to a Supabase Auth user.

### Calendar enhancement update (2026-12-29)

`20261229000100_add_dashboard_user_names.sql` is an additive migration for
optional `dashboard_users.first_name` and `last_name` values. New invite
acceptance asks for both names, and the dashboard profile control shows initials
and provides sign-out. Existing users with null names remain valid and can be
updated through the recovery/profile flow or the Supabase Table Editor.

External appointment emails now include an `.ics` attachment without
custom HTML Accept/Decline buttons. The organizer UI no longer records
external responses manually. Resend delivery idempotency remains unchanged.

Calendar week layouts now use day columns, include a three-day mode, and choose
three-day mode as the mobile default. Apply the profile migration with
`supabase db push --dry-run` followed by `supabase db push`. Controlled-user,
live Resend, and hosted deployment checks remain separate acceptance work.
### Calendar remaining implementation and verification

Remaining implementation work is limited to an optional inbound response
integration. Native `.ics` Yes/No/Maybe actions send a reply to the organizer's
email; they do not call the dashboard. Updating Supabase from those native
responses would require an approved inbound email/calendar provider webhook,
which is not currently configured. Internal dashboard invitees can still RSVP
through the dashboard; native external calendar responses remain email-only.

Remaining verification:

- Apply and inspect `20261229000100_add_dashboard_user_names.sql` in Supabase.
- Test owner, admin, and member RLS boundaries for calendar visibility,
  assignment, editing, invitation, and self-only RSVP.
- Test external invitation delivery with `EMAIL_TEST_RECIPIENT`, including the
  organizer-specific `From` and `Reply-To`, `.ics` attachment, update, and
  cancellation messages.
- Verify duplicate-send prevention through repeated clicks and retries.
- Verify desktop month/week/agenda layouts, mobile three-day default, event
  popup close control, CRM overlay ordering, and keyboard accessibility.
- Confirm eight-hour expiry, production Vercel rendering, public-site
  regression safety, and scheduler behavior after deployment.

Calendar Resend messages use the authenticated organizer's address as both
`From` and `Reply-To`. Resend must have that sender/domain verified; test mode
no longer restricts calendar recipients to `EMAIL_TEST_RECIPIENT`. If the
organizer does not use an `@halcyonca.com` address, the message is sent from
the verified `meetings@halcyonca.com` address with Reply-To set to the
organizer. CRM unsubscribe and suppression checks remain active.

Internal dashboard invitees now receive the same `.ics` appointment email as
external invitees after the organizer explicitly confirms **Send emails now**
after saving. Internal invitees retain dashboard Accept/Decline controls;
external attendees do not have organizer-side response buttons. Calendar view
selection is a dropdown rather than separate mode links.
