# Halcyon Supabase database

The existing Supabase-hosted PostgreSQL project is on the Free plan and is
shared by the public website and private dashboard. Do not create a second
project for launch. Use synthetic dashboard records until production
authentication and authorization have been verified. Public property and blog
data is read from Supabase only through explicitly public access paths; the
website's `lib/site-data.ts` content remains available as a fallback.

## Initial schema

| Table | Purpose |
| --- | --- |
| `public.properties` | One property record with identity, address, category, status, price/rent, bedrooms, bathrooms, square footage, description, listing date, visibility flag and timestamps. |
| `public.property_private_details` | Optional one-to-one record containing the property's internal nickname and notes. Its primary key is a foreign key to `properties.id`. |
| `public.property_status_history` | Append-only status transitions, including a baseline status row for existing properties and automatic rows for future changes. |
| `public.property_events` | Dated property events such as open houses, with exact-duplicate prevention. |

Both tables have UUID-based keys. The foreign key restricts deletion of the
parent while private details exist. The partial listing index supports active
workspace queries by category and status, excluding archived records. Addresses
are not unique because units, address variations, and repeated listings may
legitimately share an address. Duplicate detection can be handled when creating
properties in the next step.

New properties default to `draft` and `website_visible = false`. `sale` and
`rental` are the initial categories. The eight status values match the brief.
Archive a property by setting its status to `inactive`, setting `archived_at`,
and clearing `website_visible` in the same update. Archive constraints preserve
this state. The service role has no hard-delete grant on either table.

Prices use `numeric(12, 2)` in US dollars, interpreted as asking price for sales
and monthly rent for rentals. Unknown price and specifications can be null.
Calendar dates use `date`. Event and audit timestamps use `timestamptz` and
are displayed in `America/Los_Angeles` by future UI code. Update triggers
maintain `updated_at` and `status_changed_at`.

The initial Prompt 4 policy state was private: RLS enabled, no browser policies,
and privileges revoked from `anon` and `authenticated`. The hosted database
remains in that state until the reviewed Step 2 migration is applied. Local code
now expects ordinary requests to use an authenticated member JWT; the service-
role key bypasses RLS and is reserved for the protected daily job and trusted
owner administration. Public listing access selects approved fields and
enforces status, archive, and visibility conditions. Internal notes remain in
their own table.

Photo metadata, property contacts, lookup provenance, and other module-specific
tables are added in their respective prompts.

Prompt 6 adds `property_photos` metadata only after the migration is applied. The
corresponding Supabase Storage bucket must be created as a private bucket named
`property-photos` before uploads are enabled. Storage paths must be scoped under
the property UUID; deleting a database association must not delete unrelated
objects. The proposed Step 2 migration keeps this bucket private and limits
anonymous reads to active, visible listing cover photos; member operations use
RLS once that migration is applied.

Prompt 6 implementation status: the migration, private upload endpoint, metadata
validation, cover-photo constraint, and remove-association flow are implemented.
The prior Turbopack/PostCSS build failure did not reproduce in the user's local
VS Code PowerShell terminal; that production build is accepted as passing.

Prompt 10 adds `marketing_jobs`, a server-side output checklist, and queued job
records. Only the website listing output is currently available; social posts,
graphics, brochures, email, newsletter, and QR outputs are explicitly marked as
coming later until their approved templates/workflows exist. No fake assets or
download links are generated.

Prompt 7 adds `property_status_history` and `property_events` in
`migrations/20261223000400_create_property_history_and_events.sql`. Existing
property statuses receive a baseline history entry at the best known status
timestamp; original transitions before rollout cannot be reconstructed. A
database trigger records future inserts/status changes. Event start/end values
are stored as `timestamptz`; the dashboard interprets broker-entered local
date/time values in `America/Los_Angeles`. `migrations/20261223000500_standardize_property_event_timezone.sql`
records the timezone and private/public flag explicitly; dashboard-created
events are private. Exact same-property/type/start-time duplicates are rejected.
Both migrations are additive and do not modify or delete existing
property/photo records.

## Dashboard access boundary (Step 2)

The application transport uses `propertyRequest` with the
verified Supabase Auth user's access token and the publishable key. It checks the
server-signed eight-hour dashboard session marker and active `dashboard_users`
membership before sending the request. `publicPropertyRequest` uses the
publishable key and depends on narrow anonymous policies for active visible
property listings, cover photo metadata, and published blog posts.

The owner reports migrations `20261226000200_dashboard_member_rls.sql` and
`20261226000300_enforce_eight_hour_dashboard_sessions.sql` applied and the
SQL Editor migration-ledger, policy, and grant checks passed. Anonymous live API
checks independently confirm public property/blog row filtering, selected
column restrictions, private table denial, and property cover-photo rules. The
migrations grant active members only table operations used by the dashboard,
keep `crm_daily_runs` privileged, and change no existing rows or Storage objects.

