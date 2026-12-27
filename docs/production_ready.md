# Halcyon Dashboard — Production Readiness Guide

**Purpose:** Launch the current dashboard on the existing halcyonca.com site for the owner to try. Keep scope to the current implementation. This document supersedes the previous launch sequence; cloud Playwright compatibility is prepared and large-file upload improvements remain deferred until after deployment.

## Launch decisions

- Keep the existing Supabase project/database and Free plan. Do not prepare a second database, add services, or create a test Auth account.
- Keep Resend in test mode during development. When production sending is approved, set `EMAIL_TEST_MODE=false`; the application then uses the normal consent, unsubscribe, suppression, approval, and duplicate-send protections.
- `halcyonca.com` is verified in Resend. Test-mode mail may use `ginger@halcyonca.com` while still being restricted to `EMAIL_TEST_RECIPIENT`. `EMAIL_TEST_MODE` must be explicitly `true` or `false`; an unset value fails closed at the send boundary.
- Do not create a Vercel Preview Deployment. Use the existing Vercel production project and halcyonca.com domain.
- Do not deploy until the owner gives explicit approval. Do not configure a production Resend sender/domain, live Google Business Profile, or OpenAI.
- The shared database may contain existing public-site data. Do not reset it, delete records, or use it for fake public listings/articles.
- Real client data must not be entered until the deployed authentication and authorization checks in step 6 pass.

## Previously completed authentication and database work

Supabase email/password sign-in, membership validation through active `dashboard_users`, sign-out, password recovery flow, server-side access checks, and a signed HTTP-only eight-hour application session marker are implemented. The owner reports the membership and RLS/session migrations applied. The RLS migration history, deployed policies, grants, column grants, anonymous access restrictions, and public cover-photo behavior were reported verified. Anonymous property/blog API checks and local unauthenticated route checks passed. The service-role path is isolated to the protected CRM job and owner administration. Owner invitation, authenticated owner CRUD, invitation acceptance, and account recovery remain unverified until production.

The `property-photos` bucket is private. Public listing cover photos are served only after matching public cover metadata; private photos require active-member access. The existing `blog-images` bucket is public, so images uploaded there—including images attached to unpublished posts—are publicly retrievable. Upload only approved public-facing images. This is an existing documented limitation, not a confidential storage location.

## Step 1 — Focused final security review

**Status: Local source review completed; production owner verification remains pending.**

Reviewed authentication/session enforcement, server actions and API routes, Supabase transports, Storage access, public/private data boundaries, Resend approval/send path, cron authorization, and secret references.

- Dashboard pages/actions and protected export routes check the signed-in active dashboard member. Ordinary database and private Storage requests use that member's JWT, so RLS remains in force. Public listing/blog paths use the publishable key and restricted anonymous policies.
- `SUPABASE_SECRET_KEY` is referenced only by server-only database/auth modules and the local owner invitation script. `RESEND_API_KEY` and `CRON_SECRET` references are server-side. No secret is intentionally exposed with a `NEXT_PUBLIC_` name. A local source scan found no client code importing the server-only transport. Actual production bundle and deployment environment checks remain pending.
- The daily check requires `CRON_SECRET`; it creates reminders/drafts and does not send email. Existing sends require human approval and revalidate eligibility. `lib/resend-email.ts` fails closed when `EMAIL_TEST_MODE` is missing or invalid, restricts test mode to the configured test recipient and approved sender, and applies the normal consent/suppression checks in production mode.
- Marketing render routes require the dashboard session and same-origin requests, bound submitted draft size and selected photo size, and return a generic error when server rendering is unavailable. Vercel rendering now uses the approved `@sparticuz/chromium` package with Playwright. Large uploads may fail under platform request limits; no privileged fallback or data reset is used. Cloud failure behavior still needs live verification.
- The first local production build logged a 401 for public blog reads. The anonymous query had requested all blog columns, including columns intentionally withheld by RLS. The query now selects only the explicitly granted public columns. The subsequent production build completed without that database denial and without changing grants or data.
- No critical issue was identified in the reviewed local source paths after the email guard correction. Direct authorized-user RLS tests, eight-hour direct-token behavior, invitation/recovery, production secret/bundle review, and live operations cannot be established without the invited owner and deployment. Those checks are not marked passed.

## Step 2 — Verify local code and functionality

**Local results (2026-12-27):** `npx tsc --noEmit` passed. `npx eslint lib/resend-email.ts lib/blog-posts.ts` passed. `node scripts/test-crm-retries.cjs` passed, covering mixed holiday/milestone reminders, failed-run retry, draft links, preserved edits, and duplicate prevention. `npm run build` passed, generated all 37 pages, and after the public blog query correction emitted no Supabase denial. The build configuration skips its own type validation (`typescript.ignoreBuildErrors: true`), so the separate TypeScript check is the type-check evidence.

`npm run lint` still fails on the existing `react-hooks/set-state-in-effect` error at `components/reveal.tsx:27`; it also reports 10 warnings in existing website/dashboard files. No unrelated lint cleanup was made. The production server started, but local HTTP requests from this execution environment could not connect to `127.0.0.1:3000`; route-level HTTP behavior was therefore not reverified in this pass. Previously recorded local Webpack route checks and owner-reported direct anonymous Supabase checks remain the available evidence. Actual authenticated owner checks remain pending. Cloud rendering and upload checks remain pending deployment verification.

## Step 3 — Identify and configure production environment variables