The Free plan does not provide Supabase Auth time-boxed sessions. The application
rejects protected Next.js operations after eight hours, and the reported-applied
RLS helper checks JWT `session_id` against original `auth.sessions.created_at`
for direct API and private Storage requests. This function has not been exercised
with an authenticated owner. The official [Supabase sessions guide](https://supabase.com/docs/guides/auth/sessions)
documents session time-box availability by plan and the distinction between
session lifetime and access-token expiry.

The `blog-images` bucket is currently public. Its contents are publicly
retrievable by design, including images uploaded for an unpublished draft. Store
only approved public-facing images there; do not use it for private client or
internal material. Making this bucket private would require a coordinated public
image URL change and is not part of the current migration.

## Development configuration

Use the existing Supabase Free project shared by the public website and
dashboard. Keep credentials in the existing ignored `.env.local`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Development project API URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Current Supabase publishable key. This key does not grant property-table access. |
| `SUPABASE_SECRET_KEY` | Server-only key for the protected daily CRM job, owner administration, and signing the eight-hour application session marker. Ordinary dashboard and public website queries must not use it. Never expose it in browser code or commit it. |
| `SUPABASE_DB_URL` | PostgreSQL connection URI, including database password, for administrative migrations. Keep it out of deployed application configuration. |

The migration itself needs administrative database access, such as via the
connected Supabase plugin or the Supabase CLI. For a connection URI, open the
development project's Connect dialog and choose Direct connection or Session
pooler (port 5432, which works on IPv4). Replace the password placeholder with
the database password, percent-encode any reserved characters, and store the
URI in the ignored `.env.local` file. Use SSL for the connection. The
publishable and secret API keys do not authorize schema migrations. No
additional application dependency is needed for Prompt 4.

For certificate-verified PostgreSQL connections use Supabase's published
[CA certificate](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt)
with hostname verification (`sslmode=verify-full`, or the client equivalent).

## Apply and verify

1. Confirm the development project identity and inspect its existing schema and
   migration history. The initial migration creates two tables, two trigger
   functions, one listing index, triggers, and access controls. It contains no
   changes to existing tables or rows and fails if a new object name collides
   with an existing one.
2. Apply `migrations/20261223000100_create_properties.sql` using the migration
   mechanism for that project (Supabase migration tool or CLI). Record the
   migration in the project's migration history. Each migration is applied once
   per database; the same file is repeatable on a clean development project.
3. Inspect both tables, their constraints, indexes, triggers, permissions and
   RLS settings.
4. Run `tests/property_schema.sql` in a single SQL session against the
   development project. It creates temporary synthetic rows in a transaction,
   checks validation and access, and rolls all fixture changes back. Expect the
   final result `Property schema checks passed`, with no SQL errors.

Do not run resets against hosted databases. Use new migrations for future schema
changes. No seed rows are required for this step.

References: [Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations),
[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
[pricing and free-tier limits](https://supabase.com/pricing).

Prompt 16 adds `crm_daily_runs` and `crm_reminders` for an idempotent 3:00 AM
America/Los_Angeles check. The current check supports birthdays, home-purchase
anniversaries, due follow-ups, holidays, and upcoming open-house events. Lease
reminders, past-client check-ins, and interaction-based reminders remain
deferred because their lease or Prompt 15 interaction data is not yet
implemented. The check creates reminders and editable email drafts only; it
never sends email automatically.

For a local manual run, start the app with `npm run dev`, then call the
protected endpoint with the configured `CRON_SECRET` and the manual override:

```powershell
$cronSecret = (Get-Content .env.local | Where-Object { $_ -match '^CRON_SECRET=' } | Select-Object -First 1) -replace '^CRON_SECRET=', ''
$headers = @{
  Authorization = "Bearer $cronSecret"
  'x-run-manually' = 'true'
}
Invoke-RestMethod -Method Post `
  -Uri 'http://localhost:3000/api/crm/run-daily-check' `
  -Headers $headers
```

The override is for development verification only. Scheduled GitHub Actions
runs call the same endpoint hourly; the endpoint executes only when the local
time is 3:00 AM in `America/Los_Angeles`.

Prompt 18 adds deterministic email campaign templates and links eligible pending
CRM reminders to editable rows in `email_drafts`. The protected daily-check
endpoint creates drafts after the reminder check; it does not send them. Drafts
remain editable until approval, and the existing Resend test-mode, consent,
suppression, approval, and duplicate-send protections apply. Apply
`20261223001100_link_reminders_to_email_drafts.sql` before using the link, and
apply `20261223001200_seed_today_anniversary_fixture.sql` if the synthetic Jamie
Smith fixture is needed for today's anniversary test. These migrations are
additive and do not delete existing data.

Daily-check failure diagnosis (December 25): `POST crm_reminders` returned
`PGRST102` because holiday/contact/event/milestone batch rows had different JSON
column sets. Bulk inserts now include explicit null relationship fields and
use `on_conflict=reminder_key`. Draft/request inserts similarly use their unique
keys and recover existing IDs after interrupted linking, without overwriting
edits or approval states. No migration or run-history reset is required.
Server diagnostics report the operation, HTTP status, and provider error code;
raw provider messages, row values, query filters, and credentials are excluded.
Reminder completion and draft generation are separate phases: even when the
run reports `duplicate=true`, pending draft links are retried.

Verification commands (from the repository root):

```powershell
node scripts/test-crm-retries.cjs
node scripts/verify-crm-check.cjs
```

The first command uses synthetic in-memory fault injection only. The second
requires `.env.local` and `EMAIL_TEST_MODE=true`, invokes the actual endpoint
handler against the configured database twice, checks unauthorized rejection,
Christmas draft/test-recipient and milestone links, and asserts no new drafts
on the second invocation. It creates pending reminders/drafts but never sends
email. Its Christmas pending-draft assertion is intended before approving or
sending that draft. No successful runs or existing records are reset.

Prompt 20 adds `google_reviews` synthetic review fixtures and
`google_review_requests` for neutral, consent-checked review-request drafts.
Live Google Business Profile synchronization and public response publishing
remain disabled. Apply `20261223001300_create_google_reviews.sql` after the
email-draft migration. The migration contains clearly labeled synthetic review
rows only.

Set `GOOGLE_REVIEW_URL` to Halcyon's official review form URL. Future live
Google Business Profile access requires an approved Google Cloud project,
OAuth client credentials, the Business Profile APIs enabled, an authorized
business account/location, and the provider's required review-management
permissions. Store OAuth client secrets and refresh tokens server-side only;
do not scrape Google or add a separate Places API.

The milestone extension adds `contact_milestones` with one row per completed
buyer closing, seller closing, tenant lease start, or owner lease-up. Buyer,
seller, and owner milestones become eligible seven days after their date;
tenant lease starts become eligible after fourteen days. Imported milestones
must set `review_request_eligible = false`, so historical imports never create
drafts automatically. Each milestone has its own idempotent review-request key,
allowing legitimate repeat transactions while the existing manually-created
request frequency key remains one request per contact per calendar year.
Apply `20261223001400_create_contact_milestones.sql` after the Prompt 20 review
migration. It includes clearly labeled synthetic Jamie and Taylor fixtures for
daily-check verification; no real historical records are added.
# Dashboard sign-in (production readiness Step 1)

The app uses invite-only Supabase Auth with an explicit `dashboard_users`
membership allowlist. Public signup is not used. The initial owner account must
be invited through Supabase Auth; adding another user later means inviting that
person and adding an active membership row. No user-management screen is part
of this release.

Apply `20261226000100_create_dashboard_users.sql` only after the Step 3 backup
and migration review. Then invite the owner in Supabase Auth and add the
returned Auth user UUID and email as the first `owner` membership using the
Supabase SQL Editor:

```sql
insert into public.dashboard_users (user_id, email, role, is_active)
values ('<AUTH_USER_UUID>', '<OWNER_EMAIL>', 'owner', true);
```

For each later approved administrator or member, use the same process with
role `admin` or `member`. To revoke access, set `is_active = false` and revoke
the Auth user's sessions in Supabase. The table allows each authenticated user
to read only their own active membership; membership writes are reserved to the
service role / trusted SQL administration.

Configure these exact Auth redirect URLs in Supabase before testing recovery:

- `http://localhost:3000/dashboard/auth/callback`
- `https://halcyonca.com/dashboard/auth/callback`

`APP_BASE_URL` must match the current environment base URL. Keep the callback
URL in the Supabase allowlist; no sign-up route exists in the application. The
recovery email uses Supabase Auth's configured email delivery. Recovery and
invitation delivery need a working Auth email provider/template.

On the Free plan, Supabase Auth's time-boxed session setting is unavailable.
Keep signups disabled and email/password enabled, and review the recovery/invite
email templates and sender configuration. The app enforces an absolute eight-
hour signed session marker on every Next.js protected operation. The owner
reports the RLS helper migration that checks JWT `session_id` against
`auth.sessions.created_at` applied; direct owner-session behavior remains
pending until an authenticated owner is available.

Names of application variables: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_BASE_URL`. The service-role
`SUPABASE_SECRET_KEY` remains server-only for the protected daily check, owner
administration, and session-marker signing. Ordinary database and private
Storage access use a verified member JWT after the Step 2 migration is applied.
The owner reports RLS now checks both active membership and the original Auth
session age for direct Supabase API requests. A private photo signed URL is a
separate bearer credential and remains usable until its configured expiry.