Inspect values in Vercel without printing them. Configure the existing production environment only as needed; do not use Preview variables. Required names:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only)
- `APP_BASE_URL` (`https://halcyonca.com`)
- `EMAIL_TEST_MODE` (`true` during development; `false` after production approval)
- `EMAIL_TEST_RECIPIENT`
- `EMAIL_FROM` (`ginger@halcyonca.com`)
- `EMAIL_REPLY_TO` (`gingercouvrette@yahoo.com`)
- `RESEND_API_KEY` (server-only development/test sending key)
- `CRON_SECRET` (server-only; only needed when the scheduled CRM job is enabled)

`GOOGLE_REVIEW_URL` is a public review link, not a credential. `OPENAI_API_KEY` is optional and remains unset. Keep all privileged values out of browser variables and source control. Verify configuration names and presence without displaying values. Do not configure a Halcyon production email domain or DNS.

For the first release, the required runtime names are `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `APP_BASE_URL`,
`EMAIL_TEST_MODE`, `EMAIL_TEST_RECIPIENT`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `RESEND_API_KEY`,
`GOOGLE_REVIEW_URL`, and (when the scheduler is enabled) `CRON_SECRET`.
`EMAIL_MAILING_ADDRESS` has a safe code default and may override the footer
address. `PLAYWRIGHT_EXECUTABLE_PATH` is local-only and deferred for Vercel.
`SUPABASE_DB_URL` is migration-only. `OPENAI_API_KEY`, `OPENAI_MODEL`, and
`APP_ENV` are optional or unused by the current launch scope.

## Step 4 — Prepare existing Vercel production and rollback

Current repository facts (2026-12-27): the checked-out release branch is
`dashboard` at commit `0c8d1b6e00c030b3e6f45facb314fdb10dc8c89c` (`blog posts
work`). The only local production candidate is `main`; the checkout also has
`origin/main`. No branch named `production` is present, and the Vercel
production branch/project cannot be confirmed from Git alone. Confirm that
Vercel uses `main` before merging or pushing.

Confirm read-only the existing Vercel project, connected repository, production branch, current production deployment, and a known-good rollback deployment. Confirm the release commit and project/domain target. Record how to promote the known-good deployment using the existing Vercel rollback controls. Do not change the domain, project, database, billing, or deployment yet. The owner must be able to restore the prior deployment; code rollback does not undo database changes. This environment cannot verify Vercel project settings unless access is available.

After confirming that `main` is the production branch, the exact merge sequence is:

```powershell
git fetch origin
git switch main
git pull --ff-only origin main
git merge --no-ff dashboard -m "Merge dashboard release"
git diff --check
git status --short
git push origin main
```

Run the merge only after reviewing the pending dashboard work and confirming
the Vercel production branch. If Vercel uses another branch, substitute that
confirmed branch name for `main` in the switch, pull, and push commands.

## Step 5 — Deploy after explicit approval

This step is a hard gate. Do not deploy, push to a production branch, or invite the owner until the owner explicitly approves the prepared release. Deploy the reviewed commit to the existing production project and retain the prior deployment as rollback.

## Step 6 — Verify production authentication, authorization, and public website

After deployment, before any real client data is entered:

1. Generate the owner's invite using the prepared local administrator script only after the live callback works; send the invitation personally. Do not put the link in logs or documentation.
2. Verify invitation acceptance and password setup from another device, owner sign-in/sign-out, recovery, and the eight-hour application expiration.
3. With the owner account, verify authorized property/contact/blog operations and private photo access. Verify anonymous users cannot read or mutate private data, drafts, private notes, or non-cover property photos. Confirm published blog and active public listings still work.
4. Check the existing public website pages and data for regressions. Do not enter client data until these checks pass.

Owner invite acceptance, authenticated RLS behavior, and recovery cannot be proven locally without the invited owner.

## Step 7 — Troubleshoot Playwright and uploads on the deployed website

Cloud rendering is prepared with `@sparticuz/chromium`; actual deployed PNG/PDF rendering and download verification remain pending. Large-file upload improvements remain deferred. After deployment, try the existing supported workflows and verify failures remain bounded and non-destructive. Confirm preview/download errors are clear, private photo access stays authenticated, and failed/interrupted uploads do not expose private files or damage existing records. If a feature fails, keep it disabled or present its existing unavailable state while fixing the specific cloud issue. Do not use a service-role bypass or weaken RLS.

## Step 8 — Enable and verify production CRM scheduler

Only after steps 5–6 pass, configure the existing GitHub Actions schedule with the production endpoint and `CRON_SECRET`. Ensure there is one scheduler, it targets the 3 AM America/Los_Angeles daily job, and no email is sent automatically. Verify an authorized run, duplicate prevention, failure/retry behavior, and the resulting reminder/draft queue. Keep Resend test mode enforced. Monitor the next scheduled run and record it separately from a manual run.

## Exact remaining actions

1. Confirm Vercel's actual production branch/project and rollback deployment; Git currently confirms only `dashboard`, `main`, and `origin/main`.
2. Configure the required Step 3 production variables without sharing their values. Keep `EMAIL_TEST_MODE=true` until the production email test passes; then change it to `false` when real sending is approved.
3. Review the pending work, exclude the modified generated `tsconfig.tsbuildinfo` unless intentionally desired, and run the merge sequence above after confirming `main`.
4. Review the merged release and explicitly approve deployment. No deployment occurs before this approval.
5. After deployment, complete the owner invitation and Step 6 acceptance checks before adding real client data.
6. Then test/fix cloud Playwright and upload failures, and only afterward enable the scheduler.

Stop after each authorized checkpoint and report what actually passed, what remains deferred, and any action needed from the owner. Never claim an unrun check passed.
